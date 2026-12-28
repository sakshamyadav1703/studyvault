import { useEffect, useState } from "react";
import { Search } from "lucide-react";
import { api } from "../lib/api";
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
};

export default function Library() {
  const [q, setQ] = useState("");
  const [aiQuery, setAiQuery] = useState(""); // button dabane par hi set hota hai
  const ai = aiQuery !== "" && aiQuery === q;
  const [items, setItems] = useState<Item[]>([]);
  const [error, setError] = useState("");
  const [type, setType] = useState("all");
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
    }, 300); // typing rukne par hi request
    return () => {
      ignore = true;
      clearTimeout(timer);
    };
  }, [q, ai, version]);

  const shown = items.filter((i) => (type === "all" || i.kind === type) && (vis === "all" || i.visibility === vis));


  const chips = (options: string[][], value: string, onPick: (v: string) => void) => (
    <div className="flex flex-wrap gap-2">
      {options.map(([v, label]) => (
        <button key={v} aria-pressed={value === v} onClick={() => onPick(v)}
          className={`rounded-full border px-3.5 py-1.5 text-sm ${value === v ? "bg-[#5243c2] text-white" : "bg-[var(--card)]"}`}>
          {label}
        </button>
      ))}
    </div>
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div>
        <h1 className="font-serif text-3xl font-semibold">My Library</h1>
        <p className="mt-1 text-sm text-[var(--muted)]">Filter across all your notes, links, and uploaded files.</p>
      </div>
      <div className="flex flex-col gap-3 md:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input autoFocus value={q} maxLength={100} placeholder="Search your library…" onChange={(e) => setQ(e.target.value)} className="w-full !pl-10 text-sm" />
        </div>
        <button onClick={() => setAiQuery(q)} disabled={!q.trim()} className="rounded-xl bg-[#5243c2] px-4 py-2 text-sm text-white disabled:opacity-50">AI search</button>
      </div>
      {chips([["all", "All types"], ["note", "Notes"], ["link", "Links"], ["pdf", "PDFs"], ["image", "Images"]], type, setType)}
      {chips([["all", "All visibility"], ["private", "Private"], ["public", "Public"]], vis, setVis)}
      {ai && <p className="text-sm">Top results by meaning</p>}
      {error && <p className="text-red-600">{error}</p>}
      {!error && shown.length === 0 && <p className="text-[var(--muted)]">No items match your search.</p>}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {shown.map((i) => <ItemCard key={i.id} item={i} onChange={() => setVersion((v) => v + 1)} />)}
      </div>
    </div>
  );
}
