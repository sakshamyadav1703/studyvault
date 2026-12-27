import { useState } from "react";
import type { FormEvent } from "react";
import { Link, Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function AuthPage({ mode }: { mode: "login" | "signup" }) {
  const { user, authenticate } = useAuth();
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to="/" replace />;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault(); // page reload rokta hai
    setError("");
    setBusy(true);
    try {
      await authenticate(mode, form);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const fields = mode === "signup"
    ? (["name", "email", "password"] as const)
    : (["email", "password"] as const);

  return (
    <form onSubmit={handleSubmit} className="mx-auto mt-20 flex max-w-sm flex-col gap-3 p-4">
      <h1 className="text-2xl font-bold">StudyVault {mode}</h1>
      {fields.map((f) => (
        <input
          key={f}
          type={f === "name" ? "text" : f}
          placeholder={f}
          required
          value={form[f]}
          onChange={(e) => setForm({ ...form, [f]: e.target.value })}
          className="rounded border p-2"
        />
      ))}
      {error && <p className="text-red-600">{error}</p>}
      <button disabled={busy} className="rounded bg-blue-600 p-2 text-white disabled:opacity-50">
        {busy ? "Wait..." : mode}
      </button>
      <Link to={mode === "login" ? "/signup" : "/login"} className="text-blue-600">
        {mode === "login" ? "Naya account banao" : "Pehle se account hai? Login"}
      </Link>
    </form>
  );
}