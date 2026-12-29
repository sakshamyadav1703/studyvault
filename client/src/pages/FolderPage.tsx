import { Fragment, useCallback, useEffect, useState, type FormEvent } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { ArrowLeft, BookOpen, ChevronRight, Eye, FileText, Folder, FolderPlus, Globe, Link2, Lock, Pin, Trash2 } from "lucide-react";
import ItemModal from "../components/ItemModal";
import { all, api } from "../lib/api";
import { addRecent, forget, isPinned, togglePin, type Item } from "../lib/local";

type Row = { star_count: number } & Item & { created_at: string };
import type { Dir } from "../components/folder/shared";

import { card, date, primary, Toggle } from "../components/folder/shared";
import SubfolderList from "../components/folder/SubfolderList";
import UploadForm from "../components/folder/UploadForm";
import NewEntryForm from "../components/folder/NewEntryForm";

const icons = { note: BookOpen, file: FileText, link: Link2 };

export default function FolderPage() {
  const { id } = useParams();
  return <FolderView key={id} id={id!} />; // id badalte hi page fresh
}

function FolderView({ id }: { id: string }) {
  const { state } = useLocation();
  const [items, setItems] = useState<Row[]>([]);
  const [byStars, setByStars] = useState(false);
  const [folders, setFolders] = useState<Dir[]>([]);
  const [newFolder, setNewFolder] = useState("");
  const [filter, setFilter] = useState<"all" | "note" | "file" | "link">("all");
  const [open, setOpen] = useState<string | null>(null);
  const [noteChoice, setNoteVis] = useState<"private" | "public">();
  const [fileChoice, setFileVis] = useState<"private" | "public">();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [, setPins] = useState(0);

  const [info, setInfo] = useState<{ name: string; visibility: "private" | "public"; parents: { id: string; name: string }[] }>();
  // new things follow the folder unless the user picks otherwise
  const noteVis = noteChoice ?? info?.visibility ?? "private";
  const fileVis = fileChoice ?? info?.visibility ?? "private";

  const load = useCallback(() => {
    api(`/folders/${id}`).then((d) => setInfo(d.folder)).catch((e) => setError(e.message));
    Promise.all([all(`/items?folderId=${id}`, "items"), all(`/folders?parentId=${id}`, "folders")])
      .then(([i, f]) => { setItems(i.items); setFolders(f.folders); })
      .catch((e) => setError(e.message));
  }, [id]);
  useEffect(load, [load]);

  async function run(task: () => Promise<unknown>) {
    setError("");
    setBusy(true);
    try {
      await task();
      load();
      return true;
    } catch (e) {
      setError((e as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function addFolder(e: FormEvent) {
    e.preventDefault();
    if (!newFolder.trim()) return;
    if (await run(() => api("/folders", { method: "POST", body: JSON.stringify({ name: newFolder.trim(), parentId: id }) }))) setNewFolder("");
  }

  function toggleVisibility(i: Row) {
    const visibility = i.visibility === "public" ? "private" : "public";
    if (visibility === "public" && !window.confirm(`Make "${i.title}" public? Anyone can then find it.`)) return;
    run(() => api(`/items/${i.id}`, { method: "PATCH", body: JSON.stringify({ visibility }) }));
  }
  function pin(i: Row) {
    togglePin(i);
    setPins((n) => n + 1);
  }
  function remove(i: Row) {
    if (window.confirm(`Delete "${i.title}"?`)) run(async () => { await api(`/items/${i.id}`, { method: "DELETE" }); forget(i.id); });
  }
  function removeFolder(f: Dir) {
    if (window.confirm(`Delete "${f.name}" and everything inside it?`)) run(() => api(`/folders/${f.id}`, { method: "DELETE" }));
  }

  const shown = items.filter((i) => filter === "all" || i.type === filter).sort((a, b) => Number(isPinned(b.id)) - Number(isPinned(a.id)) || (byStars ? b.star_count - a.star_count : 0));
  const pinnedCount = shown.filter((i) => isPinned(i.id)).length;
  const current = items.find((i) => i.id === open);
  const name = info?.name ?? state?.name ?? "Folder";

  function renameFolder() {
    const next = window.prompt("Rename folder", name)?.trim();
    if (next) run(() => api(`/folders/${id}`, { method: "PATCH", body: JSON.stringify({ name: next.slice(0, 100) }) }));
  }

  function toggleFolder() {
    const visibility = info?.visibility === "public" ? "private" : "public";
    if (!window.confirm(`Make "${name}", its subfolders and all their items ${visibility}?`)) return;
    run(() => api(`/folders/${id}`, { method: "PATCH", body: JSON.stringify({ visibility }) }));
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <nav className="mb-2 flex flex-wrap items-center gap-1.5 text-xs text-[var(--muted)]">
            <Link to="/home" className="inline-flex items-center gap-1"><ArrowLeft size={14} />Home</Link>
            <ChevronRight size={14} />
            {info?.parents.map((p) => (
              <span key={p.id} className="contents">
                <Link to={`/folders/${p.id}`} state={{ name: p.name }}>{p.name}</Link>
                <ChevronRight size={14} />
              </span>
            ))}
            <span className="font-medium">{name}</span>
          </nav>
          <h1 className="flex items-center gap-2.5 font-serif text-3xl"><Folder size={28} className="text-[#5243c2]" />{name}</h1>
        </div>
        <form onSubmit={addFolder} className="flex flex-wrap items-center gap-2">
          {info && <button type="button" onClick={renameFolder} className="rounded-full border px-4 py-2 text-sm">Rename</button>}
          {info && (
            <button type="button" onClick={toggleFolder} disabled={busy} className="inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-sm">
              {info.visibility === "public" ? <><Globe size={14} />Public folder</> : <><Lock size={14} />Private folder</>}
            </button>
          )}
          <input value={newFolder} onChange={(e) => setNewFolder(e.target.value)} maxLength={100} placeholder="New folder (e.g. Sem 5 - DBMS)" className="min-w-0 flex-1 !rounded-full border px-4 py-2 text-sm basis-full sm:basis-auto sm:flex-none sm:w-64" />
          <button disabled={busy} className={primary}><FolderPlus size={16} />Add</button>
        </form>
      </div>
      {error && <p className="mb-4 text-red-600">{error}</p>}

      <div className="grid items-start gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-7">
          <SubfolderList folders={folders} onRemove={removeFolder} />

          <section className={card}>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-serif text-xl">Study Materials</h2>
                <p className="text-xs text-[var(--muted)]">Click any item to open the preview</p>
              </div>
              <label className="flex items-center gap-1.5 text-xs"><input type="checkbox" checked={byStars} onChange={(e) => setByStars(e.target.checked)} />Most stars first</label>
              <Toggle options={["all", "note", "file", "link"] as const} value={filter} onPick={setFilter} />
            </div>
            {shown.length === 0 && <p className="py-6 text-center text-sm text-[var(--muted)]">Nothing here yet.</p>}
            <div className="divide-y">
              {shown.map((i, n) => {
                const Icon = icons[i.type];
                const pinned = isPinned(i.id);
                const show = () => { setOpen(i.id); addRecent(i); };
                return (
                  <Fragment key={i.id}>
                  {pinnedCount > 0 && (n === 0 || n === pinnedCount) && <h3 className="pt-4 pb-1 text-xs font-bold uppercase tracking-wide text-[var(--muted)]">{n === 0 ? "Pinned" : "Other items"}</h3>}
                  <div className="flex flex-col gap-2.5 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
                    <button onClick={show} className="group flex min-w-0 flex-1 items-center gap-3 text-left">
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border bg-[var(--bg)] text-[#5243c2]"><Icon size={16} /></span>
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-medium group-hover:text-[#5243c2]">{i.title}</span>
                        <span className="text-xs uppercase text-[var(--muted)]">{i.type} • {date(i.created_at)} • ★ {i.star_count}</span>
                        {i.description && <span className="block truncate text-xs text-[var(--muted)]">{i.description}</span>}
                        {!!i.tags?.length && <span className="block truncate text-xs text-[#5243c2]">{i.tags.map((t) => "#" + t).join(" ")}</span>}
                      </span>
                    </button>
                    <div className="flex shrink-0 flex-wrap items-center gap-1 sm:justify-end">
                      <button onClick={() => toggleVisibility(i)} className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs ${i.visibility === "public" ? "bg-[#e6f7f0] text-[#157347]" : "text-[var(--muted)]"}`}>
                        {i.visibility === "public" ? <><Globe size={12} />Public</> : <><Lock size={12} />Private</>}
                      </button>
                      <button onClick={() => pin(i)} aria-label={pinned ? "Unpin" : "Pin"} className={`rounded-xl p-2 ${pinned ? "bg-[#fef6e0] text-[#9a6700]" : "text-[var(--muted)]"}`}><Pin size={16} /></button>
                      <button onClick={show} aria-label={`Preview ${i.title}`} className="rounded-xl p-2 text-[var(--muted)]"><Eye size={16} /></button>
                      <button onClick={() => remove(i)} aria-label={`Delete ${i.title}`} className="rounded-xl p-2 text-[var(--muted)] hover:text-rose-600"><Trash2 size={16} /></button>
                    </div>
                  </div>
                  </Fragment>
                );
              })}
            </div>
          </section>
        </div>

        <div className="space-y-5 lg:col-span-5">
          <UploadForm folderId={id} visibility={fileVis} onVisibility={setFileVis} busy={busy} run={run} onError={setError} />
          <NewEntryForm folderId={id} visibility={noteVis} onVisibility={setNoteVis} busy={busy} run={run} />
        </div>
      </div>

      {current && <ItemModal key={current.id} onSaved={load} item={current} onClose={() => setOpen(null)} pinned={isPinned(current.id)} onTogglePin={() => pin(current)} onToggleVisibility={() => toggleVisibility(current)} />}
    </div>
  );
}
