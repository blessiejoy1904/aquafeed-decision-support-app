import { createFileRoute, Link, useHydrated } from "@tanstack/react-router";
import { useCycles, useSettings } from "@/lib/store";
import { fcrStatus } from "@/lib/insights";
import { Results } from "@/components/Results";
import { PageHeader } from "@/components/AppShell";
import { RecCards } from "./recommendations";

export const Route = createFileRoute("/cycle/$id")({
  head: () => ({
    meta: [
      { title: "Cycle details — Aquafeed Decision Support" },
      { name: "description", content: "FCR, feed cost and margin for one production cycle, with formulas." },
      { property: "og:title", content: "Cycle details — Aquafeed" },
      { property: "og:description", content: "Results and formulas for one fish farm cycle." },
    ],
  }),
  component: CycleDetail,
});

function CycleDetail() {
  const { id } = Route.useParams();
  const hydrated = useHydrated();
  const cycles = useCycles();
  const s = useSettings();
  if (!hydrated) return <div className="h-96 animate-pulse rounded-3xl bg-muted" />;
  const c = cycles.find((x) => x.id === id);
  if (!c) return (
    <div className="space-y-4 py-16 text-center">
      <p className="font-display text-2xl font-bold">Cycle not found</p>
      <Link to="/records" className="inline-block rounded-full bg-primary px-5 py-3 font-semibold text-primary-foreground">Back to records</Link>
    </div>
  );
  const st = fcrStatus(c, cycles, s);
  return (
    <>
      <PageHeader kicker={`${c.species} · ${c.production_system}`} title={c.cycle_name}
        right={<Link to="/new" search={{ id: c.id }} className="shrink-0 rounded-full bg-muted px-4 py-2 text-[12px] font-semibold ring-1 ring-border">Edit</Link>} />
      {(c.start_date || c.end_date) && <p className="-mt-3 mb-4 px-1 text-[12px] text-muted-foreground">{c.start_date || "?"} → {c.end_date || "?"}</p>}
      <Results cycle={c} status={st.status} statusReason={st.reason} />
      {c.notes && <p className="mt-3 rounded-2xl bg-card p-4 text-sm ring-1 ring-border">{c.notes}</p>}
      <h2 className="mb-3 mt-6 px-1 text-xl font-bold">Things to review</h2>
      <RecCards cycle={c} />
    </>
  );
}
