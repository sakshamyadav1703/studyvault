import { useState, type FormEvent } from "react";
import { Link, useLocation } from "react-router-dom";
import { api } from "../lib/api";

export default function ResetPage() {
  const { pathname, hash } = useLocation();
  const reset = pathname === "/reset-password";
  const [value, setValue] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const body = reset ? { token: hash.slice(1), password: value } : { email: value };
      const data = await api(reset ? "/auth/reset" : "/auth/forgot", { method: "POST", body: JSON.stringify(body) });
      setMessage(data.message);
    } catch (err) {
      setMessage((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="mx-auto mt-16 flex max-w-sm flex-col gap-3 rounded-3xl border bg-[var(--card)] p-8 shadow-xl">
      <h1 className="text-2xl font-semibold">{reset ? "Set a new password" : "Forgot password?"}</h1>
      <input type={reset ? "password" : "email"} required minLength={reset ? 8 : undefined} value={value}
        onChange={(e) => setValue(e.target.value)} placeholder={reset ? "New password" : "Your email"} />
      <button disabled={busy} className="rounded-full bg-[#5243c2] p-2.5 text-white disabled:opacity-50">
        {reset ? "Save password" : "Send reset link"}
      </button>
      {message && <p className="text-sm">{message}</p>}
      <Link to="/login" className="text-sm text-[#5243c2]">Back to log in</Link>
    </form>
  );
}
