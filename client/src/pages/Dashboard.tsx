import { useCallback, useEffect, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { Clock, Folder, Pin, Plus, Search, Trash2 } from "lucide-react";
import ItemCard from "../components/ItemCard";
import { api } from "../lib/api";
import { read, type Item } from "../lib/local";
import { useAuth } from "../context/AuthContext";

type Dir = { id: string; name: string };

export default function Dashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [folders, setFolders] = useState<Dir[]>([]);
  const [items, setItems] = useState<Item[]>([]);
  const [error, setError] = useState("");
  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";

  const load = useCallback(() => {
    Promise.all([api("/folders?limit=50"), api("/items/mine?q=")])
      .then(([f, i]) => { setFolders(f.folders); setItems(i.items); })
      .catch((err) => setError(err.message));
  }, []);
  useEffect(load, [load]);

  async function newFolder() {
    const name = window.prompt("Folder name")?.trim();
    if (!name) return;
    try {
      const { folder } = await api("/folders", { method: "POST", body: JSON.stringify({ name }) });
      navigate(`/folders/${folder.id}`, { state: { name } });
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function removeFolder(f: Dir) {
    if (!window.confirm(`Delete "${f.name}" and everything inside it?`)) return;
    try {
      await api(`/folders/${f.id}`, { method: "DELETE" });
      load();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  const fresh = (list: Item[]) => list.map((s) => items.find((i) => i.id === s.id) ?? s);
  const section = (title: string, icon: React.ReactNode, list: Item[]) => list.length > 0 && (
    <section className="space-y-4">
      <h2 className="flex items-center gap-2 font-serif text-xl font-semibold">{icon}{title}</h2>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {fresh(list).map((i) => <ItemCard key={i.id} item={i} onChange={load} />)}
      </div>
    </section>
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-[#5243c2] dark:text-[#a89fff]">Dashboard</p>
          <h1 className="mt-1 font-serif text-3xl sm:text-4xl font-semibold">{greeting}, {user?.name?.split(" ")[0] ?? "there"}</h1>
        </div>
        <button onClick={newFolder} className="inline-flex items-center gap-2 rounded-full bg-[#5243c2] px-5 py-2.5 text-sm text-white"><Plus size={16} /> New</button>
      </div>
      <Link to="/library" className="flex items-center gap-3 rounded-2xl border bg-[var(--card)] px-5 py-4 text-slate-500 hover:border-[#5243c2]/50">
        <Search size={20} className="text-[#5243c2]" /> Search notes, links, or files…
        <kbd className="ml-auto text-xs">⌘K</kbd>
      </Link>
      {error && <p className="text-red-600">{error}</p>}
      {section("Pinned", <Pin size={16} className="text-[#5243c2]" />, read("pinned"))}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 font-serif text-xl font-semibold"><Folder size={16} className="text-[#5243c2]" />Folders</h2>
          <button onClick={newFolder} className="text-xs text-[#5243c2]">+ New folder</button>
        </div>
        {folders.length === 0 && <p className="rounded-2xl border border-dashed p-8 text-center text-[var(--muted)]">No folders yet. Create your first study folder.</p>}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {folders.map((f) => (
            <article key={f.id} className="group flex items-center gap-2 rounded-2xl border bg-[var(--card)] p-4">
              <Link to={`/folders/${f.id}`} state={{ name: f.name }} className="flex min-w-0 flex-1 items-center gap-3.5">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[#ece9fc] text-[#5243c2] dark:bg-[#2a2450] dark:text-[#a89fff]"><Folder size={20} /></span>
                <b className="truncate text-sm font-semibold group-hover:text-[#5243c2]">{f.name}</b>
              </Link>
              <button onClick={() => removeFolder(f)} aria-label={`Delete ${f.name}`} className="text-slate-400 hover:text-red-600"><Trash2 size={14} /></button>
            </article>
          ))}
        </div>
      </section>
      {section("Recently opened", <Clock size={16} className="text-[#1f7a53]" />, read("recent").slice(0, 3))}
    </div>
  );
}
