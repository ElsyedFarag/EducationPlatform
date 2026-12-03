import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, Button, Spinner } from "@/components/ui";
import { ActiveBadge } from "@/components/DataTable";
import { StatusBadge } from "@/components/StatusBadge";
import { gradesApi, subjectsApi } from "@/features/academic/api";
import { ApiError } from "@/services/http";
import { errorMessage } from "@/utils/errors";
import { formatDateTime } from "@/utils/format";
import { deleteGroup, getGroup, removeGroupStudent } from "./api";
import { AddStudentsDialog } from "./AddStudentsDialog";
import { GenerateClassesDialog } from "./GenerateClassesDialog";
import { GroupForm } from "./GroupForm";
import { formatSlot, MODE_LABEL } from "./labels";
import { confirmDialog } from "@/components/Confirm";

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-xs text-slate-500">{label}</div>
      <div className="mt-0.5 font-semibold">{value}</div>
    </div>
  );
}

export function GroupDetailPage() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [adding, setAdding] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const group = useQuery({ queryKey: ["group", id], queryFn: () => getGroup(id), enabled: !!id });
  const grades = useQuery({ queryKey: ["grades"], queryFn: () => gradesApi.list() });
  const subjects = useQuery({ queryKey: ["subjects"], queryFn: () => subjectsApi.list() });

  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ["group", id] });
    void qc.invalidateQueries({ queryKey: ["groups"] });
  };

  const remove = useMutation({
    mutationFn: (studentId: string) => removeGroupStudent(id, studentId),
    onSuccess: () => {
      setError(null);
      refresh();
    },
    onError: (e) => setError(errorMessage(e)),
  });

  const del = useMutation({
    mutationFn: () => deleteGroup(id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["groups"] });
      navigate("/admin/groups", { replace: true });
    },
    onError: (e) => setError(errorMessage(e)),
  });

  if (group.isPending) return <Spinner />;
  if (group.isError) {
    const notFound = group.error instanceof ApiError && group.error.status === 404;
    return (
      <div className="space-y-3">
        <Alert>{notFound ? "المجموعة غير موجودة" : "تعذر تحميل بيانات المجموعة"}</Alert>
        <Link to="/admin/groups" className="text-indigo-600 hover:underline">
          العودة لقائمة المجموعات
        </Link>
      </div>
    );
  }

  const g = group.data;
  const full = g.studentsCount >= g.maxStudents;

  return (
    <div className="space-y-6">
      <Link to="/admin/groups" className="text-sm text-indigo-600 hover:underline">
        → قائمة المجموعات
      </Link>

      <section className="card space-y-4 p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <h2 className="text-xl font-bold">{g.name}</h2>
            <ActiveBadge active={g.status === "Active"} on="نشطة" off="غير نشطة" />
          </div>
          <div className="flex gap-2">
            <Button variant="ghost" onClick={() => setEditing(true)}>
              تعديل
            </Button>
            <Button
              variant="danger"
              disabled={del.isPending}
              onClick={() => {
                void confirmDialog(`حذف المجموعة "${g.name}"؟ سيتم إخراج جميع طلابها منها.`).then((ok) => {
                  if (ok) del.mutate();
                });
              }}
            >
              حذف
            </Button>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Info label="الصف" value={g.gradeName} />
          <Info label="المادة" value={g.subjectName} />
          <Info label="طريقة التدريس" value={MODE_LABEL[g.mode]} />
          <Info label="السعر" value={g.price.toFixed(2)} />
          <Info label="الطلاب" value={`${g.studentsCount} / ${g.maxStudents}`} />
          <Info label="تاريخ الإنشاء" value={formatDateTime(g.createdAt)} />
        </div>

        <div>
          <div className="text-xs text-slate-500">المواعيد الأسبوعية (بتوقيت السعودية)</div>
          {g.slots.length === 0 ? (
            <p className="mt-0.5 text-sm">لم تُحدد مواعيد بعد.</p>
          ) : (
            <ul className="mt-1 flex flex-wrap items-center gap-2">
              {g.slots.map((s, i) => (
                <li key={i} className="rounded-full bg-indigo-50 px-3 py-1 text-sm font-semibold text-slate-900">
                  {formatSlot(s)}
                </li>
              ))}
            </ul>
          )}
          {g.slots.length > 0 && g.status === "Active" && (
            <Button variant="ghost" className="mt-3" onClick={() => setGenerating(true)}>
              إنشاء الحصص القادمة من المواعيد
            </Button>
          )}
        </div>

        {g.description && <p className="whitespace-pre-wrap text-sm text-slate-700">{g.description}</p>}
      </section>

      <section className="card space-y-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-lg font-bold">طلاب المجموعة</h3>
          <Button disabled={full} onClick={() => setAdding(true)}>
            {full ? "المجموعة مكتملة" : "+ إضافة طلاب"}
          </Button>
        </div>
        {error && <Alert>{error}</Alert>}

        {g.students.length === 0 ? (
          <p className="text-sm text-slate-500">لا يوجد طلاب في هذه المجموعة بعد.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {g.students.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <div>
                  <Link to={`/admin/students/${s.id}`} className="font-semibold text-indigo-600 hover:underline">
                    {s.fullName}
                  </Link>
                  <div className="text-sm text-slate-500" dir="ltr">
                    {s.email}
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <StatusBadge status={s.status} />
                  <Button
                    variant="ghost"
                    disabled={remove.isPending}
                    onClick={() => {
                      void confirmDialog(`إخراج "${s.fullName}" من المجموعة؟`).then((ok) => {
                        if (ok) remove.mutate(s.id);
                      });
                    }}
                  >
                    إخراج
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {editing && (
        <GroupForm group={g} grades={grades.data ?? []} subjects={subjects.data ?? []} onClose={() => setEditing(false)} />
      )}
      {generating && <GenerateClassesDialog groupId={g.id} mode={g.mode} onClose={() => setGenerating(false)} />}
      {adding && <AddStudentsDialog group={g} onClose={() => setAdding(false)} />}
    </div>
  );
}
