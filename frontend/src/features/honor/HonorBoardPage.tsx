import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, Button, Field, PageTitle, Spinner } from "@/components/ui";
import { Modal } from "@/components/Modal";
import { SelectField } from "@/components/Select";
import { confirmDialog } from "@/components/Confirm";
import { useSite } from "@/features/landing/siteConfig";
import { listStudents } from "@/features/students/api";
import { errorMessage } from "@/utils/errors";
import {
  createHonor,
  deleteHonor,
  listHonor,
  listSuggestions,
  setStudentConsent,
  updateHonor,
  type HonorAward,
  type HonorCategory,
  type HonorInput,
  type HonorSuggestion,
} from "./api";
import { CATEGORY_LABEL, CATEGORY_TONE, formatAwardDate } from "./labels";
import { downloadCertificate, shareCertificate } from "./certificate";

type Draft = { studentId: string; studentName: string; category: HonorCategory; title: string; consent: boolean; award?: HonorAward };

const defaultTitle = (s: HonorSuggestion) =>
  s.category === "TopScore" ? "التميّز في الدرجات" : s.category === "MostImproved" ? "التحسّن الملحوظ في المستوى" : "الالتزام بالحضور";

/** The teacher's honor board: suggestions from the platform's own data, then awards, publishing and certificates. */
export function HonorBoardPage() {
  const qc = useQueryClient();
  const site = useSite();
  const [tab, setTab] = useState<"suggest" | "awards">("suggest");
  const [days, setDays] = useState("30");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const suggestions = useQuery({ queryKey: ["honor-suggestions", days], queryFn: () => listSuggestions(Number(days)), enabled: tab === "suggest" });
  const awards = useQuery({ queryKey: ["honor"], queryFn: listHonor });

  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ["honor"] });
    void qc.invalidateQueries({ queryKey: ["honor-suggestions"] });
    void qc.invalidateQueries({ queryKey: ["public-honor"] });
  };

  const consent = useMutation({
    mutationFn: (v: { id: string; allow: boolean }) => setStudentConsent(v.id, v.allow),
    onSuccess: refresh,
    onError: (e) => setMsg(errorMessage(e)),
  });
  const togglePublish = useMutation({
    mutationFn: (a: HonorAward) => updateHonor(a.id, { studentId: a.studentId, category: a.category, title: a.title, isPublished: !a.isPublished, showPhoto: a.showPhoto }),
    onSuccess: refresh,
    onError: (e) => setMsg(errorMessage(e)),
  });
  const remove = useMutation({ mutationFn: deleteHonor, onSuccess: refresh, onError: (e) => setMsg(errorMessage(e)) });

  const cert = (a: HonorAward) => ({ studentName: a.studentName, title: a.title, category: a.category, awardedOn: a.awardedOn, teacherName: site.teacherName });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PageTitle>لوحة الشرف</PageTitle>
        <Button onClick={() => setDraft({ studentId: "", studentName: "", category: "Custom", title: "", consent: false })}>+ تكريم جديد</Button>
      </div>
      <p className="text-sm leading-7 text-slate-600">
        تقترح المنصة المتميّزين من درجاتهم وحضورهم، وأنت تقرّر من تكرّم. لا يظهر أي طالب في الصفحة الرئيسية إلا بعد <b>موافقة ولي أمره</b> وبعد أن تنشر التكريم أنت.
      </p>
      {msg && <Alert>{msg}</Alert>}

      <div className="flex gap-2">
        {(["suggest", "awards"] as const).map((k) => (
          <button
            key={k}
            onClick={() => setTab(k)}
            className={`rounded-full px-4 py-1.5 text-sm font-semibold ${tab === k ? "bg-indigo-600 text-white" : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"}`}
          >
            {k === "suggest" ? "مقترَحون" : `التكريمات${awards.data ? ` (${awards.data.length})` : ""}`}
          </button>
        ))}
      </div>

      {tab === "suggest" && (
        <section className="space-y-3">
          <div className="max-w-xs">
            <SelectField label="الفترة" value={days} onChange={(e) => setDays(e.target.value)}>
              <option value="7">آخر 7 أيام</option>
              <option value="30">آخر 30 يوماً</option>
              <option value="90">آخر 90 يوماً</option>
            </SelectField>
          </div>
          {suggestions.isPending && <Spinner />}
          {suggestions.isError && <Alert>{errorMessage(suggestions.error)}</Alert>}
          {suggestions.data?.length === 0 && (
            <p className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">
              لا يوجد مرشحون في هذه الفترة بعد. يحتاج الاقتراح إلى نتيجتين مصحّحتين على الأقل لكل طالب، أو أربع حصص حضور مسجّلة.
            </p>
          )}
          <ul className="space-y-2">
            {suggestions.data?.map((s) => (
              <li key={`${s.studentId}-${s.category}`} className="card flex flex-wrap items-center justify-between gap-3 p-4">
                <div className="min-w-0">
                  <p className="font-bold text-slate-900">
                    {s.fullName} {s.gradeName && <span className="text-sm font-normal text-slate-500">· {s.gradeName}</span>}
                  </p>
                  <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-slate-600">
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ${CATEGORY_TONE[s.category]}`}>{CATEGORY_LABEL[s.category]}</span>
                    {s.detail}
                  </p>
                </div>
                <Button
                  variant="ghost"
                  onClick={() => setDraft({ studentId: s.studentId, studentName: s.fullName, category: s.category, title: defaultTitle(s), consent: s.showcaseConsent })}
                >
                  تكريم
                </Button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {tab === "awards" && (
        <section className="space-y-3">
          {awards.isPending && <Spinner />}
          {awards.data?.length === 0 && <p className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">لم تكرّم أحداً بعد.</p>}
          <ul className="space-y-2">
            {awards.data?.map((a) => (
              <li key={a.id} className="card space-y-3 p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-bold text-slate-900">{a.studentName}</p>
                    <p className="mt-1 text-sm text-slate-600">{a.title}</p>
                    <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className={`rounded-full px-2.5 py-0.5 font-semibold ring-1 ${CATEGORY_TONE[a.category]}`}>{CATEGORY_LABEL[a.category]}</span>
                      {formatAwardDate(a.awardedOn)}
                    </p>
                  </div>
                  <span className={`rounded-full px-3 py-1 text-xs font-semibold ${a.isPublished ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"}`}>
                    {a.isPublished ? "منشور في الرئيسية" : "غير منشور"}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {a.showcaseConsent ? (
                    <Button variant="ghost" disabled={togglePublish.isPending} onClick={() => togglePublish.mutate(a)}>
                      {a.isPublished ? "إخفاء من الرئيسية" : "نشر في الرئيسية"}
                    </Button>
                  ) : (
                    <Button
                      variant="ghost"
                      onClick={async () => {
                        if (await confirmDialog({ message: `هل وافق ولي أمر ${a.studentName} على ظهور اسمه الأول في الصفحة الرئيسية؟`, confirmLabel: "نعم، وافق" }))
                          consent.mutate({ id: a.studentId, allow: true });
                      }}
                    >
                      تسجيل موافقة ولي الأمر
                    </Button>
                  )}
                  <Button variant="ghost" onClick={() => void downloadCertificate(cert(a))}>الشهادة</Button>
                  <Button variant="ghost" onClick={() => void shareCertificate(cert(a))}>مشاركة</Button>
                  <Button variant="ghost" onClick={() => setDraft({ studentId: a.studentId, studentName: a.studentName, category: a.category, title: a.title, consent: a.showcaseConsent, award: a })}>
                    تعديل
                  </Button>
                  <Button
                    variant="danger"
                    onClick={async () => {
                      if (await confirmDialog({ message: "حذف هذا التكريم؟", confirmLabel: "حذف", danger: true })) remove.mutate(a.id);
                    }}
                  >
                    حذف
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {draft && <AwardDialog draft={draft} onClose={() => setDraft(null)} onSaved={() => { setDraft(null); setTab("awards"); refresh(); }} />}
    </div>
  );
}

function AwardDialog({ draft, onClose, onSaved }: { draft: Draft; onClose: () => void; onSaved: () => void }) {
  const editing = draft.award;
  const [studentId, setStudentId] = useState(draft.studentId);
  const [category, setCategory] = useState<HonorCategory>(draft.category);
  const [title, setTitle] = useState(draft.title);
  const [date, setDate] = useState(editing?.awardedOn ?? "");
  const [publish, setPublish] = useState(editing?.isPublished ?? false);
  const [photo, setPhoto] = useState(editing?.showPhoto ?? false);
  const [consentOk, setConsentOk] = useState(draft.consent);
  const [error, setError] = useState<string | null>(null);

  const students = useQuery({ queryKey: ["students", "honor-picker"], queryFn: () => listStudents({ status: "Approved" }), enabled: !draft.studentId });

  const save = useMutation({
    mutationFn: async () => {
      // The teacher confirmed the parent's approval inside this dialog: record it first, then publish.
      if (publish && !consentOk) throw new Error("لا يمكن النشر بدون موافقة ولي الأمر");
      if (publish && consentOk && !draft.consent) await setStudentConsent(studentId, true);
      const body: HonorInput = { studentId, category, title: title.trim(), awardedOn: date || undefined, isPublished: publish, showPhoto: photo };
      return editing ? updateHonor(editing.id, body) : createHonor(body);
    },
    onSuccess: onSaved,
    onError: (e) => setError(errorMessage(e)),
  });

  return (
    <Modal title={editing ? "تعديل التكريم" : "تكريم طالب"} onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          setError(null);
          if (!studentId) return setError("اختر الطالب");
          if (!title.trim()) return setError("اكتب سبب التكريم");
          save.mutate();
        }}
      >
        {error && <Alert>{error}</Alert>}
        {draft.studentId ? (
          <p className="font-bold text-slate-900">{draft.studentName}</p>
        ) : (
          <SelectField label="الطالب" value={studentId} onChange={(e) => setStudentId(e.target.value)}>
            <option value="" disabled>
              {students.isPending ? "جارٍ التحميل…" : "اختر الطالب"}
            </option>
            {students.data?.map((s) => (
              <option key={s.id} value={s.id}>
                {s.fullName}
              </option>
            ))}
          </SelectField>
        )}
        <SelectField label="الفئة" value={category} onChange={(e) => setCategory(e.target.value as HonorCategory)}>
          {(Object.keys(CATEGORY_LABEL) as HonorCategory[]).map((k) => (
            <option key={k} value={k}>
              {CATEGORY_LABEL[k]}
            </option>
          ))}
        </SelectField>
        <Field label="سبب التكريم" value={title} maxLength={200} onChange={(e) => setTitle(e.target.value)} placeholder="مثال: الأول في اختبار الوحدة الثالثة" />
        <Field label="التاريخ (اختياري، افتراضياً اليوم)" type="date" dir="ltr" value={date} onChange={(e) => setDate(e.target.value)} />

        <fieldset className="space-y-2 rounded-xl bg-slate-50 p-3">
          <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-700">
            <input type="checkbox" className="h-4 w-4 accent-indigo-600" checked={publish} onChange={(e) => setPublish(e.target.checked)} />
            انشره في الصفحة الرئيسية
          </label>
          {publish && (
            <>
              {!draft.consent && (
                <label className="flex cursor-pointer items-start gap-2 text-sm text-slate-700">
                  <input type="checkbox" className="mt-1 h-4 w-4 accent-indigo-600" checked={consentOk} onChange={(e) => setConsentOk(e.target.checked)} />
                  وافق ولي الأمر على ظهور اسم الطالب الأول (واسمه المختصر) في الصفحة الرئيسية
                </label>
              )}
              <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-700">
                <input type="checkbox" className="h-4 w-4 accent-indigo-600" checked={photo} onChange={(e) => setPhoto(e.target.checked)} />
                أظهر صورته الشخصية (إن رفعها)
              </label>
            </>
          )}
        </fieldset>

        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            إلغاء
          </Button>
          <Button type="submit" disabled={save.isPending}>
            {save.isPending ? "جارٍ الحفظ…" : "حفظ"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
