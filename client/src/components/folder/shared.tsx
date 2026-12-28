export type Dir = { id: string; name: string; item_count: number; created_at: string };
export type Vis = "private" | "public";
export type Run = (task: () => Promise<unknown>) => Promise<boolean>;
export const card = "rounded-3xl border bg-[var(--card)] p-5 sm:p-6";
export const input = "w-full border !bg-[var(--bg)] px-3.5 py-2.5 text-sm";
export const primary = "inline-flex items-center gap-1.5 rounded-full bg-[#5243c2] px-5 py-2.5 text-sm text-white disabled:opacity-50";
// eslint-disable-next-line react-refresh/only-export-components
export const date = (d: string) => new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short" });

export function Toggle<T extends string>({ options, value, onPick }: { options: readonly T[]; value: T; onPick: (v: T) => void }) {
  return (
    <div className="inline-flex rounded-full border bg-[var(--bg)] p-1">
      {options.map((o) => (
        <button key={o} type="button" aria-pressed={value === o} onClick={() => onPick(o)} className={`rounded-full px-3 py-1 text-xs capitalize ${value === o ? "bg-[#5243c2] text-white" : "text-[var(--muted)]"}`}>{o}</button>
      ))}
    </div>
  );
}

