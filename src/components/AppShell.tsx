import { Link } from "@tanstack/react-router";
import { LayoutGrid, Plus, List, Lightbulb, Settings } from "lucide-react";
import { useEffect, type ReactNode } from "react";
import { useSettings } from "@/lib/store";
import { useT } from "@/lib/i18n";

export function AppShell({ children }: { children: ReactNode }) {
  const t = useT();
  const s = useSettings();
  useEffect(() => {
    document.documentElement.classList.toggle("dark", s.theme === "dark");
    document.documentElement.lang = s.lang === "fil" ? "fil" : "en";
  }, [s.theme, s.lang]);

  const items = [
    { to: "/", label: t("dashboard"), Icon: LayoutGrid },
    { to: "/new", label: t("newCycle"), Icon: Plus },
    { to: "/records", label: t("records"), Icon: List },
    { to: "/recommendations", label: t("recs"), Icon: Lightbulb },
    { to: "/settings", label: t("settings"), Icon: Settings },
  ] as const;

  return (
    <div className="flex min-h-dvh w-full justify-center sm:p-6">
      <div className="relative flex w-full max-w-[460px] flex-col overflow-hidden bg-background sm:rounded-[26px] sm:ring-1 sm:ring-border">
        <div className="pointer-events-none absolute -top-28 left-1/2 size-[340px] -translate-x-1/2 rounded-full bg-primary-glow/25 blur-3xl" />
        <div className="pointer-events-none absolute top-60 -right-16 size-[260px] rounded-full bg-signal/10 blur-3xl" />
        <main className="relative z-10 flex-1 px-4 pb-32 pt-6">{children}</main>
        <nav className="fixed bottom-0 left-1/2 z-20 w-full max-w-[460px] -translate-x-1/2 px-3 pb-3">
          <div className="flex items-stretch justify-between gap-1 rounded-[22px] bg-popover/95 p-2 ring-1 ring-border backdrop-blur">
            {items.map(({ to, label, Icon }) => (
              <Link
                key={to}
                to={to}
                activeOptions={{ exact: to === "/" }}
                className="flex min-h-14 flex-1 flex-col items-center justify-center gap-1 rounded-[15px] px-1 py-2 text-muted-foreground"
                activeProps={{ className: "bg-primary text-primary-foreground" }}
              >
                <Icon className="size-5" aria-hidden />
                <span className="text-[9px] font-semibold uppercase tracking-[0.04em] text-center leading-tight">{label}</span>
              </Link>
            ))}
          </div>
        </nav>
      </div>
    </div>
  );
}

export function PageHeader({ kicker, title, right }: { kicker?: string; title: string; right?: ReactNode }) {
  return (
    <header className="mb-5 flex items-start justify-between gap-3 px-1">
      <div>
        {kicker && <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-primary">{kicker}</p>}
        <h1 className="mt-1 text-3xl font-extrabold leading-none tracking-tight text-balance">{title}</h1>
      </div>
      {right}
    </header>
  );
}
