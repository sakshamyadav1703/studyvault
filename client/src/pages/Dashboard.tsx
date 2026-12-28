import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import Folders from "../components/Folders";

export default function Dashboard() {
  const { user } = useAuth();
  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  return (
    <div className="mx-auto max-w-3xl p-6">
      <h1 className="text-3xl font-bold">{greeting}, {user?.name?.split(" ")[0] ?? "there"}</h1>
      <Link to="/library" className="searchbar">🔍 Search your notes, links and files… <kbd>⌘K</kbd></Link>
      <h2 className="mt-8 text-xl font-bold">Your folders</h2>
      <Folders />
    </div>
  );
}
