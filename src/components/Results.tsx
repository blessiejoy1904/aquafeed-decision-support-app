import { CheckCircle2, AlertTriangle, AlertOctagon, Info, HelpCircle } from "lucide-react";
import { Bar, BarChart, CartesianGrid, Cell, ReferenceLine, XAxis, YAxis } from "recharts";
import { calc, type Cycle, type CycleInput } from "@/lib/calc";
import { useFormat, useT } from "@/lib/i18n";
import { useSettings } from "@/lib/store";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { Status } from "@/lib/insights";

const STATUS: Record<Status, { label: string; Icon: typeof Info }> = {
  on_track: { label: "On Track", Icon: CheckCircle2 },
  monitor: { label: "Monitor", Icon: AlertTriangle },
  attention: { label: "Needs Attention", Icon: AlertOctagon },
  info: { label: "Calculated", Icon: Info },
};

export function StatusPill({ status, onDark }: { status: Status; onDark?: boolean }) {
  const { label, Icon } = STATUS[status];
  const tone = onDark
    ? "bg-primary-foreground/15 text-primary-foreground ring-primary-foreground/20"
    : status === "on_track"
      ? "bg-accent text-accent-foreground ring-border"
      : status === "monitor"
        ? "bg-warning/15 text-foreground ring-warning/40"
        : status === "attention"
          ? "bg-destructive/12 text-destructive ring-destructive/30"
          : "bg-muted text-foreground ring-border";
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] ring-1 ${tone}`}>
      <Icon className="size-3.5" aria-hidden /> {label}
    </span>
  );
}

function Tip({ text }: { text: string }) {
  return (
    <Popover>
      <PopoverTrigger aria-label="What is this?" className="grid size-8 -m-1 shrink-0 place-items-center rounded-full bg-muted text-foreground ring-1 ring-border">
        <HelpCircle className="size-3.5" />
      </PopoverTrigger>
      <PopoverContent className="text-sm">{text}</PopoverContent>
    </Popover>
  );
}

function Metric({ label, value, unit, tip, highlight }: { label: string; value: string; unit?: string; tip: string; highlight?: boolean }) {
  return (
    <div className={`rounded-2xl p-4 ring-1 ${highlight ? "bg-accent ring-primary/25" : "bg-card ring-border"}`}>
      <div className="flex items-start justify-between gap-2">
        <p className={`label-caps ${highlight ? "text-accent-foreground" : "text-muted-foreground"}`}>{label}</p>
        <Tip text={tip} />
      </div>
      <p className={`mt-2 font-display text-xl font-bold leading-tight break-words ${highlight ? "text-accent-foreground" : ""}`}>
        {value} {unit && <span className="text-sm font-medium text-muted-foreground">{unit}</span>}
      </p>
    </div>
  );
}

const FINANCE_CHART_CONFIG = {
  amount: { label: "Amount" },
  revenue: { label: "Est. Revenue", color: "var(--primary)" },
  feed: { label: "Feed Cost", color: "var(--signal)" },
  other: { label: "Other Costs", color: "var(--warning)" },
  margin: { label: "Margin", color: "var(--success)" },
  loss: { label: "Loss", color: "var(--destructive)" },
} satisfies ChartConfig;

function StatusDot({ tone, label }: { tone: "success" | "warning" | "danger" | "neutral"; label: string }) {
  const textCls =
    tone === "success"
      ? "text-emerald-600 dark:text-emerald-400"
      : tone === "warning"
        ? "text-amber-600 dark:text-amber-400"
        : tone === "danger"
          ? "text-destructive"
          : "text-muted-foreground";
  const dotCls =
    tone === "success"
      ? "bg-emerald-500"
      : tone === "warning"
        ? "bg-amber-500"
        : tone === "danger"
          ? "bg-destructive"
          : "bg-muted-foreground";
  return (
    <span className={`inline-flex items-center gap-1.5 text-[11px] font-semibold ${textCls}`}>
      <span className={`size-1.5 rounded-full ${dotCls}`} aria-hidden />
      {label}
    </span>
  );
}

export function Results({ cycle, status, statusReason }: { cycle: CycleInput | Cycle; status?: Status; statusReason?: string }) {
  const r = calc(cycle);
  const f = useFormat();
  const t = useT();
  const s = useSettings();

  const marginLabel = r.hasOtherCosts ? (r.profit < 0 ? "Estimated Loss" : "Estimated Profit") : "Feed Margin";
  const marginValue = r.hasOtherCosts ? r.profit : r.feed_margin;

  // FCR gauge calibrated to user's target/warning settings when available
  const targetFcr = s.targetFcr;
  const warningFcr = s.warningFcr;
  const hasThresholds = targetFcr != null && warningFcr != null && warningFcr > targetFcr;
  const minScale = 0.8;
  const maxScale = hasThresholds ? Math.max(2.4, warningFcr + 0.5) : 2.6;
  const span = maxScale - minScale;
  const toPct = (v: number) => Math.min(Math.max(((v - minScale) / span) * 100, 0), 100);

  const fcrFinite = Number.isFinite(r.fcr);
  const fcrGaugePct = fcrFinite ? Math.min(Math.max(toPct(r.fcr), 3), 97) : 50;
  const optimalEndPct = hasThresholds ? toPct(targetFcr) : 0;
  const monitorWidthPct = hasThresholds ? Math.max(toPct(warningFcr) - optimalEndPct, 0) : 0;
  const attentionWidthPct = hasThresholds ? Math.max(100 - optimalEndPct - monitorWidthPct, 0) : 0;

  const effectiveStatus: Status =
    status ??
    (!fcrFinite
      ? "info"
      : hasThresholds
        ? r.fcr <= targetFcr
          ? "on_track"
          : r.fcr <= warningFcr
            ? "monitor"
            : "attention"
        : "info");

  const fcrTone: "success" | "warning" | "danger" | "neutral" =
    effectiveStatus === "on_track"
      ? "success"
      : effectiveStatus === "monitor"
        ? "warning"
        : effectiveStatus === "attention"
          ? "danger"
          : "neutral";

  const marginTone: "success" | "danger" = marginValue >= 0 ? "success" : "danger";
  const marginStatusText = r.hasOtherCosts
    ? marginValue >= 0
      ? "Profit"
      : "Loss"
    : marginValue >= 0
      ? "Positive"
      : "Negative";

  const financeData = [
    { key: "revenue", name: "Revenue", amount: Number.isFinite(r.revenue) ? r.revenue : 0, fill: "var(--primary)" },
    { key: "feed", name: "Feed", amount: Number.isFinite(r.feed_cost) ? r.feed_cost : 0, fill: "var(--signal)" },
    ...(r.hasOtherCosts
      ? [{ key: "other", name: "Other", amount: r.additional_total, fill: "var(--warning)" }]
      : []),
    {
      key: marginValue >= 0 ? "margin" : "loss",
      name: r.hasOtherCosts ? (marginValue >= 0 ? "Profit" : "Loss") : "Feed Margin",
      amount: Number.isFinite(marginValue) ? marginValue : 0,
      fill: marginValue >= 0 ? "var(--success)" : "var(--destructive)",
    },
  ];

  return (
    <div className="space-y-4">
      {/* 1. Main Hero Panel with FCR and Status Pill */}
      <div className="hero-panel relative overflow-hidden rounded-[22px] p-5 ring-1 ring-border shadow-sm">
        <div className="pointer-events-none absolute -bottom-12 -left-8 size-40 rounded-full bg-signal/25 blur-2xl" />
        <div className="relative">
          <div className="flex items-center justify-between gap-2">
            <p className="label-caps text-primary-foreground/75">Feed conversion ratio</p>
            {status && <StatusPill status={status} onDark />}
          </div>
          <p className="mt-1 font-display text-6xl font-extrabold leading-none">{f.fcr(r.fcr)}</p>
          <p className="mt-2 text-[13px] text-primary-foreground/85">kg feed per kg of fish grown</p>
          {statusReason && (
            <div className="mt-3 rounded-xl bg-primary-foreground/10 p-2.5 backdrop-blur-sm border border-primary-foreground/15">
              <p className="text-[12px] text-primary-foreground/90 font-medium">{statusReason}</p>
            </div>
          )}
        </div>
      </div>

      {/* 2. Visual Chart: FCR Efficiency Gauge */}
      <div className="rounded-2xl bg-card p-4 ring-1 ring-border space-y-2.5">
        <div className="flex items-center justify-between">
          <p className="label-caps text-muted-foreground">FCR Efficiency Gauge</p>
          <span className="text-[11px] font-semibold text-primary">Current: {f.fcr(r.fcr)}</span>
        </div>

        <div className="relative h-4 rounded-full overflow-hidden flex bg-muted">
          {hasThresholds ? (
            <>
              <div style={{ width: `${optimalEndPct}%` }} className="bg-emerald-500/80" title={`On Track (≤ ${targetFcr.toFixed(2)})`} />
              <div style={{ width: `${monitorWidthPct}%` }} className="bg-amber-400/80" title={`Monitor (${targetFcr.toFixed(2)} – ${warningFcr.toFixed(2)})`} />
              <div style={{ width: `${attentionWidthPct}%` }} className="bg-rose-500/80" title={`Needs Attention (> ${warningFcr.toFixed(2)})`} />
            </>
          ) : (
            <div className="w-full bg-primary/35" />
          )}
        </div>

        {fcrFinite && (
          <div className="relative h-2 w-full">
            <div
              className="absolute -top-3.5 -translate-x-1/2 flex flex-col items-center transition-all duration-500"
              style={{ left: `${fcrGaugePct}%` }}
            >
              <span className="size-3.5 rounded-full bg-foreground border-2 border-background shadow-md" />
            </div>
          </div>
        )}

        {hasThresholds ? (
          <div className="flex justify-between text-[11px] font-medium text-muted-foreground pt-1">
            <StatusDot tone="success" label={`On Track (≤${targetFcr.toFixed(2)})`} />
            <StatusDot tone="warning" label={`Monitor (${targetFcr.toFixed(2)}–${warningFcr.toFixed(2)})`} />
            <StatusDot tone="danger" label={`Attention (>${warningFcr.toFixed(2)})`} />
          </div>
        ) : (
          <p className="text-[11px] text-muted-foreground pt-1">
            Scale {minScale.toFixed(1)} – {maxScale.toFixed(1)}. Set FCR targets in Settings to show benchmark zones.
          </p>
        )}
      </div>

      {/* 3. Visual Chart: Revenue, Costs & Margin Bar Chart */}
      <div className="rounded-2xl bg-card p-4 ring-1 ring-border space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <p className="label-caps text-muted-foreground">Revenue & Cost Breakdown</p>
          <span className="text-[11px] font-semibold text-muted-foreground">Est. {f.money(r.revenue)}</span>
        </div>

        <ChartContainer config={FINANCE_CHART_CONFIG} className="h-44 w-full aspect-auto">
          <BarChart data={financeData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
            <CartesianGrid vertical={false} strokeDasharray="3 3" />
            <XAxis dataKey="name" tickLine={false} axisLine={false} tick={{ fontSize: 11 }} />
            <YAxis
              tickLine={false}
              axisLine={false}
              width={56}
              tick={{ fontSize: 10 }}
              tickFormatter={(v: number) => (Math.abs(v) >= 1000 ? `${(v / 1000).toFixed(0)}k` : String(v))}
            />
            <ReferenceLine y={0} stroke="var(--border)" />
            <ChartTooltip
              content={
                <ChartTooltipContent
                  hideIndicator
                  formatter={(value) => <span className="font-mono font-semibold">{f.money(Number(value))}</span>}
                />
              }
            />
            <Bar dataKey="amount" radius={[6, 6, 0, 0]} maxBarSize={46}>
              {financeData.map((entry) => (
                <Cell key={entry.key} fill={entry.fill} />
              ))}
            </Bar>
          </BarChart>
        </ChartContainer>
      </div>

      {!r.hasOtherCosts && (
        <p role="note" className="flex items-center gap-2 px-1 text-[12px] font-medium text-muted-foreground">
          <Info className="size-3.5" aria-hidden /> {t("feedOnly")}
        </p>
      )}

      {/* 4. Metric Cards */}
      <div className="grid grid-cols-2 gap-3">
        <Metric label="Biomass gain" value={f.num(r.gain)} unit="kg" tip="Final biomass minus initial biomass." />
        <Metric label="Feed used" value={f.num(cycle.feed_consumed_kg)} unit="kg" tip="Total feed given during the cycle." />
        <Metric label="Feed cost" value={f.money(r.feed_cost)} tip="Feed used × feed price per kg." />
        <Metric label="Feed cost / kg gain" value={f.money(r.feed_cost_per_kg_gain)} tip="How much feed money it took to grow 1 kg of fish." />
        <Metric label="Est. revenue" value={f.money(r.revenue)} tip="Final biomass × selling price. An estimate, not actual income." />
        <Metric label={marginLabel} value={f.money(marginValue)} highlight tip={r.hasOtherCosts ? "Estimated revenue minus feed and other costs." : "Estimated revenue minus feed cost only. This is not profit."} />
        {r.hasOtherCosts && <Metric label="Margin" value={f.pct(r.margin_pct)} tip="Estimated profit ÷ estimated revenue." />}
        {r.survival_pct != null && <Metric label="Survival" value={f.pct(r.survival_pct)} tip="Fish harvested ÷ fish stocked." />}
      </div>

      {/* Break-even Price Card */}
      <div className="rounded-2xl bg-muted p-4 ring-1 ring-border">
        <div className="flex items-center justify-between gap-2">
          <p className="label-caps text-muted-foreground">Cost per kg harvested (break-even price)</p>
          <Tip text={r.hasOtherCosts ? "Total cost ÷ final biomass. Selling below this means a loss." : "Feed cost ÷ final biomass. Add other costs for a full break-even price."} />
        </div>
        <p className="mt-2 font-display text-3xl font-extrabold leading-none">
          {f.money(r.cost_per_kg_harvested)} <span className="text-sm font-medium text-muted-foreground">/ kg</span>
        </p>
      </div>

      {/* 5. Clear Structured Summary Table */}
      <div className="rounded-2xl bg-card p-4 ring-1 ring-border space-y-3">
        <div className="flex items-center justify-between border-b border-border pb-2">
          <p className="label-caps text-muted-foreground">Cycle Summary Table</p>
          <span className="text-[11px] text-muted-foreground">Full breakdown</span>
        </div>

        <Table className="text-xs">
          <TableHeader>
            <TableRow className="text-[11px]">
              <TableHead className="h-8 px-1">Metric</TableHead>
              <TableHead className="h-8 px-1 text-right">Value</TableHead>
              <TableHead className="h-8 px-1 text-right">Status Indicator</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody className="text-[12px]">
            <TableRow>
              <TableCell className="px-1 py-2.5 font-medium">Biomass gain</TableCell>
              <TableCell className="px-1 py-2.5 text-right font-bold">{f.num(r.gain)} kg</TableCell>
              <TableCell className="px-1 py-2.5 text-right">
                <StatusDot tone={r.gain > 0 ? "success" : "danger"} label={r.gain > 0 ? "Positive" : "Check"} />
              </TableCell>
            </TableRow>
            <TableRow>
              <TableCell className="px-1 py-2.5 font-medium">Feed conversion ratio</TableCell>
              <TableCell className="px-1 py-2.5 text-right font-bold">{f.fcr(r.fcr)}</TableCell>
              <TableCell className="px-1 py-2.5 text-right">
                <StatusDot tone={fcrTone} label={STATUS[effectiveStatus].label} />
              </TableCell>
            </TableRow>
            <TableRow>
              <TableCell className="px-1 py-2.5 font-medium">Feed cost</TableCell>
              <TableCell className="px-1 py-2.5 text-right font-bold">{f.money(r.feed_cost)}</TableCell>
              <TableCell className="px-1 py-2.5 text-right text-[11px] text-muted-foreground">
                @{f.money(cycle.feed_price_per_kg)}/kg
              </TableCell>
            </TableRow>
            <TableRow>
              <TableCell className="px-1 py-2.5 font-medium">Feed cost / kg gain</TableCell>
              <TableCell className="px-1 py-2.5 text-right font-bold">{f.money(r.feed_cost_per_kg_gain)}</TableCell>
              <TableCell className="px-1 py-2.5 text-right text-[11px] text-muted-foreground">Per kg gained</TableCell>
            </TableRow>
            {r.hasOtherCosts && (
              <TableRow>
                <TableCell className="px-1 py-2.5 font-medium">Other costs</TableCell>
                <TableCell className="px-1 py-2.5 text-right font-bold">{f.money(r.additional_total)}</TableCell>
                <TableCell className="px-1 py-2.5 text-right text-[11px] text-muted-foreground">
                  {cycle.additional_costs.length} items
                </TableCell>
              </TableRow>
            )}
            <TableRow>
              <TableCell className="px-1 py-2.5 font-medium">Est. revenue</TableCell>
              <TableCell className="px-1 py-2.5 text-right font-bold">{f.money(r.revenue)}</TableCell>
              <TableCell className="px-1 py-2.5 text-right text-[11px] text-muted-foreground">
                @{f.money(cycle.selling_price_per_kg)}/kg
              </TableCell>
            </TableRow>
            <TableRow>
              <TableCell className="px-1 py-2.5 font-medium">Break-even / kg</TableCell>
              <TableCell className="px-1 py-2.5 text-right font-bold">{f.money(r.cost_per_kg_harvested)}</TableCell>
              <TableCell className="px-1 py-2.5 text-right">
                <StatusDot
                  tone={cycle.selling_price_per_kg >= r.cost_per_kg_harvested ? "success" : "danger"}
                  label={cycle.selling_price_per_kg >= r.cost_per_kg_harvested ? "Above cost" : "Below cost"}
                />
              </TableCell>
            </TableRow>
            {r.survival_pct != null && (
              <TableRow>
                <TableCell className="px-1 py-2.5 font-medium">Survival</TableCell>
                <TableCell className="px-1 py-2.5 text-right font-bold">{f.pct(r.survival_pct)}</TableCell>
                <TableCell className="px-1 py-2.5 text-right">
                  {s.targetSurvival != null ? (
                    <StatusDot
                      tone={r.survival_pct >= s.targetSurvival ? "success" : "warning"}
                      label={r.survival_pct >= s.targetSurvival ? "On Target" : "Below Target"}
                    />
                  ) : (
                    <span className="text-[11px] text-muted-foreground">Recorded</span>
                  )}
                </TableCell>
              </TableRow>
            )}
            <TableRow className="bg-muted/40 font-semibold">
              <TableCell className="px-1 py-2.5">{marginLabel}</TableCell>
              <TableCell className={`px-1 py-2.5 text-right font-bold ${marginValue >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-destructive"}`}>
                {f.money(marginValue)}
              </TableCell>
              <TableCell className="px-1 py-2.5 text-right">
                <StatusDot tone={marginTone} label={marginStatusText} />
              </TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-card p-4 ring-1 ring-border">
        <p className="text-[12px] text-muted-foreground text-pretty">{t("important")}</p>
        <Formulas cycle={cycle} />
      </div>
    </div>
  );
}

