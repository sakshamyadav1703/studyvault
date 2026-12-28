import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Search, X } from "lucide-react";
import { api } from "../lib/api";
import { useAuth } from "../context/AuthContext";
import ItemCard from "../components/ItemCard";

type Result = {
  id: string;
  type: "note" | "link" | "file";
  title: string;
  description: string | null;
  content: string | null;
  link_url: string | null;
  star_count: number;
  owner_name: string;
  starred: boolean;
};

const QUICK_TOPICS = ["DBMS", "Calculus", "Biology", "Algorithms", "Physics"];

export default function SearchPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [q, setQ] = useState("");
  const [items, setItems] = useState<Result[]>([]);
  const [starred, setStarred] = useState<Record<string, boolean>>({});
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [more, setMore] = useState(false);

  const search = useCallback(async (term: string, page = 1) => {
    setError("");
    setLoading(true);
    try {
      const data = await api(`/search?q=${encodeURIComponent(term)}&page=${page}`);
      setItems((prev) => (page === 1 ? data.items : [...prev, ...data.items]));
      setMore(data.items.length === data.limit);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  // Debounce search until typing stops
  useEffect(() => {
    const timer = setTimeout(() => search(q), 250);
    return () => clearTimeout(timer);
  }, [q, search]);

  async function toggleStar(id: string) {
    if (!user) return navigate("/login");
    try {
      const on = starred[id] ?? items.find((i) => i.id === id)?.starred;
      const data = await api(`/items/${id}/star`, {
        method: on ? "DELETE" : "PUT",
      });
      setStarred((prev) => ({ ...prev, [id]: data.starred }));
      setItems((prev) =>
        prev.map((i) => (i.id === id ? { ...i, star_count: data.starCount } : i))
      );
    } catch (err) {
      setError((err as Error).message);
    }
  }

  return (
    <div className="mx-auto max-w-7xl space-y-5 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
      <div>
        <p className="text-xs font-bold uppercase tracking-widest text-[#1f7a53] dark:text-[#6ee7b7]">Community Library</p>
        <h1 className="mt-1 font-serif text-3xl font-semibold sm:text-4xl">Explore public study notes</h1>
        <p className="mt-1 text-sm text-[var(--muted)]">Browse shared notes, cheat sheets, and curated links published by learners everywhere.</p>
      </div>

      <div className="relative max-w-xl">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          maxLength={100}
          placeholder="Search public materials…"
          className="w-full !rounded-2xl !py-3 !pl-10 !pr-9 text-sm"
        />
        {q && (
          <button
            type="button"
            onClick={() => setQ("")}
            aria-label="Clear search"
            className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-slate-400 transition hover:text-slate-600 active:scale-90"
          >
            <X size={15} />
          </button>
        )}
      </div>

      <div className="-mx-4 flex flex-nowrap gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
        {QUICK_TOPICS.map((topic) => (
          <button
            key={topic}
            onClick={() => setQ(q === topic ? "" : topic)}
            className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-medium transition active:scale-95 ${
              q.toLowerCase() === topic.toLowerCase()
                ? "bg-[var(--accent-soft)] text-[var(--accent)] ring-1 ring-[var(--accent)]/30"
                : "border bg-[var(--card)] text-[var(--muted)]"
            }`}
          >
            {topic}
          </button>
        ))}
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}
      {loading && items.length === 0 && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((n) => <div key={n} className="h-28 animate-pulse rounded-2xl border bg-[var(--card)]" />)}
        </div>
      )}
      {!loading && !error && items.length === 0 && (
        <p className="rounded-2xl border border-dashed py-10 text-center text-sm text-[var(--muted)]">No results found.</p>
      )}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((i) => <ItemCard key={i.id} item={i} starred={starred[i.id] ?? i.starred} onStar={() => toggleStar(i.id)} />)}
      </div>
      {more && (
        <button
          onClick={() => search(q, Math.floor(items.length / 20) + 1)}
          disabled={loading}
          className="w-full rounded-full border bg-[var(--card)] px-5 py-3 text-sm font-medium transition active:scale-95 disabled:opacity-50 sm:w-auto sm:py-2.5"
        >
          {loading ? "Loading…" : "Load more"}
        </button>
      )}
    </div>
  );
}
