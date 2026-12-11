import { createFileRoute, useHydrated } from "@tanstack/react-router";
import { useRef } from "react";
import { toast } from "sonner";
import { Download, Upload } from "lucide-react";
import { useSettings, updateSettings, getCycles, replaceAll, type Settings } from "@/lib/store";
import { calc, type Cycle } from "@/lib/calc";
import { PageHeader } from "@/components/AppShell";

export const Route = createFileRoute("/settings")({
  head: () => ({
    meta: [
      { title: "Settings & Help — Aquafeed Decision Support" },
      { name: "description", content: "Set currency, FCR targets and language. Export CSV, back up and restore your data. Learn how FCR works." },
      { property: "og:title", content: "Settings & Help — Aquafeed" },
      { property: "og:description", content: "Targets, backups and plain-language help on FCR and feed costs." },
    ],
  }),
  component: SettingsPage,
});

function download(name: string, data: string, type: string) {
  const url = URL.createObjectURL(new Blob([data], { type }));
  const a = document.createElement("a");
  a.href = url; a.download = name; a.click();
  URL.revokeObjectURL(url);
}

const COLS = ["id", "cycle_name", "species", "production_system", "start_date", "end_date", "initial_biomass_kg", "final_biomass_kg", "feed_consumed_kg", "feed_price_per_kg", "selling_price_per_kg", "fish_stocked", "fish_harvested", "avg_final_weight_g", "additional_costs_total", "biomass_gain_kg", "fcr", "feed_cost", "feed_cost_per_kg_gain", "estimated_revenue", "total_cost", "feed_margin", "estimated_profit", "margin_pct", "cost_per_kg_harvested", "survival_pct", "notes", "created_at", "updated_at"];