export function Formulas({ cycle }: { cycle: CycleInput | Cycle }) {
  const r = calc(cycle);
  const f = useFormat();
  const t = useT();
  const rows: [string, string, string][] = [
    ["Biomass gain", `${f.num(cycle.final_biomass_kg)} − ${f.num(cycle.initial_biomass_kg)}`, `${f.num(r.gain)} kg`],
    ["FCR", `${f.num(cycle.feed_consumed_kg)} ÷ ${f.num(r.gain)}`, f.fcr(r.fcr)],
    ["Feed cost", `${f.num(cycle.feed_consumed_kg)} kg × ${f.money(cycle.feed_price_per_kg)}`, f.money(r.feed_cost)],
    ["Feed cost / kg gain", `${f.money(r.feed_cost)} ÷ ${f.num(r.gain)} kg`, f.money(r.feed_cost_per_kg_gain)],
    ["Estimated revenue", `${f.num(cycle.final_biomass_kg)} kg × ${f.money(cycle.selling_price_per_kg)}`, f.money(r.revenue)],
    ["Feed margin", `${f.money(r.revenue)} − ${f.money(r.feed_cost)}`, f.money(r.feed_margin)],
  ];
  if (r.hasOtherCosts) {
    rows.push(
      ["Other costs", cycle.additional_costs.map((c) => f.money(c.amount)).join(" + "), f.money(r.additional_total)],
      ["Total cost", `${f.money(r.feed_cost)} + ${f.money(r.additional_total)}`, f.money(r.total_cost)],
      ["Estimated profit/loss", `${f.money(r.revenue)} − ${f.money(r.total_cost)}`, f.money(r.profit)],
      ["Margin", `${f.money(r.profit)} ÷ ${f.money(r.revenue)} × 100`, f.pct(r.margin_pct)],
    );
  }
  rows.push(["Cost per kg harvested", `${f.money(r.total_cost)} ÷ ${f.num(cycle.final_biomass_kg)} kg`, f.money(r.cost_per_kg_harvested)]);
  if (r.survival_pct != null) rows.push(["Survival", `${cycle.fish_harvested} ÷ ${cycle.fish_stocked} × 100`, f.pct(r.survival_pct)]);

  return (
    <Dialog>
      <DialogTrigger className="min-h-11 shrink-0 rounded-full bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground">
        {t("howCalc")}
      </DialogTrigger>
      <DialogContent className="max-h-[85vh] overflow-y-auto">
        <DialogHeader><DialogTitle className="font-display">{t("howCalc")}</DialogTitle></DialogHeader>
        <ul className="divide-y divide-border text-sm">
          {rows.map(([n, expr, v]) => (
            <li key={n} className="py-3">
              <p className="label-caps text-muted-foreground">{n}</p>
              <p className="mt-1 flex flex-wrap justify-between gap-2"><span>{expr}</span><strong>= {v}</strong></p>
            </li>
          ))}
        </ul>
        <p className="text-[12px] text-muted-foreground">Final biomass includes all harvested and removed fish, including partial harvests.</p>
      </DialogContent>
    </Dialog>
  );
}
