import { Inter, Outfit } from "next/font/google";
import "./globals.css";
import { Providers } from "./providers";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import config from "@/lib/config";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

const outfit = Outfit({
  variable: "--font-outfit",
  subsets: ["latin"],
});

export const metadata = {
  title: "StageFast.co - AI Virtual Home Staging SaaS",
  description: "Upload room photos, select room types and styles, and virtually stage vacant spaces instantly with photorealistic AI designs.",
};

export default function RootLayout({ children }) {
  const theme = config?.theme || "slate-indigo";

  return (
    <html lang="en" className={`${inter.variable} ${outfit.variable} min-h-full w-full`} data-theme={theme}>
      <body className="min-h-screen w-full flex flex-col antialiased bg-bg-page text-primary-text font-sans overflow-x-hidden">
        <Providers>
          <Navbar />
          <div className="flex-1 flex flex-col min-h-0">
            {children}
          </div>
          <Footer />
        </Providers>
      </body>
    </html>
  );
}
