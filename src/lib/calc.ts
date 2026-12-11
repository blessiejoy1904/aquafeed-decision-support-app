export type Cost = { name: string; amount: number };

export type Cycle = {
  id: string;
  cycle_name: string;
  species: string;
  production_system: string;
  start_date: string;
  end_date: string;
  notes: string;
  created_at: string;
  updated_at: string;
  initial_biomass_kg: number;
  final_biomass_kg: number;
  feed_consumed_kg: number;
  feed_price_per_kg: number;
  selling_price_per_kg: number;
  fish_stocked?: number | null;
  fish_harvested?: number | null;
  avg_final_weight_g?: number | null;
  additional_costs: Cost[];
};

export type CycleInput = Omit<Cycle, "id" | "created_at" | "updated_at">;

export function calc(c: Pick<Cycle, "initial_biomass_kg" | "final_biomass_kg" | "feed_consumed_kg" | "feed_price_per_kg" | "selling_price_per_kg" | "additional_costs"> & Partial<Cycle>) {
  const gain = c.final_biomass_kg - c.initial_biomass_kg;
  const fcr = gain > 0 ? c.feed_consumed_kg / gain : NaN;
  const feed_cost = c.feed_consumed_kg * c.feed_price_per_kg;
  const feed_cost_per_kg_gain = gain > 0 ? feed_cost / gain : NaN;
  const revenue = c.final_biomass_kg * c.selling_price_per_kg;
  const additional_total = (c.additional_costs ?? []).reduce((s, x) => s + (Number.isFinite(x.amount) ? x.amount : 0), 0);
  const total_cost = feed_cost + additional_total;
  const feed_margin = revenue - feed_cost;
  const profit = revenue - total_cost;
  const margin_pct = revenue === 0 ? null : (profit / revenue) * 100;
  const cost_per_kg_harvested = c.final_biomass_kg > 0 ? total_cost / c.final_biomass_kg : NaN;
  const survival_pct =
    c.fish_stocked && c.fish_harvested != null && c.fish_stocked > 0 ? (c.fish_harvested / c.fish_stocked) * 100 : null;
  let duration_days: number | null = null;
  if (c.start_date && c.end_date) {
    const d = (Date.parse(c.end_date) - Date.parse(c.start_date)) / 86400000;
    duration_days = Number.isFinite(d) ? Math.round(d) : null;
  }
  return {
    gain, fcr, feed_cost, feed_cost_per_kg_gain, revenue, additional_total, total_cost,
    feed_margin, profit, margin_pct, cost_per_kg_harvested, survival_pct, duration_days,
    hasOtherCosts: additional_total > 0,
  };
}
export type Calc = ReturnType<typeof calc>;

export type FieldErrors = Partial<Record<keyof CycleInput, string>>;

export function validate(c: CycleInput): FieldErrors {
  const e: FieldErrors = {};
  const msg = "Please check this value.";
  const nums: (keyof CycleInput)[] = ["initial_biomass_kg", "final_biomass_kg", "feed_consumed_kg", "feed_price_per_kg", "selling_price_per_kg"];
  for (const k of nums) if (!Number.isFinite(c[k] as number)) e[k] = "Please enter a number.";
  if (!c.cycle_name.trim()) e.cycle_name = "Please give this cycle a name.";
  if (!e.initial_biomass_kg && c.initial_biomass_kg < 0) e.initial_biomass_kg = msg;
  if (!e.final_biomass_kg && !e.initial_biomass_kg && c.final_biomass_kg <= c.initial_biomass_kg)
    e.final_biomass_kg = "Final biomass must be more than initial biomass.";
  if (!e.feed_consumed_kg && c.feed_consumed_kg <= 0) e.feed_consumed_kg = "Feed used must be more than 0.";
  if (!e.feed_price_per_kg && c.feed_price_per_kg < 0) e.feed_price_per_kg = msg;
  if (!e.selling_price_per_kg && c.selling_price_per_kg < 0) e.selling_price_per_kg = msg;
  if (c.start_date && c.end_date && Date.parse(c.end_date) <= Date.parse(c.start_date))
    e.end_date = "End date must be after the start date.";
  if (c.additional_costs.some((x) => !Number.isFinite(x.amount) || x.amount < 0)) e.additional_costs = msg;
  return e;
}

/** Non-blocking plausibility checks against the user's own history. */
export function plausibility(c: CycleInput, prev: Cycle[]): Partial<Record<keyof CycleInput, string>> {
  const w: Partial<Record<keyof CycleInput, string>> = {};
  const m = "This looks unusual. Please check this value.";
  const r = calc(c);
  if (Number.isFinite(r.fcr) && (r.fcr < 0.8 || r.fcr > 4)) w.feed_consumed_kg = m;
  if (!prev.length) return w;
  const avg = (k: keyof Cycle) => prev.reduce((s, p) => s + (p[k] as number), 0) / prev.length;
  const off = (v: number, a: number, x: number) => a > 0 && v > 0 && (v / a > x || a / v > x);
  if (off(c.feed_price_per_kg, avg("feed_price_per_kg"), 5)) w.feed_price_per_kg = m;
  if (off(c.selling_price_per_kg, avg("selling_price_per_kg"), 5)) w.selling_price_per_kg = m;
  if (off(c.initial_biomass_kg, avg("initial_biomass_kg"), 10)) w.initial_biomass_kg = m;
  if (off(c.final_biomass_kg, avg("final_biomass_kg"), 10)) w.final_biomass_kg = m;
  return w;
}
