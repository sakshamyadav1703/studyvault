import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../lib/api";

// a public folder under the admin account; its page adds notes, links, files and subfolders
export default function AdminNewFolder() {
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();

  async function create(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setBusy(true);
    try {
      const { folder } = await api("/folders", { method: "POST", body: JSON.stringify({ name: name.trim() }) });
      await api(`/folders/${folder.id}`, { method: "PATCH", body: JSON.stringify({ visibility: "public" }) });
      navigate(`/folders/${folder.id}`);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <form onSubmit={create} className="flex flex-wrap items-center gap-2">
      <input value={name} onChange={(e) => setName(e.target.value)} maxLength={100} placeholder="New public folder name" className="rounded-full border bg-[var(--card)] px-4 py-2 text-sm" />
      <button disabled={busy} className="rounded-full bg-[#5243c2] px-4 py-2 text-sm font-medium text-white disabled:opacity-50">Create folder</button>
      {error && <span className="text-sm text-red-600">{error}</span>}
    </form>
  );
}
