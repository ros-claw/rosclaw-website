import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { CONTACT_EMAIL, GITHUB_URL } from "@/content/shared";
import { previewPath } from "@/content/preview";
import { WeChatQr } from "./wechat-qr";
import { Wordmark } from "./wordmark";

const institutions = [
  ["https://www.tongji.edu.cn/", "/brand/tongji.webp", "Tongji University", "同济大学"],
  ["https://srias.tongji.edu.cn/", "/上海自主智能无人系统科学中心logo.png", "Shanghai Research Institute for Intelligent Autonomous Systems (SRIAS)", "上海自主智能无人系统科学中心"],
];

export function Footer({ locale = "en", showWeChat = false }: { locale?: "en" | "zh"; showWeChat?: boolean }) {
  const zh = locale === "zh";
  const groups = [
    [zh ? "平台" : "Platform", [
      [previewPath(zh), "Inside v1.5", "1.5 预览"],
      ["/runtime", "Runtime", "运行时"], ["/robots", "Robots", "机器人"],
      ["/integrations", "Integrations", "集成"], ["/apps", "Apps", "应用"],
    ]],
    [zh ? "开发者" : "Developers", [
      ["/start", "Get started", "开始使用"], ["/docs", "Docs", "文档"], ["/hub", "Hub", "资源中心"],
      ["/hub/skills", "Skills", "技能"], ["/hub/mcps", "MCP servers", "MCP 服务"],
    ]],
    [zh ? "项目" : "Project", [
      ["/status", "Status", "版本状态"], ["/evidence", "Evidence", "验证记录"], ["/safety", "Safety", "执行安全"],
      ["/native-agent", "Native Agent (legacy)", "旧版 Native Agent"], [GITHUB_URL, "GitHub ↗", "GitHub ↗"],
    ]],
  ] as const;
  return (
    <footer className="rc-footer">
      <div className="rc-width">
        <div className="rc-foot-links">
          <div><Wordmark zh={zh} />
            <p>{zh ? "开源物理 AI 基础设施" : "Open-source infrastructure for Physical AI."}</p>
            <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
          </div>
          {groups.map(([title, list]) => (
            <div key={title}>
              <h2>{title}</h2>
              {list.map(([href, en, cn]) => <Link key={href} href={href} prefetch={false}>{zh ? cn : en}</Link>)}
            </div>
          ))}
          {showWeChat && <WeChatQr locale={locale} />}
        </div>
        <div className="rc-institutions">
          <span>{zh ? "研发单位" : "Research & Development"}</span>
          {institutions.map(([href, logo, name, cn]) => <a href={href} key={name} target="_blank" rel="noopener noreferrer">
            <img alt="" src={logo} width={44} height={44} loading="lazy" />
            {zh ? cn : name}<ArrowUpRight size={14}/>
          </a>)}
        </div>
        <div className="rc-legal">
          <span>© {new Date().getFullYear()} ROSClaw</span>
          <Link href="/privacy/telemetry">{zh ? "遥测隐私" : "Telemetry privacy"}</Link>
          <a href={`${GITHUB_URL}/blob/main/LICENSE`}>MIT License</a>
        </div>
      </div>
    </footer>
  );
}
