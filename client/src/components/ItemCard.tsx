import { useState } from "react";
import { File, FileText, Globe, Link as LinkIcon, Lock, Pin, Star, Trash2 } from "lucide-react";
import ItemModal from "./ItemModal";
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
  const [Icon, color] = look[item.type];
  // a saved copy of a public item (it has an owner name) is only editable if it is yours
  const canManage = Boolean(onChange) && (!item.owner_name || item.mine === true);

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

  const modal = open && (
    <ItemModal onSaved={canManage ? onChange : undefined} item={item} onClose={() => setOpen(false)} pinned={pinned}
      onTogglePin={() => { setPinned(togglePin(item)); onChange?.(); }}
      onToggleVisibility={canManage ? () => manage(false) : undefined} />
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
        {canManage && (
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
