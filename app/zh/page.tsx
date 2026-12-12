import type { Metadata } from "next";
import { HeroSection } from "@/components/hero-section";
import { ProductHomeSections } from "@/components/product-home-sections";
import { Footer } from "@/components/footer";

const title = "ROSClaw | 物理 AI 基础设施";
const description = "连接智能体和机器人的开源基础设施。了解 ROSClaw 的轻量核心、物理数据底座，以及如何通过验证和审核复用经验。";

export const metadata: Metadata = {
  title, description,
  alternates: { canonical: "/zh", languages: { en: "/", "zh-CN": "/zh" } },
  openGraph: { title, description, locale: "zh_CN" },
  twitter: { title, description, card: "summary_large_image" },
};

export default function ChineseHome() {
  return (
    <div lang="zh-CN">
      <main className="rc-main">
        <HeroSection locale="zh" />
        <ProductHomeSections locale="zh" />
      </main>
      <Footer locale="zh" showWeChat />
    </div>
  );
}
