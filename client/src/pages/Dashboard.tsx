import { useAuth } from "../context/AuthContext";
import Folders from "../components/Folders";
import { Link } from "react-router-dom";


export default function Dashboard() {
  const { user, logout } = useAuth();
  return (
    <div className="mx-auto max-w-xl p-6">
      <h1 className="text-2xl font-bold">Welcome, {user?.name ?? user?.email}</h1>
      <button onClick={logout} className="mt-4 rounded border px-4 py-2">Log out</button>
      <Link to="/search" className="ml-3 text-blue-600">🔍 Public search</Link>
      <Link to="/library" className="ml-3 text-blue-600">📚 My Library</Link>
      <Folders />
    </div>
  );
}
