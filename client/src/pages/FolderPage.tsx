import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { api } from "../lib/api";
import Preview from "../components/Preview";
import Folders from "../components/Folders";
import UploadFile from "../components/UploadFile";



type Item = {
  id: string;
  type: "note" | "link" | "file";
  title: string;
  content: string | null;
  link_url: string | null;
  visibility: "private" | "public";
};

const empty = { type: "note", title: "", value: "", visibility: "private" };

export default function FolderPage() {
  const { id } = useParams();
  // id badalte hi poora page fresh banega
  return <FolderView key={id} />;
}

function FolderView() {
  const navigate = useNavigate();
  const { id } = useParams();
  const { state } = useLocation();
  const [items, setItems] = useState<Item[]>([]);
  const [form, setForm] = useState(empty);
  const [error, setError] = useState("");
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    api(`/items?folderId=${id}&limit=50`)
      .then((data) => setItems(data.items))
      .catch((err) => setError(err.message));
  }, [id, refresh]);

  async function download(itemId: string) {
  try {
    const data = await api(`/files/${itemId}`);
    window.location.assign(data.url);
  } catch (err) {
    setError((err as Error).message);
  }
}

  async function addItem(e: FormEvent) {
    e.preventDefault();
    setError("");
    const { type, title, value, visibility } = form;
    try {
      const data = await api("/items", {
        method: "POST",
        body: JSON.stringify({
          folderId: id,
          type,
          title,
          visibility,
          // note ke liye content, link ke liye linkUrl
          ...(type === "note" ? { content: value } : { linkUrl: value }),
        }),
      });
      setItems((prev) => [data.item, ...prev]);
      setForm(empty);
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function deleteItem(itemId: string) {
    if (!window.confirm("Delete this item?")) return;
    try {
      await api(`/items/${itemId}`, { method: "DELETE" });
      setItems((prev) => prev.filter((i) => i.id !== itemId));
    } catch (err) {
      setError((err as Error).message);
    }
  }

  return (
    <div className="mx-auto max-w-xl p-6">
      <div className="flex gap-4">
        <button onClick={() => navigate(-1)} className="text-blue-600">← Back</button>
        <Link to="/home" className="text-blue-600">Home</Link>
      </div>
      <h1 className="my-3 text-2xl font-bold">📁 {state?.name ?? "Folder"}</h1>

      <Folders parentId={id} />

      <UploadFile folderId={id!} onUploaded={() => setRefresh((n) => n + 1)} />

      <form onSubmit={addItem} className="mt-4 flex flex-col gap-2 rounded border p-3">
        <b>Add a note or link</b>
        <select value={form.type} className="rounded border p-2"
          onChange={(e) => setForm({ ...form, type: e.target.value, value: "" })}>
          <option value="note">Note</option>
          <option value="link">Link</option>
        </select>
        <input required maxLength={150} placeholder="Title" value={form.title}
          onChange={(e) => setForm({ ...form, title: e.target.value })}
          className="rounded border p-2" />
        {form.type === "note" ? (
          <textarea rows={4} placeholder="Write your note..." value={form.value}
            onChange={(e) => setForm({ ...form, value: e.target.value })}
            className="rounded border p-2" />
        ) : (
          <input type="url" required placeholder="https://..." value={form.value}
            onChange={(e) => setForm({ ...form, value: e.target.value })}
            className="rounded border p-2" />
        )}
        <select value={form.visibility} className="rounded border p-2"
          onChange={(e) => setForm({ ...form, visibility: e.target.value })}>
          <option value="private">Private</option>
          <option value="public">Public</option>
        </select>
        <button className="rounded bg-blue-600 p-2 text-white">Add</button>
      </form>

      {error && <p className="mt-2 text-red-600">{error}</p>}

      <ul className="mt-4 space-y-2">
        {items.map((i) => (
          <li key={i.id} className="rounded border p-3">
            <div className="flex justify-between">
              <b>{i.title} ({i.visibility})</b>
              <button onClick={() => deleteItem(i.id)} className="text-red-600">Delete</button>
            </div>
            {i.type === "note" && <p className="whitespace-pre-wrap">{i.content}</p>}
            {i.type === "link" && (
              <a href={i.link_url ?? "#"} target="_blank" rel="noreferrer"
                className="break-all text-blue-600">{i.link_url}</a>
            )}
            {i.type === "file" && <Preview id={i.id} title={i.title} />}
            {i.type === "file" && (
  <button onClick={() => download(i.id)} className="text-blue-600">⬇ Download</button>
)}
          </li>
        ))}
      </ul>
    </div>
  );
}