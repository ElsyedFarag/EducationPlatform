import { Navigate, Outlet } from "react-router-dom";
import { Spinner } from "@/components/ui";
import { useAuth } from "@/features/auth/AuthContext";
import { homePath } from "@/features/auth/homePath";

// UI guard only. Real enforcement is on the server (policies + ownership checks).
export function ProtectedRoute({ roles }: { roles: string[] }) {
  const { user, loading } = useAuth();
  if (loading) return <Spinner />;
  if (!user) return <Navigate to="/login" replace />;
  if (!roles.some((r) => user.roles.includes(r))) return <Navigate to={homePath(user.roles)} replace />;
  return <Outlet />;
}

export function HomeRedirect() {
  const { user, loading } = useAuth();
  if (loading) return <Spinner />;
  return <Navigate to={user ? homePath(user.roles) : "/login"} replace />;
}
