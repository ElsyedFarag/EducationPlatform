import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { useFallbackInterval } from "@/realtime/RealtimeProvider";
import { getUnreadCount } from "./api";

export const notificationsKey = ["notifications"] as const;

export function NotificationsBell({ to }: { to: string }) {
  const poll = useFallbackInterval(60_000);
  const { data } = useQuery({
    queryKey: [...notificationsKey, "unread-count"],
    queryFn: getUnreadCount,
    refetchInterval: poll,
    refetchOnWindowFocus: true,
  });
  const count = data?.count ?? 0;

  return (
    <Link
      to={to}
      aria-label={count > 0 ? `الإشعارات (${count} غير مقروء)` : "الإشعارات"}
      className="relative inline-flex h-9 w-9 items-center justify-center rounded-full text-slate-600 hover:bg-slate-100 hover:text-indigo-700"
    >
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8M10 20a2 2 0 0 0 4 0" />
      </svg>
      {count > 0 && (
        <span className="absolute -top-0.5 -end-0.5 min-w-[1.1rem] rounded-full bg-red-600 px-1 text-center text-[11px] font-bold leading-[1.1rem] text-white ring-2 ring-white">
          {count > 99 ? "99+" : count}
        </span>
      )}
    </Link>
  );
}
