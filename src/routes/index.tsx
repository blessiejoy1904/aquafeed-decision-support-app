import { createFileRoute, Link, useHydrated } from "@tanstack/react-router";
import { Calculator, Coins, LineChart as LineChartIcon } from "lucide-react";
import { useState } from "react";
import { CartesianGrid, Line, LineChart, ReferenceLine, XAxis, YAxis } from "recharts";
import { useCycles, useSettings, updateSettings, sortChrono, saveCycle } from "@/lib/store";
import { useFormat, useT } from "@/lib/i18n";
import { fcrStatus } from "@/lib/insights";
import { calc } from "@/lib/calc";
import { Results, StatusPill } from "@/components/Results";
import { PageHeader } from "@/components/AppShell";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Aquafeed Decision Support — FCR & feed cost dashboard" },
      { name: "description", content: "Farm notebook and FCR calculator for fish farmers. Track feed, costs and margins per cycle — data stays on your device." },
      { property: "og:title", content: "Aquafeed Decision Support" },
      { property: "og:description", content: "Calculate FCR, understand feed costs and monitor your fish farm cycles." },
    ],
  }),
  component: Dashboard,
});

const TREND_CHART_CONFIG = {
  fcr: { label: "FCR", color: "var(--primary)" },
} satisfies ChartConfig;

function loadSampleDemo() {
  const daysAgo = (n: number) => new Date(Date.now() - n * 86400000).toISOString().slice(0, 10);
  saveCycle({
    cycle_name: "Pond 1 · Batch A",
    species: "Tilapia",
    production_system: "Pond",
    start_date: daysAgo(230),
    end_date: daysAgo(120),
    notes: "Previous cycle for trend comparison.",
    initial_biomass_kg: 450,
    final_biomass_kg: 2950,
    feed_consumed_kg: 4050,
    feed_price_per_kg: 53,
    selling_price_per_kg: 130,
    fish_stocked: 7500,
    fish_harvested: 6675,
    avg_final_weight_g: 442,
    additional_costs: [
      { name: "Electricity / Aeration", amount: 20000 },
      { name: "Labor & Sampling", amount: 17000 },
    ],
  });
  saveCycle({
    cycle_name: "Pond 1 · Sample Demonstration",
    species: "Tilapia",
    production_system: "Pond",
    start_date: daysAgo(110),
    end_date: daysAgo(0),
    notes: "Demonstration batch showing FCR and financial breakdown.",
    initial_biomass_kg: 500,
    final_biomass_kg: 3500,
    feed_consumed_kg: 4200,
    feed_price_per_kg: 55,
    selling_price_per_kg: 135,
    fish_stocked: 8000,
    fish_harvested: 7420,
    avg_final_weight_g: 472,
    additional_costs: [
      { name: "Electricity / Aeration", amount: 22000 },
      { name: "Labor & Sampling", amount: 18000 },
    ],
  });
  updateSettings({ onboarded: true });
}

