"use client";

import Link from "next/link";
import { signIn, useSession } from "next-auth/react";
import { useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { FaGoogle, FaCheckCircle } from "react-icons/fa";

function LoginContent() {
  const { status } = useSession();
  const router = useRouter();
  const searchParams = useSearchParams();
  const next = searchParams.get("callbackUrl") || searchParams.get("next") || "/";

  useEffect(() => {
    if (status === "authenticated") {
      router.push(next);
    }
  }, [status, router, next]);

  return (
    <div className="min-h-[calc(100dvh-140px)] flex items-center justify-center bg-bg-page px-6 py-12 text-primary-text select-none">
      <div className="relative bg-bg-card border border-divider w-full max-w-md rounded-2xl p-8 space-y-6 shadow-2xl animate-scale-up">
        {/* Brand Logo & Heading */}
        <div className="flex flex-col items-center text-center space-y-3">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-primary to-indigo-600 text-white shadow-lg shadow-primary/30">
            <svg
              className="w-7 h-7"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M3 10.5L12 3l9 7.5" />
              <path d="M5 9.5V19a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9.5" />
              <path
                d="M12 11.5l.8 1.9 1.9.8-1.9.8-.8 1.9-.8-1.9-1.9-.8 1.9-.8.8-1.9z"
                fill="currentColor"
                stroke="none"
              />
            </svg>
          </div>

          <div className="space-y-1.5">
            <h1 className="text-2xl font-black tracking-tight">
              Sign in to StageFast<span className="text-primary">.co</span>
            </h1>
            <p className="text-xs font-medium text-secondary-text leading-relaxed px-2">
              Stage vacant properties or declutter rooms in seconds with photorealistic AI.
            </p>
          </div>
        </div>

        {/* Google Sign-In CTA */}
        <div className="space-y-3 pt-1">
          <button
            type="button"
            onClick={() => signIn("google", { callbackUrl: next })}
            className="w-full py-3.5 px-4 bg-white hover:bg-slate-50 text-neutral-900 border border-slate-200 rounded-xl text-xs font-bold flex items-center justify-center gap-3 transition-all shadow-md hover:shadow-lg active:scale-[0.98] cursor-pointer"
          >
            <FaGoogle className="text-sm text-red-500" />
            <span>Continue with Google</span>
          </button>

          <div className="flex items-center justify-center gap-1.5 text-[11px] font-semibold text-emerald-500">
            <FaCheckCircle className="text-xs shrink-0" />
            <span>New accounts include 10 free staging credits</span>
          </div>
        </div>

        {/* Legal Notice */}
        <div className="border-t border-divider/50 pt-4 text-center text-[11px] leading-relaxed text-secondary-text">
          By continuing, you agree to our{" "}
          <Link href="/terms" className="text-primary hover:underline font-semibold">
            Terms of Service
          </Link>{" "}
          and{" "}
          <Link href="/privacy" className="text-primary hover:underline font-semibold">
            Privacy Policy
          </Link>
          .
        </div>
      </div>
    </div>
  );
}

export default function Login() {
  return (
    <Suspense
      fallback={
        <div className="min-h-dvh flex items-center justify-center bg-bg-page text-primary-text">
          <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
        </div>
      }
    >
      <LoginContent />
    </Suspense>
  );
}
