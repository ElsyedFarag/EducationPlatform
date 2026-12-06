import { useDeferredValue, useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Alert, Spinner } from "@/components/ui";
import { listStudents } from "@/features/students/api";

export type PickedStudent = { id: string; fullName: string };

/// Search active students and tick the ones a quiz is aimed at. The selection is controlled by the parent.
export function StudentPicker({
  selected,
  onChange,
  error,
}: {
  selected: PickedStudent[];
  onChange: (next: PickedStudent[]) => void;
  error?: string;
}) {
  const [search, setSearch] = useState("");
  const deferred = useDeferredValue(search.trim());
  const students = useQuery({
    queryKey: ["students", deferred, "", "Approved"],
    queryFn: () => listStudents({ search: deferred || undefined, status: "Approved" }),
    placeholderData: keepPreviousData,
  });

  const ids = new Set(selected.map((s) => s.id));
  const toggle = (s: PickedStudent) =>
    onChange(ids.has(s.id) ? selected.filter((x) => x.id !== s.id) : [...selected, s]);

  return (
    <div className="space-y-2">
      <span className="block text-sm font-semibold text-slate-700">الطلاب ({selected.length})</span>
      {selected.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {selected.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => toggle(s)}
              className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-800 ring-1 ring-indigo-200 hover:bg-red-50 hover:text-red-700"
              title="إزالة"
            >
              {s.fullName} ✕
            </button>
          ))}
        </div>
      )}
      <input
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="ابحث بالاسم أو البريد أو الجوال لإضافة طالب"
        className="w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:ring-2 focus:border-indigo-600 focus:ring-indigo-600/25"
      />
      {students.isPending ? (
        <Spinner />
      ) : students.isError ? (
        <Alert>تعذر تحميل الطلاب.</Alert>
      ) : (
        <div className="max-h-48 space-y-1 overflow-y-auto rounded-lg ring-1 ring-slate-100">
          {students.data.length === 0 ? (
            <p className="p-2 text-sm text-slate-500">لا يوجد طلاب.</p>
          ) : (
            students.data.map((s) => (
              <label key={s.id} className="flex items-center gap-2 px-2 py-1.5 text-sm hover:bg-slate-50">
                <input type="checkbox" className="h-4 w-4" checked={ids.has(s.id)} onChange={() => toggle({ id: s.id, fullName: s.fullName })} />
                <span className="font-semibold">{s.fullName}</span>
                <span className="text-xs text-slate-500">{s.gradeName ?? ""}</span>
              </label>
            ))
          )}
        </div>
      )}
      {error && <span className="block text-sm text-red-600">{error}</span>}
    </div>
  );
}
