import { useState } from "react";
import type { FormEvent } from "react";
import { api } from "../lib/api";

type Props = { folderId: string; onUploaded: () => void };

export default function UploadFile({ folderId, onUploaded }: Props) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function handleUpload(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formEl = e.currentTarget;
    const body = new FormData(formEl); // title, visibility, file
    body.append("folderId", folderId);
    setBusy(true);
    setError("");
    try {
      await api("/files", { method: "POST", body });
      formEl.reset();
      onUploaded();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={handleUpload} className="mt-4 flex flex-col gap-2 rounded border p-3">
      <b>PDF / Image upload (max 10 MB)</b>
      <input name="title" required maxLength={150} placeholder="File title" className="rounded border p-2" />
      <input name="file" type="file" required accept=".pdf,.png,.jpg,.jpeg" />
      <select name="visibility" className="rounded border p-2">
        <option value="private">Private</option>
        <option value="public">Public</option>
      </select>
      <button disabled={busy} className="rounded bg-green-600 p-2 text-white disabled:opacity-50">
        {busy ? "Uploading..." : "Upload"}
      </button>
      {error && <p className="text-red-600">{error}</p>}
    </form>
  );
}