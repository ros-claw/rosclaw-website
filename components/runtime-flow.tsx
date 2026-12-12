"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Bot, Cable, Cpu, Database, FileCheck2, History, Waypoints } from "lucide-react";
import { previewPath } from "@/content/preview";

export function RuntimeFlow({ zh }: { zh: boolean }) {
  const [returning, setReturning] = useState(false);
  const steps = returning ? [
    [Bot, zh ? "机器人" : "Robot", zh ? "动作与观测" : "Action & observation"],
    [FileCheck2, "ROSClaw", "ExecutionReceipt"],
    [Database, "SeekDB", zh ? "按动作 ID 索引" : "Index by action ID"],
    [History, "PowerContext", zh ? "按权限召回" : "Scoped recall"],
  ] as const : [
    [Waypoints, zh ? "智能体" : "Agent", "Codex · Claude Code"],
    [Cable, zh ? "接入接口" : "Interface", "MCP · SDK"],
    [Cpu, "ROSClaw", "rosclawd"],
    [Bot, zh ? "机器人或仿真" : "Robot or simulation", "ROS 2 · MuJoCo"],
  ] as const;
  const message = returning
    ? zh ? "启用记忆集成后，智能体可以按动作 ID 找回有权限查看的历史回执。再次执行时，ROSClaw 仍会检查当前机器人的状态和权限。"
      : "With memory enabled, an agent can look up a past receipt by action ID within its scope. Each new action still needs a fresh check on the current robot."
    : zh ? "智能体负责推理。ROSClaw 将动作请求绑定到具体机器人，核对能力与权限，再交给驱动或仿真器执行。"
      : "Your agent plans the task. ROSClaw checks the target robot, capability and permissions before sending the request to a driver or simulator.";
  return (
    <section className="rc-section rc-flow" id="runtime-loop">
      <div className="rc-width">
        <p className="rc-label">{zh ? "1.5 架构预览" : "1.5 architecture preview"}</p>
        <div className="rc-line">
          <h2>{zh ? "从智能体到机器人，再回到智能体" : "From agent to robot and back."}</h2>
          <div className="rc-switch" role="group" aria-label={zh ? "选择数据流向" : "Choose flow"}>
            <button type="button" aria-pressed={!returning} onClick={() => setReturning(false)}>{zh ? "执行动作" : "Execution"}</button>
            <button type="button" aria-pressed={returning} onClick={() => setReturning(true)}>{zh ? "经验回流" : "Memory"}</button>
          </div>
        </div>
        <div aria-live="polite" aria-atomic="true">
          <ol key={String(returning)}>
            {steps.map(([Icon, label, text], index) => (
              <li key={label} className={label === "ROSClaw" ? "rc-owner" : ""}>
                <Icon size={27} strokeWidth={1.6} aria-hidden="true" />
                <div><h3>{label}</h3><p>{text}</p></div>
                {index !== steps.length - 1 && <span aria-hidden="true"><ArrowRight size={17} /></span>}
              </li>
            ))}
          </ol>
          <div className="rc-flow-caption">
            <p>{message}</p>
            <Link className="rc-text-link" href={returning ? previewPath(zh) + "#data" : "/runtime"}>
              {returning ? zh ? "了解数据底座" : "Explore data" : zh ? "了解运行时" : "Explore runtime"} <ArrowRight size={16} />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
