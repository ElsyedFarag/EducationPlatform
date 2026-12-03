import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { Alert, Button, Spinner } from "@/components/ui";
import { PushToggle } from "@/pwa/PushToggle";
import {
  isSafeInternalPath,
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  type AppNotification,
} from "./api";
import { notificationsKey } from "./NotificationsBell";

function formatWhen(iso: string) {
  return new Date(iso).toLocaleString("ar-SA", {
    timeZone: "Asia/Riyadh",
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export function NotificationsPage() {
  const qc = useQueryClient();
  const nav = useNavigate();
  const list = useQuery({ queryKey: [...notificationsKey, "list"], queryFn: () => listNotifications(false, 50) });

  const refresh = () => qc.invalidateQueries({ queryKey: notificationsKey });
  const readOne = useMutation({ mutationFn: markNotificationRead, onSuccess: refresh });
  const readAll = useMutation({ mutationFn: markAllNotificationsRead, onSuccess: refresh });

  const open = (n: AppNotification) => {
    if (!n.isRead) readOne.mutate(n.id);
    if (isSafeInternalPath(n.linkPath)) nav(n.linkPath);
  };

  const items = list.data ?? [];
  const unread = items.filter((n) => !n.isRead).length;

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-xl font-bold text-slate-900">الإشعارات</h1>
        <Button variant="ghost" disabled={unread === 0 || readAll.isPending} onClick={() => readAll.mutate()}>
          تعليم الكل كمقروء
        </Button>
      </div>

      <div className="card p-4">
        <PushToggle />
      </div>

      {list.isLoading && <Spinner />}
      {list.isError && <Alert>تعذر تحميل الإشعارات</Alert>}
      {list.isSuccess && items.length === 0 && (
        <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-slate-500">لا توجد إشعارات</div>
      )}

      <ul className="space-y-2">
        {items.map((n) => (
          <li key={n.id}>
            <button
              type="button"
              onClick={() => open(n)}
              className={`w-full rounded-xl border p-4 text-start transition hover:border-indigo-300 ${
                n.isRead ? "border-slate-200 bg-white" : "border-indigo-200 bg-indigo-50"
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <span className={`text-sm ${n.isRead ? "font-medium text-slate-700" : "font-bold text-slate-900"}`}>
                  {!n.isRead && <span className="me-2 inline-block h-2 w-2 rounded-full bg-indigo-600" aria-hidden />}
                  {n.title}
                </span>
                <span className="shrink-0 text-xs text-slate-500">{formatWhen(n.createdAt)}</span>
              </div>
              {n.body && <p className="mt-1 text-sm text-slate-600">{n.body}</p>}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
