import { useDeferredValue, useState } from "react";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, Button, Spinner } from "@/components/ui";
import { Modal } from "@/components/Modal";
import { listStudents } from "@/features/students/api";
import { errorMessage } from "@/utils/errors";
import { addParticipants, type LiveClassDetail } from "./api";

export function AddParticipantsDialog({ cls, onClose }: { cls: LiveClassDetail; onClose: () => void }) {
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const deferred = useDeferredValue(search.trim());
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [error, setError] = useState<string | null>(null);

  const already = new Set(cls.participants.map((p) => p.studentId));

  // Only active (approved) students can be invited.
  const students = useQuery({
    queryKey: ["students", deferred, "", "Approved"],
    queryFn: () => listStudents({ search: deferred || undefined, status: "Approved" }),
    placeholderData: keepPreviousData,
  });

  const save = useMutation({
    mutationFn: () => addParticipants(cls.id, [...selected]),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["live-class", cls.id] });
      void qc.invalidateQueries({ queryKey: ["live-classes"] });
      onClose();
    },
    onError: (e) => setError(errorMessage(e)),
  });

  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const available = (students.data ?? []).filter((s) => !already.has(s.id));

  return (
    <Modal title="إضافة مشاركين إلى الحصة" onClose={onClose}>
      <div className="space-y-4">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="بحث بالاسم أو البريد أو الجوال"
          className="w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:ring-2 focus:border-indigo-600 focus:ring-indigo-600/25"
        />

        {students.isPending ? (
          <Spinner />
        ) : students.isError ? (
          <Alert>تعذر تحميل الطلاب.</Alert>
        ) : available.length === 0 ? (
          <p className="text-sm text-slate-500">لا يوجد طلاب متاحون للإضافة.</p>
        ) : (
          <div className="max-h-64 space-y-1 overflow-y-auto">
            {available.map((s) => (
              <label key={s.id} className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-slate-50">
                <input type="checkbox" className="h-4 w-4" checked={selected.has(s.id)} onChange={() => toggle(s.id)} />
                <span className="font-semibold">{s.fullName}</span>
                <span className="text-xs text-slate-500">{s.gradeName ?? ""}</span>
              </label>
            ))}
          </div>
        )}

        {error && <Alert>{error}</Alert>}
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm text-slate-600">المحدد: {selected.size}</span>
          <div className="flex gap-2">
            <Button variant="ghost" onClick={onClose}>
              إلغاء
            </Button>
            <Button disabled={selected.size === 0 || save.isPending} onClick={() => save.mutate()}>
              {save.isPending ? "جارٍ الإضافة..." : "إضافة"}
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
