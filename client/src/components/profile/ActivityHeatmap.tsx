import { card, dayKey, HEAT } from "./shared";

export default function ActivityHeatmap({ counts }: { counts: Map<string, number> }) {
  return (
            <div className={`${card} p-5 sm:p-6`}>
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-serif text-lg">Study Activity</h2>
                  <p className="text-xs text-[var(--muted)]">Notes, links, and files added over the last 14 weeks</p>
                </div>
                <div className="flex items-center gap-1.5 text-[11px] text-[var(--muted)]">Less{HEAT.map((c) => <span key={c} className={`h-3 w-3 rounded-[3px] ${c}`} />)}More</div>
              </div>
              <div className="grid grid-flow-col grid-rows-7 gap-1.5 overflow-x-auto pb-1">
                {Array.from({ length: 98 }, (_, i) => {
                  const day = dayKey(97 - i);
                  const n = counts.get(day) ?? 0;
                  return <div key={day} title={`${day}: ${n} added`} className={`h-4 w-4 rounded-[4px] transition hover:scale-110 sm:h-5 sm:w-5 ${HEAT[Math.min(n, 4)]}`} />;
                })}
              </div>
            </div>
  );
}
