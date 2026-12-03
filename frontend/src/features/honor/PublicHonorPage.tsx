import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Alert, Spinner } from "@/components/ui";
import { listPublicHonor } from "./api";
import { HonorCard } from "./HonorCard";

/** Archive: every published award, newest first. */
export function PublicHonorPage() {
  const q = useQuery({ queryKey: ["public-honor", 300], queryFn: () => listPublicHonor(300), retry: false });
  return (
    <div className="space-y-5">
      <Link to="/" className="text-sm text-indigo-600 hover:underline">
        → الرئيسية
      </Link>
      <h1 className="text-2xl font-bold text-slate-900">لوحة الشرف</h1>
      {q.isPending && <Spinner />}
      {q.isError && <Alert>تعذر تحميل لوحة الشرف</Alert>}
      {q.data && q.data.length === 0 && <p className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-slate-500">لا توجد تكريمات منشورة بعد.</p>}
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{q.data?.map((h) => <HonorCard key={h.id} h={h} />)}</div>
    </div>
  );
}
