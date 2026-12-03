import { useEffect, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Alert, Button } from "@/components/ui";
import { errorMessage } from "@/utils/errors";
import { closeCheckIn, openCheckIn, type LiveClassDetail } from "./api";

/// Teacher side of self check-in: shows a QR + 6-digit code for a few minutes; students confirm on their phones.
export function CheckInPanel({ cls }: { cls: LiveClassDetail }) {
  const qc = useQueryClient();
  const [minutes, setMinutes] = useState(15);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const refresh = () => void qc.invalidateQueries({ queryKey: ["live-class", cls.id] });
  const open = useMutation({
    mutationFn: () => openCheckIn(cls.id, minutes),
    onSuccess: () => { setError(null); refresh(); },
    onError: (e) => setError(errorMessage(e)),
  });
  const close = useMutation({
    mutationFn: () => closeCheckIn(cls.id),
    onSuccess: () => { setError(null); refresh(); },
    onError: (e) => setError(errorMessage(e)),
  });

  const left = cls.checkInExpiresAt ? Math.floor((new Date(cls.checkInExpiresAt).getTime() - now) / 1000) : 0;
  const active = !!cls.checkInCode && left > 0;
  const url = active ? `${window.location.origin}/student/check-in?c=${cls.id}&k=${cls.checkInCode}` : "";

  // When the window runs out, re-read the class so the panel resets itself.
  useEffect(() => {
    if (cls.checkInCode && left === 0) refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [left === 0]);

  return (
    <section className="card space-y-3 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-bold">تحضير بالرمز / QR</h3>
          <p className="text-sm text-slate-500">يمسح الطالب الرمز أو يكتب الأرقام من حسابه فيُسجَّل حضوره تلقائياً.</p>
        </div>
        {!active && (
          <div className="flex items-center gap-2">
            <select
              value={minutes}
              onChange={(e) => setMinutes(Number(e.target.value))}
              className="rounded-lg border border-slate-300 bg-white px-2 py-1.5"
              aria-label="مدة فتح التحضير"
            >
              {[5, 10, 15, 30, 60].map((m) => (
                <option key={m} value={m}>{m} دقيقة</option>
              ))}
            </select>
            <Button disabled={open.isPending || cls.status === "Cancelled"} onClick={() => open.mutate()}>
              فتح التحضير
            </Button>
          </div>
        )}
      </div>

      {error && <Alert>{error}</Alert>}

      {active && (
        <div className="flex flex-wrap items-center gap-6">
          <div className="card p-3">
            <QRCodeSVG value={url} size={176} />
          </div>
          <div className="space-y-2">
            <div className="text-xs text-slate-500">الرمز</div>
            <div className="text-5xl font-bold tracking-[0.3em] text-indigo-700" dir="ltr">{cls.checkInCode}</div>
            <div className="text-sm text-slate-600" dir="ltr">
              {Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}
            </div>
            <Button variant="ghost" disabled={close.isPending} onClick={() => close.mutate()}>
              إغلاق التحضير
            </Button>
          </div>
        </div>
      )}
      <p className="text-xs text-slate-400">من حضر بعد أول 10 دقائق من بداية الحصة يُسجَّل «متأخر». ما سجلته أنت يدوياً لا يتغير.</p>
    </section>
  );
}
