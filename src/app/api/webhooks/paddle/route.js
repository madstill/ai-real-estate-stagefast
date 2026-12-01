import { NextResponse } from "next/server";
import crypto from "crypto";
import { Pool } from "pg";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";

export const dynamic = "force-dynamic";

const globalForPrisma = globalThis;

function getPrisma() {
  if (!globalForPrisma.prismaPaddle) {
    const pool = new Pool({ connectionString: process.env.DATABASE_URL });
    const adapter = new PrismaPg(pool);
    globalForPrisma.prismaPaddle = new PrismaClient({ adapter });
  }
  return globalForPrisma.prismaPaddle;
}

const PRICE_TO_CREDITS = {
  pri_01m8r9mbrrm8vy60z6j5ne0v3m: 100,  // Basic Pack ($9)
  pri_01m8r9mwrbzvmjsv9rm2a9byz9: 250,  // Standard Pack ($19)
  pri_01m8r9n7pe6yax66scceg39z14: 600,  // Professional Pack ($39)
  pri_01m8r9np68x4h0qz2pbmbwj679: 2000, // Business Pack ($99)
};

function verifyPaddleSignature(rawBody, signatureHeader, secretKey) {
  if (!signatureHeader || !secretKey) return false;

  const parts = signatureHeader.split(";").reduce((acc, part) => {
    const [key, value] = part.split("=");
    if (key && value) acc[key.trim()] = value.trim();
    return acc;
  }, {});

  const ts = parts.ts;
  const h1 = parts.h1;
  if (!ts || !h1) return false;

  const timestampSec = parseInt(ts, 10);
  const nowSec = Math.floor(Date.now() / 1000);
  if (Math.abs(nowSec - timestampSec) > 300) return false;

  const signedPayload = `${ts}:${rawBody}`;
  const expectedSignature = crypto
    .createHmac("sha256", secretKey)
    .update(signedPayload)
    .digest("hex");

  try {
    return crypto.timingSafeEqual(
      Buffer.from(h1, "hex"),
      Buffer.from(expectedSignature, "hex")
    );
  } catch {
    return false;
  }
}

export async function POST(req) {
  try {
    const prisma = getPrisma();
    const rawBody = await req.text();
    const signatureHeader = req.headers.get("paddle-signature");
    const secretKey = process.env.PADDLE_WEBHOOK_SECRET;

    if (!verifyPaddleSignature(rawBody, signatureHeader, secretKey)) {
      console.error("Invalid Paddle webhook signature");
      return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
    }

    const event = JSON.parse(rawBody);

    if (event.event_type !== "transaction.completed") {
      return NextResponse.json({ received: true }, { status: 200 });
    }

    const tx = event.data;
    const paddleTransactionId = tx.id;

    const existingTx = await prisma.paymentTransaction.findUnique({
      where: { paddleTransactionId }
    });

    if (existingTx) {
      return NextResponse.json({ received: true, duplicate: true }, { status: 200 });
    }

    const lineItem = tx.items?.[0];
    const priceId = lineItem?.price?.id;
    const quantity = lineItem?.quantity || 1;
    const creditsPerUnit = PRICE_TO_CREDITS[priceId];

    if (!creditsPerUnit) {
      console.error("Unknown Paddle priceId:", priceId);
      return NextResponse.json({ error: "Unknown priceId" }, { status: 400 });
    }

    const totalCreditsToAdd = creditsPerUnit * quantity;

    const userId = tx.custom_data?.userId;
    const userEmail = tx.custom_data?.userEmail;

    let user = null;
    if (userId) {
      user = await prisma.user.findUnique({ where: { id: userId } });
    }
    if (!user && userEmail) {
      user = await prisma.user.findUnique({ where: { email: userEmail } });
    }

    if (!user) {
      console.error("User not found for Paddle transaction:", paddleTransactionId, tx.custom_data);
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    await prisma.$transaction([
      prisma.paymentTransaction.create({
        data: {
          paddleTransactionId,
          priceId,
          creditsAdded: totalCreditsToAdd,
          amount: tx.details?.totals?.total || null,
          currency: tx.currency_code || "USD",
          status: "completed",
          userId: user.id
        }
      }),
      prisma.user.update({
        where: { id: user.id },
        data: {
          credits: {
            increment: totalCreditsToAdd
          }
        }
      })
    ]);

    return NextResponse.json({ received: true, creditsAdded: totalCreditsToAdd }, { status: 200 });
  } catch (error) {
    console.error("Paddle webhook processing error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
