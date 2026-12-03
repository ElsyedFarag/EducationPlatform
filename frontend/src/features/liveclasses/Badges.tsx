import type { AttendanceStatus, LiveClassStatus } from "./api";
import { ATTENDANCE_LABEL, CLASS_STATUS_LABEL } from "./labels";

export function ClassStatusBadge({ status }: { status: LiveClassStatus }) {
  const s = CLASS_STATUS_LABEL[status];
  return <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${s.cls}`}>{s.text}</span>;
}

export function AttendanceBadge({ status }: { status: AttendanceStatus }) {
  const s = ATTENDANCE_LABEL[status];
  return <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${s.cls}`}>{s.text}</span>;
}
