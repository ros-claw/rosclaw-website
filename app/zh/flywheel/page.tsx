import type { Metadata } from "next";
import { PlatformGuide } from "@/components/platform-guide";

export const metadata: Metadata = {
  title: "ROSClaw 1.5 预览 | 物理数据底座、自进化与轻量核心",
  description: "从动作回执到可追溯记忆，了解 ROSClaw 如何评估仿真经验，以及怎样按需安装轻量核心。",
  alternates: { canonical: "/zh/flywheel", languages: { en: "/flywheel", "zh-CN": "/zh/flywheel" } },
};

export default function Guide() {
  return <PlatformGuide zh />;
}
