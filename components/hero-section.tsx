import Link from "next/link";
import { ArrowRight, ArrowUpRight, Boxes } from "lucide-react";
import { preview, previewPath } from "@/content/preview";

export function HeroSection({ locale = "en" }: { locale?: "en" | "zh" }) {
  const zh = locale === "zh";
  return (
    <section className="rc-hero">
      <div className="rc-width">
        <div className="rc-intro">
          <Link className="rc-preview" href={previewPath(zh)}>
            <span className="rc-signal" aria-hidden="true" />
            ROSClaw v{preview.version}
            <span>{zh ? "预览版" : "Preview"}</span><ArrowUpRight size={15} />
          </Link>
          <h1>{zh ? "物理 AI" : "Physical AI"}<br />{zh ? "基础设施" : "Infrastructure"}<span>.</span></h1>
          <p>{zh
            ? "ROSClaw 连接智能体与机器人，让每次行动都有据可查，让经过验证的经验成为下一次行动的参考。"
            : "Connect AI agents to robots, record what actually happened, and turn verified experience into reusable skills."}</p>
          <div className="rc-ctas">
            <Link className="rc-button" href="/start">{zh ? "开始使用" : "Get started"} <ArrowRight size={18} /></Link>
            <Link className="rc-button rc-outline" href="/hub"><Boxes size={18} /> {zh ? "探索资源中心" : "Explore Hub"}</Link>
          </div>
        </div>
        <picture className="rc-arm" aria-hidden="true">
          <source media="(max-width: 820px)" srcSet="/brand/robot-arm-small.webp" />
          <img src="/brand/robot-arm.webp" alt="" width={1536} height={1024} fetchPriority="high" />
        </picture>
      </div>
    </section>
  );
}
