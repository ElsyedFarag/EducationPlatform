import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, Button, Field, Spinner, PageTitle } from "@/components/ui";
import { SelectField } from "@/components/Select";
import { saudiMonth, saudiToday } from "@/features/liveclasses/time";
import {
  cancelMyPayment,
  getPaymentTargets,
  listMyPayments,
  submitPayment,
  viewMyReceipt,
  type PaymentTargets,
} from "@/features/payments/api";
import { formatMoney } from "@/features/payments/PaymentBadge";
import { PaymentsList } from "@/features/payments/PaymentsList";
import { errorMessage } from "@/utils/errors";
import { confirmDialog } from "@/components/Confirm";

const MAX_BYTES = 10 * 1024 * 1024;
const OK_EXT = [".pdf", ".png", ".jpg", ".jpeg"];

export function StudentPaymentsPage() {
  const qc = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const payments = useQuery({ queryKey: ["student-payments"], queryFn: listMyPayments });
  const targets = useQuery({ queryKey: ["student-payment-targets"], queryFn: getPaymentTargets });

  const cancel = useMutation({
    mutationFn: (id: string) => cancelMyPayment(id),
    onSuccess: () => {
      setError(null);
      void qc.invalidateQueries({ queryKey: ["student-payments"] });
    },
    onError: (e) => setError(errorMessage(e)),
  });

  return (
    <div className="space-y-6">
      <PageTitle>مدفوعاتي</PageTitle>

      {targets.isPending ? (
        <Spinner />
      ) : targets.isError ? (
        <Alert>تعذر تحميل البيانات.</Alert>
      ) : targets.data.groups.length === 0 && targets.data.courses.length === 0 ? (
        <Alert tone="warning">لا توجد مجموعات أو كورسات مسجّل بها لتسجيل دفعة عنها.</Alert>
      ) : (
        <SubmitForm targets={targets.data} />
      )}

      <section className="space-y-3">
        <h3 className="text-lg font-bold">سجل الدفعات</h3>
        {error && <Alert>{error}</Alert>}
        {payments.isPending ? (
          <Spinner />
        ) : payments.isError ? (
          <Alert>تعذر تحميل الدفعات.</Alert>
        ) : (
          <PaymentsList
            items={payments.data}
            empty="لم تسجّل أي دفعة بعد"
            actions={(p) => (
              <>
                {p.receiptFileName && (
                  <Button variant="ghost" onClick={() => viewMyReceipt(p.id).catch((e: unknown) => setError(errorMessage(e)))}>
                    عرض الإيصال
                  </Button>
                )}
                {p.status === "Pending" && (
                  <Button
                    variant="danger"
                    disabled={cancel.isPending}
                    onClick={() => {
                      void confirmDialog("إلغاء هذه الدفعة؟ يمكنك إرسالها من جديد لاحقاً.").then((ok) => {
                        if (ok) cancel.mutate(p.id);
                      });
                    }}
                  >
                    إلغاء
                  </Button>
                )}
              </>
            )}
          />
        )}
      </section>

      <Link to="/student" className="inline-block text-sm text-indigo-600 hover:underline">
        → الرئيسية
      </Link>
    </div>
  );
}

