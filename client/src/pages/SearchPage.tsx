import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../lib/api";
import { useAuth } from "../context/AuthContext";
import { Search } from "lucide-react";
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

export default function SearchPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [q, setQ] = useState("");
  const [items, setItems] = useState<Result[]>([]);
  const [starred, setStarred] = useState<Record<string, boolean>>({});
  const [error, setError] = useState("");
  const [more, setMore] = useState(false);

  const search = useCallback(async (term: string, page = 1) => {
    setError("");
    try {
      const data = await api(`/search?q=${encodeURIComponent(term)}&page=${page}`);
      setItems((prev) => (page === 1 ? data.items : [...prev, ...data.items]));
      setMore(data.items.length === data.limit);
    } catch (err) {
      setError((err as Error).message);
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
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div>
        <p className="text-xs font-bold uppercase tracking-widest text-[#1f7a53] dark:text-[#6ee7b7]">Community Library</p>
        <h1 className="mt-1 font-serif text-3xl sm:text-4xl font-semibold">Explore public study notes</h1>
        <p className="mt-1 text-sm text-[var(--muted)]">Browse shared notes, cheat sheets, and curated links published by learners everywhere.</p>
      </div>
      <div className="relative max-w-xl">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input value={q} onChange={(e) => setQ(e.target.value)} maxLength={100}
          placeholder="Search public materials (e.g. biology, calculus, big-o)…"
          className="w-full !rounded-2xl !py-3 !pl-10 text-sm" />
      </div>
      {error && <p className="text-red-600">{error}</p>}
      {!error && items.length === 0 && <p className="text-[var(--muted)]">No results found.</p>}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((i) => <ItemCard key={i.id} item={i} starred={starred[i.id] ?? i.starred} onStar={() => toggleStar(i.id)} />)}
      </div>
      {more && <button onClick={() => search(q, Math.floor(items.length / 20) + 1)} className="rounded-full border bg-[var(--card)] px-5 py-2 text-sm">Load more</button>}
    </div>
  );
}
