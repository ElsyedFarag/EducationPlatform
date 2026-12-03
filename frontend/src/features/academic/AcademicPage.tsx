import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, Button, PageTitle } from "@/components/ui";
import { errorMessage } from "@/utils/errors";
import { gradesApi, seedDefaults, yearsApi } from "./api";
import { GradesTab } from "./GradesTab";
import { SubjectsTab } from "./SubjectsTab";
import { YearsTab } from "./YearsTab";

const TABS = [
  { key: "grades", label: "الصفوف" },
  { key: "subjects", label: "المواد" },
  { key: "years", label: "السنوات الدراسية" },
] as const;

type TabKey = (typeof TABS)[number]["key"];

export function AcademicPage() {
  const [tab, setTab] = useState<TabKey>("grades");
  const qc = useQueryClient();
  const grades = useQuery({ queryKey: ["grades"], queryFn: () => gradesApi.list() });
  const years = useQuery({ queryKey: ["academic-years"], queryFn: () => yearsApi.list() });
  const seed = useMutation({
    mutationFn: seedDefaults,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["grades"] });
      void qc.invalidateQueries({ queryKey: ["academic-years"] });
      void qc.invalidateQueries({ queryKey: ["registration-options"] });
    },
  });
  // Without grades and a school year, the sign-up form has no "stage / year" step, so the teacher is offered a ready-made set.
  const missing = grades.isSuccess && years.isSuccess && (grades.data.length === 0 || years.data.length === 0);

  return (
    <div className="space-y-4">
      <PageTitle>الصفوف والمواد والسنوات الدراسية</PageTitle>

      {missing && (
        <div className="card space-y-3 p-4">
          <p className="text-sm leading-7 text-slate-700">
            لم تُضف الصفوف أو السنة الدراسية بعد، لذلك لا تظهر خطوة «المرحلة والصف والسنة» عند تسجيل الطلاب. تستطيع إضافة الصفوف المعتادة (ابتدائي ومتوسط وثانوي) والسنة الحالية بضغطة، ثم تعدّلها أو تحذف ما لا تحتاجه.
          </p>
          {seed.isError && <Alert>{errorMessage(seed.error)}</Alert>}
          <Button onClick={() => seed.mutate()} disabled={seed.isPending}>
            {seed.isPending ? "جارٍ الإضافة…" : "إضافة الصفوف والسنة الدراسية"}
          </Button>
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {TABS.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`rounded-full px-4 py-1.5 text-sm font-semibold ${
              tab === t.key ? "bg-indigo-600 text-white" : "bg-white text-slate-600 border border-slate-200 shadow-sm hover:bg-slate-50"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "grades" && <GradesTab />}
      {tab === "subjects" && <SubjectsTab />}
      {tab === "years" && <YearsTab />}
    </div>
  );
}
