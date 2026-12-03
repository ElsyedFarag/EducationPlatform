import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Alert, Spinner, PageTitle } from "@/components/ui";
import { listMyAssignments } from "@/features/assignments/api";
import { AssignmentsList } from "@/features/assignments/AssignmentsList";

export function StudentAssignmentsPage() {
  const q = useQuery({ queryKey: ["student-assignments"], queryFn: listMyAssignments });

  return (
    <div className="space-y-4">
      <PageTitle>واجباتي</PageTitle>
      {q.isPending ? (
        <Spinner />
      ) : q.isError ? (
        <Alert>تعذر تحميل الواجبات.</Alert>
      ) : (
        <AssignmentsList
          items={q.data}
          linkFor={(a) => `/student/assignments/${a.id}`}
          empty="لا توجد واجبات حالياً"
        />
      )}
      <Link to="/student" className="inline-block text-sm text-indigo-600 hover:underline">
        → الرئيسية
      </Link>
    </div>
  );
}
