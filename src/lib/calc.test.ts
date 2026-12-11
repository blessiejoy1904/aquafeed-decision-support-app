import { describe, expect, it } from "vitest";
import { calc, validate, type CycleInput } from "./calc";

const base: CycleInput = {
  cycle_name: "T", species: "Tilapia", production_system: "Pond", start_date: "2026-01-01", end_date: "2026-04-01",
  notes: "", initial_biomass_kg: 525, final_biomass_kg: 875, feed_consumed_kg: 507.5,
  feed_price_per_kg: 60, selling_price_per_kg: 150, additional_costs: [],
};

describe("calc", () => {
  it("feed-only values", () => {
    const r = calc(base);
    expect(r.gain).toBe(350);
    expect(r.fcr.toFixed(2)).toBe("1.45");
    expect(r.feed_cost).toBe(30450);
    expect(r.feed_cost_per_kg_gain).toBeCloseTo(87);
    expect(r.revenue).toBe(131250);
    expect(r.feed_margin).toBe(100800);
  });
  it("with other costs", () => {
    const r = calc({ ...base, additional_costs: [{ name: "Seed", amount: 25000 }, { name: "Labor", amount: 20000 }] });
    expect(r.total_cost).toBe(75450);
    expect(r.profit).toBe(55800);
    expect(r.margin_pct!.toFixed(1)).toBe("42.5");
    expect(r.cost_per_kg_harvested.toFixed(2)).toBe("86.23");
  });
  it("edge cases", () => {
    expect(validate({ ...base, final_biomass_kg: 525 }).final_biomass_kg).toBeTruthy();
    expect(validate({ ...base, feed_consumed_kg: 0 }).feed_consumed_kg).toBeTruthy();
    expect(calc({ ...base, selling_price_per_kg: 0 }).margin_pct).toBeNull();
    expect(calc({ ...base, final_biomass_kg: 875 + 100 }).gain).toBe(450);
  });
});
