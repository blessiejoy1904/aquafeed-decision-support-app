<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

## Aquafeed architecture
- All cycle data and settings live on-device in localStorage via `src/lib/store.ts` (useSyncExternalStore); no backend in v1 — the spec requires data to stay on the device.
- All derived numbers come from `calc()` in `src/lib/calc.ts` and are never stored; tests in `calc.test.ts` lock the spec's test values.
- Status and recommendation rules live only in `src/lib/insights.ts` so wording rules (non-diagnostic, no "profit" for feed-only margin) stay in one place.
