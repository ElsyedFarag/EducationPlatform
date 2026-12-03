import { useEffect, useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import { PageTransition } from "@/components/PageTransition";
import { AccountMenu } from "@/components/AccountMenu";
import { Brand } from "@/components/Brand";
import { Button } from "@/components/ui";
import { NotificationsBell } from "@/features/notifications/NotificationsBell";
import { ChatLink, UnreadDot, useChatUnread } from "@/features/chat/ChatBadge";
import { useAuth } from "@/features/auth/AuthContext";

type NavItem = { to: string; label: string; end?: boolean };

// Grouped by what the teacher is doing, so the long list reads as a few short ones.
const groups: { title?: string; items: NavItem[] }[] = [
  { items: [{ to: "/admin", label: "لوحة التحكم", end: true }, { to: "/admin/chat", label: "الرسائل" }, { to: "/admin/broadcast", label: "رسالة جماعية" }] },
  {
    title: "الطلاب",
    items: [
      { to: "/admin/registrations", label: "طلبات التسجيل" },
      { to: "/admin/students", label: "الطلاب" },
      { to: "/admin/parents", label: "أولياء الأمور" },
      { to: "/admin/groups", label: "المجموعات" },
    ],
  },
  {
    title: "التعليم",
    items: [
      { to: "/admin/courses", label: "الكورسات" },
      { to: "/admin/live-classes", label: "الحصص المباشرة" },
      { to: "/admin/assignments", label: "الواجبات" },
      { to: "/admin/quizzes", label: "الاختبارات" },
      { to: "/admin/question-bank", label: "بنك الأسئلة" },
    ],
  },
  {
    title: "المتابعة",
    items: [
      { to: "/admin/payments", label: "المدفوعات" },
      { to: "/admin/attendance", label: "تقرير الحضور" },
      { to: "/admin/honor", label: "لوحة الشرف" },
      { to: "/admin/reviews", label: "التقييمات" },
      { to: "/admin/reports", label: "التقارير والتصدير" },
    ],
  },
  {
    title: "الإعدادات",
    items: [
      { to: "/admin/academic", label: "الصفوف والمواد" },
      { to: "/admin/settings", label: "إعدادات المنصة" },
    ],
  },
];

export function DashboardLayout() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  useEffect(() => setOpen(false), [pathname]); // close the drawer after navigating
  const unread = useChatUnread(true);
  const section =
    groups.flatMap((g) => g.items).filter((l) => (l.end ? pathname === l.to : pathname.startsWith(l.to)))
      .sort((x, y) => y.to.length - x.to.length)[0]?.label ?? "";

  return (
    <div className="min-h-screen md:flex">
      {open && <div className="fixed inset-0 z-20 bg-slate-900/40 md:hidden" onClick={() => setOpen(false)} aria-hidden />}

      <aside
        className={`fixed inset-y-0 start-0 z-30 w-72 overflow-y-auto border-e border-slate-200 bg-white transition-transform md:sticky md:top-0 md:z-0 md:h-screen md:w-64 md:shrink-0 ${
          open ? "translate-x-0" : "max-md:ltr:-translate-x-full max-md:rtl:translate-x-full"
        }`}
      >
        <div className="px-5 py-5">
          <Brand sub="لوحة المدرس" />
        </div>
        <nav className="space-y-5 px-3 pb-6" aria-label="القائمة الرئيسية">
          {groups.map((g, i) => (
            <div key={g.title ?? i} className="space-y-0.5">
              {g.title && <p className="px-3 pb-1 text-xs font-semibold text-slate-400">{g.title}</p>}
              {g.items.map((l) => (
                <NavLink
                  key={l.to}
                  to={l.to}
                  end={l.end}
                  className={({ isActive }) =>
                    `relative block rounded-xl px-3 py-2 text-sm font-medium ${
                      isActive
                        ? "bg-indigo-50 text-indigo-700 before:absolute before:inset-y-2 before:end-0 before:w-1 before:rounded-full before:bg-indigo-600"
                        : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                    }`
                  }
                >
                  <span className="flex items-center justify-between gap-2">
                    {l.label}
                    {l.to === "/admin/chat" && <UnreadDot count={unread} />}
                  </span>
                </NavLink>
              ))}
            </div>
          ))}
        </nav>
      </aside>

      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-slate-200 bg-white/80 px-4 py-2.5 backdrop-blur">
          <div className="flex min-w-0 items-center gap-3">
            <Button variant="ghost" className="md:hidden" onClick={() => setOpen((o) => !o)} aria-label="القائمة" aria-expanded={open}>
              ☰
            </Button>
            {/* where the teacher is, in the same words as the sidebar */}
            <span className="truncate text-sm font-semibold text-slate-500">{section}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <ChatLink to="/admin/chat" teacher />
            <NotificationsBell to="/admin/notifications" />
            <AccountMenu email={user?.email} profileTo="/admin/profile" passwordTo="/admin/password" onLogout={() => void logout()} />
          </div>
        </header>
        <main className="mx-auto max-w-7xl p-4 md:p-6">
          <PageTransition>
            <Outlet />
          </PageTransition>
        </main>
      </div>
    </div>
  );
}
