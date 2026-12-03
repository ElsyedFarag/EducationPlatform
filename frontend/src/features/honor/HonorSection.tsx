import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { listPublicHonor } from "./api";
import { HonorCard } from "./HonorCard";

/** Home-page section. Shows nothing until the teacher has published at least one award. */
export function HonorSection() {
  const q = useQuery({ queryKey: ["public-honor", 8], queryFn: () => listPublicHonor(8), retry: false, staleTime: 5 * 60_000 });
  if (!q.data || q.data.length === 0) return null;
  return (
    <section id="honor" className="border-y border-amber-100 bg-gradient-to-b from-amber-50/60 to-white">
      <div className="mx-auto max-w-6xl scroll-mt-20 px-4 py-16">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-3">
          <div className="max-w-2xl">
            <h2 className="text-3xl font-bold">نجومنا</h2>
            <p className="mt-2 text-slate-600">طلاب تميّزوا بجهدهم ودرجاتهم والتزامهم. مبروك لهم ولأسرهم.</p>
          </div>
          <Link to="/honor" className="text-sm font-semibold text-indigo-700 hover:underline">
            كل المكرَّمين ←
          </Link>
        </div>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {q.data.map((h) => (
            <HonorCard key={h.id} h={h} />
          ))}
        </div>
      </div>
    </section>
  );
}
