import { calc, type Cycle } from "./calc";
import type { Settings } from "./store";

export type Status = "on_track" | "monitor" | "attention" | "info";

export function fcrStatus(c: Cycle, all: Cycle[], s: Settings): { status: Status; reason: string } {
  const r = calc(c);
  if (!Number.isFinite(r.fcr)) return { status: "info", reason: "FCR could not be calculated." };
  if (s.targetFcr != null && s.warningFcr != null) {
    if (r.fcr <= s.targetFcr) return { status: "on_track", reason: `FCR ${r.fcr.toFixed(2)} is at or below your target of ${s.targetFcr.toFixed(2)}.` };
    if (r.fcr <= s.warningFcr) return { status: "monitor", reason: `FCR ${r.fcr.toFixed(2)} is above your target (${s.targetFcr.toFixed(2)}) but within your warning level (${s.warningFcr.toFixed(2)}).` };
    return { status: "attention", reason: `FCR ${r.fcr.toFixed(2)} is above your warning level of ${s.warningFcr.toFixed(2)}.` };
  }
  const prev = previousComparable(c, all);
  if (prev) {
    const p = calc(prev).fcr;
    const ch = (r.fcr - p) / p;
    if (ch >= 0.2) return { status: "attention", reason: `FCR is ${(ch * 100).toFixed(0)}% higher than your previous cycle (${p.toFixed(2)}).` };
    if (ch >= 0.1) return { status: "monitor", reason: `FCR is ${(ch * 100).toFixed(0)}% higher than your previous cycle (${p.toFixed(2)}).` };
  }
  return { status: "info", reason: "FCR calculated from your farm data." };
}

export function previousComparable(c: Cycle, all: Cycle[]): Cycle | undefined {
  const same = all
    .filter((x) => x.id !== c.id && x.species === c.species && x.production_system === c.production_system)
    .filter((x) => (x.end_date || x.created_at) < (c.end_date || c.created_at))
    .sort((a, b) => (b.end_date || b.created_at).localeCompare(a.end_date || a.created_at));
  return same[0];
}

export type Rec = { severity: number; title: string; why: string; review: string[] };

export function recommendations(c: Cycle, all: Cycle[], s: Settings, money: (n: number) => string): Rec[] {
  const r = calc(c);
  const out: Rec[] = [];
  const prev = previousComparable(c, all);
  const pr = prev ? calc(prev) : null;

  const worsened = pr && Number.isFinite(pr.fcr) && r.fcr > pr.fcr * 1.1;
  const aboveWarn = s.warningFcr != null && r.fcr > s.warningFcr;
  if (aboveWarn || worsened) {
    out.push({
      severity: 3,
      title: "Review feeding before changing feeding rates",
      why: aboveWarn
        ? `FCR is ${r.fcr.toFixed(2)}, above your warning level of ${s.warningFcr!.toFixed(2)}.`
        : `FCR went from ${pr!.fcr.toFixed(2)} to ${r.fcr.toFixed(2)} compared with your previous ${c.species} cycle.`,
      review: ["Feeding rate and schedule", "Feed wastage", "Accuracy of biomass estimates", "Fish size / growth stage", "Stocking density", "Water quality", "Fish health", "Feed storage and quality"],
    });
  }
  if (pr && Number.isFinite(pr.fcr) && Math.abs(r.fcr - pr.fcr) / pr.fcr >= 0.3) {
    out.push({
      severity: 2,
      title: "Check your records first",
      why: `FCR changed by ${((Math.abs(r.fcr - pr.fcr) / pr.fcr) * 100).toFixed(0)}% (${pr.fcr.toFixed(2)} → ${r.fcr.toFixed(2)}). Large changes are often from measurement.`,
      review: ["Biomass sampling method", "Weighing records", "Feed records"],
    });
  }
  if (pr && Math.abs(r.fcr - pr.fcr) / pr.fcr < 0.05 && r.feed_cost_per_kg_gain > pr.feed_cost_per_kg_gain * 1.1) {
    out.push({
      severity: 2,
      title: "Feed cost rose while FCR stayed steady",
      why: `Feed cost per kg gain went from ${money(pr.feed_cost_per_kg_gain)} to ${money(r.feed_cost_per_kg_gain)}, but FCR barely changed. This points to feed price, not performance.`,
      review: ["Feed price per kg", "Feed supplier options"],
    });
  }
  const chain = all
    .filter((x) => x.species === c.species && x.production_system === c.production_system)
    .sort((a, b) => (a.end_date || a.created_at).localeCompare(b.end_date || b.created_at));
  const i = chain.findIndex((x) => x.id === c.id);
  if (i >= 2) {
    const [a, b, c2] = chain.slice(i - 2, i + 1).map((x) => calc(x).fcr) as [number, number, number];
    const f = [a, b, c2];
    if (b > a && c2 > b) {
      out.push({
        severity: 2,
        title: "FCR has risen two cycles in a row",
        why: `FCR went ${f.map((x) => x.toFixed(2)).join(" → ")} over your last three ${c.species} cycles.`,
        review: ["Stocking density", "Feed quality and storage"],
      });
    }
  }
  if (r.survival_pct == null) {
    out.push({ severity: 1, title: "Add fish counts to track survival", why: "Fish stocked or harvested was not entered for this cycle.", review: ["Mortality records", "Stocking and harvest counts"] });
  } else if (s.targetSurvival != null && r.survival_pct < s.targetSurvival) {
    out.push({ severity: 2, title: "Survival below your target", why: `Survival was ${r.survival_pct.toFixed(1)}%, below your target of ${s.targetSurvival}%.`, review: ["Mortality records", "Water quality logs", "Talk to a qualified aquaculture professional about fish health"] });
  }
  return out.sort((a, b) => b.severity - a.severity).slice(0, 3);
}
