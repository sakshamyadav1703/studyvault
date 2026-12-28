import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { ArrowLeft, BookOpen, ChevronRight, Eye, FileText, Folder, FolderPlus, Globe, Link2, Lock, Pin, Plus, Trash2, UploadCloud } from "lucide-react";
import ItemModal from "../components/ItemModal";
import { all, api } from "../lib/api";
import { addRecent, forget, isPinned, togglePin, type Item } from "../lib/local";

type Row = Item & { created_at: string };
type Dir = { id: string; name: string; item_count: number; created_at: string };

const card = "rounded-3xl border bg-[var(--card)] p-5 sm:p-6";
const input = "w-full border !bg-[var(--bg)] px-3.5 py-2.5 text-sm";
const primary = "inline-flex items-center gap-1.5 rounded-full bg-[#5243c2] px-5 py-2.5 text-sm text-white disabled:opacity-50";
const date = (d: string) => new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
const icons = { note: BookOpen, file: FileText, link: Link2 };

async function saveExtra(res: { item: { id: string } }, form: HTMLFormElement) {
  const data = new FormData(form);
  const description = String(data.get("description") ?? "").trim();
  const tags = String(data.get("tags") ?? "").split(",").map((t) => t.trim().slice(0, 30)).filter(Boolean).slice(0, 8);
  const fail = (e: Error) => window.alert(`Saved, but description or tags failed: ${e.message}`);
  if (description) await api(`/items/${res.item.id}`, { method: "PATCH", body: JSON.stringify({ description }) }).catch(fail);
  if (tags.length) await api(`/items/${res.item.id}/tags`, { method: "PUT", body: JSON.stringify({ tags }) }).catch(fail);
}

function Toggle<T extends string>({ options, value, onPick }: { options: readonly T[]; value: T; onPick: (v: T) => void }) {
  return (
    <div className="inline-flex rounded-full border bg-[var(--bg)] p-1">
      {options.map((o) => (
        <button key={o} type="button" aria-pressed={value === o} onClick={() => onPick(o)} className={`rounded-full px-3 py-1 text-xs capitalize ${value === o ? "bg-[#5243c2] text-white" : "text-[var(--muted)]"}`}>{o}</button>
      ))}
    </div>
  );
}

export default function FolderPage() {
  const { id } = useParams();
  return <FolderView key={id} id={id!} />; // id badalte hi page fresh
}

