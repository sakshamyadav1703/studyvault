import { useEffect, useState, type FormEvent } from "react";
import { X } from "lucide-react";
import { api } from "../lib/api";

export type Kind = "folder" | "note" | "link" | "file";
const names = { folder: "New Folder", note: "New Note", link: "New Link", file: "Upload File" };

export default function NewItem({ kind, onClose, onSaved }: { kind: Kind; onClose: () => void; onSaved: () => void }) {
  const [folders, setFolders] = useState<{ id: string; name: string; visibility: string }[]>([]);
  const [folderId, setFolderId] = useState("");
  const [choice, setPublic] = useState<boolean>();
  const isPublic = choice ?? folders.find((f) => f.id === folderId)?.visibility === "public";
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    api("/folders/all").then((d) => setFolders(d.folders)).catch((e) => setError(e.message));
  }, []);

  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const get = (k: string) => String(form.get(k) ?? "").trim();
    const tags = get("tags").split(",").map((t) => t.trim()).filter(Boolean).slice(0, 8);
    const visibility = isPublic ? "public" : "private";
    setBusy(true);
    setError("");
    try {
      if (kind === "folder") {
        await api("/folders", { method: "POST", body: JSON.stringify({ name: get("title") }) });
      } else {
        let data;
        if (kind === "file") {
          form.delete("tags");
          form.set("visibility", visibility);
          data = await api("/files", { method: "POST", body: form });
        } else {
          const extra = kind === "note" ? { content: get("content") } : { linkUrl: get("linkUrl") };
          data = await api("/items", { method: "POST", body: JSON.stringify({ type: kind, folderId: get("folderId") || undefined, title: get("title"), description: get("description"), visibility, ...extra }) });
        }
        // Item is already saved; don't re-submit if saving tags fails
        if (tags.length) await api(`/items/${data.item.id}/tags`, { method: "PUT", body: JSON.stringify({ tags }) }).catch((err) => window.alert(`Saved, but tags failed: ${err.message}`));
      }
      onSaved();
      onClose();
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  const input = "w-full border px-3.5 py-2.5 text-sm";
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-slate-900/45 p-4" onKeyDown={(e) => e.key === "Escape" && onClose()}>
      <form onSubmit={save} role="dialog" aria-label={names[kind]} className="page max-h-[90vh] w-full max-w-md space-y-3 overflow-auto rounded-3xl border bg-[var(--card)] p-6 shadow-2xl">
        <div className="flex justify-between">
          <h3 className="text-xl font-semibold">{names[kind]}</h3>
          <button type="button" onClick={onClose} aria-label="Close"><X size={20} /></button>
        </div>
        <input name="title" autoFocus required={kind !== "file"} maxLength={kind === "folder" ? 100 : 150} placeholder={kind === "folder" ? "Folder name" : kind === "file" ? "Title (blank = file name)" : "Title"} className={input} />
        {kind !== "folder" && (
          <>
            <select name="folderId" aria-label="Folder" className={input} value={folderId} onChange={(e) => setFolderId(e.target.value)}>
              <option value="">No folder</option>
              {folders.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
            </select>
            <input name="description" maxLength={500} placeholder="Short description (optional)" className={input} />
            {kind === "note" && <textarea name="content" required maxLength={20000} rows={5} placeholder="Write your note…" className={input} />}
            {kind === "link" && <input name="linkUrl" type="url" required placeholder="https://…" className={input} />}
            {kind === "file" && <input name="file" type="file" required accept=".pdf,.png,.jpg,.jpeg" />}
            <input name="tags" maxLength={200} placeholder="Tags: exam-prep, dbms" className={input} />
            <button type="button" onClick={() => setPublic(!isPublic)} className="text-sm text-[#5243c2]">
              {isPublic ? "Public · switch to private" : "Private · switch to public"}
            </button>
          </>
        )}
        {error && <p className="text-sm text-red-600">{error}</p>}
        <div className="flex justify-end gap-3 border-t pt-3">
          <button type="button" onClick={onClose}>Cancel</button>
          <button disabled={busy} className="rounded-xl bg-[#5243c2] px-5 py-2 text-white disabled:opacity-50">{busy ? "Saving…" : "Save"}</button>
        </div>
      </form>
    </div>
  );
}
