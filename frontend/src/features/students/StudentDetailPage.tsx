import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, Button, Spinner } from "@/components/ui";
import { SelectField } from "@/components/Select";
import { StatusBadge } from "@/components/StatusBadge";
import { gradesApi, yearsApi } from "@/features/academic/api";
import { ApiError } from "@/services/http";
import { errorMessage } from "@/utils/errors";
import { formatDateTime } from "@/utils/format";
import { getStudent, linkParent, listParents, unlinkParent } from "./api";
import { ResetPasswordDialog } from "./ResetPasswordDialog";
import { StudentForm } from "./StudentForm";
import { confirmDialog } from "@/components/Confirm";

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-xs text-slate-500">{label}</div>
      <div className="mt-0.5 font-semibold">{value}</div>
    </div>
  );
}

export function StudentDetailPage() {
  const { id = "" } = useParams();
  const qc = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [parentToLink, setParentToLink] = useState("");
  const [error, setError] = useState<string | null>(null);

  const student = useQuery({ queryKey: ["student", id], queryFn: () => getStudent(id), enabled: !!id });
  const parents = useQuery({ queryKey: ["parents"], queryFn: () => listParents() });
  const grades = useQuery({ queryKey: ["grades"], queryFn: () => gradesApi.list() });
  const years = useQuery({ queryKey: ["academic-years"], queryFn: () => yearsApi.list() });

  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ["student", id] });
    void qc.invalidateQueries({ queryKey: ["students"] });
    void qc.invalidateQueries({ queryKey: ["parents"] });
  };

  const link = useMutation({
    mutationFn: (parentId: string) => linkParent(id, parentId),
    onSuccess: () => {
      setParentToLink("");
      setError(null);
      refresh();
    },
    onError: (e) => setError(errorMessage(e)),
  });

  const unlink = useMutation({
    mutationFn: (parentId: string) => unlinkParent(id, parentId),
    onSuccess: () => {
      setError(null);
      refresh();
    },
    onError: (e) => setError(errorMessage(e)),
  });

  if (student.isPending) return <Spinner />;
  if (student.isError) {
    const notFound = student.error instanceof ApiError && student.error.status === 404;
    return (
      <div className="space-y-3">
        <Alert>{notFound ? "الطالب غير موجود" : "تعذر تحميل بيانات الطالب"}</Alert>
        <Link to="/admin/students" className="text-indigo-600 hover:underline">
          العودة لقائمة الطلاب
        </Link>
      </div>
    );
  }

  const s = student.data;
  const linkedIds = new Set(s.parents.map((p) => p.id));
  const available = (parents.data ?? []).filter((p) => !linkedIds.has(p.id));

  return (
    <div className="space-y-6">
      <Link to="/admin/students" className="text-sm text-indigo-600 hover:underline">
        → قائمة الطلاب
      </Link>

      <section className="card space-y-4 p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <h2 className="text-xl font-bold">{s.fullName}</h2>
            <StatusBadge status={s.status} />
          </div>
          <div className="flex gap-2">
            <Button variant="ghost" onClick={() => setResetting(true)}>
              كلمة المرور
            </Button>
            <Button variant="ghost" onClick={() => setEditing(true)}>
              تعديل البيانات
            </Button>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <div className="text-xs text-slate-500">البريد الإلكتروني</div>
            <div className="mt-0.5 font-semibold" dir="ltr">{s.email}</div>
          </div>
          <div>
            <div className="text-xs text-slate-500">الجوال</div>
            <div className="mt-0.5 font-semibold" dir="ltr">{s.phoneNumber ?? "—"}</div>
          </div>
          <Info label="الصف" value={s.gradeName ?? "—"} />
          <Info label="السنة الدراسية" value={s.academicYearName ?? "—"} />
          <Info label="تاريخ التسجيل" value={formatDateTime(s.createdAt)} />
        </div>

        <div>
          <div className="text-xs text-slate-500">ملاحظات خاصة</div>
          <p className="mt-0.5 whitespace-pre-wrap text-sm">{s.teacherNotes ?? "—"}</p>
        </div>

        <p className="text-xs text-slate-500">
          لتغيير حالة الحساب (إيقاف / إعادة تفعيل) استخدم صفحة «طلبات التسجيل».
        </p>
      </section>

      <section className="card space-y-4 p-5">
        <h3 className="text-lg font-bold">أولياء الأمور</h3>
        {error && <Alert>{error}</Alert>}

        {s.parents.length === 0 ? (
          <p className="text-sm text-slate-500">لا يوجد ولي أمر مرتبط بهذا الطالب.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {s.parents.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <div>
                  <div className="font-semibold">{p.fullName}</div>
                  <div className="text-sm text-slate-500" dir="ltr">
                    {p.email}
                    {p.phoneNumber ? ` · ${p.phoneNumber}` : ""}
                  </div>
                </div>
                <Button
                  variant="ghost"
                  disabled={unlink.isPending}
                  onClick={() => {
                    void confirmDialog(`فك ارتباط "${p.fullName}" بهذا الطالب؟`).then((ok) => {
                      if (ok) unlink.mutate(p.id);
                    });
                  }}
                >
                  فك الارتباط
                </Button>
              </li>
            ))}
          </ul>
        )}

        <div className="flex flex-wrap items-end gap-2 border-t border-slate-100 pt-4">
          <div className="min-w-56 flex-1">
            <SelectField label="ربط ولي أمر" value={parentToLink} onChange={(e) => setParentToLink(e.target.value)}>
              <option value="">— اختر ولي الأمر —</option>
              {available.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.fullName} ({p.email})
                </option>
              ))}
            </SelectField>
          </div>
          <Button disabled={!parentToLink || link.isPending} onClick={() => link.mutate(parentToLink)}>
            ربط
          </Button>
        </div>
        {parents.data && parents.data.length === 0 && (
          <p className="text-sm text-slate-500">
            لا يوجد أولياء أمور مسجلون. أضف ولي أمر من صفحة{" "}
            <Link to="/admin/parents" className="text-indigo-600 hover:underline">
              أولياء الأمور
            </Link>
            .
          </p>
        )}
      </section>

      {editing && (
        <StudentForm student={s} grades={grades.data ?? []} years={years.data ?? []} onClose={() => setEditing(false)} />
      )}
      {resetting && <ResetPasswordDialog kind="students" id={s.id} name={s.fullName} onClose={() => setResetting(false)} />}
    </div>
  );
}
