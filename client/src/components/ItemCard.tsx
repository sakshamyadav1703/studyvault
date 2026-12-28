import { useState } from "react";
import { createPortal } from "react-dom";
import { File, FileText, Globe, Link as LinkIcon, Lock, Pin, Star, Trash2, X } from "lucide-react";
import Preview from "./Preview";
import { api } from "../lib/api";
import { isPinned, togglePin, addRecent, forget, type Item } from "../lib/local";

const look = {
  note: [FileText, "bg-[#e3f5ec] text-[#1f7a53]"],
  link: [LinkIcon, "bg-[#fdf3d7] text-[#b47b00]"],
  file: [File, "bg-[#ece9fc] text-[#5243c2]"],
} as const;

export default function ItemCard({ item, onStar, starred, compact, onChange }: { item: Item; onStar?: () => void; starred?: boolean; compact?: boolean; onChange?: () => void }) {
  const [open, setOpen] = useState(false);
  const [pinned, setPinned] = useState(() => isPinned(item.id));
  const [error, setError] = useState("");
  const [Icon, color] = look[item.type];

  async function manage(remove: boolean) {
    const next = item.visibility === "public" ? "private" : "public";
    if (remove && !window.confirm(`Delete "${item.title}"?`)) return;
    if (!remove && next === "public" && !window.confirm(`Make "${item.title}" public? Anyone can then find it.`)) return;
    try {
      await api(`/items/${item.id}`, remove ? { method: "DELETE" } : { method: "PATCH", body: JSON.stringify({ visibility: next }) });
      if (remove) forget(item.id);
      onChange?.();
    } catch (err) {
      window.alert((err as Error).message);
    }
  }

  async function download() {
    try {
      window.location.assign((await api(`/files/${item.id}`)).url);
    } catch (err) {
      setError((err as Error).message);
    }
  }

  const modal = open && createPortal(
        <div className="fixed inset-0 z-50 grid place-items-center bg-slate-900/50 p-4">
          <div className="max-h-[85vh] w-full max-w-2xl overflow-auto rounded-2xl border bg-[var(--card)] p-6">
            <div className="flex justify-between gap-3">
              <h3 className="text-xl font-semibold">{item.title}</h3>
              <button onClick={() => setOpen(false)} aria-label="Close"><X size={20} /></button>
            </div>
            {item.type === "note" && <p className="mt-4 whitespace-pre-wrap text-sm">{item.content}</p>}
            {item.type === "link" && <a href={item.link_url ?? "#"} target="_blank" rel="noreferrer" className="mt-4 block break-all text-blue-600">{item.link_url}</a>}
            {item.type === "file" && <div className="mt-4"><Preview id={item.id} title={item.title} /><button onClick={download}>Download</button></div>}
            {error && <p className="text-red-600">{error}</p>}
          </div>
        </div>,
    document.body,
  );

  if (compact) return (
    <>
      <button onClick={() => { setOpen(true); addRecent(item); }} className="flex w-full items-center gap-3 rounded-xl p-3 text-left hover:bg-[#5243c2]/10">
        <Icon size={16} className="shrink-0 text-[#5243c2]" />
        <span className="min-w-0 flex-1 truncate text-sm font-medium">{item.title}</span>
        <span className={`flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${item.visibility === "private" ? "bg-slate-100 text-slate-600" : "bg-[#e3f5ec] text-[#1f7a53]"}`}>
          {item.visibility === "private" ? <><Lock size={12} /> Private</> : <><Globe size={12} /> Public</>}
        </span>
      </button>
      {modal}
    </>
  );

  return (
    <article className="group flex flex-col gap-3 rounded-2xl border bg-[var(--card)] p-4 transition hover:shadow-md">
      <div className="flex items-start justify-between gap-3">
        <button onClick={() => { setOpen(true); addRecent(item); }} className="flex min-w-0 flex-1 items-start gap-3 text-left">
          <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${color}`}><Icon size={20} /></span>
          <span className="min-w-0">
            <b className="block truncate text-sm font-semibold group-hover:text-[#5243c2]">{item.title}</b>
            <span className="line-clamp-2 text-xs text-[var(--muted)]">{item.description || item.content || item.link_url}</span>
            {item.owner_name && <span className="mt-1 block text-[11px] text-slate-400">by {item.owner_name}</span>}
          </span>
        </button>
        <span className={`flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${item.visibility === "private" ? "bg-slate-100 text-slate-600" : "bg-[#e3f5ec] text-[#1f7a53]"}`}>
          {item.visibility === "private" ? <><Lock size={12} /> Private</> : <><Globe size={12} /> Public</>}
        </span>
      </div>
      {!!item.tags?.length && (
        <div className="flex flex-wrap gap-1.5">
          {item.tags.map((t) => <span key={t} className="rounded-lg bg-slate-500/10 px-2 py-0.5 text-[11px] font-medium text-[var(--muted)]">#{t}</span>)}
        </div>
      )}
      <div className="mt-auto flex items-center gap-1 border-t pt-2 text-xs text-[var(--muted)]">
        {onStar && (
          <button onClick={onStar} className={`flex items-center gap-1 rounded-lg px-2 py-1 ${starred ? "bg-[#fdf3d7] text-[#b47b00]" : ""}`}>
            <Star size={14} className={starred ? "fill-current" : ""} /> {item.star_count}
          </button>
        )}
        <button onClick={() => { setPinned(togglePin(item)); onChange?.(); }} aria-label={pinned ? "Unpin" : "Pin"}
          className={`rounded-lg p-1.5 ${pinned ? "bg-[#5243c2]/10 text-[#5243c2]" : "text-slate-400"}`}>
          <Pin size={14} />
        </button>
        {onChange && (
          <>
            <button onClick={() => manage(false)} aria-label={item.visibility === "public" ? "Make private" : "Make public"} className="rounded-lg p-1.5 text-slate-400">
              {item.visibility === "public" ? <Lock size={14} /> : <Globe size={14} />}
            </button>
            <button onClick={() => manage(true)} aria-label="Delete" className="ml-auto rounded-lg p-1.5 text-slate-400 hover:text-red-600"><Trash2 size={14} /></button>
          </>
        )}
      </div>
      {modal}
    </article>
  );
}
