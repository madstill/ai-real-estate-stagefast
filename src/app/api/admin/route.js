import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { Pool } from "pg";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";

export const dynamic = "force-dynamic";

const ADMIN_EMAILS = ["madstillquad@gmail.com"];

const globalForPrisma = globalThis;

function getPrisma() {
  if (!globalForPrisma.prismaAdmin) {
    const pool = new Pool({ connectionString: process.env.DATABASE_URL });
    const adapter = new PrismaPg(pool);
    globalForPrisma.prismaAdmin = new PrismaClient({ adapter });
  }
  return globalForPrisma.prismaAdmin;
}

async function authorizeAdmin() {
  const session = await getServerSession();
  const email = session?.user?.email?.toLowerCase();
  if (!email || !ADMIN_EMAILS.includes(email)) {
    return null;
  }
  return session.user;
}

function getDateFilter(range) {
  const now = Date.now();
  if (range === "24h") return new Date(now - 24 * 60 * 60 * 1000);
  if (range === "7d") return new Date(now - 7 * 24 * 60 * 60 * 1000);
  if (range === "30d") return new Date(now - 30 * 24 * 60 * 60 * 1000);
  return null;
}

function countryToFlag(countryCode) {
  if (!countryCode || typeof countryCode !== "string") return "🌐";
  const code = countryCode.trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(code)) return "🌐";
  return String.fromCodePoint(
    ...[...code].map((char) => 127397 + char.charCodeAt(0))
  );
}

function isServiceOrLegalOnlyPath(path = "") {
  return (
    path === "/sitemap.xml" ||
    path === "/robots.txt" ||
    path.startsWith("/yandex_") ||
    path.startsWith("/google")
  );
}

