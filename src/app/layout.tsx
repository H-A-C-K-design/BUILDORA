import type { Metadata } from "next";
import {
  Michroma,
  Barlow_Condensed,
  Plus_Jakarta_Sans,
  JetBrains_Mono,
} from "next/font/google";
import "./globals.css";
import FirebaseAnalyticsInit from "@/components/FirebaseAnalyticsInit";

const michroma = Michroma({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-wordmark",
  display: "swap",
});

const barlowCondensed = Barlow_Condensed({
  weight: ["500", "600", "700"],
  subsets: ["latin"],
  variable: "--font-display",
  display: "swap",
});

const plusJakarta = Plus_Jakarta_Sans({
  weight: ["400", "500", "600", "700"],
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  weight: ["400", "500", "600"],
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "BUILDORA AI — Autonomous Full-Stack Application Studio",
  description:
    "Crafting intelligent full-stack web applications beyond ordinary. AI website builder, live sandboxed preview, Monaco code workspace, PostgreSQL management, and automated security auditing.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${michroma.variable} ${barlowCondensed.variable} ${plusJakarta.variable} ${jetbrainsMono.variable}`}
    >
      <body className="bg-[#EFECE6] text-[#141414] antialiased selection:bg-[#6F0D10] selection:text-[#EFECE6]">
        <FirebaseAnalyticsInit />
        {children}
      </body>
    </html>
  );
}
