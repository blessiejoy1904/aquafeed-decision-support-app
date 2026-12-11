import { createFileRoute, Link, useHydrated } from "@tanstack/react-router";
import { useState } from "react";
import { Copy, Pencil, Trash2, Search } from "lucide-react";
import { toast } from "sonner";
import { useCycles, deleteCycle, duplicateCycle } from "@/lib/store";
import { calc, type Cycle } from "@/lib/calc";
import { useFormat } from "@/lib/i18n";
import { PageHeader } from "@/components/AppShell";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";

export const Route = createFileRoute("/records")({
  head: () => ({
    meta: [
      { title: "Records — Aquafeed Decision Support" },
      { name: "description", content: "All your saved fish farm cycles. Search, sort, edit, duplicate or delete." },
      { property: "og:title", content: "Records — Aquafeed" },
      { property: "og:description", content: "Your cycle history in one place." },
    ],
  }),
  component: RecordsPage,
});

type Sort = "date" | "fcr" | "profit";

function RecordsPage() {
  const hydrated = useHydrated();
  const cycles = useCycles();
  const f = useFormat();
  const [q, setQ] = useState("");
  const [species, setSpecies] = useState("All");
  const [system, setSystem] = useState("All");
  const [sort, setSort] = useState<Sort>("date");
  const [pending, setPending] = useState<Cycle | null>(null);
  if (!hydrated) return <div className="h-96 animate-pulse rounded-3xl bg-muted" />;

  const speciesOpts = ["All", ...new Set(cycles.map((c) => c.species))];
  const systemOpts = ["All", ...new Set(cycles.map((c) => c.production_system))];
  const list = cycles
    .filter((c) => c.cycle_name.toLowerCase().includes(q.toLowerCase()))
    .filter((c) => species === "All" || c.species === species)
    .filter((c) => system === "All" || c.production_system === system)
    .map((c) => ({ c, r: calc(c) }))
    .sort((a, b) => sort === "fcr" ? a.r.fcr - b.r.fcr : sort === "profit"
      ? (b.r.hasOtherCosts ? b.r.profit : b.r.feed_margin) - (a.r.hasOtherCosts ? a.r.profit : a.r.feed_margin)
      : (b.c.end_date || b.c.created_at).localeCompare(a.c.end_date || a.c.created_at));

  const sel = "min-h-11 rounded-xl bg-popover px-2 text-sm ring-1 ring-input";
  return (
    <>
      <PageHeader kicker={`${cycles.length} cycles`} title="Records" />
      {!cycles.length ? (
        <p className="rounded-2xl bg-card p-4 text-sm ring-1 ring-border">No cycles yet. <Link to="/new" className="font-semibold text-primary underline">Add your first cycle</Link>.</p>
      ) : (
        <>
          <div className="mb-4 space-y-2">
            <label className="flex min-h-12 items-center gap-2 rounded-xl bg-popover px-3 ring-1 ring-input">
              <Search className="size-4 text-muted-foreground" aria-hidden />
              <input aria-label="Search by name" placeholder="Search by name" value={q} onChange={(e) => setQ(e.target.value)} className="w-full bg-transparent outline-none" />
            </label>
            <div className="grid grid-cols-3 gap-2">
              <select aria-label="Species" value={species} onChange={(e) => setSpecies(e.target.value)} className={sel}>{speciesOpts.map((x) => <option key={x}>{x}</option>)}</select>
              <select aria-label="System" value={system} onChange={(e) => setSystem(e.target.value)} className={sel}>{systemOpts.map((x) => <option key={x}>{x}</option>)}</select>
              <select aria-label="Sort" value={sort} onChange={(e) => setSort(e.target.value as Sort)} className={sel}>
                <option value="date">Newest</option><option value="fcr">Best FCR</option><option value="profit">Highest margin</option>
              </select>
            </div>
          </div>
          {!list.length && <p className="text-sm text-muted-foreground">No cycles match.</p>}
          <ul className="space-y-3">
            {list.map(({ c, r }) => (
              <li key={c.id} className="rounded-2xl bg-card p-4 ring-1 ring-border">
                <Link to="/cycle/$id" params={{ id: c.id }} className="block">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-display text-lg font-bold leading-tight">{c.cycle_name}</p>
                      <p className="text-[11px] text-muted-foreground">{c.species} · {c.production_system}{c.end_date ? ` · ${c.end_date}` : ""}</p>
                    </div>
                    <div className="text-right">
                      <p className="label-caps text-muted-foreground">FCR</p>
                      <p className="font-display text-2xl font-extrabold leading-none">{f.fcr(r.fcr)}</p>
                    </div>
                  </div>
                  <p className="mt-2 text-[12px]">{r.hasOtherCosts ? (r.profit < 0 ? "Est. loss" : "Est. profit") : "Feed margin"}: <strong>{f.money(r.hasOtherCosts ? r.profit : r.feed_margin)}</strong></p>
                </Link>
                <div className="mt-3 flex gap-2">
                  <Link to="/new" search={{ id: c.id }} className="flex min-h-11 flex-1 items-center justify-center gap-1 rounded-xl bg-muted text-sm font-semibold"><Pencil className="size-4" aria-hidden />Edit</Link>
                  <button onClick={() => { duplicateCycle(c.id); toast.success("Cycle duplicated"); }} className="flex min-h-11 flex-1 items-center justify-center gap-1 rounded-xl bg-muted text-sm font-semibold"><Copy className="size-4" aria-hidden />Duplicate</button>
                  <button onClick={() => setPending(c)} className="flex min-h-11 flex-1 items-center justify-center gap-1 rounded-xl bg-muted text-sm font-semibold text-destructive"><Trash2 className="size-4" aria-hidden />Delete</button>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
      <AlertDialog open={!!pending} onOpenChange={(o) => !o && setPending(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete “{pending?.cycle_name}”?</AlertDialogTitle>
            <AlertDialogDescription>You can undo this for 10 seconds.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep</AlertDialogCancel>
            <AlertDialogAction onClick={() => {
              if (!pending) return;
              const undo = deleteCycle(pending.id);
              toast("Cycle deleted", { duration: 10000, action: { label: "Undo", onClick: undo } });
              setPending(null);
            }}>Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
