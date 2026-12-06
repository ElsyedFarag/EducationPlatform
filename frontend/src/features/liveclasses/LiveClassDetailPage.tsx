import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, Button, Spinner } from "@/components/ui";
import { subjectsApi } from "@/features/academic/api";
import { listGroups } from "@/features/groups/api";
import { MODE_LABEL } from "@/features/groups/labels";
import { ApiError } from "@/services/http";
import { errorMessage } from "@/utils/errors";
import {
  deleteLiveClass,
  getLiveClass,
  removeParticipant,
  saveAttendance,
  setLiveClassStatus,
  type AttendanceStatus,
  type LiveClassStatus,
} from "./api";
import { CheckInPanel } from "./CheckInPanel";
import { AddParticipantsDialog } from "./AddParticipantsDialog";
import { ClassStatusBadge } from "./Badges";
import { ATTENDANCE_LABEL, ATTENDANCE_OPTIONS } from "./labels";
import { LiveClassForm } from "./LiveClassForm";
import { formatClassRange } from "./time";
import { confirmDialog } from "@/components/Confirm";

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-xs text-slate-500">{label}</div>
      <div className="mt-0.5 font-semibold">{value}</div>
    </div>
  );
}

type Draft = Record<string, { status: AttendanceStatus | ""; note: string }>;

