import { createFileRoute, useNavigate, useHydrated } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { Plus, Trash2, AlertTriangle } from "lucide-react";
import { toast } from "sonner";
import { validate, plausibility, type CycleInput, type Cost } from "@/lib/calc";
import { getCycles, getDraft, saveCycle, setDraft, useCycles } from "@/lib/store";
import { PageHeader } from "@/components/AppShell";
import { Results } from "@/components/Results";

export const Route = createFileRoute("/new")({
  validateSearch: (s: Record<string, unknown>): { id?: string } =>
    typeof s["id"] === "string" ? { id: s["id"] } : {},
  head: () => ({
    meta: [
      { title: "New Cycle — Aquafeed Decision Support" },
      { name: "description", content: "Enter a production cycle and see FCR, feed cost and margin calculated live." },
      { property: "og:title", content: "New Cycle — Aquafeed" },
      { property: "og:description", content: "Live FCR and feed cost calculator for fish farm cycles." },
    ],
  }),
  component: NewCyclePage,
});

const SPECIES = ["Tilapia", "Milkfish (Bangus)", "Catfish (Hito)", "Shrimp", "Carp", "Other"];
const SYSTEMS = ["Pond", "Cage", "Tank", "Pen", "RAS", "Other"];
const COST_PRESETS = ["Seed / fingerlings", "Labor", "Electricity", "Fuel", "Water", "Medicine", "Fertilizer", "Maintenance", "Transportation", "Equipment", "Other"];

type Form = {
  cycle_name: string; species: string; production_system: string; start_date: string; end_date: string; notes: string;
  initial_biomass_kg: string; final_biomass_kg: string; feed_consumed_kg: string; feed_price_per_kg: string; selling_price_per_kg: string;
  fish_stocked: string; fish_harvested: string; avg_final_weight_g: string;
  additional_costs: { name: string; amount: string }[];
};
const EMPTY: Form = {
  cycle_name: "", species: "Tilapia", production_system: "Pond", start_date: "", end_date: "", notes: "",
  initial_biomass_kg: "", final_biomass_kg: "", feed_consumed_kg: "", feed_price_per_kg: "", selling_price_per_kg: "",
  fish_stocked: "", fish_harvested: "", avg_final_weight_g: "", additional_costs: [],
};
const n = (v: string) => (v.trim() === "" ? NaN : Number(v));
const opt = (v: string) => (v.trim() === "" ? null : Number(v));
const s = (v: number | null | undefined) => (v == null || !Number.isFinite(v) ? "" : String(v));

function toInput(f: Form): CycleInput {
  return {
    cycle_name: f.cycle_name, species: f.species, production_system: f.production_system, start_date: f.start_date, end_date: f.end_date, notes: f.notes,
    initial_biomass_kg: n(f.initial_biomass_kg), final_biomass_kg: n(f.final_biomass_kg), feed_consumed_kg: n(f.feed_consumed_kg),
    feed_price_per_kg: n(f.feed_price_per_kg), selling_price_per_kg: n(f.selling_price_per_kg),
    fish_stocked: opt(f.fish_stocked), fish_harvested: opt(f.fish_harvested), avg_final_weight_g: opt(f.avg_final_weight_g),
    additional_costs: f.additional_costs.map((c): Cost => ({ name: c.name, amount: n(c.amount) })),
  };
}
function fromInput(c: CycleInput): Form {
  return {
    ...c,
    initial_biomass_kg: s(c.initial_biomass_kg), final_biomass_kg: s(c.final_biomass_kg), feed_consumed_kg: s(c.feed_consumed_kg),
    feed_price_per_kg: s(c.feed_price_per_kg), selling_price_per_kg: s(c.selling_price_per_kg),
    fish_stocked: s(c.fish_stocked), fish_harvested: s(c.fish_harvested), avg_final_weight_g: s(c.avg_final_weight_g),
    additional_costs: c.additional_costs.map((x) => ({ name: x.name, amount: s(x.amount) })),
  };
}