function FolderView({ id }: { id: string }) {
  const { state } = useLocation();
  const [items, setItems] = useState<Row[]>([]);
  const [folders, setFolders] = useState<Dir[]>([]);
  const [newFolder, setNewFolder] = useState("");
  const [filter, setFilter] = useState<"all" | "note" | "file" | "link">("all");
  const [open, setOpen] = useState<string | null>(null);
  const [mode, setMode] = useState<"note" | "link">("note");
  const [noteChoice, setNoteVis] = useState<"private" | "public">();
  const [fileChoice, setFileVis] = useState<"private" | "public">();
  const [file, setFile] = useState<File | null>(null);
  const [drag, setDrag] = useState(false);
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

  function pick(f?: File) {
    if (!f) return;
    if (f.size > 10 * 1024 * 1024) return setError("File exceeds the 10 MB limit.");
    setError("");
    setFile(f);
  }

  async function upload(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!file) return setError("Choose a PDF or image file first.");
    const form = e.currentTarget;
    const body = new FormData();
    const title = String(new FormData(form).get("title")).trim() || file.name.replace(/\.[^.]+$/, "");
    body.append("title", title.slice(0, 150));
    body.append("folderId", id);
    body.append("visibility", fileVis);
    body.append("file", file);
    if (await run(async () => saveExtra(await api("/files", { method: "POST", body }), form))) { setFile(null); form.reset(); }
  }

  async function addEntry(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    const value = String(data.get("value"));
    const body = { folderId: id, type: mode, title: data.get("title"), visibility: noteVis, ...(mode === "note" ? { content: value } : { linkUrl: value }) };
    if (await run(async () => saveExtra(await api("/items", { method: "POST", body: JSON.stringify(body) }), form))) form.reset();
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

  const shown = items.filter((i) => filter === "all" || i.type === filter).sort((a, b) => Number(isPinned(b.id)) - Number(isPinned(a.id)));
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
          <input value={newFolder} onChange={(e) => setNewFolder(e.target.value)} maxLength={100} placeholder="New folder (e.g. Sem 5 - DBMS)" className="w-56 !rounded-full border px-4 py-2 text-sm sm:w-64" />
          <button disabled={busy} className={primary}><FolderPlus size={16} />Add</button>
        </form>
      </div>
      {error && <p className="mb-4 text-red-600">{error}</p>}

      <div className="grid items-start gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-7">
          {folders.length > 0 && (
            <section>
              <h2 className="mb-3 !font-sans text-xs font-semibold uppercase tracking-wider text-[var(--muted)]">Subfolders ({folders.length})</h2>
              <div className="grid gap-3 sm:grid-cols-2">
                {folders.map((f) => (
                  <article key={f.id} className="flex items-center gap-2 rounded-2xl border bg-[var(--card)] p-4">
                    <Link to={`/folders/${f.id}`} state={{ name: f.name }} className="flex min-w-0 flex-1 items-center gap-3">
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#edeafc] text-[#5243c2]"><Folder size={18} /></span>
                      <span className="min-w-0 flex-1">
                        <b className="block truncate text-sm">{f.name}</b>
                        <span className="text-xs text-[var(--muted)]">{f.item_count} items • {date(f.created_at)}</span>
                      </span>
                      <ChevronRight size={16} />
                    </Link>
                    <button onClick={() => removeFolder(f)} aria-label={`Delete ${f.name}`} className="text-[var(--muted)] hover:text-rose-600"><Trash2 size={14} /></button>
                  </article>
                ))}
              </div>
            </section>
          )}

          <section className={card}>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-serif text-xl">Study Materials</h2>
                <p className="text-xs text-[var(--muted)]">Click any item to open the preview</p>
              </div>
              <Toggle options={["all", "note", "file", "link"] as const} value={filter} onPick={setFilter} />
            </div>
            {shown.length === 0 && <p className="py-6 text-center text-sm text-[var(--muted)]">Nothing here yet.</p>}
            <div className="divide-y">
              {shown.map((i) => {
                const Icon = icons[i.type];
                const pinned = isPinned(i.id);
                const show = () => { setOpen(i.id); addRecent(i); };
                return (
                  <div key={i.id} className="flex items-center justify-between gap-3 py-3.5">
                    <button onClick={show} className="group flex min-w-0 flex-1 items-center gap-3 text-left">
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border bg-[var(--bg)] text-[#5243c2]"><Icon size={16} /></span>
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-medium group-hover:text-[#5243c2]">{i.title}</span>
                        <span className="text-xs uppercase text-[var(--muted)]">{i.type} • {date(i.created_at)}</span>
                        {i.description && <span className="block truncate text-xs text-[var(--muted)]">{i.description}</span>}
                        {!!i.tags?.length && <span className="block truncate text-xs text-[#5243c2]">{i.tags.map((t) => "#" + t).join(" ")}</span>}
                      </span>
                    </button>
                    <div className="flex shrink-0 items-center gap-1">
                      <button onClick={() => toggleVisibility(i)} className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs ${i.visibility === "public" ? "bg-[#e6f7f0] text-[#157347]" : "text-[var(--muted)]"}`}>
                        {i.visibility === "public" ? <><Globe size={12} />Public</> : <><Lock size={12} />Private</>}
                      </button>
                      <button onClick={() => pin(i)} aria-label={pinned ? "Unpin" : "Pin"} className={`rounded-xl p-2 ${pinned ? "bg-[#fef6e0] text-[#9a6700]" : "text-[var(--muted)]"}`}><Pin size={16} /></button>
                      <button onClick={show} aria-label={`Preview ${i.title}`} className="rounded-xl p-2 text-[var(--muted)]"><Eye size={16} /></button>
                      <button onClick={() => remove(i)} aria-label={`Delete ${i.title}`} className="rounded-xl p-2 text-[var(--muted)] hover:text-rose-600"><Trash2 size={16} /></button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>

        <div className="space-y-5 lg:col-span-5">
          <form onSubmit={upload} onReset={() => setFile(null)} className={`${card} space-y-4`}>
            <div>
              <h2 className="font-serif text-lg">Upload PDF or Image</h2>
              <p className="text-xs text-[var(--muted)]">Drag and drop a study file (max 10 MB)</p>
            </div>
            <input name="title" maxLength={150} placeholder="File title (optional)" className={input} />
            <input name="description" maxLength={500} placeholder="Description (optional)" className={input} />
            <input name="tags" maxLength={200} placeholder="Tags: exam-prep, dbms" className={input} />
            <label onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)}
              onDrop={(e) => { e.preventDefault(); setDrag(false); pick(e.dataTransfer.files[0]); }}
              className={`block cursor-pointer rounded-2xl border-2 border-dashed p-5 text-center ${drag ? "border-[#5243c2] bg-[#edeafc]/60" : ""}`}>
              <input type="file" accept=".pdf,.png,.jpg,.jpeg" className="sr-only" onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ""; }} />
              <UploadCloud size={28} className="mx-auto mb-2 text-[#5243c2]" />
              <span className="block break-all text-sm font-medium">{file ? file.name : "Drop file here or click to browse"}</span>
              <span className="text-xs text-[var(--muted)]">Supports PDF, PNG, JPG</span>
            </label>
            <div className="flex items-center justify-between gap-3">
              <Toggle options={["private", "public"] as const} value={fileVis} onPick={setFileVis} />
              <button disabled={busy} className={primary}><UploadCloud size={16} />Upload</button>
            </div>
          </form>

          <form onSubmit={addEntry} className={`${card} space-y-4`}>
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-lg">Add Note or Link</h2>
              <Toggle options={["note", "link"] as const} value={mode} onPick={setMode} />
            </div>
            <input name="title" required maxLength={150} placeholder={mode === "note" ? "Note title" : "Resource title"} className={input} />
            <input name="description" maxLength={500} placeholder="Description (optional)" className={input} />
            <input name="tags" maxLength={200} placeholder="Tags: exam-prep, dbms" className={input} />
            {mode === "note"
              ? <textarea key="note" name="value" rows={4} maxLength={20000} placeholder="Write your study note…" className={input} />
              : <input key="link" name="value" type="url" required placeholder="https://…" className={input} />}
            <div className="flex items-center justify-between gap-3">
              <Toggle options={["private", "public"] as const} value={noteVis} onPick={setNoteVis} />
              <button disabled={busy} className={primary}><Plus size={16} />Save {mode}</button>
            </div>
          </form>
        </div>
      </div>

      {current && <ItemModal key={current.id} onSaved={load} item={current} onClose={() => setOpen(null)} pinned={isPinned(current.id)} onTogglePin={() => pin(current)} onToggleVisibility={() => toggleVisibility(current)} />}
    </div>
  );
}
