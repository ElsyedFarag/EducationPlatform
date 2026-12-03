import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, Spinner } from "@/components/ui";
import { errorMessage } from "@/utils/errors";
import { useFallbackInterval } from "@/realtime/RealtimeProvider";
import { chatUnreadKey } from "./ChatBadge";
import type { ChatMessage } from "./api";

type Props = {
  queryKey: readonly unknown[];
  load: () => Promise<ChatMessage[]>;
  send: (body: string) => Promise<ChatMessage>;
  markRead: () => Promise<unknown>;
  placeholder?: string;
};

const time = (iso: string) =>
  new Date(iso).toLocaleString("ar", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Riyadh" });

/** Message list + composer. Live over SignalR (polls only if it is down) and marks incoming messages read. */
export function Conversation({ queryKey, load, send, markRead, placeholder = "اكتب رسالتك..." }: Props) {
  const qc = useQueryClient();
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const end = useRef<HTMLDivElement>(null);
  const lastCount = useRef(0);

  const poll = useFallbackInterval(6_000);
  const q = useQuery({ queryKey, queryFn: load, refetchInterval: poll });

  const read = useMutation({
    mutationFn: markRead,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: chatUnreadKey });
      void qc.invalidateQueries({ queryKey: ["chat", "threads"] });
    },
  });

  const unreadIncoming = q.data?.some((m) => !m.mine && !m.read) ?? false;
  useEffect(() => {
    if (unreadIncoming && !read.isPending) read.mutate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unreadIncoming, q.data?.length]);

  // Scroll to the newest message when the conversation opens or grows.
  useEffect(() => {
    const n = q.data?.length ?? 0;
    if (n !== lastCount.current) {
      end.current?.scrollIntoView({ behavior: lastCount.current === 0 ? "auto" : "smooth", block: "end" });
      lastCount.current = n;
    }
  }, [q.data?.length]);
  useEffect(() => {
    lastCount.current = 0; // a different conversation: jump to its end without animation
  }, [queryKey.join("|")]); // eslint-disable-line react-hooks/exhaustive-deps

  const post = useMutation({
    mutationFn: send,
    onSuccess: () => {
      setText("");
      setError(null);
      void qc.invalidateQueries({ queryKey });
      void qc.invalidateQueries({ queryKey: ["chat", "threads"] });
    },
    onError: (e) => setError(errorMessage(e)),
  });

  const submit = () => {
    const body = text.trim();
    if (body && !post.isPending) post.mutate(body);
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="min-h-0 flex-1 space-y-2 overflow-y-auto p-4" aria-live="polite">
        {q.isPending ? (
          <Spinner />
        ) : q.isError ? (
          <Alert>تعذر تحميل الرسائل</Alert>
        ) : q.data.length === 0 ? (
          <p className="py-10 text-center text-sm text-slate-500">لا توجد رسائل بعد. ابدأ المحادثة.</p>
        ) : (
          q.data.map((m) => (
            <div key={m.id} className={`flex ${m.mine ? "justify-start" : "justify-end"}`}>
              <div
                className={`max-w-[85%] rounded-2xl px-4 py-2 text-sm leading-7 ${
                  m.mine ? "rounded-ss-sm bg-indigo-600 text-white" : "rounded-se-sm bg-slate-100 text-slate-800"
                }`}
              >
                <p className="whitespace-pre-wrap break-words">{m.body}</p>
                <p className={`mt-0.5 text-[11px] ${m.mine ? "text-indigo-100" : "text-slate-400"}`}>
                  {time(m.createdAt)}
                  {m.mine && <span aria-label={m.read ? "تمت القراءة" : "أُرسلت"}> {m.read ? "✓✓" : "✓"}</span>}
                </p>
              </div>
            </div>
          ))
        )}
        <div ref={end} />
      </div>

      {error && (
        <div className="px-4 pb-2">
          <Alert>{error}</Alert>
        </div>
      )}
      <form
        className="flex items-end gap-2 border-t border-slate-200 bg-white p-3"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            // Enter sends, Shift+Enter adds a line (not while an Arabic/IME composition is open).
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              submit();
            }
          }}
          rows={1}
          maxLength={2000}
          placeholder={placeholder}
          aria-label="نص الرسالة"
          className="max-h-32 min-h-[2.5rem] flex-1 resize-none rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none transition hover:border-slate-400 focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/25"
        />
        <button
          type="submit"
          disabled={!text.trim() || post.isPending}
          className="h-10 rounded-xl bg-indigo-600 px-5 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          إرسال
        </button>
      </form>
    </div>
  );
}
