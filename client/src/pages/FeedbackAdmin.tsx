import { useEffect, useState } from "react";
import { api } from "../lib/api";

type Entry = { id: number; message: string; email: string; created_at: string };

export default function FeedbackAdmin() {
  const [list, setList] = useState<Entry[]>();
  const [error, setError] = useState("");

  useEffect(() => {
    api("/feedback").then((d) => setList(d.feedback)).catch((e) => setError(e.message));
  }, []);

  return (
    <div className="mx-auto max-w-2xl space-y-3 px-4 py-8">
      <h1 className="text-3xl font-semibold">Feedback</h1>
      {error && <p className="text-red-600">{error}</p>}
      {list?.length === 0 && <p>No feedback yet.</p>}
      {list?.map((f) => (
        <article key={f.id} className="rounded-2xl border bg-[var(--card)] p-4">
          <p className="whitespace-pre-wrap break-words">{f.message}</p>
          <p className="mt-2 text-xs text-[var(--muted)]">{f.email || "Anonymous"} • {new Date(f.created_at).toLocaleString("en-IN")}</p>
        </article>
      ))}
    </div>
  );
}
