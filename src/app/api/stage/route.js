import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "../../../lib/auth";
import { prisma } from "../../../lib/prisma";
import { UserService } from "../../../lib/services/user";
import config from "../../../lib/config";

async function resolveImageToBuffer(imageInput) {
  if (imageInput.startsWith("data:")) {
    const match = imageInput.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
    if (match) {
      const buffer = Buffer.from(match[2], "base64");
      return { mimeType: match[1], base64Data: match[2], buffer };
    }
  }

  const res = await fetch(imageInput);
  if (!res.ok) {
    throw new Error(`Failed to fetch source image: ${res.status}`);
  }
  const mimeType = res.headers.get("content-type") || "image/jpeg";
  const arrayBuffer = await res.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);
  return { mimeType, base64Data: buffer.toString("base64"), buffer };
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

async function generateWithCloudflare(accountId, apiToken, stagingPrompt, imageBuffer) {
  // Преобразуем буфер изображения в массив байтов [0..255], как требует Cloudflare Workers AI
  const imageBytes = Array.from(new Uint8Array(imageBuffer));

  const res = await fetch(
    `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/@cf/runwayml/stable-diffusion-v1-5-img2img`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        prompt: stagingPrompt,
        image: imageBytes,
        strength: 0.55,
        guidance: 7.5,
        num_steps: 20,
      }),
    }
  );

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Cloudflare AI error (${res.status}): ${errText}`);
  }

  const outBuffer = await res.arrayBuffer();
  const outBase64 = Buffer.from(outBuffer).toString("base64");
  return `data:image/png;base64,${outBase64}`;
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
    const cost = isUsingCustomKey ? 0 : (config.ai.generationCost || 6);

    if (!isUsingCustomKey && cost > 0) {
      const dbUser = await prisma.user.findUnique({
        where: { id: session.user.id },
        select: { credits: true },
      });
      if (!dbUser || (dbUser.credits || 0) < cost) {
        return new NextResponse("Insufficient credits", { status: 402 });
      }
    }

    const { mimeType, base64Data, buffer } = await resolveImageToBuffer(originalImage);

    // Модели Stable Diffusion лучше всего понимают чёткие теги и английские описания интерьера
    const stagingPrompt =
      userPrompt && userPrompt.trim().length > 0
        ? `${userPrompt}, photorealistic interior design, architectural photography, high resolution, natural daylight, 8k`
        : `Interior design of a ${designStyle || "modern"} ${roomType || "living room"}, tasteful luxury furniture, cozy rug, warm lighting, photorealistic real estate photography, architectural digest style, 8k`;

    let stagedImage = "";
    let requestId = `cf_${Date.now()}`;

    try {
      if (isUsingCustomKey) {
        requestId = `gemini_${Date.now()}`;
        stagedImage = await generateWithGemini(customApiKey, stagingPrompt, mimeType, base64Data);
      } else {
        const accountId = (process.env.CLOUDFLARE_ACCOUNT_ID || "").trim();
        const apiToken = (process.env.CLOUDFLARE_API_TOKEN || "").trim();
        if (!accountId || !apiToken) {
          throw new Error("CLOUDFLARE_ACCOUNT_ID or CLOUDFLARE_API_TOKEN is missing in Vercel");
        }
        stagedImage = await generateWithCloudflare(accountId, apiToken, stagingPrompt, buffer);
      }
    } catch (aiError) {
      console.error("[AI_GENERATION_ERROR]", aiError.message);
      return new NextResponse(aiError.message, { status: 502 });
    }

    if (!isUsingCustomKey && cost > 0) {
      await UserService.deductCredits(session.user.id, cost);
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
