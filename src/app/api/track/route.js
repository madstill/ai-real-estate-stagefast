import { NextResponse } from "next/server";
import { Pool } from "pg";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";

export const dynamic = "force-dynamic";

const globalForPrisma = globalThis;

function getPrisma() {
  if (!globalForPrisma.prismaTrack) {
    const pool = new Pool({ connectionString: process.env.DATABASE_URL });
    const adapter = new PrismaPg(pool);
    globalForPrisma.prismaTrack = new PrismaClient({ adapter });
  }
  return globalForPrisma.prismaTrack;
}

const BOT_UA_REGEX =
  /bot|crawler|spider|headless|lighthouse|vercel|pingdom|uptime|google|yandex|bing|slurp|duckduck|baidu|ahrefs|semrush|mj12|petal|bytespider|facebookexternalhit|telegram|whatsapp|discord|slack|python|curl|wget|go-http|axios|node-fetch|playwright|puppeteer|selenium|phantom|insomnia|postman/i;

function parseUserAgent(ua = "", path = "/") {
  const s = ua.toLowerCase();

  const isServicePath =
    path === "/sitemap.xml" ||
    path === "/robots.txt" ||
    path.startsWith("/yandex_") ||
    path.startsWith("/google");

  // Browser
  let browser = "Other";
  if (s.includes("edg/")) browser = "Edge";
  else if (s.includes("opr/") || s.includes("opera")) browser = "Opera";
  else if (s.includes("chrome/") && !s.includes("edg/")) browser = "Chrome";
  else if (s.includes("safari/") && !s.includes("chrome/")) browser = "Safari";
  else if (s.includes("firefox/")) browser = "Firefox";

  // OS
  let os = "Other";
  if (s.includes("windows")) os = "Windows";
  else if (s.includes("iphone") || s.includes("ipad") || s.includes("ipod")) os = "iOS";
  else if (s.includes("mac os") || s.includes("macintosh")) os = "macOS";
  else if (s.includes("android")) os = "Android";
  else if (s.includes("linux")) os = "Linux";

  // Device
  let device = "Desktop";
  if (BOT_UA_REGEX.test(ua) || isServicePath || browser === "Other" || os === "Other") {
    device = "Bot";
  } else if (/ipad|tablet|playbook|silk|(android(?!.*mobi))/i.test(ua)) {
    device = "Tablet";
  } else if (/mobile|iphone|ipod|android|blackberry|opera mini|iemobile/i.test(ua)) {
    device = "Mobile";
  }

  return { device, browser, os };
}

export async function POST(req) {
  try {
    const ua = req.headers.get("user-agent") || "";
    const body = await req.json();
    const path = String(body.path || "/").slice(0, 250);

    if (path.startsWith("/admin")) {
      return NextResponse.json({ ok: true, skipped: "admin" });
    }

    const visitorId = String(body.visitorId || "anonymous").slice(0, 100);
    const referrer = body.referrer ? String(body.referrer).slice(0, 500) : null;
    const utmSource = body.utmSource ? String(body.utmSource).slice(0, 120) : null;
    const userEmail = body.userEmail ? String(body.userEmail).slice(0, 150) : null;

    const forwardedFor = req.headers.get("x-forwarded-for") || "";
    const realIp = req.headers.get("x-real-ip") || "";
    const ip = (forwardedFor.split(",")[0] || realIp || "Unknown").trim();

    const country = req.headers.get("x-vercel-ip-country") || "Unknown";
    const rawCity = req.headers.get("x-vercel-ip-city");
    const city = rawCity ? decodeURIComponent(rawCity) : null;

    const { device, browser, os } = parseUserAgent(ua, path);

    const prisma = getPrisma();
    await prisma.pageVisit.create({
      data: {
        visitorId,
        path,
        referrer,
        utmSource,
        ip,
        country,
        city,
        device,
        browser,
        os,
        userEmail,
      },
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Track visit error:", err);
    return NextResponse.json({ ok: false }, { status: 200 });
  }
}
