import Link from "next/link";
import { ArrowRight, Plus } from "lucide-react";
import { RegistrySnapshotNotice } from "./registry-snapshot-notice";
import type { RegistryKind } from "@/lib/registry/discovery";

export function RegistryHero({ kind, heading, introduction, snapshotDate }: {
  kind: RegistryKind;
  heading: string;
  introduction?: string;
  snapshotDate?: string;
}) {
  const skills = kind === "skills";
  return (
    <section className="rc-registry-head">
      <div className="mx-auto max-w-7xl">
        <p className="rc-label"><Link href="/hub">Hub</Link> &nbsp;/&nbsp; {skills ? "Behavior package registry" : "Physical interface registry"}</p>
        <div className="rc-line">
          <h1>{heading}</h1>
          <div className="flex items-center gap-4">
            <Link className="rc-sub-link" href={skills ? "/hub/mcps" : "/hub/skills"} prefetch={false}>
              {skills ? "Browse MCPs" : "Browse Skills"} <ArrowRight size={16}/>
            </Link>
            <Link className="rc-button" href={skills ? "/skills/publish" : "/mcp-hub/publish"}>
              <Plus size={16} /> {skills ? "Publish Skill" : "Publish MCP"}
            </Link>
          </div>
        </div>
        <p className="rc-body">{introduction || (skills
          ? "Explore tasks, hardware requirements and dependencies before choosing a skill."
          : "Find tools that connect agents to robots, sensors and industrial devices.")}</p>
        {snapshotDate && <RegistrySnapshotNotice date={snapshotDate} />}
      </div>
    </section>
  );
}
