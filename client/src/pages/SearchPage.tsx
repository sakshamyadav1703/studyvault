import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../lib/api";
import { useAuth } from "../context/AuthContext";
import Preview from "../components/Preview";

type Result = {
  id: string;
  type: "note" | "link" | "file";
  title: string;
  description: string | null;
  content: string | null;
  link_url: string | null;
  star_count: number;
  owner_name: string;
};

export default function SearchPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [q, setQ] = useState("");
  const [items, setItems] = useState<Result[]>([]);
  const [starred, setStarred] = useState<Record<string, boolean>>({});
  const [error, setError] = useState("");

  const search = useCallback(async (term: string) => {
    setError("");
    try {
      const data = await api(`/search?q=${encodeURIComponent(term)}`);
      setItems(data.items);
    } catch (err) {
      setError((err as Error).message);
    }
  }, []);

  // page khulte hi saare public items
  useEffect(() => {
    search("");
  }, [search]);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    search(q);
  }

  async function toggleStar(id: string) {
    if (!user) return navigate("/login");
    try {
      const data = await api(`/items/${id}/star`, {
        method: starred[id] ? "DELETE" : "PUT",
      });
      setStarred((prev) => ({ ...prev, [id]: data.starred }));
      setItems((prev) =>
        prev.map((i) => (i.id === id ? { ...i, star_count: data.starCount } : i))
      );
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function download(id: string) {
    try {
      const data = await api(`/files/${id}`);
      window.location.assign(data.url);
    } catch (err) {
      setError((err as Error).message);
    }
  }

  return (
    <div className="mx-auto max-w-xl p-6">
      <Link to="/" className="text-blue-600">← Dashboard</Link>
      <h1 className="my-3 text-2xl font-bold">🔍 Public notes search</h1>

      <form onSubmit={handleSubmit} className="flex gap-2">
        <input value={q} onChange={(e) => setQ(e.target.value)} maxLength={100}
          placeholder="Search: DBMS, OS..." className="flex-1 rounded border p-2" />
        <button className="rounded bg-blue-600 px-4 text-white">Search</button>
      </form>

      {error && <p className="mt-2 text-red-600">{error}</p>}
      {items.length === 0 && <p className="mt-4">Koi result nahi mila.</p>}

      <ul className="mt-4 space-y-2">
        {items.map((i) => (
          <li key={i.id} className="rounded border p-3">
            <div className="flex justify-between">
              <b>{i.title}</b>
              <button onClick={() => toggleStar(i.id)}>
                {starred[i.id] ? "★" : "☆"} {i.star_count}
              </button>
            </div>
            <p className="text-sm text-gray-500">by {i.owner_name}</p>
            {i.description && <p>{i.description}</p>}
            {i.type === "note" && <p className="whitespace-pre-wrap">{i.content}</p>}
            {i.type === "link" && (
              <a href={i.link_url ?? "#"} target="_blank" rel="noreferrer"
                className="break-all text-blue-600">{i.link_url}</a>
            )}
            {i.type === "file" && (
  <>
    <Preview id={i.id} title={i.title} />
    <button onClick={() => download(i.id)} className="text-blue-600">⬇ Download</button>
  </>
)}
          </li>
        ))}
      </ul>
    </div>
  );
}