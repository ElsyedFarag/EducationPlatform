import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { useFallbackInterval } from "@/realtime/RealtimeProvider";
import { myUnread, teacherUnread } from "./api";

export const chatUnreadKey = ["chat", "unread"] as const;

/** Unread-message count. Updated live over SignalR; polls only while the live connection is down. */
export function useChatUnread(teacher: boolean) {
  const poll = useFallbackInterval(20_000);
  return useQuery({
    queryKey: [...chatUnreadKey, teacher],
    queryFn: teacher ? teacherUnread : myUnread,
    refetchInterval: poll,
    select: (d) => d.count,
  }).data ?? 0;
}

const Dot = ({ count }: { count: number }) =>
  count > 0 ? (
    <span className="min-w-[1.1rem] rounded-full bg-red-600 px-1 text-center text-[11px] font-bold leading-[1.1rem] text-white">
      {count > 99 ? "99+" : count}
    </span>
  ) : null;

/** Messages icon with the unread badge, in the header of every layout. */
export function ChatLink({ to, teacher = false }: { to: string; teacher?: boolean }) {
  const count = useChatUnread(teacher);
  return (
    <Link
      to={to}
      aria-label={count > 0 ? `الرسائل (${count} غير مقروءة)` : "الرسائل"}
      className="relative inline-flex h-9 w-9 items-center justify-center rounded-full text-slate-600 hover:bg-slate-100 hover:text-indigo-700"
    >
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20.5l1.5-4.6A8 8 0 1 1 21 12z" />
        <path d="M8.5 11.5h7M8.5 14.5h4" />
      </svg>
      {count > 0 && (
        <span className="absolute -top-0.5 -end-0.5 min-w-[1.1rem] rounded-full bg-red-600 px-1 text-center text-[11px] font-bold leading-[1.1rem] text-white ring-2 ring-white">
          {count > 99 ? "99+" : count}
        </span>
      )}
    </Link>
  );
}

export { Dot as UnreadDot };
