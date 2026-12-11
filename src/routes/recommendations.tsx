import { createFileRoute, Link, useHydrated } from "@tanstack/react-router";
import { AlertOctagon, AlertTriangle, Info } from "lucide-react";
import { useCycles, useSettings, sortChrono } from "@/lib/store";
import { recommendations } from "@/lib/insights";
import { useFormat } from "@/lib/i18n";
import type { Cycle } from "@/lib/calc";
import { PageHeader } from "@/components/AppShell";

export const Route = createFileRoute("/recommendations")({
  head: () => ({
    meta: [
      { title: "Tips — Aquafeed Decision Support" },
      { name: "description", content: "Rule-based areas to review based on your latest fish farm cycle." },
      { property: "og:title", content: "Tips — Aquafeed" },
      { property: "og:description", content: "See why a tip appears and which areas to review." },
    ],
  }),
  component: RecsPage,
});

export function RecCards({ cycle }: { cycle: Cycle }) {
  const all = useCycles();
  const s = useSettings();
  const f = useFormat();
  const recs = recommendations(cycle, all, s, f.money);
  if (!recs.length) return <p className="rounded-2xl bg-card p-4 text-sm text-muted-foreground ring-1 ring-border">Nothing flagged for this cycle based on your settings and past records.</p>;
  return (
    <ul className="space-y-3">
      {recs.map((r) => {
        const Icon = r.severity >= 3 ? AlertOctagon : r.severity === 2 ? AlertTriangle : Info;
        const tag = r.severity >= 3 ? "High priority" : r.severity === 2 ? "Review" : "Note";
        return (
          <li key={r.title} className="rounded-2xl bg-card p-4 ring-1 ring-border">
            <p className="label-caps flex items-center gap-1.5 text-primary"><Icon className="size-3.5" aria-hidden />{tag}</p>
            <h3 className="mt-1 text-lg font-bold">{r.title}</h3>
            <p className="mt-2 label-caps text-muted-foreground">Why you're seeing this</p>
            <p className="text-sm">{r.why}</p>
            <p className="mt-2 label-caps text-muted-foreground">Possible areas to review</p>
            <ul className="mt-1 flex flex-wrap gap-1.5">{r.review.map((x) => <li key={x} className="rounded-full bg-muted px-2.5 py-1 text-[12px]">{x}</li>)}</ul>
          </li>
        );
      })}
    </ul>
  );
}

function RecsPage() {
  const hydrated = useHydrated();
  const cycles = useCycles();
  if (!hydrated) return <div className="h-96 animate-pulse rounded-3xl bg-muted" />;
  if (!cycles.length) return (
    <>
      <PageHeader kicker="Decision support" title="Tips" />
      <p className="rounded-2xl bg-card p-4 text-sm ring-1 ring-border">Save a cycle first. <Link to="/new" className="font-semibold text-primary underline">Start one</Link>.</p>
    </>
  );
  const latest = sortChrono(cycles).at(-1)!;
  return (
    <>
      <PageHeader kicker={`Latest: ${latest.cycle_name}`} title="Tips" />
      <RecCards cycle={latest} />
      <p className="mt-4 px-1 text-[12px] text-muted-foreground">These are prompts to review your records, not diagnoses. For fish health concerns, talk to a qualified aquaculture professional. FCR benchmarks vary by species, system, feed, fish size and management.</p>
    </>
  );
}
