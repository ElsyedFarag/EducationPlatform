import { Link, Outlet } from "react-router-dom";
import { PageTransition } from "@/components/PageTransition";
import { Brand } from "@/components/Brand";
import { AccountMenu } from "@/components/AccountMenu";
import { NotificationsBell } from "@/features/notifications/NotificationsBell";
import { ChatLink } from "@/features/chat/ChatBadge";
import { useAuth } from "@/features/auth/AuthContext";

export function ParentLayout() {
  const { user, logout } = useAuth();
  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-10 border-b border-slate-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3">
          <Link to="/parent">
            <Brand sub="ولي الأمر" />
          </Link>
          <div className="flex items-center gap-1.5">
            <ChatLink to="/parent/chat" />
            <NotificationsBell to="/parent/notifications" />
            <AccountMenu email={user?.email} profileTo="/parent/profile" extraLinks={[{ to: "/parent/review", label: "قيّم المدرس" }]} passwordTo="/parent/password" onLogout={() => void logout()} />
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-5xl p-4 md:p-6">
        <PageTransition>
          <Outlet />
        </PageTransition>
      </main>
    </div>
  );
}
