import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Field } from "@/components/ui";
import { FormFooter } from "@/components/FormFooter";
import { Modal } from "@/components/Modal";
import { SelectField } from "@/components/Select";
import type { CourseListItem } from "@/features/courses/api";
import type { GroupListItem } from "@/features/groups/api";
import { saudiMonth, saudiToday } from "@/features/liveclasses/time";
import { listStudents } from "@/features/students/api";
import { errorMessage } from "@/utils/errors";
import { recordManualPayment } from "./api";

type Props = { groups: GroupListItem[]; courses: CourseListItem[]; onClose: () => void };

/** The teacher records a payment received outside the platform (cash / direct): approved immediately. */
export function ManualPaymentDialog({ groups, courses, onClose }: Props) {
  const qc = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const [studentId, setStudentId] = useState("");
  const [targetType, setTargetType] = useState<"group" | "course">("group");
  const [groupId, setGroupId] = useState("");
  const [courseId, setCourseId] = useState("");
  const [month, setMonth] = useState(saudiMonth());
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(saudiToday());
  const [note, setNote] = useState("");

  const students = useQuery({ queryKey: ["students", "approved-for-payments"], queryFn: () => listStudents({ status: "Approved" }) });

  const save = useMutation({
    mutationFn: () =>
      recordManualPayment({
        studentId,
        groupId: targetType === "group" ? groupId : undefined,
        courseId: targetType === "course" ? courseId : undefined,
        periodMonth: targetType === "group" ? month : undefined,
        amount: Number(amount),
        transferDate: date,
        note: note.trim() || undefined,
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["payments"] });
      void qc.invalidateQueries({ queryKey: ["payment-summary"] });
      void qc.invalidateQueries({ queryKey: ["payment-report"] });
      onClose();
    },
    onError: (e) => setError(errorMessage(e)),
  });

  const amountNum = Number(amount);
  const valid =
    studentId !== "" &&
    (targetType === "group" ? groupId !== "" && /^\d{4}-\d{2}$/.test(month) : courseId !== "") &&
    amount !== "" &&
    amountNum > 0 &&
    date !== "";

  return (
    <Modal title="تسجيل دفعة يدوية" onClose={onClose} wide>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (!valid) return setError("أكمل كل الحقول المطلوبة بقيم صحيحة");
          setError(null);
          save.mutate();
        }}
      >
        <SelectField label="الطالب" value={studentId} onChange={(e) => setStudentId(e.target.value)}>
          <option value="">— اختر الطالب —</option>
          {(students.data ?? []).map((s) => (
            <option key={s.id} value={s.id}>
              {s.fullName}
            </option>
          ))}
        </SelectField>

        <div className="grid gap-4 sm:grid-cols-2">
          <SelectField label="الدفع مقابل" value={targetType} onChange={(e) => setTargetType(e.target.value as "group" | "course")}>
            <option value="group">مجموعة (شهري)</option>
            <option value="course">كورس</option>
          </SelectField>
          {targetType === "group" ? (
            <SelectField label="المجموعة" value={groupId} onChange={(e) => setGroupId(e.target.value)}>
              <option value="">— اختر المجموعة —</option>
              {groups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </SelectField>
          ) : (
            <SelectField label="الكورس" value={courseId} onChange={(e) => setCourseId(e.target.value)}>
              <option value="">— اختر الكورس —</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </SelectField>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          {targetType === "group" && (
            <Field label="الشهر" type="month" dir="ltr" value={month} onChange={(e) => setMonth(e.target.value)} />
          )}
          <Field label="المبلغ (ر.س)" type="number" step="0.01" min="0" dir="ltr" value={amount} onChange={(e) => setAmount(e.target.value)} />
          <Field label="تاريخ الاستلام" type="date" dir="ltr" max={saudiToday()} value={date} onChange={(e) => setDate(e.target.value)} />
        </div>

        <Field label="ملاحظة (اختياري)" maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />

        <FormFooter pending={save.isPending} error={error} onCancel={onClose} />
      </form>
    </Modal>
  );
}