function Dashboard() {
  const hydrated = useHydrated();
  const cycles = useCycles();
  const s = useSettings();
  const t = useT();
  const f = useFormat();
  const [selectedId, setSelectedId] = useState<string | null>(null);

  if (!hydrated) return <div className="h-96 animate-pulse rounded-3xl bg-muted" aria-label="Loading" />;

  if (!cycles.length) {
    const benefits = [
      { Icon: Calculator, t: t("b1"), d: t("b1d") },
      { Icon: Coins, t: t("b2"), d: t("b2d") },
      { Icon: LineChartIcon, t: t("b3"), d: t("b3d") },
    ];
    return (
      <div className="flex min-h-[70vh] flex-col justify-center gap-6">
        <PageHeader kicker="Farm notebook · FCR" title={t("welcome")} />
        <ul className="space-y-3">
          {benefits.map(({ Icon, t: title, d }) => (
            <li key={title} className="flex gap-4 rounded-2xl bg-card p-4 ring-1 ring-border">
              <span className="grid size-11 shrink-0 place-items-center rounded-full bg-accent text-accent-foreground"><Icon className="size-5" aria-hidden /></span>
              <div><p className="font-display text-lg font-bold">{title}</p><p className="text-[13px] text-muted-foreground">{d}</p></div>
            </li>
          ))}
        </ul>
        <div className="flex flex-col gap-2.5">
          <Link to="/new" onClick={() => updateSettings({ onboarded: true })} className="hero-panel flex min-h-14 items-center justify-center rounded-full text-base font-semibold">
            {t("start")}
          </Link>
          <button
            type="button"
            onClick={loadSampleDemo}
            className="flex min-h-12 items-center justify-center rounded-full border border-border bg-card text-sm font-semibold text-foreground transition-colors hover:bg-accent"
          >
            Load Sample Demo Batch
          </button>
        </div>
        <p className="text-center text-[11px] text-muted-foreground">No account needed. Your records stay on this device.</p>
      </div>
    );
  }

  const ordered = sortChrono(cycles);
  const active = (selectedId && ordered.find((c) => c.id === selectedId)) || ordered.at(-1)!;
  const st = fcrStatus(active, cycles, s);
  const days = calc(active).duration_days;

  const trendData = ordered.map((c) => {
    const r = calc(c);
    return {
      id: c.id,
      name: c.cycle_name.length > 14 ? `${c.cycle_name.slice(0, 12)}…` : c.cycle_name,
      fcr: Number.isFinite(r.fcr) ? Number(r.fcr.toFixed(2)) : null,
    };
  });

  return (
    <div className="space-y-5">
      <PageHeader
        kicker={`${active.species} · ${active.production_system}`}
        title={`${active.cycle_name}${days != null ? ` · ${days} days` : ""}`}
        right={<Link to="/cycle/$id" params={{ id: active.id }} className="shrink-0 rounded-full bg-muted px-3 py-2 text-[11px] font-semibold ring-1 ring-border">Details</Link>}
      />

      {ordered.length > 1 && (
        <div className="flex items-center justify-between gap-2 rounded-2xl bg-card px-3.5 py-2.5 ring-1 ring-border">
          <label htmlFor="dash-cycle-select" className="label-caps text-muted-foreground shrink-0">Viewing cycle</label>
          <select
            id="dash-cycle-select"
            value={active.id}
            onChange={(e) => setSelectedId(e.target.value)}
            className="min-h-9 max-w-[65%] rounded-xl bg-popover px-2.5 text-xs font-semibold ring-1 ring-input"
          >
            {[...ordered].reverse().map((c) => (
              <option key={c.id} value={c.id}>{c.cycle_name}</option>
            ))}
          </select>
        </div>
      )}

      <Results cycle={active} status={st.status} statusReason={st.reason} />

      {ordered.length > 1 && (
        <section className="space-y-4 pt-1">
          <div className="rounded-2xl bg-card p-4 ring-1 ring-border space-y-2.5">
            <div className="flex items-center justify-between">
              <p className="label-caps text-muted-foreground">FCR Trend Across Cycles</p>
              <span className="text-[11px] text-muted-foreground">{ordered.length} cycles</span>
            </div>
            <ChartContainer config={TREND_CHART_CONFIG} className="h-44 w-full aspect-auto">
              <LineChart data={trendData} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid vertical={false} strokeDasharray="3 3" />
                <XAxis dataKey="name" tickLine={false} axisLine={false} tick={{ fontSize: 10 }} />
                <YAxis domain={["auto", "auto"]} tickLine={false} axisLine={false} width={34} tick={{ fontSize: 10 }} />
                {s.targetFcr != null && (
                  <ReferenceLine y={s.targetFcr} stroke="var(--success)" strokeDasharray="4 4" />
                )}
                {s.warningFcr != null && (
                  <ReferenceLine y={s.warningFcr} stroke="var(--warning)" strokeDasharray="4 4" />
                )}
                <ChartTooltip
                  content={
                    <ChartTooltipContent
                      formatter={(value) => <span className="font-mono font-semibold">{Number(value).toFixed(2)}</span>}
                    />
                  }
                />
                <Line type="monotone" dataKey="fcr" stroke="var(--primary)" strokeWidth={2.5} dot={{ r: 4 }} activeDot={{ r: 6 }} />
              </LineChart>
            </ChartContainer>
          </div>

          <div className="rounded-2xl bg-card p-4 ring-1 ring-border space-y-3">
            <div className="flex items-center justify-between border-b border-border pb-2">
              <p className="label-caps text-muted-foreground">All Cycles Comparison</p>
              <Link to="/records" className="text-[11px] font-semibold text-primary underline">Manage all</Link>
            </div>
            <Table className="text-xs">
              <TableHeader>
                <TableRow className="text-[11px]">
                  <TableHead className="h-8 px-1">Cycle</TableHead>
                  <TableHead className="h-8 px-1 text-right">FCR</TableHead>
                  <TableHead className="h-8 px-1 text-right">Status</TableHead>
                  <TableHead className="h-8 px-1 text-right">Margin / Profit</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody className="text-[12px]">
                {[...ordered].reverse().map((c) => {
                  const cr = calc(c);
                  const cst = fcrStatus(c, cycles, s);
                  const val = cr.hasOtherCosts ? cr.profit : cr.feed_margin;
                  const isSelected = c.id === active.id;
                  return (
                    <TableRow
                      key={c.id}
                      onClick={() => setSelectedId(c.id)}
                      className={`cursor-pointer ${isSelected ? "bg-accent/50" : ""}`}
                    >
                      <TableCell className="px-1 py-2.5 font-medium">
                        <span className="block truncate max-w-[115px]">{c.cycle_name}</span>
                        <span className="text-[10px] text-muted-foreground">{c.species} · {f.num(cr.gain)} kg</span>
                      </TableCell>
                      <TableCell className="px-1 py-2.5 text-right font-bold">{f.fcr(cr.fcr)}</TableCell>
                      <TableCell className="px-1 py-2.5 text-right">
                        <StatusPill status={cst.status} />
                      </TableCell>
                      <TableCell className={`px-1 py-2.5 text-right font-semibold ${val >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-destructive"}`}>
                        {f.money(val)}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </section>
      )}
    </div>
  );
}
