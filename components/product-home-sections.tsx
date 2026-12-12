import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { previewPath } from "@/content/preview";
import { releaseManifest } from "@/content/release-manifest";
import { RuntimeFlow } from "./runtime-flow";
import { CatalogLinks } from "./catalog-links";
import { PlatformGlyph } from "./platform-glyph";

const layers = [
  ["data", "Data foundation", "数据底座",
    "Trace actions to their receipts and check original recordings.",
    "从动作回执追溯到原始记录，随时回查机器人经历了什么。"],
  ["evolution", "Self-evolution", "自进化",
    "Test lessons in simulation and review the evidence before reuse.",
    "用独立评估检验仿真经验，再交由人工审核，决定是否复用。"],
  ["core", "Lightweight core", "轻量核心",
    "Keep your agent. Add simulation and recording only when you need them.",
    "沿用自己的智能体，按需安装仿真、录制和看板模块。"],
] as const;

export function ProductHomeSections({ locale = "en" }: { locale?: "zh" | "en" }) {
  const zh = locale === "zh";
  return <>
    <section className="rc-pillars" aria-label={zh ? "1.5 预览版核心能力" : "Inside the 1.5 preview"} id="mission">
      <div className="rc-width">
        {layers.map(([id, title, cn, intro, desc]) => (
          <Link key={id} href={`${previewPath(zh)}#${id}`} className="rc-pillar">
            <PlatformGlyph layer={id} />
            <div><h2>{zh ? cn : title}</h2><p>{zh ? desc : intro}</p></div>
            <ArrowUpRight size={17} />
          </Link>
        ))}
      </div>
    </section>
    <RuntimeFlow zh={zh} />
    <section className="rc-section" id="simulation">
      <div className="rc-width rc-split">
        <div>
          <p className="rc-label">MuJoCo &nbsp;/&nbsp; {zh ? "仿真验证" : "Verified simulation"}</p>
          <h2>{zh ? "机械臂到位了吗？" : "Did the arm reach its target?"}</h2>
          <p className="rc-body">{zh
            ? "在 UR5e 桌面仿真中，智能体提出目标，ROSClaw 检查权限并执行。仿真器测量末端位置，系统据此判断任务是否完成。"
            : "An agent requests a tabletop reach. ROSClaw checks permission and runs the action in MuJoCo. The measured end position determines whether the task succeeded."}</p>
          <p className="rc-body">{zh
            ? "用 rosclaw explain latest 查看回执和验证依据。这个示例只验证仿真结果，无需连接真机。"
            : "Run rosclaw explain latest to inspect the receipt. You can reproduce this simulation without physical hardware."}</p>
          <div className="rc-ctas">
            <Link className="rc-text-link" href="/start?path=simulation">{zh ? "运行仿真" : "Run the demo"} <ArrowRight size={17}/></Link>
            <Link className="rc-sub-link" href="/evidence">{zh ? "查看验证记录" : "Inspect evidence"} <ArrowUpRight size={15}/></Link>
          </div>
        </div>
        <figure className="rc-demo" id="first-embodiment">
          <figcaption><span>UR5e &nbsp; / &nbsp; TABLETOP REACH</span><span>v{releaseManifest.stable.version} · ALPHA</span></figcaption>
          <img loading="lazy" src="/ur5e-reach-verified.webp" width="1600" height="900" alt={zh ? "UR5e 在 MuJoCo 中完成桌面伸手任务的仿真截图" : "UR5e tabletop reach in MuJoCo"} />
          <div><span>SIMULATION</span><strong>TASK_VERIFIED</strong></div>
        </figure>
      </div>
    </section>
    <section className="rc-section rc-muted-section" id="hub">
      <div className="rc-width">
        <p className="rc-label">ROSClaw Hub</p>
        <div className="rc-line"><h2>{zh ? "为你的智能体选择技能和接口" : "Skills and tools for your agent."}</h2>
          <Link className="rc-text-link" href="/hub">{zh ? "浏览资源中心" : "Explore Hub"} <ArrowRight size={17} /></Link>
        </div>
        <CatalogLinks zh={zh} />
      </div>
    </section>
  </>;
}