export async function GET(req) {
  try {
    const admin = await authorizeAdmin();
    if (!admin) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const range = searchParams.get("range") || "24h";
    const since = getDateFilter(range);
    const visitWhere = since ? { createdAt: { gte: since } } : {};

    const prisma = getPrisma();

    // 1. Візити за обраний період
    const visits = await prisma.pageVisit.findMany({
      where: visitWhere,
      orderBy: { createdAt: "desc" },
      take: 2000,
    });

    // Збираємо профіль поведінки кожного visitorId для точного відсіювання ботів
    const visitorProfiles = {};
    for (const v of visits) {
      const vid = v.visitorId || `ip_${v.ip}`;
      if (!visitorProfiles[vid]) {
        visitorProfiles[vid] = {
          views: 0,
          hasAuth: false,
          visitedHome: false,
          hitServiceFile: false,
          device: v.device,
          browser: v.browser,
          os: v.os,
          country: v.country,
          city: v.city,
        };
      }
      const p = visitorProfiles[vid];
      p.views += 1;
      if (v.userEmail) p.hasAuth = true;
      if (v.path === "/") p.visitedHome = true;
      if (isServiceOrLegalOnlyPath(v.path)) p.hitServiceFile = true;
      if (v.device === "Bot") p.device = "Bot";
    }

    const isVisitorBot = (vid) => {
      const p = visitorProfiles[vid];
      if (!p) return false;
      if (p.hasAuth) return false; // Авторизований користувач — точно людина
      if (p.device === "Bot" || p.browser === "Other" || p.os === "Other") return true;
      if (p.hitServiceFile) return true;
      // Дата-центрові сканери: Linux без міста, або анонімні боти з 1-2 кліками по юридичних сторінках без входу на /
      if (p.os === "Linux" && !p.city) return true;
      if (!p.visitedHome && p.views <= 2 && !p.city) return true;
      return false;
    };

    const totalPageviews = visits.length;
    const allUniqueIds = Object.keys(visitorProfiles);
    const uniqueVisitors = allUniqueIds.length;
    const uniqueBots = allUniqueIds.filter((vid) => isVisitorBot(vid)).length;
    const uniqueHumans = Math.max(0, uniqueVisitors - uniqueBots);

    const botPageviews = visits.filter((v) =>
      isVisitorBot(v.visitorId || `ip_${v.ip}`)
    ).length;
    const humanPageviews = Math.max(0, totalPageviews - botPageviews);

    // Групування з окремим підрахунком унікальних (люди / боти) та переглядів
    const countMetricsBy = (arr, getter) => {
      const map = {};
      for (const item of arr) {
        const key = getter(item) || "Direct / Unknown";
        const vid = item.visitorId || `ip_${item.ip}`;
        if (!map[key]) {
          map[key] = { views: 0, visitors: new Set(), humanVisitors: new Set(), botVisitors: new Set() };
        }
        map[key].views += 1;
        map[key].visitors.add(vid);
        if (isVisitorBot(vid)) {
          map[key].botVisitors.add(vid);
        } else {
          map[key].humanVisitors.add(vid);
        }
      }
      return Object.entries(map)
        .map(([name, data]) => ({
          name,
          unique: data.visitors.size,
          humans: data.humanVisitors.size,
          bots: data.botVisitors.size,
          views: data.views,
          count: data.views,
        }))
        .sort((a, b) => b.humans - a.humans || b.unique - a.unique || b.views - a.views);
    };

    const topCountries = countMetricsBy(visits, (v) => v.country)
      .slice(0, 15)
      .map((item) => ({
        ...item,
        flag: countryToFlag(item.name),
      }));

    const topDevices = countMetricsBy(visits, (v) => {
      const vid = v.visitorId || `ip_${v.ip}`;
      return isVisitorBot(vid) ? "Bot / Crawler" : v.device;
    });
    const topBrowsers = countMetricsBy(visits, (v) => v.browser);
    const topPages = countMetricsBy(visits, (v) => v.path).slice(0, 10);
    const topSources = countMetricsBy(visits, (v) => {
      if (v.utmSource) return `UTM: ${v.utmSource}`;
      if (!v.referrer) return "Direct / Bookmark";
      try {
        const url = new URL(v.referrer);
        if (url.hostname.includes("stagefast.co")) return "Internal Navigation";
        return url.hostname.replace(/^www\./, "");
      } catch {
        return v.referrer.slice(0, 40);
      }
    }).slice(0, 10);

    // 2. Користувачі (CRM)
    const users = await prisma.user.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        _count: {
          select: {
            stagedRooms: true,
            paymentTransactions: true,
          },
        },
        paymentTransactions: {
          select: {
            amount: true,
            creditsAdded: true,
          },
        },
      },
    });

    const formattedUsers = users.map((u) => {
      const totalSpentCents = u.paymentTransactions.reduce((sum, tx) => {
        const num = parseInt(tx.amount || "0", 10);
        return sum + (isNaN(num) ? 0 : num);
      }, 0);

      return {
        id: u.id,
        name: u.name,
        email: u.email,
        image: u.image,
        credits: u.credits,
        createdAt: u.createdAt,
        roomsCount: u._count.stagedRooms,
        ordersCount: u._count.paymentTransactions,
        totalSpentUsd: (totalSpentCents / 100).toFixed(2),
      };
    });

    // 3. Транзакції Paddle
    const transactions = await prisma.paymentTransaction.findMany({
      orderBy: { createdAt: "desc" },
      take: 100,
      include: {
        user: {
          select: { email: true, name: true },
        },
      },
    });

    const totalRevenueCents = transactions.reduce((sum, tx) => {
      const num = parseInt(tx.amount || "0", 10);
      return sum + (isNaN(num) ? 0 : num);
    }, 0);

    // 4. Генерації кімнат
    const [totalRoomsCount, completedRoomsCount, failedRoomsCount, recentRooms] =
      await Promise.all([
        prisma.stagedRoom.count(),
        prisma.stagedRoom.count({ where: { status: "completed" } }),
        prisma.stagedRoom.count({ where: { status: "failed" } }),
        prisma.stagedRoom.findMany({
          orderBy: { createTime: "desc" },
          take: 24,
          include: {
            user: {
              select: { email: true, name: true },
            },
          },
        }),
      ]);

    return NextResponse.json({
      stats: {
        uniqueVisitors,
        uniqueHumans,
        uniqueBots,
        totalPageviews,
        humanPageviews,
        botPageviews,
        totalUsers: users.length,
        payingUsers: formattedUsers.filter((u) => u.ordersCount > 0).length,
        totalRevenueUsd: (totalRevenueCents / 100).toFixed(2),
        totalTransactions: transactions.length,
        totalRoomsCount,
        completedRoomsCount,
        failedRoomsCount,
      },
      breakdowns: {
        topCountries,
        topSources,
        topDevices,
        topBrowsers,
        topPages,
      },
      users: formattedUsers,
      transactions: transactions.map((tx) => ({
        id: tx.id,
        paddleTransactionId: tx.paddleTransactionId,
        priceId: tx.priceId,
        creditsAdded: tx.creditsAdded,
        amountUsd: tx.amount ? (parseInt(tx.amount, 10) / 100).toFixed(2) : "0.00",
        currency: tx.currency,
        status: tx.status,
        createdAt: tx.createdAt,
        userEmail: tx.user?.email || "Unknown",
      })),
      recentRooms: recentRooms.map((r) => ({
        id: r.id,
        roomType: r.roomType,
        designStyle: r.designStyle,
        originalImage: r.originalImage,
        stagedImage: r.stagedImage,
        status: r.status,
        createTime: r.createTime,
        userEmail: r.user?.email || "Unknown",
      })),
      recentVisits: visits.slice(0, 150).map((v) => {
        const vid = v.visitorId || `ip_${v.ip}`;
        const bot = isVisitorBot(vid);
        return {
          id: v.id,
          visitorId: v.visitorId,
          visitorTotalViews: visitorProfiles[vid]?.views || 1,
          isBot: bot,
          path: v.path,
          referrer: v.referrer,
          utmSource: v.utmSource,
          ip: v.ip,
          country: v.country,
          countryFlag: countryToFlag(v.country),
          city: v.city,
          device: v.device,
          browser: v.browser,
          os: v.os,
          userEmail: v.userEmail,
          createdAt: v.createdAt,
        };
      }),
    });
  } catch (error) {
    console.error("Admin GET error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

// Управління балансом користувачів
export async function POST(req) {
  try {
    const admin = await authorizeAdmin();
    if (!admin) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await req.json();
    const { action, userId, delta, exactCredits } = body;

    if (action === "adjust_credits" && userId) {
      const prisma = getPrisma();

      if (typeof exactCredits === "number" && !isNaN(exactCredits)) {
        const updated = await prisma.user.update({
          where: { id: userId },
          data: { credits: Math.max(0, Math.round(exactCredits)) },
        });
        return NextResponse.json({ ok: true, credits: updated.credits });
      }

      if (typeof delta === "number" && !isNaN(delta)) {
        const current = await prisma.user.findUnique({ where: { id: userId } });
        if (!current) {
          return NextResponse.json({ error: "User not found" }, { status: 404 });
        }
        const nextCredits = Math.max(0, current.credits + Math.round(delta));
        const updated = await prisma.user.update({
          where: { id: userId },
          data: { credits: nextCredits },
        });
        return NextResponse.json({ ok: true, credits: updated.credits });
      }
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch (error) {
    console.error("Admin POST error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
