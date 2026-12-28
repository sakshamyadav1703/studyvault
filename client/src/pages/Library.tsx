import { useEffect, useState } from "react";
import { Search } from "lucide-react";
import { api } from "../lib/api";
import RecentSearches from "../components/RecentSearches";
import { addSearch, read } from "../lib/local";
import ItemCard from "../components/ItemCard";

type Item = {
  id: string;
  type: "note" | "link" | "file";
  kind: "note" | "link" | "pdf" | "image";
  title: string;
  content: string | null;
  link_url: string | null;
  visibility: "private" | "public";
  folder_id: string;
  folder_name: string;
  tags: string[];
};

export default function Library() {
  const [q, setQ] = useState("");
  const [aiQuery, setAiQuery] = useState(""); // Updated only when the user clicks the button
  const ai = aiQuery !== "" && aiQuery === q;
  const [items, setItems] = useState<Item[]>([]);
  const [error, setError] = useState("");
  const [type, setType] = useState("all");
  const [tag, setTag] = useState("all");
  const [vis, setVis] = useState("all");
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let ignore = false; // purana response naye ko overwrite na kare
    const timer = setTimeout(() => {
      api(`/smart?q=${encodeURIComponent(q)}&mode=${ai ? "ai" : "text"}`)
        .then((data) => {
          if (ignore) return;
          setItems(data.items);
          setError("");
        })
        .catch((err) => !ignore && setError(err.message));
    }, 300); // Debounce request until typing stops
    return () => {
      ignore = true;
      clearTimeout(timer);
    };
  }, [q, ai, version]);

  const shown = items.filter((i) => (type === "all" || i.kind === type) && (vis === "all" || i.visibility === vis) && (tag === "all" || i.tags.includes(tag)));


  const tags = [...new Set([...items.flatMap((i) => i.tags), ...(tag === "all" ? [] : [tag])])].sort();
  const select = "rounded-xl border bg-[var(--card)] px-3.5 py-2.5 text-sm";

  const pinnedIds = new Set(read("pinned").map((i) => i.id));
  const groups = [
    ["Pinned", shown.filter((i) => pinnedIds.has(i.id))],
    [pinnedIds.size ? "Other items" : "", shown.filter((i) => !pinnedIds.has(i.id))],
  ] as const;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div>
        <h1 className="font-serif text-3xl font-semibold">My Library</h1>
        <p className="mt-1 text-sm text-[var(--muted)]">Filter across all your notes, links, and uploaded files.</p>
      </div>
      <div className="flex flex-col gap-3 md:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input autoFocus value={q} onBlur={() => addSearch(q)} onKeyDown={(e) => e.key === "Enter" && addSearch(q)} maxLength={100} placeholder="Search your library…" onChange={(e) => setQ(e.target.value)} className="w-full !pl-10 text-sm" />
        </div>
        <select aria-label="Type" value={type} onChange={(e) => setType(e.target.value)} className={select}>
          <option value="all">All types</option><option value="note">Notes</option><option value="link">Links</option><option value="pdf">PDFs</option><option value="image">Images</option>
        </select>
        <select aria-label="Tag" value={tag} onChange={(e) => setTag(e.target.value)} className={select}>
          <option value="all">All tags</option>{tags.map((t) => <option key={t} value={t}>#{t}</option>)}
        </select>
        <select aria-label="Visibility" value={vis} onChange={(e) => setVis(e.target.value)} className={select}>
          <option value="all">All visibility</option><option value="private">Private only</option><option value="public">Public only</option>
        </select>
        <button onClick={() => setAiQuery(q)} disabled={!q.trim()} className="rounded-xl bg-[#5243c2] px-4 py-2 text-sm text-white disabled:opacity-50">AI search</button>
      </div>
      <p className="text-xs text-[var(--muted)]">AI search sends your item text, including private notes, to Google Gemini.</p>
      {!q && <RecentSearches onPick={setQ} />}
      {ai && <p className="text-sm">Top results by meaning</p>}
      {error && <p className="text-red-600">{error}</p>}
      {!error && shown.length === 0 && <p className="text-[var(--muted)]">No items match your search.</p>}
      {groups.map(([title, list]) => list.length > 0 && (
        <section key={title || "all"} className="space-y-3">
          {title && <h2 className="text-xl font-semibold">{title}</h2>}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {list.map((i) => <ItemCard key={i.id} item={i} onChange={() => setVersion((v) => v + 1)} />)}
          </div>
        </section>
      ))}
    </div>
  );
}