function SubmitForm({ targets }: { targets: PaymentTargets }) {
  const qc = useQueryClient();
  const fileInput = useRef<HTMLInputElement>(null);
  const hasGroups = targets.groups.length > 0;
  const hasCourses = targets.courses.length > 0;

  const [kind, setKind] = useState<"group" | "course">(hasGroups ? "group" : "course");
  const [groupId, setGroupId] = useState(targets.groups[0]?.id ?? "");
  const [courseId, setCourseId] = useState(targets.courses[0]?.id ?? "");
  const [month, setMonth] = useState(saudiMonth());
  const [amount, setAmount] = useState(() => (targets.groups[0] ? String(targets.groups[0].price) : ""));
  const [date, setDate] = useState(saudiToday());
  const [reference, setReference] = useState("");
  const [note, setNote] = useState("");
  const [receipt, setReceipt] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const group = targets.groups.find((g) => g.id === groupId);

  const send = useMutation({
    mutationFn: () =>
      submitPayment({
        groupId: kind === "group" ? groupId : undefined,
        courseId: kind === "course" ? courseId : undefined,
        periodMonth: kind === "group" ? month : undefined,
        amount: Number(amount),
        transferDate: date,
        referenceNumber: reference.trim() || undefined,
        note: note.trim() || undefined,
        receipt: receipt!,
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["student-payments"] });
      setSent(true);
      setReceipt(null);
      setReference("");
      setNote("");
    },
    onError: (e) => setError(errorMessage(e)),
  });

  const pickFile = (f: File | undefined) => {
    if (!f) return;
    const ext = f.name.slice(f.name.lastIndexOf(".")).toLowerCase();
    if (!OK_EXT.includes(ext)) return setError("الإيصال يجب أن يكون PDF أو صورة (PNG / JPG)");
    if (f.size > MAX_BYTES) return setError("حجم الإيصال يتجاوز 10 ميجابايت");
    setError(null);
    setSent(false);
    setReceipt(f);
  };

  const amountNum = Number(amount);
  const valid =
    receipt !== null &&
    amount !== "" &&
    amountNum > 0 &&
    date !== "" &&
    (kind === "group" ? groupId !== "" && /^\d{4}-\d{2}$/.test(month) : courseId !== "");

  return (
    <section className="card space-y-4 p-5">
      <h3 className="font-bold">إرسال إيصال تحويل بنكي</h3>
      <p className="text-sm text-slate-500">حوّل المبلغ ثم أرفق صورة الإيصال هنا، وسيراجعها المدرس ويعتمدها.</p>

      {sent && <Alert tone="success">تم إرسال الدفعة، وهي الآن قيد المراجعة.</Alert>}

      {hasGroups && hasCourses && (
        <SelectField label="الدفع مقابل" value={kind} onChange={(e) => setKind(e.target.value as "group" | "course")}>
          <option value="group">مجموعة (اشتراك شهري)</option>
          <option value="course">كورس</option>
        </SelectField>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        {kind === "group" ? (
          <>
            <SelectField
              label="المجموعة"
              value={groupId}
              onChange={(e) => {
                setGroupId(e.target.value);
                const g = targets.groups.find((x) => x.id === e.target.value);
                if (g) setAmount(String(g.price));
              }}
            >
              {targets.groups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name} ({g.subjectName})
                </option>
              ))}
            </SelectField>
            <Field label="عن شهر" type="month" dir="ltr" value={month} onChange={(e) => setMonth(e.target.value)} />
          </>
        ) : (
          <SelectField label="الكورس" value={courseId} onChange={(e) => setCourseId(e.target.value)}>
            {targets.courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </SelectField>
        )}
      </div>
      {kind === "group" && group && <p className="text-xs text-slate-500">سعر المجموعة: {formatMoney(group.price)}</p>}

      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="المبلغ المحوّل (ر.س)" type="number" step="0.01" min="0" dir="ltr" value={amount} onChange={(e) => setAmount(e.target.value)} />
        <Field label="تاريخ التحويل" type="date" dir="ltr" max={saudiToday()} value={date} onChange={(e) => setDate(e.target.value)} />
        <Field label="رقم العملية (اختياري)" dir="ltr" maxLength={100} value={reference} onChange={(e) => setReference(e.target.value)} />
      </div>

      <Field label="ملاحظة (اختياري)" maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />

      <div className="space-y-1">
        <div className="flex flex-wrap items-center gap-3">
          <input ref={fileInput} type="file" accept=".pdf,.png,.jpg,.jpeg" className="hidden" onChange={(e) => { pickFile(e.target.files?.[0]); e.target.value = ""; }} />
          <Button type="button" variant="ghost" onClick={() => fileInput.current?.click()}>
            {receipt ? "تغيير الإيصال" : "إرفاق الإيصال"}
          </Button>
          {receipt && (
            <span className="text-sm" dir="ltr">
              {receipt.name}
            </span>
          )}
        </div>
        <p className="text-xs text-slate-400">PDF أو صورة PNG / JPG — حتى 10 ميجابايت.</p>
      </div>

      {error && <Alert>{error}</Alert>}

      <div className="flex justify-end">
        <Button
          disabled={send.isPending || !valid}
          onClick={() => {
            setError(null);
            send.mutate();
          }}
        >
          {send.isPending ? "جارٍ الإرسال..." : "إرسال للمراجعة"}
        </Button>
      </div>
    </section>
  );
}
