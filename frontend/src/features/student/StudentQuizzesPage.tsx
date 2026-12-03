import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Alert, Spinner, PageTitle } from "@/components/ui";
import { listMyQuizzes } from "@/features/quizzes/api";
import { StudentQuizzesList } from "@/features/quizzes/StudentQuizzesList";

export function StudentQuizzesPage() {
  const q = useQuery({ queryKey: ["student-quizzes"], queryFn: listMyQuizzes });
  return (
    <div className="space-y-4">
      <PageTitle>اختباراتي</PageTitle>
      {q.isPending ? (
        <Spinner />
      ) : q.isError ? (
        <Alert>تعذر تحميل الاختبارات.</Alert>
      ) : (
        <StudentQuizzesList items={q.data} linkFor={(x) => `/student/quizzes/${x.id}`} empty="لا توجد اختبارات حالياً" />
      )}
      <Link to="/student" className="inline-block text-sm text-indigo-600 hover:underline">
        → الرئيسية
      </Link>
    </div>
  );
}
