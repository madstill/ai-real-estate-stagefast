import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "../../../lib/auth";
import { prisma } from "../../../lib/prisma";
import { UserService } from "../../../lib/services/user";
import config from "../../../lib/config";

async function resolveImageToBase64(imageInput) {
  if (imageInput.startsWith("data:")) {
    const match = imageInput.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
    if (match) {
      return { mimeType: match[1], base64Data: match[2] };
    }
  }

  const res = await fetch(imageInput);
  if (!res.ok) {
    throw new Error(`Failed to fetch source image: ${res.status}`);
  }
  const mimeType = res.headers.get("content-type") || "image/jpeg";
  const arrayBuffer = await res.arrayBuffer();
  const base64Data = Buffer.from(arrayBuffer).toString("base64");
  return { mimeType, base64Data };
}

async function generateWithGemini(apiKey, stagingPrompt, mimeType, base64Data) {
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-image:generateContent?key=${encodeURIComponent(apiKey)}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              { text: stagingPrompt },
              {
                inlineData: {
                  mimeType,
                  data: base64Data,
                },
              },
            ],
          },
        ],
        generationConfig: {
          responseModalities: ["IMAGE"],
        },
      }),
    }
  );

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Gemini API error (${res.status}): ${errText}`);
  }

  const json = await res.json();
  const parts = json?.candidates?.[0]?.content?.parts || [];
  const imagePart = parts.find((p) => p.inlineData && p.inlineData.data);

  if (!imagePart) {
    throw new Error("Gemini did not return an image");
  }

  const outMime = imagePart.inlineData.mimeType || "image/png";
  return `data:${outMime};base64,${imagePart.inlineData.data}`;
}

async function generateWithHuggingFace(hfToken, stagingPrompt, mimeType, base64Data) {
  const imageUrl = `data:${mimeType};base64,${base64Data}`;

  // Используем модель FLUX.1-Kontext-dev через Hugging Face Router (image-to-image / editing)
  const res = await fetch(
    "https://router.huggingface.co/hf-inference/models/black-forest-labs/FLUX.1-Kontext-dev",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${hfToken}`,
        "Content-Type": "application/json",
        "x-wait-for-model": "true",
      },
      body: JSON.stringify({
        inputs: imageUrl,
        parameters: {
          prompt: stagingPrompt,
          guidance_scale: 3.5,
          num_inference_steps: 28,
        },
      }),
    }
  );

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Hugging Face API error (${res.status}): ${errText}`);
  }

  const outContentType = res.headers.get("content-type") || "image/jpeg";
  const outBuffer = await res.arrayBuffer();
  const outBase64 = Buffer.from(outBuffer).toString("base64");
  return `data:${outContentType};base64,${outBase64}`;
}

export async function POST(req) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return new NextResponse("Unauthorized", { status: 401 });
    }

    const body = await req.json();
    const { roomType, designStyle, originalImage, userPrompt } = body;

    if (!originalImage) {
      return new NextResponse("Original image is required", { status: 400 });
    }

    const headerApiKey = req.headers.get("x-custom-api-key");
    const customApiKey = (headerApiKey || body.customApiKey || session.user.customApiKey || "").trim();
    const isUsingCustomKey = customApiKey.length > 0;

    // Стоимость: 6 кредитов (0, если пользователь ввёл свой ключ)
    const cost = isUsingCustomKey ? 0 : (config.ai.generationCost || 6);

    if (!isUsingCustomKey && cost > 0) {
      try {
        await UserService.deductCredits(session.user.id, cost);
      } catch (err) {
        return new NextResponse("Insufficient credits", { status: 402 });
      }
    }

    const { mimeType, base64Data } = await resolveImageToBase64(originalImage);

    const stagingPrompt =
      userPrompt && userPrompt.trim().length > 0
        ? `${userPrompt}. Keep the exact room architecture, walls, windows, ceiling, flooring, and camera perspective unchanged. Photorealistic interior design photography, natural lighting, high resolution.`
        : `Virtually stage this empty ${roomType || "room"} in a ${designStyle || "modern"} interior design style. Keep the exact room structure, walls, windows, doors, ceiling, and flooring completely intact. Add realistic, tasteful furniture, rugs, lighting, and decor appropriate for a ${roomType || "living room"}. Photorealistic real estate photography.`;

    let stagedImage = "";
    let requestId = `hf_${Date.now()}`;

    try {
      if (isUsingCustomKey) {
        if (customApiKey.startsWith("hf_")) {
          stagedImage = await generateWithHuggingFace(customApiKey, stagingPrompt, mimeType, base64Data);
        } else {
          requestId = `gemini_${Date.now()}`;
          stagedImage = await generateWithGemini(customApiKey, stagingPrompt, mimeType, base64Data);
        }
      } else {
        const hfToken = (process.env.HF_API_KEY || "").trim();
        if (!hfToken) {
          throw new Error("HF_API_KEY is not configured in Vercel environment variables");
        }
        stagedImage = await generateWithHuggingFace(hfToken, stagingPrompt, mimeType, base64Data);
      }
    } catch (aiError) {
      console.error("[AI_GENERATION_ERROR]", aiError.message);
      return new NextResponse(aiError.message, { status: 502 });
    }

    const room = await prisma.stagedRoom.create({
      data: {
        roomType,
        designStyle,
        originalImage,
        stagedImage,
        userPrompt: userPrompt || "",
        status: "completed",
        requestId,
        userId: session.user.id,
      },
    });

    return NextResponse.json({ roomId: room.id, stagedImage: room.stagedImage });
  } catch (error) {
    console.error("[STAGE_POST]", error);
    return new NextResponse(error.message || "Internal Error", { status: 500 });
  }
}
