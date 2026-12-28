
import { BrowserRouter, Routes, Route } from "react-router-dom";
import Layout from "./components/Layout";
import Landing from "./pages/Landing";
import { AuthProvider, useAuth } from "./context/AuthContext";
import ProtectedRoute from "./components/ProtectedRoute";
import ResetPage from "./pages/ResetPage";
import AuthPage from "./pages/AuthPage";
import Dashboard from "./pages/Dashboard";
import FolderPage from "./pages/FolderPage";
import Library from "./pages/Library";
import SearchPage from "./pages/SearchPage";



function Home() {
  const { user, loading } = useAuth();
  if (loading) return <p className="p-4">Loading...</p>;
  return user ? <Dashboard /> : <Landing />;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<Layout />}>
          <Route path="/login" element={<AuthPage key="login" mode="login" />} />
          <Route path="/signup" element={<AuthPage key="signup" mode="signup" />} />
          <Route path="/forgot-password" element={<ResetPage />} />
          <Route path="/reset-password" element={<ResetPage />} />
          <Route path="/" element={<Home />} />
          <Route path="/folders/:id" element={<ProtectedRoute><FolderPage /></ProtectedRoute>} />
          <Route path="/library" element={<ProtectedRoute><Library /></ProtectedRoute>} />
          <Route path="/search" element={<SearchPage />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}