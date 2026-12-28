import { useEffect, useState } from "react";
import { Search, X } from "lucide-react";
import RecentSearches from "./RecentSearches";
import { addSearch } from "../lib/local";
import ItemCard from "./ItemCard";
import { api } from "../lib/api";
import { useAuth } from "../context/AuthContext";
import type { Item } from "../lib/local";

export default function QuickSearch({ onClose }: { onClose: () => void }) {
  const { user } = useAuth();
  const [q, setQ] = useState("");
  const [items, setItems] = useState<Item[] | null>(null);
  const [error, setError] = useState("");
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let ignore = false;
    const timer = setTimeout(() => {
      api(`${user ? "/items/mine" : "/search"}?q=${encodeURIComponent(q)}`)
        .then((data) => { if (!ignore) { setItems(data.items); setError(""); } })
        .catch((err) => !ignore && setError(err.message));
    }, 200);
    return () => { ignore = true; clearTimeout(timer); };
  }, [q, user, version]);

  return (
    <div className="fixed inset-0 z-[45] flex items-center justify-center bg-slate-900/45 p-4" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-label="Quick search" className="w-full max-w-xl overflow-hidden rounded-2xl border bg-[var(--card)] shadow-2xl">
        <div className="flex items-center justify-between border-b px-6 py-4">
          <h3 className="text-xl font-semibold">Quick search</h3>
          <button onClick={onClose} aria-label="Close" className="text-slate-500"><X size={20} /></button>
        </div>
        <div className="space-y-4 p-6">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input autoFocus value={q} onBlur={() => addSearch(q)} onKeyDown={(e) => e.key === "Enter" && addSearch(q)} maxLength={100} onChange={(e) => setQ(e.target.value)} placeholder="Jump to a note, link, or file…" className="w-full !py-2.5 !pl-10 text-sm" />
          </div>
          {!q && <RecentSearches onPick={setQ} />}
          <div className="max-h-72 space-y-1 overflow-y-auto">
            {items?.slice(0, 8).map((i) => <ItemCard key={i.id} item={i} compact onChange={user ? () => setVersion((v) => v + 1) : undefined} />)}
            {error && <p className="text-red-600">{error}</p>}
            {!error && items?.length === 0 && <p className="py-6 text-center text-sm text-slate-400">No matching items found.</p>}
          </div>
        </div>
      </div>
    </div>
  );
}
