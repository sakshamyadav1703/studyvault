import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../lib/api";
import Preview from "../components/Preview";

type Item = {
  id: string;
  type: "note" | "link" | "file";
  title: string;
  content: string | null;
  link_url: string | null;
  visibility: "private" | "public";
  folder_id: string;
  folder_name: string;
};

export default function Library() {
  const [q, setQ] = useState("");
  const [aiQuery, setAiQuery] = useState(""); // button dabane par hi set hota hai
  const ai = aiQuery !== "" && aiQuery === q;
  const [items, setItems] = useState<Item[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    let ignore = false; // purana response naye ko overwrite na kare
    const timer = setTimeout(() => {
      api(`/smart?q=${encodeURIComponent(q)}&mode=${ai ? "ai" : "text"}`)
        .then((data) => {
          if (ignore) return;
          setItems(data.items);
          setError("");
        })
        .catch((err) => !ignore && setError(err.message));
    }, 300); // typing rukne par hi request
    return () => {
      ignore = true;
      clearTimeout(timer);
    };
  }, [q, ai]);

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
      <Link to="/" className="text-blue-600">Home</Link>
      <h1 className="my-3 text-2xl font-bold">My Library</h1>
      <input autoFocus value={q} maxLength={100} placeholder="Apne notes dhoondo..."
        onChange={(e) => setQ(e.target.value)} className="w-full rounded border p-2" />
      <button onClick={() => setAiQuery(q)} disabled={!q.trim()}
        className="mt-2 rounded bg-purple-600 px-4 py-2 text-white disabled:opacity-50">
        ✨ AI search
      </button>
      {ai && <p className="mt-2 text-sm">Matlab ke hisaab se top results</p>}
      {error && <p className="mt-2 text-red-600">{error}</p>}
      {!error && items.length === 0 && <p className="mt-4">Kuch nahi mila.</p>}
      <ul className="mt-4 space-y-2">
        {items.map((i) => (
          <li key={i.id} className="rounded border p-3">
            <b>{i.title} ({i.visibility})</b>
            <div>
              <Link to={`/folders/${i.folder_id}`} state={{ name: i.folder_name }}
                className="text-sm text-blue-600">📁 {i.folder_name}</Link>
            </div>
            {i.type === "note" && <p className="line-clamp-3 whitespace-pre-wrap">{i.content}</p>}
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