function toCsv(cycles: Cycle[]) {
  const esc = (v: unknown) => { const s = v == null || (typeof v === "number" && !Number.isFinite(v)) ? "" : String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const rows = cycles.map((c) => {
    const r = calc(c);
    const m: Record<string, unknown> = { ...c, additional_costs_total: r.additional_total, biomass_gain_kg: r.gain, fcr: r.fcr, feed_cost: r.feed_cost, feed_cost_per_kg_gain: r.feed_cost_per_kg_gain, estimated_revenue: r.revenue, total_cost: r.total_cost, feed_margin: r.feed_margin, estimated_profit: r.hasOtherCosts ? r.profit : "", margin_pct: r.margin_pct, cost_per_kg_harvested: r.cost_per_kg_harvested, survival_pct: r.survival_pct };
    return COLS.map((k) => esc(m[k])).join(",");
  });
  return "\uFEFF" + [COLS.join(","), ...rows].join("\r\n");
}

function isCycle(x: any): x is Cycle {
  return x && typeof x.id === "string" && typeof x.cycle_name === "string" && ["initial_biomass_kg", "final_biomass_kg", "feed_consumed_kg", "feed_price_per_kg", "selling_price_per_kg"].every((k) => typeof x[k] === "number") && Array.isArray(x.additional_costs);
}

function SettingsPage() {
  const hydrated = useHydrated();
  const s = useSettings();
  const fileRef = useRef<HTMLInputElement>(null);
  if (!hydrated) return <div className="h-96 animate-pulse rounded-3xl bg-muted" />;

  const numSet = (k: keyof Settings) => (e: React.ChangeEvent<HTMLInputElement>) =>
    updateSettings({ [k]: e.target.value === "" ? null : Number(e.target.value) } as Partial<Settings>);

  async function onRestore(file: File) {
    try {
      const data = JSON.parse(await file.text());
      const list = Array.isArray(data) ? data : data.cycles;
      if (!Array.isArray(list) || !list.every(isCycle)) throw new Error();
      if (!confirm(`Replace your ${getCycles().length} cycles with ${list.length} from the backup?`)) return;
      replaceAll(list);
      if (data.settings) updateSettings(data.settings);
      toast.success(`Restored ${list.length} cycles`);
    } catch { toast.error("This file is not a valid Aquafeed backup."); }
  }

  const card = "space-y-3 rounded-[20px] bg-card p-4 ring-1 ring-border";
  const inp = "w-full min-h-12 rounded-xl bg-popover px-3 text-base ring-1 ring-input";
  const btn = "flex min-h-12 items-center justify-center gap-2 rounded-xl bg-muted px-3 text-sm font-semibold ring-1 ring-border";
  return (
    <>
      <PageHeader kicker="Preferences" title="Settings & Help" />
      <div className="space-y-4">
        <section className={card}>
          <h2 className="text-lg font-bold">General</h2>
          <div className="grid grid-cols-2 gap-3">
            <label className="block"><span className="label-caps text-muted-foreground">Currency</span>
              <select value={s.currency} onChange={(e) => updateSettings({ currency: e.target.value })} className={inp}>
                {["PHP", "USD", "IDR", "VND", "THB", "MYR", "INR", "BDT", "EUR"].map((c) => <option key={c}>{c}</option>)}
              </select></label>
            <label className="block"><span className="label-caps text-muted-foreground">Language</span>
              <select value={s.lang} onChange={(e) => updateSettings({ lang: e.target.value as Settings["lang"] })} className={inp}>
                <option value="en">English</option><option value="fil">Filipino</option>
              </select></label>
            <label className="col-span-2 block"><span className="label-caps text-muted-foreground">Appearance</span>
              <select value={s.theme} onChange={(e) => updateSettings({ theme: e.target.value as Settings["theme"] })} className={inp}>
                <option value="light">Light</option><option value="dark">Dark</option>
              </select></label>
          </div>
        </section>

        <section className={card}>
          <h2 className="text-lg font-bold">Targets</h2>
          <p className="text-[12px] text-muted-foreground">App defaults, not biological standards. Set your own based on species, system and feed. Leave blank to turn off.</p>
          <div className="grid grid-cols-3 gap-3">
            <label className="block"><span className="label-caps text-muted-foreground">Target FCR</span><input inputMode="decimal" value={s.targetFcr ?? ""} onChange={numSet("targetFcr")} className={inp} /></label>
            <label className="block"><span className="label-caps text-muted-foreground">Warning FCR</span><input inputMode="decimal" value={s.warningFcr ?? ""} onChange={numSet("warningFcr")} className={inp} /></label>
            <label className="block"><span className="label-caps text-muted-foreground">Survival %</span><input inputMode="decimal" placeholder="—" value={s.targetSurvival ?? ""} onChange={numSet("targetSurvival")} className={inp} /></label>
          </div>
        </section>

        <section className={card}>
          <h2 className="text-lg font-bold">Your data</h2>
          <p className="text-[12px] text-muted-foreground">Everything is stored only on this device. Back up regularly.</p>
          <div className="grid grid-cols-2 gap-2">
            <button className={btn} onClick={() => download(`aquafeed-${new Date().toISOString().slice(0, 10)}.csv`, toCsv(getCycles()), "text/csv;charset=utf-8")}><Download className="size-4" />Export CSV</button>
            <button className={btn} onClick={() => download(`aquafeed-backup-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify({ version: 1, cycles: getCycles(), settings: s }, null, 2), "application/json")}><Download className="size-4" />Backup JSON</button>
            <button className={`${btn} col-span-2`} onClick={() => fileRef.current?.click()}><Upload className="size-4" />Restore from backup</button>
            <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) onRestore(f); e.target.value = ""; }} />
          </div>
        </section>

        <section className={card}>
          <h2 className="text-lg font-bold">Help</h2>
          {[
            ["What is FCR?", "Feed Conversion Ratio = feed used ÷ biomass gained. An FCR of 1.45 means 1.45 kg of feed grew 1 kg of fish. Lower means less feed per kilo."],
            ["Feed cost per kg gain", "How much you spent on feed to grow 1 kg of fish (FCR × feed price). Useful for comparing feeds and cycles."],
            ["Feed margin vs profit", "Feed margin is estimated revenue minus feed cost only. It is not profit. Add other costs (seed, labor, fuel…) to see Estimated Profit/Loss."],
            ["Cost per kg harvested", "Total cost ÷ final biomass. This is your break-even selling price."],
            ["Benchmarks vary", "A good FCR depends on species, system, feed, fish size and management. Compare against your own past cycles first."],
            ["Final biomass", "Include ALL fish harvested or removed during the cycle, including partial harvests."],
          ].map(([q, a]) => (
            <details key={q} className="rounded-xl bg-muted p-3">
              <summary className="cursor-pointer font-semibold">{q}</summary>
              <p className="mt-2 text-sm">{a}</p>
            </details>
          ))}
        </section>
      </div>
    </>
  );
}
