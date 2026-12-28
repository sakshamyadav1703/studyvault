import { useEffect, useState } from "react";
import { api } from "../lib/api";

type Data = {
  totals: Record<"users" | "activeToday" | "activeWeek" | "newWeek" | "items" | "publicItems", number>;
  users: { id: string; name: string; email: string; verified: boolean; created_at: string; last_seen_at: string | null; folders: number; items: number }[];
  activity: { created_at: string; who: string; action: string }[];
  items: { id: string; title: string; type: string; created_at: string; owner: string }[];
  feedback: { id: number; message: string; email: string; created_at: string }[];
};

const when = (d: string | null) => (d ? new Date(d).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }) : "Never");
const labels = { users: "Total users", activeToday: "Active in 24 hours", activeWeek: "Active in 7 days", newWeek: "New this week", items: "Total items", publicItems: "Public items" };
const box = "rounded-2xl border bg-[var(--card)] p-4";

export default function Admin() {
  const [data, setData] = useState<Data>();
  const [error, setError] = useState("");
  const [tab, setTab] = useState<"users" | "content" | "activity" | "feedback">("users");
  const [q, setQ] = useState("");

  const load = () => api("/admin").then(setData).catch((e) => setError(e.message));
  useEffect(() => { load(); }, []);

  function change(path: string, method: "PATCH" | "DELETE", body?: object) {
    setError("");
    api(`/admin/${path}`, { method, body: body && JSON.stringify(body) }).then(load).catch((e) => setError(e.message));
  }
  function remove(path: string, what: string) {
    if (window.confirm(`Delete ${what}? This cannot be undone.`)) change(path, "DELETE");
  }
  function rename(path: string, key: "name" | "title", old: string) {
    const next = window.prompt(`New ${key}`, old)?.trim();
    if (next) change(path, "PATCH", { [key]: next });
  }
  if (!data) return <p className="p-8">{error || "Loading…"}</p>;
  const users = data.users.filter((u) => `${u.name} ${u.email}`.toLowerCase().includes(q.toLowerCase()));

  return (
    <div className="mx-auto max-w-5xl space-y-5 px-4 py-8">
      <h1 className="font-serif text-3xl">Admin</h1>
      {error && <p className="text-red-600">{error}</p>}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {(Object.keys(labels) as (keyof typeof labels)[]).map((k) => (
          <div key={k} className={box}><b className="block text-2xl">{data.totals[k]}</b><span className="text-xs text-[var(--muted)]">{labels[k]}</span></div>
        ))}
      </div>
      <div className="flex gap-2">
        {(["users", "content", "activity", "feedback"] as const).map((t) => (
          <button key={t} onClick={() => setTab(t)} className={`rounded-full px-4 py-2 text-sm capitalize ${tab === t ? "bg-[#5243c2] text-white" : "border"}`}>{t}</button>
        ))}
      </div>

      {tab === "users" && (
        <>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name or email" className="w-full border px-4 py-2 text-sm" />
          <div className={`${box} overflow-x-auto`}>
            <table className="w-full whitespace-nowrap text-left text-sm">
              <thead><tr>{["Name", "Email", "Joined", "Last seen", "Folders", "Items", "Actions"].map((h) => <th key={h} className="p-2">{h}</th>)}</tr></thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id} className="border-t">
                    <td className="p-2">{u.name}</td>
                    <td className="p-2">{u.email}{!u.verified && " (unverified)"}</td>
                    <td className="p-2">{when(u.created_at)}</td>
                    <td className="p-2">{when(u.last_seen_at)}</td>
                    <td className="p-2">{u.folders}</td>
                    <td className="p-2">{u.items}</td>
                    <td className="space-x-3 p-2">
                      <button onClick={() => rename(`users/${u.id}`, "name", u.name)} className="text-[#5243c2]">Rename</button>
                      <button onClick={() => remove(`users/${u.id}`, `${u.email} and all their content`)} className="text-rose-600">Delete</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
      {tab === "content" && (
        <ul className={`${box} divide-y text-sm`}>
          {!data.items.length && <li>No public items.</li>}
          {data.items.map((i) => (
            <li key={i.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <span className="min-w-0 break-words"><b>{i.title}</b><span className="block text-xs text-[var(--muted)]">{i.type} • {i.owner} • {when(i.created_at)}</span></span>
              <span className="space-x-3">
                <button onClick={() => rename(`items/${i.id}`, "title", i.title)} className="text-[#5243c2]">Rename</button>
                <button onClick={() => change(`items/${i.id}`, "PATCH", { visibility: "private" })}>Make private</button>
                <button onClick={() => remove(`items/${i.id}`, `"${i.title}"`)} className="text-rose-600">Delete</button>
              </span>
            </li>
          ))}
        </ul>
      )}
      {tab === "activity" && (
        <ul className={`${box} divide-y text-sm`}>
          {data.activity.map((a, i) => <li key={i} className="py-2"><b>{a.who}</b> {a.action}<span className="block text-xs text-[var(--muted)]">{when(a.created_at)}</span></li>)}
        </ul>
      )}
      {tab === "feedback" && (
        <div className="space-y-3">
          {!data.feedback.length && <p>No feedback yet.</p>}
          {data.feedback.map((f) => (
            <article key={f.id} className={box}>
              <p className="whitespace-pre-wrap break-words">{f.message}</p>
              <p className="mt-2 text-xs text-[var(--muted)]">{f.email || "Anonymous"} • {when(f.created_at)}</p>
              <button onClick={() => remove(`feedback/${f.id}`, "this feedback")} className="mt-2 text-sm text-rose-600">Delete</button>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
