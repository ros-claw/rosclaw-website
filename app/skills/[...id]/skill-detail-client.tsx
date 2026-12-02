"use client";

import Link from "next/link";
import React, { useEffect, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  FileCode2,
  Github,
  GitBranch,
  Loader2,
  Plug,
  ShieldCheck,
  Terminal,
  Workflow,
} from "lucide-react";
import { ExpandableSummary } from "@/components/hub/expandable-summary";
import { RegistryDetailUnavailable } from "@/components/hub/registry-detail-unavailable";
import { RegistrySnapshotNotice } from "@/components/hub/registry-snapshot-notice";
import type { SkillDetail } from "@/lib/registry/types";
import { resolveGitHubMarkdownUrl } from "@/lib/github/source-url";

interface SkillDetailClientProps {
  id: string;
  initialSkill?: SkillDetail;
  initialLoadError?: boolean;
  children?: React.ReactNode;
}

function encodedPath(id: string) {
  return id.split("/").map(encodeURIComponent).join("/");
}

async function fetchSkill(id: string): Promise<{ item: SkillDetail | null; unavailable: boolean }> {
  try {
    const response = await fetch(`/api/skills/${encodedPath(id)}`);
    if (!response.ok) return { item: null, unavailable: response.status !== 404 };
    return { item: await response.json(), unavailable: false };
  } catch {
    return { item: null, unavailable: true };
  }
}

async function incrementViews(id: string) {
  try {
    await fetch(`/api/skills/${encodedPath(id)}?action=view`, { method: "POST" });
  } catch {
    // A view counter must never block package content.
  }
}

function formatRegistryDate(value?: string) {
  if (!value) return "Not recorded";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Not recorded" : new Intl.DateTimeFormat("en", { dateStyle: "medium", timeZone: "UTC" }).format(date);
}

