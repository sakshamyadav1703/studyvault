
import { BrowserRouter, Routes, Route } from "react-router-dom";
import Layout from "./components/Layout";
import Landing from "./pages/Landing";
import FeedbackButton from "./components/FeedbackButton";
import FeedbackAdmin from "./pages/FeedbackAdmin";
import { AuthProvider } from "./context/AuthContext";
import ProtectedRoute from "./components/ProtectedRoute";
import ResetPage from "./pages/ResetPage";
import AskPage from "./pages/AskPage";
import VerifyPage from "./pages/VerifyPage";
import AuthPage from "./pages/AuthPage";
import Dashboard from "./pages/Dashboard";
import FolderPage from "./pages/FolderPage";
import Library from "./pages/Library";
import Profile from "./pages/Profile";
import SearchPage from "./pages/SearchPage";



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
          <Route path="/" element={<><Landing /><FeedbackButton /></>} />
          <Route path="/admin/feedback" element={<ProtectedRoute><FeedbackAdmin /></ProtectedRoute>} />
          <Route path="/home" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
          <Route path="/folders/:id" element={<ProtectedRoute><FolderPage /></ProtectedRoute>} />
          <Route path="/library" element={<ProtectedRoute><Library /></ProtectedRoute>} />
          <Route path="/profile" element={<ProtectedRoute><Profile /></ProtectedRoute>} />
          <Route path="/u/:handle" element={<Profile />} />
          <Route path="/ask" element={<ProtectedRoute><AskPage /></ProtectedRoute>} />
          <Route path="/verify-email" element={<VerifyPage />} />
          <Route path="/search" element={<SearchPage />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}