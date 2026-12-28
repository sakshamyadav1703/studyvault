import { useState } from "react";
import { clearSearches, readSearches } from "../lib/local";

export default function RecentSearches({ onPick }: { onPick: (q: string) => void }) {
  const [list, setList] = useState(readSearches);
  if (!list.length) return null;
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <span className="text-[var(--muted)]">Recent:</span>
      {list.map((s) => <button key={s} onClick={() => onPick(s)} className="rounded-full border bg-[var(--card)] px-3 py-1">{s}</button>)}
      <button onClick={() => { clearSearches(); setList([]); }} className="text-xs text-[#5243c2]">Clear</button>
    </div>
  );
}
