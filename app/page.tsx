import type { Metadata } from "next";
import { HeroSection } from "@/components/hero-section";
import { ProductHomeSections } from "@/components/product-home-sections";
import { Footer } from "@/components/footer";

const title = "ROSClaw | Physical AI Infrastructure";
const description = "Open-source infrastructure for Physical AI. Explore a lightweight runtime, traceable robot data and self-evolution through evaluated simulation lessons.";

export const metadata: Metadata = {
  title, description,
  alternates: { canonical: "/", languages: { en: "/", "zh-CN": "/zh" } },
  openGraph: { title, description, locale: "en_US" },
  twitter: { title, description, card: "summary_large_image" },
};

export default function Home() {
  return (
    <div lang="en">
      <main className="rc-main">
        <HeroSection locale="en" />
        <ProductHomeSections locale="en" />
      </main>
      <Footer locale="en" showWeChat />
    </div>
  );
}
