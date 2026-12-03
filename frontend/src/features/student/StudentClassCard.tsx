import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Alert, Button } from "@/components/ui";
import { MODE_LABEL } from "@/features/groups/labels";
import { AttendanceBadge, ClassStatusBadge } from "@/features/liveclasses/Badges";
import { formatClassRange } from "@/features/liveclasses/time";
import { errorMessage } from "@/utils/errors";
import { ATTENDANCE_LABEL } from "@/features/liveclasses/labels";
import { checkInToClass, joinClass, type StudentClass } from "./api";

export function StudentClassCard({ c, readOnly = false }: { c: StudentClass; readOnly?: boolean }) {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const qc = useQueryClient();
  const [code, setCode] = useState("");
  const [done, setDone] = useState<string | null>(null);
  const canCheckIn = !readOnly && c.status === "Scheduled" && c.mode !== "Online" && !c.myAttendance;

  const checkIn = async () => {
    setError(null);
    setBusy(true);
    try {
      const r = await checkInToClass(c.id, code.trim());
      setDone(`تم تسجيل حضورك (${ATTENDANCE_LABEL[r.status].text})`);
      setCode("");
      void qc.invalidateQueries({ queryKey: ["student-classes"] });
      void qc.invalidateQueries({ queryKey: ["student-attendance"] });
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const canTryJoin = !readOnly && c.status === "Scheduled" && c.hasMeetingLink;

  const join = async () => {
    setError(null);
    setBusy(true);
    try {
      await joinClass(c.id); // the server decides whether the link is available right now
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="card space-y-2 p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h4 className="font-bold">{c.title ?? c.subjectName}</h4>
          <p className="text-sm text-slate-500">
            {c.subjectName}
            {c.groupName ? ` · ${c.groupName}` : ""} · {MODE_LABEL[c.mode]}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {c.myAttendance && <AttendanceBadge status={c.myAttendance} />}
          <ClassStatusBadge status={c.status} />
        </div>
      </div>

      <p className="text-sm">{formatClassRange(c.startsAt, c.durationMinutes)}</p>
      {c.location && <p className="text-sm text-slate-600">المكان: {c.location}</p>}

      {canTryJoin && (
        <Button disabled={busy} onClick={() => void join()}>
          {busy ? "جارٍ التحقق..." : "دخول الحصة"}
        </Button>
      )}
      {canCheckIn && (
        <form
          className="flex items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (/^\d{6}$/.test(code.trim())) void checkIn();
          }}
        >
          <input
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
            inputMode="numeric"
            dir="ltr"
            placeholder="رمز التحضير"
            aria-label="رمز التحضير"
            className="w-36 rounded-lg border border-slate-300 px-3 py-2 text-center tracking-widest"
          />
          <Button type="submit" variant="ghost" disabled={busy || code.length !== 6}>
            تسجيل حضوري
          </Button>
        </form>
      )}
      {done && <Alert tone="success">{done}</Alert>}
      {c.recordingUrl && c.status !== "Cancelled" && (
        <a href={c.recordingUrl} target="_blank" rel="noopener noreferrer" className="inline-block text-sm font-semibold text-indigo-600 hover:underline">
          مشاهدة تسجيل الحصة
        </a>
      )}
      {error && <Alert tone="warning">{error}</Alert>}
    </div>
  );
}
