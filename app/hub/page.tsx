import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { CatalogLinks } from "@/components/catalog-links";
import { Footer } from "@/components/footer";
import { registryCategories } from "@/lib/registry/discovery";
import { githubDocLinks } from "@/content/cli";

export const metadata: Metadata = {
  title: "Physical AI Hub | ROSClaw",
  description: "Find MCP servers and reusable skills for robotics, automation, simulation and engineering.",
  alternates: { canonical: "/hub" },
};

export default function HubPage() {
  return (
    <>
      <main className="rc-main">
        <section className="rc-width rc-page-head">
          <p className="rc-label">ROSClaw Hub</p>
          <h1 className="rc-page-title">Physical AI Hub<span>.</span></h1>
          <p className="rc-body">Find an interface for your hardware or a skill for the task. Check the source, dependencies and operating limits before connecting a device.</p>
          <CatalogLinks publish />
        </section>
        <section className="rc-section rc-muted-section">
          <div className="rc-width">
            <h2>Browse by application</h2>
            <ul className="rc-topic-list">
              {registryCategories.map(({slug, title}) => (
                <li key={slug}>
                  <h3>{title}</h3>
                  {(["skills","mcps"] as const).map(kind => (
                    <Link href={`/hub/${kind}/category/${slug}`} key={kind} prefetch={false}
                      aria-label={`${title} · ${kind}`}>{kind === "skills" ? "Skills" : "MCPs"} <ArrowUpRight size={15} /></Link>
                  ))}
                </li>
              ))}
            </ul>
            <div className="rc-ctas">
              <Link className="rc-text-link" href="/hub/twins">Digital twins <ArrowUpRight size={15}/></Link>
              <Link className="rc-text-link" href="/hub/wiki">Cognitive Wiki <ArrowUpRight size={15}/></Link>
              <a className="rc-text-link" href={githubDocLinks.assets}>Asset documentation <ArrowUpRight size={15}/></a>
            </div>
          </div>
        </section>
      </main>
      <Footer showWeChat />
    </>
  );
}
