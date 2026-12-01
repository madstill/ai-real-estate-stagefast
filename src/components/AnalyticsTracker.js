"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { useSession } from "next-auth/react";

function getOrCreateVisitorId() {
  if (typeof window === "undefined") return "server";
  try {
    let id = localStorage.getItem("sf_vid");
    if (!id) {
      id =
        typeof crypto !== "undefined" && crypto.randomUUID
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`;
      localStorage.setItem("sf_vid", id);
    }
    return id;
  } catch {
    return "anon";
  }
}

export default function AnalyticsTracker() {
  const pathname = usePathname();
  const { data: session } = useSession();
  const lastTrackedPath = useRef("");

  useEffect(() => {
    if (!pathname || pathname.startsWith("/admin")) return;
    if (lastTrackedPath.current === pathname) return;
    lastTrackedPath.current = pathname;

    const visitorId = getOrCreateVisitorId();
    const params = new URLSearchParams(window.location.search);
    const utmSource =
      params.get("utm_source") ||
      params.get("ref") ||
      params.get("via") ||
      null;

    const referrer = document.referrer || null;

    fetch("/api/track", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        visitorId,
        path: pathname,
        referrer,
        utmSource,
        userEmail: session?.user?.email || null,
      }),
      keepalive: true,
    }).catch(() => {});
  }, [pathname, session?.user?.email]);

  return null;
}
