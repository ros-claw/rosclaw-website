import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { preview, previewDoc } from "@/content/preview";
import { GITHUB_URL } from "@/content/shared";
import { releaseManifest } from "@/content/release-manifest";
import { PlatformGlyph } from "./platform-glyph";
import { Footer } from "./footer";

const sections = [
  {
    id: "data", title: ["Data foundation", "数据底座"],
    question: ["What happened on the robot?", "机器人实际做了什么？"],
    answer: [
      "Each action has an ID. Start with its execution receipt, then follow the evidence back to the robot and the recording when one is available.",
      "每个动作都有自己的 ID。循着执行回执，可以找到执行任务的机器人。若启用了录制，还能回看对应的原始记录。"
    ],
    steps: [
      ["ExecutionReceipt", "The daemon records the action, its outcome and whether the evidence came from simulation or hardware.", "执行服务记录动作、结果和证据来源，保留仿真与真机的区别。"],
      ["MCAP + SeekDB", "Enable recording to save MCAP files locally. SeekDB indexes sealed episodes by size and SHA-256 so you can check the original file before replay.", "开启录制后，MCAP 原文件保留在本地。SeekDB 按任务片段建立索引，记录大小与 SHA-256 摘要，回放前可以核验原件。"],
      ["PowerContext", "Look up a receipt by action ID within an authorized scope. Check that the body and evidence domain still match before reusing the result.", "在授权范围内按动作 ID 召回历史回执。复用前可核对机器人本体和证据适用范围，历史记录本身不授予新的执行权限。"],
    ],
    doc: "INSTALL.md", label: ["Recording and recovery guide", "查看录制与恢复指南"],
  },
  {
    id: "evolution", title: ["Self-evolution", "自进化"],
    question: ["Which lessons should carry forward?", "哪些经验值得保留？"],
    answer: [
      "In SimForge’s ContactPush task, a robot learns to push an object in simulation. A promising result must survive independent evaluation and human review before it can become shared experience.",
      "以 SimForge 的 ContactPush 为例，机器人在仿真中学习推动物体。一次表现出色的尝试，仍需经过独立评估和人工审核，才有机会成为可共享的经验。"
    ],
    steps: [
      ["SimForge", "Compare outcomes on held-out cases. Keep the simulation body, signed release and evaluation results together.", "在未参与优化的留出样本上比较结果，关联仿真本体、签名版本与评估记录。"],
      ["export-lesson", "Export a draft from an independently approved simulation release. A reviewer can check the linked evidence before submitting it.", "从独立审核通过的仿真版本导出经验草稿，审核人可以追溯原始评估证据，再决定是否提交。"],
      ["PowerContext", "A proposal enters the review queue. Accepting a lesson leaves the active simulation version and real robot permissions unchanged.", "候选经验进入人工审核队列。即使审核通过，当前仿真版本和真机权限也保持不变。"],
    ],
    doc: "plugins/powercontext-physical/README.md", label: ["Explore the ContactPush example", "查看 ContactPush 审核示例"],
  },
  {
    id: "core", title: ["Lightweight core", "轻量核心"],
    question: ["What needs to run locally?", "本地到底需要装什么？"],
    answer: [
      "Keep reasoning in your existing agent. Python Core provides the daemon, CLI, SDK and MCP interface. The embedded Native Agent and TUI retire in 1.5.",
      "让现有智能体负责推理。Python 核心提供执行服务、命令行、SDK 和 MCP 接口。1.5 已移除旧版内置智能体和终端界面。"
    ],
    steps: [
      ["CLI · SDK · MCP", "Connect Codex or Claude Code through the Harness plugin. The local daemon checks each physical action independently.", "Codex 或 Claude Code 可通过 Harness 插件接入。本地执行服务独立检查每次物理动作。"],
      ["MuJoCo · Lean", "Install the MuJoCo plugin for physics simulation. The separate Lean plugin checks a fixed proposition.", "需要物理仿真时再安装 MuJoCo 插件。独立的 Lean 插件用于检查一项固定命题。"],
      ["recording · dashboard-lite", "Add MCAP capture or the lightweight web dashboard only where the workflow needs them.", "需要保存 MCAP 时选装 recording，需要内置网页看板时选装 dashboard-lite。"],
    ],
    doc: "plugins/rosclaw-harness/README.md", label: ["Connect an external agent", "接入外部智能体"],
  },
] as const;

export function PlatformGuide({ zh = false }: { zh?: boolean }) {
  const i = zh ? 1 : 0;
  return (
    <div lang={zh ? "zh-CN" : "en"}>
      <main className="rc-main">
        <section className="rc-width rc-page-head">
          <p className="rc-label">ROSClaw v{preview.version} &nbsp;/&nbsp; {zh ? "源码预览" : "Source preview"}</p>
          <h1 className="rc-page-title">{zh ? "让机器人从实践中学习" : "How robots learn from experience."}</h1>
          <p className="rc-body">{zh
            ? "把一次动作变成可查证的数据，再从中挑选值得复用的经验。1.5 将这条流程与智能体解耦，你可以独立选择推理、仿真与记录工具。"
            : "From action receipts to reviewed lessons, ROSClaw keeps the evidence with the robot. Choose your own agent and add simulation, recording or memory as needed."}</p>
          <div className="rc-ctas">
            <Link className="rc-button" href="/start?path=preview">{zh ? "试用 1.5 源码" : "Try the 1.5 source"} <ArrowRight size={18}/></Link>
            <a className="rc-sub-link" href={previewDoc("CHANGELOG.md")}>{zh ? "版本变更" : "Changelog"} <ArrowUpRight size={16}/></a>
          </div>
          <p className="rc-version">{zh ? "默认安装版本" : "Default installer"} · v{releaseManifest.stable.version} Alpha</p>
        </section>
        {sections.map(({id, title, question, answer, steps, doc, label}, index) => (
          <section key={id} className="rc-detail rc-section" id={id}>
            <div className="rc-width rc-split">
              <div>
                <div className="rc-label"><PlatformGlyph layer={id} />0{index+1} &nbsp;/&nbsp; {title[i]}</div>
                <h2>{question[i]}</h2>
                <p className="rc-body">{answer[i]}</p>
                {id === "core" && <div className="rc-metric">
                  <p>{zh ? "Python 默认直接依赖数" : "Direct Python dependencies"}</p>
                  <a href={`${GITHUB_URL}/blob/027c66d907a82432be1b0ce7a0e3e8bbd33ff773/pyproject.toml`}>23 <small>v1.3.0 ↗</small></a>
                  <ArrowRight size={24} />
                  <a href={previewDoc("pyproject.toml")}>15 <small>v{preview.version} ↗</small></a>
                </div>}
                <a className="rc-text-link mt-6" href={previewDoc(doc)}>{label[i]} <ArrowUpRight size={16}/></a>
              </div>
              <ol className="rc-steps">{steps.map(([name, en, cn]) => (
                <li key={name}><h3>{name}</h3><p>{zh ? cn : en}</p></li>
              ))}</ol>
            </div>
          </section>
        ))}
      </main>
      <Footer locale={zh ? "zh" : "en"} showWeChat />
    </div>
  );
}
