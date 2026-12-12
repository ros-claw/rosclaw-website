import Link from "next/link";
import { ArrowUpRight, Boxes, Cable } from "lucide-react";
import { registrySnapshotDate, registrySnapshotRows } from "@/lib/registry/snapshot";

const catalogs = [
  ["skills", "Skills", Boxes, "Reusable instructions for robot tasks, simulation and engineering.", "用于机器人任务、仿真与工程设计的可复用技能。"],
  ["mcps", "MCP servers", Cable, "Interfaces for robots, cameras, sensors and industrial equipment.", "连接机器人、相机、传感器和工业设备的工具接口。"],
] as const;

export function CatalogLinks({ zh = false, publish = false }: { zh?: boolean; publish?: boolean }) {
  return (
    <div className="rc-catalog">
      <div className="rc-catalog-grid">
        {catalogs.map(([kind, title, Icon, en, cn]) => (
          <div key={kind}>
            <Link href={`/hub/${kind}`} prefetch={false}>
              <div><Icon size={28} strokeWidth={1.5} /> <ArrowUpRight /></div>
              <h3>{registrySnapshotRows(kind).length.toLocaleString("en-US")} <span>{zh && kind === "mcps" ? "MCP 服务" : title}</span></h3>
              <p>{zh ? cn : en}</p>
            </Link>
            {publish && <Link className="rc-text-link" href={kind === "skills" ? "/skills/publish" : "/mcp-hub/publish"}>
              {kind === "skills" ? "Publish a skill" : "Publish an interface"} <ArrowUpRight size={15} />
            </Link>}
          </div>
        ))}
      </div>
      <p className="rc-note">{zh ? "审核快照" : "Reviewed snapshot"} · <time dateTime={registrySnapshotDate}>{registrySnapshotDate}</time>
        {zh ? "。接入硬件前，请核对项目来源并在自己的设备上验证兼容性。" : " · Check source and hardware compatibility before use."}</p>
    </div>
  );
}
