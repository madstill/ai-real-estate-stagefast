import { Inter, Outfit } from "next/font/google";
import "./globals.css";
import { Providers } from "./providers";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import AnalyticsTracker from "../components/AnalyticsTracker";
import config from "@/lib/config";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

const outfit = Outfit({
  variable: "--font-outfit",
  subsets: ["latin"],
});

const svgFavicon = `data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="8" fill="#4f46e5"/><path d="M6 14.5L16 6l10 8.5" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" fill="none"/><path d="M8.5 13.5V24a1.5 1.5 0 0 0 1.5 1.5h12a1.5 1.5 0 0 0 1.5-1.5V13.5" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" fill="none"/><path d="M16 15.5l1 2.3 2.3 1-2.3 1-1 2.3-1-2.3-2.3-1 2.3-1 1-2.3z" fill="#fff"/></svg>`
)}`;

export const metadata = {
  metadataBase: new URL("https://stagefast.co"),
  title: {
    default: "StageFast.co — AI Virtual Home Staging for Real Estate",
    template: "%s | StageFast.co",
  },
  description:
    "Transform vacant or outdated rooms into photorealistic, MLS-ready staged listings in seconds. Upload a room photo, pick a style, and download high-resolution renders.",
  keywords: [
    "virtual staging",
    "AI virtual staging",
    "real estate photo staging",
    "virtual home staging",
    "MLS staging",
    "StageFast",
  ],
  icons: {
    icon: svgFavicon,
    shortcut: svgFavicon,
    apple: svgFavicon,
  },
  openGraph: {
    title: "StageFast.co — AI Virtual Home Staging for Real Estate",
    description:
      "Furnish empty listings in seconds with photorealistic AI virtual staging. Built for real estate agents, photographers, and brokerages.",
    url: "https://stagefast.co",
    siteName: "StageFast.co",
    type: "website",
    locale: "en_US",
  },
  twitter: {
    card: "summary_large_image",
    title: "StageFast.co — AI Virtual Home Staging for Real Estate",
    description:
      "Furnish empty listings in seconds with photorealistic AI virtual staging.",
  },
};

export default function RootLayout({ children }) {
  const theme = config?.theme || "slate-indigo";

  return (
    <html
      lang="en"
      className={`${inter.variable} ${outfit.variable} !h-auto min-h-full w-full`}
      data-theme={theme}
    >
      <body className="!h-auto min-h-screen w-full flex flex-col antialiased bg-bg-page text-primary-text font-sans">
        <Providers>
          <AnalyticsTracker />
          <Navbar />
          <main className="flex-1 flex flex-col w-full overflow-x-clip">
            {children}
          </main>
          <Footer />
        </Providers>
      </body>
    </html>
  );
}
