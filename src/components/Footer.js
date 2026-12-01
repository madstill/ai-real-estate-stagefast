"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export default function Footer() {
  const pathname = usePathname();
  const currentYear = new Date().getFullYear();

  if (pathname?.startsWith("/admin")) {
    return null;
  }

  return (
    <footer className="relative z-10 shrink-0 w-full border-t border-slate-200 bg-white py-4 text-center text-xs text-slate-500 mt-auto">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div>
          &copy; {currentYear} StageFast.co. All rights reserved.
        </div>
        <div className="flex flex-wrap items-center justify-center gap-4">
          <Link href="/pricing" className="hover:text-slate-900 transition-colors">
            Pricing
          </Link>
          <span className="opacity-30">•</span>
          <Link href="/terms" className="hover:text-slate-900 transition-colors">
            Terms of Service
          </Link>
          <span className="opacity-30">•</span>
          <Link href="/privacy" className="hover:text-slate-900 transition-colors">
            Privacy Policy
          </Link>
          <span className="opacity-30">•</span>
          <Link href="/refunds" className="hover:text-slate-900 transition-colors">
            Refund Policy
          </Link>
        </div>
      </div>
    </footer>
  );
}
