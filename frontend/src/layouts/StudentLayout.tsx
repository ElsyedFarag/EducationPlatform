import { Link, NavLink, Outlet } from "react-router-dom";
import { PageTransition } from "@/components/PageTransition";
import { Brand } from "@/components/Brand";
import { AccountMenu } from "@/components/AccountMenu";
import { icons } from "@/features/landing/art";
import { NotificationsBell } from "@/features/notifications/NotificationsBell";
import { ChatLink } from "@/features/chat/ChatBadge";
import { useAuth } from "@/features/auth/AuthContext";

const tabs = [
  { to: "/student", label: "الرئيسية", end: true, icon: icons.course },
  { to: "/student/classes", label: "الحصص", end: false, icon: icons.live },
  { to: "/student/assignments", label: "الواجبات", end: false, icon: icons.assignment },
  { to: "/student/quizzes", label: "الاختبارات", end: false, icon: icons.quiz },
  { to: "/student/payments", label: "المدفوعات", end: false, icon: icons.wallet },
];

export function StudentLayout() {
  const { user, logout } = useAuth();
  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-10 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-5xl items-center gap-4 px-4">
          <Link to="/student" className="shrink-0">
            <Brand />
          </Link>
          {/* Desktop: the sections sit on the same row as the logo, so the header stays one slim line. */}
          <nav className="hidden h-full flex-1 items-stretch gap-1 ps-4 md:flex" aria-label="التنقل">
            {tabs.map((l) => (
              <NavLink
                key={l.to}
                to={l.to}
                end={l.end}
                className={({ isActive }) =>
                  `relative flex items-center px-3.5 text-sm font-semibold transition-colors after:absolute after:inset-x-3 after:bottom-0 after:h-0.5 after:rounded-full after:transition-colors ${
                    isActive ? "text-indigo-700 after:bg-indigo-600" : "text-slate-500 after:bg-transparent hover:text-slate-800"
                  }`
                }
              >
                {l.label}
              </NavLink>
            ))}
          </nav>
          <div className="ms-auto flex items-center gap-1.5">
            <ChatLink to="/student/chat" />
            <NotificationsBell to="/student/notifications" />
            <AccountMenu email={user?.email} profileTo="/student/profile" extraLinks={[{ to: "/student/honor", label: "تكريماتي" }, { to: "/student/review", label: "قيّم المدرس" }]} passwordTo="/student/password" onLogout={() => void logout()} />
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-5xl p-4 pb-24 md:p-6 md:pb-6">
        <PageTransition>
            <Outlet />
          </PageTransition>
      </main>

      {/* Phone tab bar: thumb-reachable, like an app. */}
      <nav className="fixed inset-x-0 bottom-0 z-10 grid grid-cols-5 border-t border-slate-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden" aria-label="التنقل">
        {tabs.map((l) => (
          <NavLink
            key={l.to}
            to={l.to}
            end={l.end}
            className={({ isActive }) =>
              `relative flex flex-col items-center gap-0.5 py-2 text-[11px] font-semibold before:absolute before:inset-x-5 before:top-0 before:h-0.5 before:rounded-full ${
                isActive ? "text-indigo-700 before:bg-indigo-600" : "text-slate-500 before:bg-transparent"
              }`
            }
          >
            {l.icon}
            {l.label}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
