import { useState, type FormEvent } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function VerifyPage() {
  const { user, authenticate } = useAuth();
  const token = useLocation().hash.slice(1);
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  if (user) return <Navigate to="/home" replace />;

  function submit(e: FormEvent) {
    e.preventDefault();
    authenticate("verify", { token, password }).catch((err) => setError(err.message));
  }
  return (
    <form onSubmit={submit} className="mx-auto mt-16 flex max-w-sm flex-col gap-3 rounded-3xl border bg-[var(--card)] p-8">
      <h1 className="text-2xl font-bold">Verify your email</h1>
      <input type="password" required placeholder="Your password" value={password} onChange={(e) => setPassword(e.target.value)} className="rounded border p-2" />
      {error && <p className="text-red-600">{error}</p>}
      <button className="rounded bg-blue-600 p-2 text-white">Verify and log in</button>
    </form>
  );
}
