import { Link } from "react-router-dom";
import { ChevronRight, Folder, Trash2 } from "lucide-react";
import { date } from "./shared";
import type { Dir } from "./shared";

export default function SubfolderList({ folders, onRemove: removeFolder }: { folders: Dir[]; onRemove: (f: Dir) => void }) {
  if (!folders.length) return null;
  return (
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
  );
}
