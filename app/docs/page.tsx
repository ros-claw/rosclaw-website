import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { Footer } from "@/components/footer";
import { githubDocLinks } from "@/content/cli";
import { previewDoc } from "@/content/preview";

export const metadata: Metadata = {
  title: "ROSClaw Docs | Physical AI Infrastructure",
  description: "Start a simulation, connect agents, explore 1.5 preview data tools or check robot support.",
  alternates: { canonical: "/docs" },
};

const groups = [
  ["Getting started", [
    ["Choose an installation", "/start"], ["Quick start", githubDocLinks.quickstart],
    ["Install from source", githubDocLinks.install], ["First boot", githubDocLinks.firstboot], ["CLI reference", githubDocLinks.cli],
  ]],
  ["1.5 preview", [
    ["Data foundation", "/flywheel#data"], ["Self-evolution", "/flywheel#evolution"],
    ["Lightweight core", "/flywheel#core"], ["Codex & Claude Code", previewDoc("plugins/rosclaw-harness/README.md")],
    ["PowerContext", previewDoc("plugins/powercontext-physical/README.md")],
    ["Migration & recovery", previewDoc("INSTALL.md")],
  ]],
  ["Runtime & robots", [
    ["Runtime", "/runtime"], ["Architecture", githubDocLinks.architecture], ["Robot support", "/robots"],
    ["Safety model", "/safety"], ["Verification records", "/evidence"], ["Product status", "/status"],
  ]],
  ["Hub & integrations", [
    ["Skills", "/hub/skills"], ["Hardware MCPs", "/hub/mcps"], ["Digital twins", "/hub/twins"],
    ["Physical AI assets", githubDocLinks.assets], ["Hub guide", githubDocLinks.hub], ["Integrations", "/integrations"],
  ]],
] as const;

export default function DocsPage() {
  return <>
    <main className="rc-main">
      <div className="rc-width rc-page-head">
        <p className="rc-label">Developer resources</p>
        <h1 className="rc-page-title">ROSClaw Docs<span>.</span></h1>
        <div className="rc-docs">{groups.map(([title, links]) => <section key={title}>
          <h2>{title}</h2>
          {links.map(([name, path]) => <Link key={path} href={path} prefetch={false}>{name}<ArrowUpRight size={16} /></Link>)}
        </section>)}</div>
      </div>
    </main>
    <Footer showWeChat />
  </>;
}