function NewCyclePage() {
  const hydrated = useHydrated();
  if (!hydrated) return <div className="h-96 animate-pulse rounded-3xl bg-muted" aria-label="Loading" />;
  return <CycleForm />;
}

function CycleForm() {
  const { id } = Route.useSearch();
  const navigate = useNavigate();
  const cycles = useCycles();
  const [form, setForm] = useState<Form>(() => {
    if (id) { const c = getCycles().find((x) => x.id === id); if (c) return fromInput(c); }
    const d = getDraft();
    return d ? fromInput(d) : EMPTY;
  });
  const [touched, setTouched] = useState(false);
  const [preset, setPreset] = useState<string>("Seed / fingerlings");

  const input = useMemo(() => toInput(form), [form]);
  useEffect(() => { if (!id) setDraft(input); }, [input, id]);

  const errors = validate(input);
  const prev = cycles.filter((c) => c.id !== id);
  const warnings = plausibility(input, prev);
  const valid = Object.keys(errors).length === 0;
  const canPreview = !errors.initial_biomass_kg && !errors.final_biomass_kg && !errors.feed_consumed_kg && !errors.feed_price_per_kg && !errors.selling_price_per_kg;

  const set = (k: keyof Form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  function onSave() {
    setTouched(true);
    if (!valid) { toast.error("Please check the highlighted values."); return; }
    const c = saveCycle(input, id);
    if (!id) setDraft(null);
    toast.success("Cycle saved");
    navigate({ to: "/cycle/$id", params: { id: c.id } });
  }

  const field = (k: keyof CycleInput & keyof Form, label: string, unit: string, ph: string, mode: "decimal" | "numeric" = "decimal") => (
    <Field label={label} unit={unit} error={touched || form[k] !== "" ? errors[k] : undefined} warning={warnings[k]}>
      <input inputMode={mode} type="text" placeholder={ph} value={form[k] as string} onChange={set(k)} className={inputCls} aria-invalid={!!errors[k]} />
    </Field>
  );

  return (
    <>
      <PageHeader kicker={id ? "Edit record" : "Draft autosaves"} title={id ? "Edit Cycle" : "New Cycle"} />
      <div className="space-y-5">
        <Section title="About this cycle">
          <Field label="Cycle name" error={touched ? errors.cycle_name : undefined}>
            <input placeholder="e.g. Pond 2 – Batch 04" value={form.cycle_name} onChange={set("cycle_name")} className={inputCls} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Species"><select value={form.species} onChange={set("species")} className={inputCls}>{SPECIES.map((x) => <option key={x}>{x}</option>)}</select></Field>
            <Field label="System"><select value={form.production_system} onChange={set("production_system")} className={inputCls}>{SYSTEMS.map((x) => <option key={x}>{x}</option>)}</select></Field>
            <Field label="Start date"><input type="date" value={form.start_date} onChange={set("start_date")} className={inputCls} /></Field>
            <Field label="End date" error={errors.end_date}><input type="date" value={form.end_date} onChange={set("end_date")} className={inputCls} /></Field>
          </div>
        </Section>

        <Section title="Fish & feed">
          {field("initial_biomass_kg", "Initial biomass", "kg", "e.g. 525")}
          {field("final_biomass_kg", "Final biomass", "kg", "e.g. 875")}
          <p className="-mt-1 text-[11px] text-muted-foreground">Include ALL fish harvested or removed, including partial harvests.</p>
          {field("feed_consumed_kg", "Feed used", "kg", "e.g. 507.5")}
          {field("feed_price_per_kg", "Feed price", "per kg", "e.g. 60")}
          {field("selling_price_per_kg", "Selling price", "per kg", "e.g. 150")}
        </Section>

        <Section title="Fish counts (optional)">
          <div className="grid grid-cols-2 gap-3">
            {field("fish_stocked", "Stocked", "fish", "e.g. 5000", "numeric")}
            {field("fish_harvested", "Harvested", "fish", "e.g. 4500", "numeric")}
          </div>
          {field("avg_final_weight_g", "Avg final weight", "g", "e.g. 250")}
        </Section>

        <Section title="Other costs (optional)">
          {form.additional_costs.map((c, i) => (
            <div key={i} className="flex items-end gap-2">
              <Field label="Cost" className="flex-1">
                <input value={c.name} onChange={(e) => setForm((f) => ({ ...f, additional_costs: f.additional_costs.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)) }))} className={inputCls} />
              </Field>
              <Field label="Amount" className="w-32">
                <input inputMode="decimal" placeholder="0" value={c.amount} onChange={(e) => setForm((f) => ({ ...f, additional_costs: f.additional_costs.map((x, j) => (j === i ? { ...x, amount: e.target.value } : x)) }))} className={inputCls} />
              </Field>
              <button aria-label={`Remove ${c.name}`} onClick={() => setForm((f) => ({ ...f, additional_costs: f.additional_costs.filter((_, j) => j !== i) }))} className="grid size-12 shrink-0 place-items-center rounded-xl bg-muted ring-1 ring-border"><Trash2 className="size-4" /></button>
            </div>
          ))}
          {errors.additional_costs && <p className="text-[12px] text-destructive">{errors.additional_costs}</p>}
          <div className="flex gap-2">
            <select aria-label="Cost type" value={preset} onChange={(e) => setPreset(e.target.value)} className={`${inputCls} flex-1`}>{COST_PRESETS.map((x) => <option key={x}>{x}</option>)}</select>
            <button onClick={() => setForm((f) => ({ ...f, additional_costs: [...f.additional_costs, { name: preset ?? "Other", amount: "" }] }))} className="flex min-h-12 items-center gap-1 rounded-xl bg-accent px-4 text-sm font-semibold text-accent-foreground ring-1 ring-border"><Plus className="size-4" /> Add</button>
          </div>
        </Section>

        <Section title="Notes">
          <textarea rows={3} placeholder="Weather, feed brand, sampling notes…" value={form.notes} onChange={set("notes")} className={inputCls} />
        </Section>

        <div>
          <h2 className="mb-3 px-1 text-xl font-bold">Live results</h2>
          {canPreview && Number.isFinite(input.final_biomass_kg) ? <Results cycle={input} /> : (
            <p className="rounded-2xl bg-card p-4 text-sm text-muted-foreground ring-1 ring-border">Enter biomass, feed and prices to see your results.</p>
          )}
        </div>

        <div className="flex gap-2">
          {!id && <button onClick={() => { setForm(EMPTY); setDraft(null); setTouched(false); }} className="min-h-14 rounded-full bg-muted px-5 font-semibold ring-1 ring-border">Clear</button>}
          <button onClick={onSave} className="hero-panel min-h-14 flex-1 rounded-full text-base font-semibold">{id ? "Save changes" : "Save cycle"}</button>
        </div>
      </div>
    </>
  );
}

const inputCls = "w-full min-h-12 rounded-xl bg-popover px-3 text-base ring-1 ring-input outline-none focus:ring-2 focus:ring-ring aria-[invalid=true]:ring-destructive";

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3 rounded-[20px] bg-card p-4 ring-1 ring-border">
      <h2 className="text-lg font-bold">{title}</h2>
      {children}
    </section>
  );
}

function Field({ label, unit, error, warning, children, className = "" }: { label: string; unit?: string | undefined; error?: string | undefined; warning?: string | undefined; children: React.ReactNode; className?: string }) {
  return (
    <label className={`block ${className}`}>
      <span className="label-caps mb-1 flex justify-between text-muted-foreground"><span>{label}</span>{unit && <span className="normal-case tracking-normal">{unit}</span>}</span>
      {children}
      {error && <span className="mt-1 flex items-center gap-1 text-[12px] font-medium text-destructive"><AlertTriangle className="size-3.5" aria-hidden />{error}</span>}
      {!error && warning && <span className="mt-1 flex items-center gap-1 text-[12px] font-medium text-warning"><AlertTriangle className="size-3.5" aria-hidden />{warning}</span>}
    </label>
  );
}
