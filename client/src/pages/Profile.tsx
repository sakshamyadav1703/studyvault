import { useCallback, useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { Award, BookOpen, ExternalLink, Flame, Globe, Settings, Star } from "lucide-react";
import ItemCard from "../components/ItemCard";
import ProfileHeader from "../components/profile/ProfileHeader";
import ActivityHeatmap from "../components/profile/ActivityHeatmap";
import SheetList from "../components/profile/SheetList";
import Preferences from "../components/profile/Preferences";
import { card, dayKey, type Info, type Sheet } from "../components/profile/shared";
import { api } from "../lib/api";
import { getPref } from "../lib/local";

type Data = { storage?: { used: number; limit: number | null }; isAdmin?: boolean; profile: Info; items: Sheet[]; starred?: Sheet[]; activity?: { day: string; count: number }[] };


export default function Profile() {
  const { handle } = useParams(); // /u/:handle = public view
  const own = !handle;
  const [data, setData] = useState<Data | null>(null);
  const [tab, setTab] = useState(own ? "overview" : "public");
  const [error, setError] = useState("");
  const [confirmPublish, setConfirm] = useState(() => getPref("confirmPublish", true));

  const load = useCallback(() => {
    api(own ? "/profile" : `/profile/u/${encodeURIComponent(handle!)}`).then(setData).catch((e) => setError(e.message));
  }, [own, handle]);
  useEffect(load, [load]);

  if (!data) return <p className="p-8">{error || "Loading…"}</p>;
  const { profile, items, starred = [], activity = [], storage } = data;
  const mb = (bytes: number) => (bytes / 1024 / 1024).toFixed(1);
  const published = items.filter((i) => i.visibility === "public");
  const counts = new Map(activity.map((a) => [a.day, a.count]));
  let streak = 0;
  for (let d = counts.has(dayKey(0)) ? 0 : 1; counts.has(dayKey(d)); d++) streak++;

  async function save(next: Info) {
    try {
      await api("/profile", { method: "PATCH", body: JSON.stringify(next) });
      setError("");
      load();
      return true;
    } catch (e) {
      setError((e as Error).message);
      return false;
    }
  }
  async function toggle(i: Sheet) {
    const visibility = i.visibility === "public" ? "private" : "public";
    if (visibility === "public" && confirmPublish && !window.confirm(`Make "${i.title}" public?`)) return;
    try {
      await api(`/items/${i.id}`, { method: "PATCH", body: JSON.stringify({ visibility }) });
      load();
    } catch (e) {
      setError((e as Error).message);
    }
  }
  const stats = [
    ["Total items", items.length, BookOpen, "bg-[#edeafc] text-[#5243c2] dark:bg-[#2a2456]"],
    ["Stars earned", items.reduce((n, i) => n + i.star_count, 0), Star, "bg-[#fef6e0] text-[#9a6700] dark:bg-amber-950/60"],
    ["Public sheets", published.length, Globe, "bg-[#e6f7f0] text-[#157347] dark:bg-emerald-950/60"],
    ...(own ? [["Study streak", `${streak} ${streak === 1 ? "day" : "days"}`, Flame, "bg-rose-500/10 text-rose-600"] as const] : []),
  ] as const;
  const tabs = own
    ? ([["overview", "Overview", Award], ["public", `Published (${published.length})`, Globe], ["starred", `Starred (${starred.length})`, Star], ["preferences", "Preferences", Settings]] as const)
    : ([["public", `Published (${published.length})`, Globe]] as const);
  const grid = (list: Sheet[], empty: string) => list.length === 0
    ? <p className="rounded-2xl border border-dashed py-12 text-center text-sm text-[var(--muted)]">{empty}</p>
    : <div className="grid gap-4 sm:grid-cols-2">{list.map((i) => <ItemCard key={i.id} item={{ ...i, visibility: i.visibility }} />)}</div>;

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
      <ProfileHeader key={profile.handle} profile={profile} own={own} isAdmin={data.isAdmin} streak={streak} onSave={save} />
      {error && <p className="mt-3 text-red-600">{error}</p>}

      <div className="mt-5 grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        {stats.map(([label, value, Icon, accent]) => (
          <article key={label} className={`${card} flex items-center gap-3.5 p-4`}>
            <span className={`grid h-10 w-10 place-items-center rounded-xl ${accent}`}><Icon size={20} /></span>
            <span><b className="block text-xl">{value}</b><span className="text-xs text-[var(--muted)]">{label}</span></span>
          </article>
        ))}
      </div>

      {storage && (
        <div className={`${card} mt-3.5 space-y-2 p-4`}>
          <p className="text-sm">File storage: {mb(storage.used)} MB {storage.limit ? `of ${mb(storage.limit)} MB used` : "used (no limit)"}</p>
          {storage.limit && <progress aria-label="Storage used" className="h-2 w-full accent-[#5243c2]" value={storage.used} max={storage.limit} />}
        </div>
      )}

      <div className="mt-8 flex gap-1.5 overflow-x-auto border-b pb-2">
        {tabs.map(([id, label, Icon]) => (
          <button key={id} onClick={() => setTab(id)} className={`inline-flex items-center gap-2 whitespace-nowrap rounded-full px-4 py-2 text-sm ${tab === id ? "bg-[#5243c2] text-white" : "text-[var(--muted)]"}`}><Icon size={16} />{label}</button>
        ))}
      </div>

      <div className="mt-6">
        {tab === "overview" && (
          <div className="space-y-6">
            <ActivityHeatmap counts={counts} />
            <SheetList items={items} onToggle={toggle} />
          </div>
        )}
        {tab === "public" && grid(published, "No public notes yet.")}
        {tab === "starred" && grid(starred, "You have not starred anything yet. Try Explore.")}
        {tab === "preferences" && <Preferences confirmPublish={confirmPublish} setConfirm={setConfirm} />}
      </div>
      {!own && <a href="/search" className="mt-6 inline-flex items-center gap-1 text-sm text-[#5243c2]">Explore more materials <ExternalLink size={12} /></a>}
    </div>
  );
}
