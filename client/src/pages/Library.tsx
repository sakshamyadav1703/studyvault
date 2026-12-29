import { useEffect, useState } from "react";
import { Search, Sparkles, X } from "lucide-react";
import { api } from "../lib/api";
import RecentSearches from "../components/RecentSearches";
import { addSearch, read } from "../lib/local";
import ItemCard from "../components/ItemCard";
import AiNotice from "../components/AiNotice";

type Item = {
  id: string;
  type: "note" | "link" | "file";
  kind: "note" | "link" | "pdf" | "image" | "file";
  title: string;
  content: string | null;
  link_url: string | null;
  visibility: "private" | "public";
  folder_id: string | null;
  folder_name: string;
  star_count: number;
  tags: string[];
};

const TYPE_PILLS = [
  ["all", "All"],
  ["note", "Notes"],
  ["link", "Links"],
  ["pdf", "PDFs"],
  ["image", "Images"],
  ["file", "Other files"],
] as const;

export default function Library() {
  const [q, setQ] = useState("");
  const [aiQuery, setAiQuery] = useState(""); // Updated only when the user clicks the button
  const ai = aiQuery !== "" && aiQuery === q;
  const [items, setItems] = useState<Item[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [type, setType] = useState("all");
  const [tag, setTag] = useState("all");
  const [vis, setVis] = useState("all");
  const [version, setVersion] = useState(0);
  const [sort, setSort] = useState("default");

  useEffect(() => {
    let ignore = false; // Prevent stale responses from overwriting newer ones
    const timer = setTimeout(() => {
      setLoading(true);
      api(`/smart?q=${encodeURIComponent(q)}&mode=${ai ? "ai" : "text"}`)
        .then((data) => {
          if (ignore) return;
          setItems(data.items);
          setError("");
        })
        .catch((err) => !ignore && setError(err.message))
        .finally(() => !ignore && setLoading(false));
    }, 300); // Debounce request until typing stops
    return () => {
      ignore = true;
      clearTimeout(timer);
    };
  }, [q, ai, version]);

  const shown = items.filter((i) => (type === "all" || i.kind === type) && (vis === "all" || i.visibility === vis) && (tag === "all" || i.tags.includes(tag)));
  if (sort === "stars") shown.sort((a, b) => (b.star_count ?? 0) - (a.star_count ?? 0));
  const tags = [...new Set([...items.flatMap((i) => i.tags), ...(tag === "all" ? [] : [tag])])].sort();
  const select = "w-full rounded-xl border bg-[var(--card)] px-3 py-2.5 text-sm md:w-auto";

  const pinnedIds = new Set(read("pinned").map((i) => i.id));
  const groups = [
    ["Pinned", shown.filter((i) => pinnedIds.has(i.id))],
    [pinnedIds.size ? "Other items" : "", shown.filter((i) => !pinnedIds.has(i.id))],
  ] as const;

  return (
    <div className="mx-auto max-w-7xl space-y-5 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
      <div>
        <h1 className="font-serif text-3xl font-semibold">My Library</h1>
        <p className="mt-1 text-sm text-[var(--muted)]">Filter across all your notes, links, and uploaded files.</p>
      </div>

      {/* Search bar + AI search button */}
      <div className="flex flex-col gap-2.5 sm:flex-row">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            value={q}
            onBlur={() => addSearch(q)}
            onKeyDown={(e) => e.key === "Enter" && addSearch(q)}
            maxLength={100}
            placeholder="Search your library…"
            onChange={(e) => setQ(e.target.value)}
            className="w-full !rounded-2xl !py-3 !pl-10 !pr-9 text-sm"
          />
          {q && (
            <button
              type="button"
              onClick={() => { setQ(""); setAiQuery(""); }}
              aria-label="Clear search"
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-slate-400 transition hover:text-slate-600 active:scale-90"
            >
              <X size={15} />
            </button>
          )}
        </div>
        <button
          onClick={() => setAiQuery(q)}
          disabled={!q.trim()}
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-2xl bg-[#5243c2] px-5 py-3 text-sm font-medium text-white shadow-sm transition hover:bg-[#4336a3] active:scale-95 disabled:opacity-50"
        >
          <Sparkles size={15} /> AI search
        </button>
      </div>

      {/* Scrollable quick type pills */}
      <div className="-mx-4 flex flex-nowrap gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
        {TYPE_PILLS.map(([value, label]) => (
          <button
            key={value}
            onClick={() => setType(value)}
            className={`shrink-0 rounded-full px-4 py-1.5 text-sm font-medium transition active:scale-95 ${
              type === value
                ? "bg-[var(--accent-soft)] text-[var(--accent)] ring-1 ring-[var(--accent)]/30"
                : "border bg-[var(--card)] text-[var(--muted)]"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Compact 2-col filters on mobile */}
      <div className="grid grid-cols-2 gap-2.5 sm:flex sm:flex-wrap sm:items-center">
        <select aria-label="Sort" value={sort} onChange={(e) => setSort(e.target.value)} className={select}>
          <option value="default">Default order</option><option value="stars">Most stars</option>
        </select>
        <select aria-label="Tag" value={tag} onChange={(e) => setTag(e.target.value)} className={select}>
          <option value="all">All tags</option>{tags.map((t) => <option key={t} value={t}>#{t}</option>)}
        </select>
        <select aria-label="Visibility" value={vis} onChange={(e) => setVis(e.target.value)} className={select}>
          <option value="all">All visibility</option><option value="private">Private only</option><option value="public">Public only</option>
        </select>
        {(type !== "all" || tag !== "all" || vis !== "all") && (
          <button
            onClick={() => { setType("all"); setTag("all"); setVis("all"); }}
            className="col-span-2 rounded-xl border border-dashed px-3 py-2 text-xs font-medium text-[var(--muted)] transition active:scale-95 sm:col-span-1"
          >
            Reset filters
          </button>
        )}
      </div>

      <AiNotice />
      {!q && <RecentSearches onPick={setQ} />}
      {ai && <p className="inline-flex items-center gap-1.5 rounded-full bg-[#5243c2]/10 px-3 py-1 text-xs font-medium text-[#5243c2] dark:text-[#a89fff]"><Sparkles size={12} />Top results by meaning</p>}
      {error && <p className="text-sm text-red-600">{error}</p>}
      {loading && items.length === 0 && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((n) => <div key={n} className="h-28 animate-pulse rounded-2xl border bg-[var(--card)]" />)}
        </div>
      )}
      {!loading && !error && shown.length === 0 && (
        <p className="rounded-2xl border border-dashed py-10 text-center text-sm text-[var(--muted)]">No items match your search.</p>
      )}
      {groups.map(([title, list]) => list.length > 0 && (
        <section key={title || "all"} className="space-y-3">
          {title && <h2 className="text-lg font-semibold sm:text-xl">{title}</h2>}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {list.map((i) => <ItemCard key={i.id} item={i} onChange={() => setVersion((v) => v + 1)} />)}
          </div>
        </section>
      ))}
    </div>
  );
}
