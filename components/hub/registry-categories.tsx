import { memo } from "react";
import Link from "next/link";
import { matchesRegistryCategory, registryCategories, type RegistryKind, type RegistrySummary } from "@/lib/registry/discovery";

export const RegistryCategories = memo(function RegistryCategories({ kind, items }: { kind: RegistryKind; items: RegistrySummary[] }) {
  return (
    <details className="mt-3 border-b border-white/10 pb-4">
      <summary className="cursor-pointer text-sm text-cognitive-cyan">Browse by use case</summary>
      <nav aria-label="Browse topic collections" className="mt-4 flex flex-wrap gap-2">
        <Link prefetch={false} href={`/hub/${kind}`} className="focus-ring border border-white/15 px-3 py-2 text-xs text-white/60 hover:text-white">All {kind === "skills" ? "Skills" : "MCPs"}</Link>
        {registryCategories.map((category) => {
          const count = items.filter((item) => matchesRegistryCategory(item, category.slug)).length;
          return count > 0 ? <Link prefetch={false} key={category.slug} href={`/hub/${kind}/category/${category.slug}`} className="focus-ring border border-white/15 px-3 py-2 text-xs text-white/60 hover:border-cognitive-cyan/40 hover:text-white">{category.title} <span className="ml-2 font-mono text-white/65">{count}</span></Link> : null;
        })}
      </nav>
    </details>
  );
});
