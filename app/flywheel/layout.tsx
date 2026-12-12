import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "ROSClaw 1.5 Preview | Physical AI Data and Self-Evolution",
  description: "Trace an action from execution receipt to scoped memory, inspect a reviewed simulation lesson and compare the lightweight Python Core.",
  alternates: { canonical: "/flywheel", languages: { en: "/flywheel", "zh-CN": "/zh/flywheel" } },
};

export default function FlywheelLayout({ children }: { children: React.ReactNode }) {
  return children;
}
