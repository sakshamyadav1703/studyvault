import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { api } from "../lib/api";
import { Folder } from "lucide-react";
import { Link } from "react-router-dom";

type Folder = { id: string; name: string };

export default function Folders({ parentId }: { parentId?: string }) {
  const [folders, setFolders] = useState<Folder[]>([]);
  const [name, setName] = useState("");
  const [error, setError] = useState("");

  // Page khulte hi folders lao
  useEffect(() => {
    api(`/folders?limit=50${parentId ? `&parentId=${parentId}` : ""}`)
      .then((data) => setFolders(data.folders ?? data))
      .catch((err) => setError(err.message));
  }, [parentId]);

  async function createFolder(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setError("");
    try {
      const data = await api("/folders", {
        method: "POST",
        body: JSON.stringify({ name: name.trim(), parentId }),
      });
      setFolders((prev) => [data.folder ?? data, ...prev]);
      setName("");
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function deleteFolder(id: string) {
    if (!window.confirm("Delete this folder?")) return;
    setError("");
    try {
      await api(`/folders/${id}`, { method: "DELETE" });
      setFolders((prev) => prev.filter((f) => f.id !== id));
    } catch (err) {
      setError((err as Error).message);
    }
  }

  return (
    <div className="mt-6">
      <form onSubmit={createFolder} className="flex gap-2">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="New folder (e.g. Sem 5 - DBMS)"
          className="flex-1 rounded border p-2"
        />
        <button className="rounded bg-blue-600 px-4 text-white">Add</button>
      </form>

      {error && <p className="mt-2 text-red-600">{error}</p>}

      <ul className="folder-grid">
        {folders.map((f) => (
          <li key={f.id} className="flex justify-between rounded border p-3">
           <Link to={`/folders/${f.id}`} state={{ name: f.name }}><span className="mr-3 inline-grid h-10 w-10 place-items-center rounded-xl bg-[#ece9fc] align-middle text-[#5243c2]"><Folder size={20} /></span>{f.name}</Link>
            <button onClick={() => deleteFolder(f.id)} className="text-red-600">
              Delete
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}