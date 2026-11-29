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

async function translatePromptToEnglish(accountId, apiToken, text) {
  if (!text || !text.trim()) return "";
  // Проверяем, есть ли не-ASCII символы (кириллица и др.)
  const hasNonLatin = Array.from(text).some((ch) => ch.charCodeAt(0) > 127);
  if (!hasNonLatin) return text.trim();

  try {
    const res = await fetch(
      `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/@cf/meta/llama-3.1-8b-instruct`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messages: [
            {
              role: "system",
              content:
                "Translate the user's interior design / virtual staging prompt into clear, concise English. Return ONLY the English translation without quotes, explanations, or extra text.",
            },
            {
              role: "user",
              content: text.trim(),
            },
          ],
          max_tokens: 150,
        }),
      }
    );

    if (res.ok) {
      const json = await res.json();
      const translated = json?.result?.response;
      if (translated && translated.trim().length > 2) {
        return translated.trim();
      }
    }
  } catch (e) {
    console.warn("Prompt translation skipped:", e.message);
  }

  return text.trim();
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
  const imageBytes = Array.from(new Uint8Array(imageBuffer));

  // 1. Анализируем исходное фото комнаты через бесплатную vision-модель Cloudflare
  let roomDescription = "an empty room with natural light, clean walls, and hardwood flooring";
  try {
    const visionRes = await fetch(
      `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/@cf/meta/llama-3.2-11b-vision-instruct`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messages: [
            {
              role: "user",
              content:
                "Describe the exact architecture of this room in 2 short sentences: wall color, window positions, floor material, ceiling, and camera angle. Do not mention furniture.",
            },
          ],
          image: imageBytes,
          max_tokens: 120,
        }),
      }
    );

    if (visionRes.ok) {
      const visionJson = await visionRes.json();
      const desc = visionJson?.result?.response;
      if (desc && desc.trim().length > 10) {
        roomDescription = desc.trim();
      }
    }
  } catch (e) {
    console.warn("Vision analysis skipped, using fallback room description");
  }

  // 2. Генерируем обставленную комнату через бесплатную модель FLUX.1-schnell
  const fullPrompt = `${stagingPrompt}. Room architecture: ${roomDescription}`;

  const res = await fetch(
    `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/@cf/black-forest-labs/flux-1-schnell`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        prompt: fullPrompt,
        steps: 6,
      }),
