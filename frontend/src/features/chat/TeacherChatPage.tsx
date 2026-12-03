import { useDeferredValue, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Alert, EmptyState, Spinner, PageTitle } from "@/components/ui";
import { SelectField } from "@/components/Select";
import { listStudents } from "@/features/students/api";
import { useFallbackInterval } from "@/realtime/RealtimeProvider";
import { UnreadDot } from "./ChatBadge";
import { Conversation } from "./Conversation";
import { listThreads, markThreadRead, sendToThread, threadMessages, type ChatThread } from "./api";

const when = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString("ar", { day: "numeric", month: "short", timeZone: "Asia/Riyadh" }) : "";

export function TeacherChatPage() {
  const [search, setSearch] = useState("");
  const deferred = useDeferredValue(search.trim());
  // The conversation chosen on screen: either an existing thread or a student the teacher starts a new one with.
  const [active, setActive] = useState<{ userId: string; name: string } | null>(null);

  const poll = useFallbackInterval(15_000);
  const threads = useQuery({
    queryKey: ["chat", "threads", deferred],
    queryFn: () => listThreads(deferred || undefined),
    refetchInterval: poll,
  });
  const students = useQuery({ queryKey: ["students", "approved-for-chat"], queryFn: () => listStudents({ status: "Approved" }) });

  const pick = (t: ChatThread) => setActive({ userId: t.userId, name: t.name });

  return (
    <div className="space-y-4">
      <div>
        <PageTitle>الرسائل</PageTitle>
        <p className="mt-1 text-sm text-slate-500">محادثات خاصة مع الطلاب وأولياء الأمور.</p>
      </div>

      <div className="grid h-[72vh] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm md:grid-cols-[20rem_minmax(0,1fr)]">
        {/* conversation list: on phones it is hidden while a conversation is open */}
        <aside className={`${active ? "hidden md:flex" : "flex"} min-h-0 flex-col border-slate-200 md:border-e`}>
          <div className="space-y-3 border-b border-slate-100 p-3">
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="بحث في المحادثات"
              aria-label="بحث في المحادثات"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none transition focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/25"
            />
            <SelectField
              label="محادثة جديدة مع طالب"
              value=""
              onChange={(e) => {
                const s = students.data?.find((x) => x.userId === e.target.value);
                if (s) setActive({ userId: s.userId, name: s.fullName });
              }}
            >
              <option value="">اختر طالباً...</option>
              {(students.data ?? []).map((s) => (
                <option key={s.userId} value={s.userId}>
                  {s.fullName}
                </option>
              ))}
            </SelectField>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto">
            {threads.isPending ? (
              <Spinner />
            ) : threads.isError ? (
              <div className="p-3">
                <Alert>تعذر تحميل المحادثات</Alert>
              </div>
            ) : threads.data.length === 0 ? (
              <p className="p-6 text-center text-sm text-slate-500">لا توجد محادثات بعد.</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {threads.data.map((t) => (
                  <li key={t.userId}>
                    <button
                      type="button"
                      onClick={() => pick(t)}
                      className={`flex w-full items-start gap-3 px-4 py-3 text-start hover:bg-slate-50 ${active?.userId === t.userId ? "bg-indigo-50" : ""}`}
                    >
                      <span aria-hidden className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-sm font-bold text-indigo-700">
                        {t.name.charAt(0)}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center justify-between gap-2">
                          <span className={`truncate text-sm ${t.unread > 0 ? "font-bold text-slate-900" : "font-semibold text-slate-800"}`}>
                            {t.name}
                            {t.role === "Parent" && <span className="ms-1 text-xs font-normal text-slate-500">(ولي أمر)</span>}
                          </span>
                          <span className="shrink-0 text-[11px] text-slate-400">{when(t.lastAt)}</span>
                        </span>
                        <span className="flex items-center justify-between gap-2">
                          <span className="truncate text-xs text-slate-500">{t.lastMessage}</span>
                          <UnreadDot count={t.unread} />
                        </span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </aside>

        <section className={`${active ? "flex" : "hidden md:flex"} min-h-0 flex-col`}>
          {active ? (
            <>
              <header className="flex items-center gap-2 border-b border-slate-100 px-4 py-3">
                <button type="button" onClick={() => setActive(null)} className="text-sm font-semibold text-indigo-700 md:hidden">
                  رجوع
                </button>
                <h3 className="font-bold text-slate-900">{active.name}</h3>
              </header>
              <div className="min-h-0 flex-1">
                <Conversation
                  key={active.userId}
                  queryKey={["chat", "thread", active.userId]}
                  load={() => threadMessages(active.userId)}
                  send={(b) => sendToThread(active.userId, b)}
                  markRead={() => markThreadRead(active.userId)}
                  placeholder={`اكتب رسالة إلى ${active.name}...`}
                />
              </div>
            </>
          ) : (
            <div className="m-auto p-6">
              <EmptyState title="اختر محادثة" hint="اختر محادثة من القائمة أو ابدأ واحدة جديدة مع أحد الطلاب." />
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
