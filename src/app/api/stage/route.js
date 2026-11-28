import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "../../../lib/auth";
import { prisma } from "../../../lib/prisma";
import { UserService } from "../../../lib/services/user";
import config from "../../../lib/config";

const FALLBACK_STAGED_IMAGES = {
  "living-room": "https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?q=80&w=800",
  "bedroom":     "https://images.unsplash.com/photo-1616594039964-ae9021a400a0?q=80&w=800",
  "kitchen":     "https://images.unsplash.com/photo-1556911220-e15b29be8c8f?q=80&w=800",
  "office":      "https://images.unsplash.com/photo-1524758631624-e2822e304c36?q=80&w=800",
  "dining-room": "https://images.unsplash.com/photo-1617806118233-18e1db207f62?q=80&w=800",
  "bathroom":    "https://images.unsplash.com/photo-1600566753190-17f0baa2a6c3?q=80&w=800",
};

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
    const customApiKey = headerApiKey || body.customApiKey || session.user.customApiKey || null;
    const isUsingCustomKey = Boolean(customApiKey && customApiKey.trim().length > 0);

    // Cost logic: 6 credits (0 if custom API key active)
    const cost = isUsingCustomKey ? 0 : (config.ai.generationCost || 6);

    if (!isUsingCustomKey && cost > 0) {
      try {
        await UserService.deductCredits(session.user.id, cost);
      } catch (err) {
        return new NextResponse("Insufficient credits", { status: 402 });
      }
    }

    // Используем кастомный ключ пользователя или GEMINI_API_KEY из Vercel
    const geminiApiKey = isUsingCustomKey
      ? customApiKey.trim()
      : (process.env.GEMINI_API_KEY || config.ai.apiKey);

    let stagedImage = FALLBACK_STAGED_IMAGES[roomType] || FALLBACK_STAGED_IMAGES["living-room"];
    let requestId = `gemini_${Date.now()}`;

    if (geminiApiKey && !geminiApiKey.includes("your_") && geminiApiKey.trim() !== "") {
      try {
        const { mimeType, base64Data } = await resolveImageToBase64(originalImage);

        const stagingPrompt =
          userPrompt && userPrompt.trim().length > 0
            ? `${userPrompt}. Keep the exact room architecture, walls, windows, ceiling, flooring, and camera perspective unchanged. Photorealistic interior design photography, natural lighting, high resolution.`
            : `Virtually stage this empty ${roomType || "room"} in a ${designStyle || "modern"} interior design style. Keep the exact room structure, walls, windows, doors, ceiling, and flooring completely intact. Add realistic, tasteful furniture, rugs, lighting, and decor appropriate for a ${roomType || "living room"}. Photorealistic real estate photography.`;

        const geminiRes = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash-exp-image-generation:generateContent?key=${encodeURIComponent(geminiApiKey)}`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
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

        if (geminiRes.ok) {
          const geminiJson = await geminiRes.json();
          const parts = geminiJson?.candidates?.[0]?.content?.parts || [];
          const imagePart = parts.find((p) => p.inlineData && p.inlineData.data);

          if (imagePart) {
            const outMime = imagePart.inlineData.mimeType || "image/png";
            stagedImage = `data:${outMime};base64,${imagePart.inlineData.data}`;
          } else {
            console.warn("Gemini response did not contain image data:", JSON.stringify(geminiJson));
          }
        } else {
          const errText = await geminiRes.text();
          console.error("Gemini API error:", geminiRes.status, errText);
        }
      } catch (err) {
        console.warn("Gemini staging failed, falling back to mock:", err.message);
      }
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
    return new NextResponse("Internal Error", { status: 500 });
  }
}
