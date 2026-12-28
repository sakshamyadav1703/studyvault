import { useState, type FormEvent } from "react";
import { MessageSquare, X } from "lucide-react";
import { api } from "../lib/api";

export default function FeedbackButton() {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState("");
  const [error, setError] = useState("");

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const body = JSON.stringify(Object.fromEntries(new FormData(e.currentTarget)));
    setBusy(true);
    setError("");
    try {
      setSent((await api("/feedback", { method: "POST", body })).message);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed bottom-5 right-5 z-40 flex flex-col items-end gap-3">
      {open && (
        <form onSubmit={submit} className="w-[min(20rem,calc(100vw-2.5rem))] space-y-3 rounded-2xl border bg-[var(--card)] p-4 shadow-2xl">
          <h2 className="text-lg font-semibold">Send feedback</h2>
          {sent ? <p className="text-sm">{sent}</p> : (
            <>
              <textarea name="message" required minLength={5} maxLength={1000} rows={4} placeholder="What should we improve?" className="w-full text-sm" />
              <input name="email" type="email" placeholder="Your email (optional)" className="w-full text-sm" />
              {error && <p className="text-sm text-red-600">{error}</p>}
              <button disabled={busy} className="rounded-full bg-[#5243c2] px-4 py-2 text-sm text-white disabled:opacity-50">Send</button>
            </>
          )}
        </form>
      )}
      <button onClick={() => { setOpen(!open); setSent(""); }} aria-expanded={open} className="inline-flex items-center gap-2 rounded-full bg-[#5243c2] px-4 py-3 text-sm text-white shadow-lg">
        {open ? <X size={16} /> : <MessageSquare size={16} />}Feedback
      </button>
    </div>
  );
}
