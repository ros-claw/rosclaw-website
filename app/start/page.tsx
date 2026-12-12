import type { Metadata } from "next";
import { Footer } from "@/components/footer";
import {
  StartPathSelector,
  type StartPath,
} from "@/components/start-path-selector";

export const metadata: Metadata = {
  title: "Start | ROSClaw",
  description:
    "Choose a verified simulation, sensor, robot, Agent, or publisher path for ROSClaw.",
  alternates: { canonical: "/start" },
};

const allowedPaths = new Set<StartPath>([
  "simulation",
  "preview",
  "native-agent",
  "robot",
  "external-agent",
  "publisher",
]);

export default async function StartPage({
  searchParams,
}: {
  searchParams?: Promise<{ path?: string }>;
}) {
  const requested = (await searchParams)?.path as StartPath | undefined;
  const initialPath =
    requested && allowedPaths.has(requested) ? requested : "simulation";

  return (
    <main className="min-h-screen bg-[#060809]">
      <section className="border-b border-white/[0.08] px-4 pb-20 pt-24 sm:pt-36 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-7xl">
          <div className="mb-6 grid gap-4 sm:mb-10 sm:gap-6 lg:grid-cols-[0.75fr_1.25fr] lg:items-end">
            <div>
              <p className="section-kicker">Installation</p>
              <h1 className="mt-4 text-4xl font-medium tracking-[-0.045em] sm:text-5xl">
                Start with ROSClaw.
              </h1>
            </div>
            <p className="max-w-2xl text-base leading-relaxed text-white/55 lg:justify-self-end lg:text-lg">
              Run a UR5e simulation with the default Alpha installer or try 1.5 from source.
            </p>
          </div>
          <StartPathSelector key={initialPath} initialPath={initialPath} />
        </div>
      </section>
      <Footer showWeChat />
    </main>
  );
}