export function LiveClassDetailPage() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  // Only the rows the teacher touched; everything else shows the server value.
  const [draft, setDraft] = useState<Draft>({});

  const cls = useQuery({ queryKey: ["live-class", id], queryFn: () => getLiveClass(id), enabled: !!id });
  const groups = useQuery({ queryKey: ["groups", "", "", "", ""], queryFn: () => listGroups({}) });
  const subjects = useQuery({ queryKey: ["subjects"], queryFn: () => subjectsApi.list() });

  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ["live-class", id] });
    void qc.invalidateQueries({ queryKey: ["live-classes"] });
  };

  const setStatus = useMutation({
    mutationFn: (s: LiveClassStatus) => setLiveClassStatus(id, s),
    onSuccess: () => {
      setError(null);
      refresh();
    },
    onError: (e) => setError(errorMessage(e)),
  });

  const del = useMutation({
    mutationFn: () => deleteLiveClass(id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["live-classes"] });
      navigate("/admin/live-classes", { replace: true });
    },
    onError: (e) => setError(errorMessage(e)),
  });

  const remove = useMutation({
    mutationFn: (studentId: string) => removeParticipant(id, studentId),
    onSuccess: () => {
      setError(null);
      refresh();
    },
    onError: (e) => setError(errorMessage(e)),
  });

  const save = useMutation({
    mutationFn: (records: { studentId: string; status: AttendanceStatus; note?: string }[]) => saveAttendance(id, records),
    onSuccess: () => {
      setError(null);
      setNotice("تم حفظ سجل الحضور.");
      setDraft({});
      refresh();
    },
    onError: (e) => {
      setNotice(null);
      setError(errorMessage(e));
    },
  });

  if (cls.isPending) return <Spinner />;
  if (cls.isError) {
    const notFound = cls.error instanceof ApiError && cls.error.status === 404;
    return (
      <div className="space-y-3">
        <Alert>{notFound ? "الحصة غير موجودة" : "تعذر تحميل بيانات الحصة"}</Alert>
        <Link to="/admin/live-classes" className="text-indigo-600 hover:underline">
          العودة لقائمة الحصص
        </Link>
      </div>
    );
  }

  const c = cls.data;
  const valueFor = (p: (typeof c.participants)[number]) =>
    draft[p.studentId] ?? { status: (p.status ?? "") as AttendanceStatus | "", note: p.note ?? "" };

  const edit = (studentId: string, patch: Partial<{ status: AttendanceStatus | ""; note: string }>) =>
    setDraft((d) => {
      const p = c.participants.find((x) => x.studentId === studentId)!;
      const base = d[studentId] ?? { status: (p.status ?? "") as AttendanceStatus | "", note: p.note ?? "" };
      return { ...d, [studentId]: { ...base, ...patch } };
    });

  const markAllPresent = () =>
    setDraft(Object.fromEntries(c.participants.map((p) => [p.studentId, { status: "Present" as const, note: valueFor(p).note }])));

  const submitAttendance = () => {
    setNotice(null);
    const records = c.participants
      .map((p) => ({ p, v: valueFor(p) }))
      .filter((x) => x.v.status !== "")
      .map((x) => ({ studentId: x.p.studentId, status: x.v.status as AttendanceStatus, note: x.v.note.trim() || undefined }));
    if (records.length === 0) {
      setError("اختر حالة الحضور لطالب واحد على الأقل.");
      return;
    }
    save.mutate(records);
  };

  const cancelled = c.status === "Cancelled";

  return (
    <div className="space-y-6">
      <Link to="/admin/live-classes" className="text-sm text-indigo-600 hover:underline">
        → قائمة الحصص
      </Link>

      <section className="card space-y-4 p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <h2 className="text-xl font-bold">{c.title ?? c.subjectName}</h2>
            <ClassStatusBadge status={c.status} />
          </div>
          <div className="flex flex-wrap gap-2">
            {c.status === "Scheduled" ? (
              <>
                <Button variant="success" disabled={setStatus.isPending} onClick={() => setStatus.mutate("Completed")}>
                  تحديد كمنتهية
                </Button>
                <Button
                  variant="ghost"
                  disabled={setStatus.isPending}
                  onClick={() => {
                    void confirmDialog("إلغاء هذه الحصة؟").then((ok) => {
                      if (ok) setStatus.mutate("Cancelled");
                    });
                  }}
                >
                  إلغاء الحصة
                </Button>
              </>
            ) : (
              <Button variant="ghost" disabled={setStatus.isPending} onClick={() => setStatus.mutate("Scheduled")}>
                إعادة جدولة
              </Button>
            )}
            <Button variant="ghost" onClick={() => setEditing(true)}>
              تعديل
            </Button>
            {!cancelled && (
              <Button
                variant="ghost"
                disabled={c.participants.length === 0}
                title={c.participants.length === 0 ? "أضف مشاركين للحصة أولاً" : undefined}
                onClick={() => navigate(`/admin/quizzes?liveClassId=${c.id}`)}
              >
                اختبار بعد الحصة
              </Button>
            )}
            <Button
              variant="danger"
              disabled={del.isPending}
              onClick={() => {
                void confirmDialog("حذف الحصة وسجل حضورها نهائياً؟").then((ok) => {
                  if (ok) del.mutate();
                });
              }}
            >
              حذف
            </Button>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Info label="الموعد (بتوقيت السعودية)" value={formatClassRange(c.startsAt, c.durationMinutes)} />
          <Info label="المادة" value={c.subjectName} />
          <Info label="المجموعة" value={c.groupName ?? "—"} />
          <Info label="الطريقة" value={MODE_LABEL[c.mode]} />
          {c.location && <Info label="المكان" value={c.location} />}
          {c.meetingUrl && (
            <div>
              <div className="text-xs text-slate-500">رابط الاجتماع</div>
              <a href={c.meetingUrl} target="_blank" rel="noopener noreferrer" dir="ltr" className="mt-0.5 block truncate font-semibold text-indigo-600 hover:underline">
                {c.meetingUrl}
              </a>
              <div className="text-xs text-slate-400">لا يظهر للطلاب إلا قبل الموعد بـ 10 دقائق</div>
            </div>
          )}
        </div>

        {c.recordingUrl && (
          <div>
            <div className="text-xs text-slate-500">رابط التسجيل</div>
            <a href={c.recordingUrl} target="_blank" rel="noopener noreferrer" dir="ltr" className="mt-0.5 block truncate font-semibold text-indigo-600 hover:underline">
              {c.recordingUrl}
            </a>
          </div>
        )}

        {c.notes && (
          <div>
            <div className="text-xs text-slate-500">ملاحظات المدرس</div>
            <p className="mt-0.5 whitespace-pre-wrap text-sm">{c.notes}</p>
          </div>
        )}
      </section>

      {c.mode !== "Online" && c.participants.length > 0 && !cancelled && <CheckInPanel cls={c} />}

      <section className="card space-y-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-lg font-bold">المشاركون والحضور ({c.participants.length})</h3>
          <div className="flex flex-wrap gap-2">
            <Button variant="ghost" onClick={() => setAdding(true)}>
              + إضافة مشاركين
            </Button>
            <Button variant="ghost" disabled={cancelled || c.participants.length === 0} onClick={markAllPresent}>
              تحديد الكل حاضر
            </Button>
            <Button disabled={cancelled || save.isPending || c.participants.length === 0} onClick={submitAttendance}>
              {save.isPending ? "جارٍ الحفظ..." : "حفظ الحضور"}
            </Button>
          </div>
        </div>

        {cancelled && <Alert tone="warning">الحصة ملغاة، لا يمكن تسجيل الحضور. أعد جدولتها أولاً.</Alert>}
        {notice && <Alert tone="success">{notice}</Alert>}
        {error && <Alert>{error}</Alert>}

        {c.participants.length === 0 ? (
          <p className="text-sm text-slate-500">لا يوجد مشاركون. أضف طلاباً ليتمكنوا من رؤية الحصة وتسجيل حضورهم.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-start text-sm">
              <thead className="text-slate-500">
                <tr>
                  <th className="py-2 text-start font-semibold">الطالب</th>
                  <th className="py-2 text-start font-semibold">الحضور</th>
                  <th className="py-2 text-start font-semibold">ملاحظة خاصة</th>
                  <th />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {c.participants.map((p) => {
                  const v = valueFor(p);
                  return (
                    <tr key={p.studentId}>
                      <td className="py-2 pe-3 font-semibold">
                        <Link to={`/admin/students/${p.studentId}`} className="text-indigo-600 hover:underline">
                          {p.fullName}
                        </Link>
                      </td>
                      <td className="py-2 pe-3">
                        <select
                          value={v.status}
                          disabled={cancelled}
                          onChange={(e) => edit(p.studentId, { status: e.target.value as AttendanceStatus | "" })}
                          className="rounded-lg border border-slate-300 bg-white px-2 py-1.5"
                          aria-label={`حضور ${p.fullName}`}
                        >
                          <option value="">لم يُسجل</option>
                          {ATTENDANCE_OPTIONS.map((s) => (
                            <option key={s} value={s}>
                              {ATTENDANCE_LABEL[s].text}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-2 pe-3">
                        <input
                          value={v.note}
                          maxLength={500}
                          disabled={cancelled}
                          onChange={(e) => edit(p.studentId, { note: e.target.value })}
                          className="w-full min-w-40 rounded-lg border border-slate-300 px-2 py-1.5"
                          aria-label={`ملاحظة ${p.fullName}`}
                        />
                      </td>
                      <td className="py-2">
                        <Button
                          variant="ghost"
                          disabled={remove.isPending}
                          onClick={() => {
                            void confirmDialog(`إزالة "${p.fullName}" من الحصة؟ سيُحذف سجل حضوره فيها.`).then((ok) => {
                              if (ok) remove.mutate(p.studentId);
                            });
                          }}
                        >
                          إزالة
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {editing && (
        <LiveClassForm cls={c} groups={groups.data ?? []} subjects={subjects.data ?? []} onClose={() => setEditing(false)} />
      )}
      {adding && <AddParticipantsDialog cls={c} onClose={() => setAdding(false)} />}
    </div>
  );
}
