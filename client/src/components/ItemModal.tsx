import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Download, ExternalLink, Eye, FileText, Globe, Link2, Lock, Maximize2, Minimize2, Pin, X } from "lucide-react";
import { api } from "../lib/api";
import PdfPages from "./PdfPages";
import type { Item } from "../lib/local";

type Props = { item: Item; onClose: () => void; pinned: boolean; onTogglePin: () => void; onToggleVisibility?: () => void; onSaved?: () => void };

export default function ItemModal({ item, onClose, pinned, onTogglePin, onToggleVisibility, onSaved }: Props) {
  const [draft, setDraft] = useState<{ title: string; description: string; tags: string; value: string } | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [file, setFile] = useState<{ url: string; type: string } | null>(null);
  const [error, setError] = useState("");
  const [folders, setFolders] = useState<{ id: string; name: string }[]>([]);
  const canMove = Boolean(onSaved) && item.folder_id !== undefined;
  const btn = `rounded-xl border bg-[var(--bg)] ${expanded ? "p-1.5" : "p-2"}`;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  // Load the file preview as soon as the modal opens
  useEffect(() => {
    if (item.type !== "file") return;
    let url = "";
    let closed = false;
    const token = localStorage.getItem("token");
    fetch(`/api/files/${item.id}/view`, { headers: token ? { Authorization: `Bearer ${token}` } : {} })
      .then(async (res) => {
        if (!res.ok) throw new Error("Could not load the preview");
        const blob = await res.blob();
        if (closed) return;
        url = URL.createObjectURL(blob);
        setFile({ url, type: blob.type });
      })
      .catch((e) => setError(e.message));
    return () => { closed = true; URL.revokeObjectURL(url); };
  }, [item.id, item.type]);

  useEffect(() => {
    if (canMove) api("/folders/all").then((d) => setFolders(d.folders)).catch((e) => setError(e.message));
  }, [canMove]);

  async function move(folderId: string) {
    try {
      await api(`/items/${item.id}`, { method: "PATCH", body: JSON.stringify({ folderId: folderId || null }) });
      setError("");
      onSaved?.();
    } catch (e) {
      setError((e as Error).message);
    }
  }

  async function report() {
    const reason = window.prompt("Why are you reporting this? The admin will see your email.")?.trim();
    if (!reason) return;
    try {
      window.alert((await api(`/items/${item.id}/report`, { method: "POST", body: JSON.stringify({ reason }) })).message);
    } catch (e) {
      setError((e as Error).message);
    }
  }

  async function download() {
    try {
      window.location.assign((await api(`/files/${item.id}`)).url);
    } catch (e) {
      setError((e as Error).message);
    }
  }

  async function save() {
    if (!draft) return;
    const field = item.type === "note" ? { content: draft.value } : item.type === "link" ? { linkUrl: draft.value } : {};
    const tags = draft.tags.split(",").map((t) => t.trim().slice(0, 30)).filter(Boolean).slice(0, 8);
    try {
      // a blank title keeps the old one
      await api(`/items/${item.id}`, { method: "PATCH", body: JSON.stringify({ title: draft.title.trim() || item.title, description: draft.description, ...field }) });
      if (draft.tags !== (item.tags ?? []).join(", ")) await api(`/items/${item.id}/tags`, { method: "PUT", body: JSON.stringify({ tags }) });
      setDraft(null);
      setError("");
      onSaved?.();
    } catch (e) {
      setError((e as Error).message);
    }
  }

  const Icon = item.type === "file" ? FileText : item.type === "note" ? Eye : Link2;
  return createPortal(
    <div className={`fixed inset-0 z-50 flex items-center justify-center bg-[#1a1a2e]/50 backdrop-blur-sm ${expanded ? "" : "p-2 sm:p-6"}`} onClick={onClose} role="dialog" aria-modal="true" aria-label={item.title}>
      <div onClick={(e) => e.stopPropagation()} className={`flex w-full flex-col overflow-hidden bg-[var(--bg)] shadow-2xl ${expanded ? "h-dvh max-w-none" : `rounded-3xl border max-h-[92dvh] sm:max-h-[85vh] max-w-3xl ${item.type === "file" ? "h-[92dvh] sm:h-[85vh]" : ""}`}`}>
        <div className={`flex flex-wrap justify-between gap-2 border-b sm:flex-nowrap sm:gap-3 bg-[var(--card)] ${expanded ? "items-center px-3 py-1.5" : "items-start px-4 py-3 sm:px-6 sm:py-4"}`}>
          <div className="w-full min-w-0 sm:w-auto">
            {!expanded && <span className="mb-1 inline-flex items-center gap-1 rounded-full bg-[#edeafc] px-2 py-0.5 text-xs font-medium capitalize text-[#5243c2]"><Icon size={12} />{item.type}</span>}
            <h2 className={`truncate font-serif ${expanded ? "text-base" : "text-xl sm:text-2xl"}`}>{item.title}</h2>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <button onClick={onTogglePin} title={pinned ? "Unpin" : "Pin item"} className={`${btn} ${pinned ? "!bg-[#fef6e0] text-[#9a6700]" : ""}`}><Pin size={16} /></button>
            {onToggleVisibility && (
              <button onClick={onToggleVisibility} className={`${btn} inline-flex items-center gap-1.5 px-3 text-xs ${item.visibility === "public" ? "!bg-[#e6f7f0] text-[#157347]" : ""}`}>
                {item.visibility === "public" ? <><Globe size={14} />Public</> : <><Lock size={14} />Private</>}
              </button>
            )}
            {expanded && item.type === "file" && <button onClick={download} aria-label="Download" title="Download" className={btn}><Download size={16} /></button>}
            <button onClick={() => setExpanded(!expanded)} title={expanded ? "Exit full screen" : "Expand preview"} className={btn}>{expanded ? <Minimize2 size={16} /> : <Maximize2 size={16} />}</button>
            <button onClick={onClose} aria-label="Close preview" className={btn}><X size={16} /></button>
          </div>
        </div>
        <div className={`min-h-0 flex-1 overflow-auto ${expanded ? (item.type === "file" ? "p-0" : "p-3") : "p-5 sm:p-6"}`}>
          {error && <p className="text-red-600">{error}</p>}
          {item.type === "file" && !file && !error && <p>Loading…</p>}
          {!draft && file && (file.type.startsWith("image/")
            ? <img src={file.url} alt={item.title} className={expanded ? "h-full w-full object-contain" : "mx-auto max-h-full rounded-2xl border object-contain"} />
            : file.type === "application/pdf" && window.matchMedia("(pointer: coarse)").matches
              ? <PdfPages url={file.url} />
              : file.type === "application/pdf"
              ? <iframe src={file.url} title={item.title} className={`h-full w-full bg-white ${expanded ? "block" : "min-h-[420px] rounded-2xl border"}`} />
              : <p className="text-center">No preview for this file type. Use Download below.</p>)}
          {onSaved && !draft && (
            <button onClick={() => setDraft({ title: item.title, description: item.description ?? "", tags: (item.tags ?? []).join(", "), value: (item.type === "note" ? item.content : item.link_url) ?? "" })} className="mb-3 rounded-full border px-4 py-1.5 text-sm">Edit</button>
          )}
          {draft && (
            <div className="space-y-3">
              <input aria-label="Title" value={draft.title} maxLength={150} onChange={(e) => setDraft({ ...draft, title: e.target.value })} className="w-full text-sm" />
              <input aria-label="Description" placeholder="Description" value={draft.description} maxLength={500} onChange={(e) => setDraft({ ...draft, description: e.target.value })} className="w-full text-sm" />
              <input aria-label="Tags" placeholder="Tags: exam-prep, dbms" value={draft.tags} maxLength={260} onChange={(e) => setDraft({ ...draft, tags: e.target.value })} className="w-full text-sm" />
              {item.type !== "file" && <textarea aria-label={item.type === "note" ? "Note" : "Link"} rows={item.type === "note" ? 16 : 2} maxLength={20000} value={draft.value} onChange={(e) => setDraft({ ...draft, value: e.target.value })} className="w-full text-sm" />}
              <button onClick={save} className="mr-3 rounded-full bg-[#5243c2] px-4 py-2 text-sm text-white">Save</button>
              <button onClick={() => setDraft(null)} className="text-sm">Cancel</button>
            </div>
          )}
          {!draft && item.description && <p className="mb-3 text-sm text-[var(--muted)]">{item.description}</p>}
          {!draft && item.type === "note" && <div className="whitespace-pre-wrap rounded-2xl border bg-[var(--card)] p-6 leading-relaxed">{item.content || "No note body available."}</div>}
          {!draft && item.type === "link" && (
            <div className="rounded-2xl border bg-[var(--card)] p-6">
              <p className="mb-3 text-xs uppercase tracking-wider text-[var(--muted)]">Saved reference link</p>
              <a href={item.link_url ?? "#"} target="_blank" rel="noreferrer" className="break-all text-[#5243c2]">{item.link_url}</a>
            </div>
          )}
        </div>
        {!expanded && <div className="flex flex-wrap items-center justify-between gap-3 border-t bg-[var(--card)] px-6 py-3.5">
          <span className="hidden text-xs text-[var(--muted)] sm:inline">Press <kbd className="rounded border px-1.5 py-0.5">Esc</kbd> to close</span>
          {!onSaved && item.owner_name && !item.mine && localStorage.getItem("token") && (
            <button onClick={report} className="text-sm text-[var(--muted)] underline">Report</button>
          )}
          {canMove && (
            <label className="flex items-center gap-2 text-sm">
              Move to
              <select value={item.folder_id ?? ""} onChange={(e) => move(e.target.value)} className="max-w-[14rem] rounded-xl border bg-[var(--bg)] px-3 py-2 text-sm">
                <option value="">No folder</option>
                {folders.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
              </select>
            </label>
          )}
          {item.type === "link" && <a href={item.link_url ?? "#"} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-sm">Open link<ExternalLink size={16} /></a>}
          {item.type === "file" && <button onClick={download} className="inline-flex items-center gap-1.5 rounded-full bg-[#5243c2] px-4 py-2 text-sm text-white"><Download size={16} />Download</button>}
        </div>}
      </div>
    </div>,
    document.body,
  );
}
