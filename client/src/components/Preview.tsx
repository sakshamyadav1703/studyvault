import { useEffect, useState } from "react";

export default function Preview({ id, title }: { id: string; title: string }) {
  const [file, setFile] = useState<{ url: string; type: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  // band karte ya page chhodte waqt memory free karo
  useEffect(() => () => { if (file) URL.revokeObjectURL(file.url); }, [file]);

  async function toggle() {
    if (file) return setFile(null);
    setBusy(true);
    setError("");
    try {
      const token = localStorage.getItem("token");
      const res = await fetch(`/api/files/${id}/view`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) throw new Error("Could not load the preview");
      const blob = await res.blob();
      setFile({ url: URL.createObjectURL(blob), type: blob.type });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <button onClick={toggle} disabled={busy} className="mr-4 text-blue-600">
        {busy ? "Loading..." : file ? "✕ Close preview" : "👁 Preview"}
      </button>
      {error && <p className="text-red-600">{error}</p>}
      {file && (file.type.startsWith("image/") ? (
        <img src={file.url} alt={title} className="mt-2 max-w-full" />
      ) : (
        <iframe src={file.url} title={title} className="mt-2 h-[70vh] w-full border" />
      ))}
    </div>
  );
}