export function SkillDetailClient({ id, initialSkill, initialLoadError = false, children }: SkillDetailClientProps) {
  const [skill, setSkill] = useState<SkillDetail | null>(initialSkill ?? null);
  const [loading, setLoading] = useState(initialSkill === undefined && !initialLoadError);
  const [notFound, setNotFound] = useState(false);
  const [unavailable, setUnavailable] = useState(initialLoadError);

  useEffect(() => {
    if (initialSkill) {
      setSkill(initialSkill);
      setLoading(false);
      setNotFound(false);
      if (!initialSkill.snapshotDate) incrementViews(id);
      return;
    }
    if (initialLoadError) {
      setUnavailable(true);
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    setNotFound(false);

    fetchSkill(id).then(({ item, unavailable: failed }) => {
      if (!active) return;
      if (!item) {
        setUnavailable(failed);
        setNotFound(!failed);
      } else {
        setSkill(item);
        if (!item.snapshotDate) incrementViews(id);
      }
      setLoading(false);
    });

    return () => { active = false; };
  }, [id, initialSkill, initialLoadError]);

  if (loading) return <DetailLoading />;
  if (unavailable) return <RegistryDetailUnavailable id={id} backHref="/hub/skills" backLabel="Browse Skills" />;
  if (notFound || !skill) return <DetailNotFound id={id} />;

  const tags = skill.tags || [];
  const bodyProfiles = Array.from(new Set([...(skill.compatibleRobots || []), ...(skill.robotTypes || [])].filter(Boolean)));
  const dependencies = skill.dependencies || [];
  const docs = skill.readmeContent || skill.longDescription || "";

  return (
    <main className="min-h-screen bg-background pb-20 pt-24">
      <header className="runtime-grid border-b border-white/[0.08] px-4 py-10 sm:px-6 md:py-14 lg:px-8">
        <div className="mx-auto max-w-7xl">
          <Link href="/hub/skills" className="focus-ring inline-flex items-center gap-2 text-sm text-white/40 transition-colors hover:text-white">
            <ArrowLeft className="h-4 w-4" /> Skills
          </Link>

          <div className="mt-10 grid gap-8 lg:grid-cols-[1fr_auto] lg:items-end">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-[9px] uppercase tracking-[0.16em] text-physical-orange">Behavior package</span>
                <span className="border border-white/15 px-2 py-1 font-mono text-[8px] uppercase text-white/50">Indexed</span>
                {skill.officialPublisher && <span className="border border-emerald-400/25 bg-emerald-400/[0.04] px-2 py-1 font-mono text-[8px] uppercase text-emerald-300">Official publisher</span>}
                {skill.category && (
                  <span className="border border-physical-orange/25 bg-physical-orange/[0.05] px-2 py-1 font-mono text-[8px] uppercase tracking-wider text-physical-orange">{skill.category}</span>
                )}
              </div>
              <h1 className="mt-4 break-words text-balance text-3xl font-semibold tracking-[-0.04em] text-white sm:text-4xl md:text-5xl">{skill.displayName || skill.name}</h1>
              {skill.displayName && skill.displayName !== skill.name && <p className="mt-2 break-words font-mono text-xs text-white/28">{skill.name}</p>}
              <ExpandableSummary text={skill.description} />
              {skill.snapshotDate && <RegistrySnapshotNotice date={skill.snapshotDate} />}
              <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-white/35">
                <span className="inline-flex items-center gap-2"><Github className="h-4 w-4" /> {skill.authorName}</span>
                <span className="font-mono text-xs">v{skill.version || "—"}</span>
                <span>{bodyProfiles.length ? `${bodyProfiles.length} declared body profile${bodyProfiles.length === 1 ? "" : "s"}` : "Body profile not declared"}</span>
              </div>
            </div>

            <div className="grid grid-cols-3 border border-white/10 bg-[#050708] lg:min-w-[330px]">
              {[
                ["Bodies", bodyProfiles.length.toLocaleString()],
                ["Source updated", formatRegistryDate(skill.githubUpdatedAt)],
                ["Registry synced", formatRegistryDate(skill.lastSyncedAt)],
              ].map(([label, value], index) => (
                <div key={label} className={`p-4 text-center ${index < 2 ? "border-r border-white/10" : ""}`}>
                  <div className="runtime-label">{label}</div>
                  <div className="mt-2 font-mono text-base text-white">{value}</div>
                </div>
              ))}
            </div>
          </div>

          {tags.length > 0 && (
            <div className="mt-8 flex flex-wrap gap-2">
              {tags.map((tag) => <span key={tag} className="border border-white/10 bg-white/[0.025] px-2.5 py-1 text-xs text-white/38">{tag}</span>)}
            </div>
          )}
        </div>
      </header>

      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-10 sm:px-6 lg:grid-cols-[minmax(0,1fr)_330px] lg:px-8 lg:py-14">
        <div className="min-w-0 space-y-14">
          {children}
          <section aria-labelledby="deployment-heading">
            <div className="border-b border-white/10 pb-4">
              <p className="font-mono text-[0.68rem] uppercase tracking-[0.17em] text-physical-orange">Deployment contract</p>
              <h2 id="deployment-heading" className="mt-3 text-2xl font-semibold tracking-[-0.025em] text-white">What this behavior expects</h2>
            </div>

            <div className="grid min-w-0 gap-px bg-white/10 md:grid-cols-2">
              <article className="min-w-0 bg-[#080b0c] p-6 sm:p-7">
                <div className="flex items-center gap-3">
                  <ShieldCheck className="h-5 w-5 text-physical-orange" />
                  <h3 className="text-base font-medium text-white">Compatible bodies</h3>
                </div>
                {bodyProfiles.length > 0 ? (
                  <div className="mt-5 flex flex-wrap gap-2">
                    {bodyProfiles.map((body) => <span key={body} className="border border-physical-orange/20 bg-physical-orange/[0.04] px-2.5 py-1.5 text-xs text-physical-orange">{body}</span>)}
                  </div>
                ) : (
                  <p className="mt-5 text-sm leading-relaxed text-white/40">No body compatibility is declared. Verify the required capabilities manually before execution.</p>
                )}
              </article>

              <article className="min-w-0 bg-[#080b0c] p-6 sm:p-7">
                <div className="flex items-center gap-3">
                  <GitBranch className="h-5 w-5 text-physical-orange" />
                  <h3 className="text-base font-medium text-white">Dependencies</h3>
                </div>
                {dependencies.length > 0 ? (
                  <ul className="mt-5 space-y-2">
                    {dependencies.map((dependency) => <li key={dependency} className="break-words border-l border-physical-orange/35 pl-3 font-mono text-xs text-white/48">{dependency}</li>)}
                  </ul>
                ) : (
                  <p className="mt-5 text-sm leading-relaxed text-white/40">No package dependencies are declared in the registry.</p>
                )}
              </article>
            </div>
          </section>

          <section aria-labelledby="docs-heading">
            <div className="border-b border-white/10 pb-4">
              <p className="font-mono text-[0.68rem] uppercase tracking-[0.17em] text-physical-orange">Package documentation</p>
              <h2 id="docs-heading" className="mt-3 text-2xl font-semibold tracking-[-0.025em] text-white">README</h2>
            </div>
            {docs ? (
              <div className="markdown-body markdown-body--skill mt-8 min-w-0">
                <ReactMarkdown
                  remarkPlugins={[remarkGfm]}
                  components={{
                  a: ({ href, children }: { href?: string; children?: React.ReactNode }) => {
                    const finalHref = resolveGitHubMarkdownUrl(skill.githubRepoUrl, href);
                    return <a href={finalHref} target="_blank" rel="noopener noreferrer">{children}</a>;
                  },
                  img: ({ src, alt }: { src?: string; alt?: string }) => {
                    const finalSrc = resolveGitHubMarkdownUrl(skill.githubRepoUrl, src, true);
                    // eslint-disable-next-line @next/next/no-img-element
                    return <img src={finalSrc} alt={alt || "Skill documentation"} loading="lazy" />;
                  },
                  }}
                >
                  {docs}
                </ReactMarkdown>
              </div>
            ) : (
              <div className="mt-8 border border-white/10 bg-[#080b0c] p-8 text-sm text-white/42">
                No README has been indexed for this skill. Use the source link to inspect its behavior, parameters, and setup instructions.
              </div>
            )}
          </section>
        </div>

        <aside className="min-w-0 space-y-5 lg:sticky lg:top-28 lg:self-start">
          <section className="industrial-panel p-5 sm:p-6">
            <div className="flex items-center gap-3">
              <Terminal className="h-5 w-5 text-physical-orange" />
              <h2 className="text-base font-medium text-white">Runtime artifact</h2>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-white/42">This Skill is indexed from source, but no attested ROSClaw install artifact is represented by the current registry schema. Review the SKILL.md and dependencies manually.</p>
          </section>

          <section className="border border-white/10 bg-[#080b0c] p-5 sm:p-6">
            <div className="flex items-center gap-3">
              <Workflow className="h-5 w-5 text-physical-orange" />
              <h2 className="text-base font-medium text-white">Before execution</h2>
            </div>
            <ul className="mt-5 space-y-4 text-xs leading-relaxed text-white/42">
              <li className="flex gap-3"><CheckCircle2 className="mt-0.5 h-3.5 w-3.5 flex-none text-physical-orange" /> Match required capabilities to an MCP.</li>
              <li className="flex gap-3"><CheckCircle2 className="mt-0.5 h-3.5 w-3.5 flex-none text-physical-orange" /> Run the task in a sandbox or twin.</li>
              <li className="flex gap-3"><CheckCircle2 className="mt-0.5 h-3.5 w-3.5 flex-none text-physical-orange" /> Inspect traces before promotion.</li>
            </ul>
          </section>

          <section className="border border-white/10 bg-[#080b0c] p-5 sm:p-6">
            <p className="runtime-label">Package facts</p>
            <dl className="mt-5 space-y-3 text-xs">
              {[
                ["Publisher", skill.authorName || "—"],
                ["Publisher class", skill.officialPublisher ? "Official" : "Community"],
                ["Category", skill.category || "Not declared"],
                ["Version", skill.version || "—"],
                ["Source updated", formatRegistryDate(skill.githubUpdatedAt)],
                ["Registry synced", formatRegistryDate(skill.lastSyncedAt)],
                ["Bodies", bodyProfiles.length ? bodyProfiles.length.toLocaleString() : "Not declared"],
                ["Dependencies", dependencies.length.toLocaleString()],
              ].map(([label, value]) => (
                <div key={label} className="flex items-start justify-between gap-4 border-b border-white/[0.06] pb-3 last:border-0 last:pb-0">
                  <dt className="text-white/28">{label}</dt>
                  <dd className="max-w-[60%] text-right text-white/60">{value}</dd>
                </div>
              ))}
            </dl>
            {skill.githubRepoUrl && (
              <a href={skill.githubRepoUrl} target="_blank" rel="noopener noreferrer" className="focus-ring mt-6 flex items-center justify-between border-t border-white/[0.08] pt-4 text-sm text-white/50 transition-colors hover:text-physical-orange">
                <span className="inline-flex items-center gap-2"><Github className="h-4 w-4" /> View source on GitHub</span>
                <ArrowUpRight className="h-4 w-4" />
              </a>
            )}
          </section>

          <Link href="/hub/mcps" className="focus-ring group block border border-cognitive-cyan/25 bg-cognitive-cyan/[0.035] p-5 transition-colors hover:bg-cognitive-cyan/[0.07] sm:p-6">
            <div className="flex items-center gap-3 text-cognitive-cyan"><Plug className="h-5 w-5" /><span className="font-mono text-[9px] uppercase tracking-[0.14em]">Required layer</span></div>
            <h2 className="mt-4 text-base font-medium text-white">Connect a compatible body</h2>
            <p className="mt-2 text-xs leading-relaxed text-white/38">Find an MCP that exposes this skill&apos;s required capabilities.</p>
            <span className="mt-5 inline-flex items-center gap-2 text-sm text-cognitive-cyan">Browse MCPs <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" /></span>
          </Link>
        </aside>
      </div>
    </main>
  );
}

function DetailLoading() {
  return (
    <main className="min-h-screen bg-background px-4 pb-20 pt-36 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <Loader2 className="h-6 w-6 animate-spin text-physical-orange" />
        <div className="mt-8 h-12 max-w-2xl animate-pulse bg-white/[0.06]" />
        <div className="mt-4 h-5 max-w-xl animate-pulse bg-white/[0.04]" />
      </div>
    </main>
  );
}

function DetailNotFound({ id }: { id: string }) {
  return (
    <main className="runtime-grid min-h-screen px-4 pb-20 pt-36 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-3xl border border-white/10 bg-[#080b0c] p-8 sm:p-12">
        <FileCode2 className="h-8 w-8 text-physical-orange" />
        <p className="mt-8 font-mono text-[0.68rem] uppercase tracking-[0.17em] text-physical-orange">404 / Skill not indexed</p>
        <h1 className="mt-4 break-words text-3xl font-semibold text-white">{id}</h1>
        <p className="mt-4 text-sm leading-relaxed text-white/45">This Skill is unavailable, unapproved, or has moved to a different registry path.</p>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <Link href="/hub/skills" className="focus-ring inline-flex items-center justify-center gap-2 bg-physical-orange px-5 py-3 text-sm font-semibold text-white">Browse Skills <ArrowRight className="h-4 w-4" /></Link>
          <Link href="/skills/publish" className="focus-ring inline-flex items-center justify-center gap-2 border border-white/15 px-5 py-3 text-sm text-white/60">Publish a skill <ArrowUpRight className="h-4 w-4" /></Link>
        </div>
      </div>
    </main>
  );
}
