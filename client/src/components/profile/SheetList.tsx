import { Folder, Globe, Lock, Star } from "lucide-react";
import { card, pill, type Sheet } from "./shared";

export default function SheetList({ items, onToggle: toggle }: { items: Sheet[]; onToggle: (i: Sheet) => void }) {
  return (
            <div className={`${card} p-5 sm:p-6`}>
              <h2 className="mb-1 font-serif text-lg">Study Sheets</h2>
              <p className="mb-4 text-xs text-[var(--muted)]">Toggle visibility anytime — everything starts private by default.</p>
              {items.length === 0 && <p className="text-sm text-[var(--muted)]">Nothing here yet.</p>}
              <div className="divide-y">
                {items.map((i) => (
                  <div key={i.id} className="group flex flex-col justify-between gap-3 py-3.5 sm:flex-row sm:items-center">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="truncate text-sm font-medium group-hover:text-[#5243c2]">{i.title}</span>
                        {i.tags[0] && <span className="rounded-full bg-slate-500/10 px-2 py-0.5 text-[10px] text-[var(--muted)]">{i.tags[0]}</span>}
                      </div>
                      <p className="mt-0.5 flex items-center gap-2 text-xs text-[var(--muted)]"><span className="inline-flex items-center gap-1"><Folder size={12} />{i.folder}</span>• Added {new Date(i.created_at).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}</p>
                    </div>
                    <div className="flex shrink-0 items-center gap-3">
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#fef6e0] px-2.5 py-1 text-xs font-medium text-[#9a6700]"><Star size={12} className="fill-current" />{i.star_count}</span>
                      <button onClick={() => toggle(i)} className={`${pill} border ${i.visibility === "public" ? "border-[#bce8d4] bg-[#e6f7f0] text-[#157347]" : "text-[var(--muted)]"}`}>{i.visibility === "public" ? <><Globe size={12} />Public</> : <><Lock size={12} />Private</>}</button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
  );
}
