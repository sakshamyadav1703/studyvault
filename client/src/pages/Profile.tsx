import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../lib/api";
import { useAuth } from "../context/AuthContext";

type Data = {
  name: string; email: string; created_at: string; has_google: boolean; has_password: boolean;
  folders: number; notes: number; links: number; files: number; public_items: number; stars: number;
};

export default function Profile() {
  const { logout } = useAuth();
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    api("/auth/profile").then((d) => setData(d.profile)).catch((e) => setError(e.message));
  }, []);

  if (error) return <p className="p-8 text-red-600">{error}</p>;
  if (!data) return <p className="p-8">Loading…</p>;
  const stats = [["Folders", data.folders], ["Notes", data.notes], ["Links", data.links], ["Files", data.files], ["Public items", data.public_items], ["Stars received", data.stars]] as const;
  const methods = [data.has_password && "Email and password", data.has_google && "Google"].filter(Boolean).join(", ");

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-8">
      <section className="flex items-center gap-4 rounded-3xl border bg-[var(--card)] p-6">
        <span className="grid h-16 w-16 shrink-0 place-items-center rounded-full bg-[#5243c2] text-2xl font-semibold text-white">{data.name[0]?.toUpperCase()}</span>
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold">{data.name}</h1>
          <p className="break-all text-sm text-[var(--muted)]">{data.email}</p>
          <p className="text-xs text-[var(--muted)]">Member since {new Date(data.created_at).toLocaleDateString("en-IN", { dateStyle: "long" })} · Sign-in: {methods}</p>
        </div>
      </section>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {stats.map(([label, n]) => (
          <article key={label} className="rounded-2xl border bg-[var(--card)] p-4">
            <b className="block text-2xl">{n}</b>
            <span className="text-sm text-[var(--muted)]">{label}</span>
          </article>
        ))}
      </div>
      <div className="flex gap-4 text-sm">
        <Link to="/library" className="text-[#5243c2]">Open My Library</Link>
        {data.has_password && <Link to="/forgot-password" className="text-[#5243c2]">Reset password</Link>}
        <button onClick={logout} className="ml-auto text-red-600">Log out</button>
      </div>
    </div>
  );
}
