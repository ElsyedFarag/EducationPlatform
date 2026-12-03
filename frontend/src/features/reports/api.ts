import { api } from "@/services/http";
import { downloadBlob } from "@/services/download";

export type MonthPoint = { month: string; value: number };
export type Dashboard = {
  students: number;
  pendingRegistrations: number;
  activeGroups: number;
  publishedCourses: number;
  monthRevenue: number;
  pendingPayments: number;
  upcomingClassesCount: number;
  attendanceRate30Days: number | null;
  ungradedSubmissions: number;
  revenue: MonthPoint[];
  newStudents: MonthPoint[];
  upcoming: { id: string; title: string; startsAt: string; groupName: string | null }[];
  unpaidMembers: { studentId: string; studentName: string; groupId: string; groupName: string }[];
};

export const getDashboard = () => api<Dashboard>("/api/reports/dashboard");

export type ExportKind = "payments" | "students" | "attendance" | "grades";

export function exportCsv(kind: ExportKind, range?: { from?: string; to?: string }) {
  const q = new URLSearchParams();
  if (range?.from) q.set("from", range.from);
  if (range?.to) q.set("to", range.to);
  const qs = q.toString();
  return downloadBlob(`/api/reports/${kind}.csv${qs ? `?${qs}` : ""}`, `${kind}.csv`);
}
