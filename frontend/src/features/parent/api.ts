import { api } from "@/services/http";
import type { AccountStatus } from "@/features/registrations/api";
import type { StudentQuizListItem } from "@/features/quizzes/api";
import type { StudentPayment } from "@/features/payments/api";
import type { StudentAssignmentListItem } from "@/features/assignments/api";
import type { MyAttendance, PortalCourse, PortalProfile, StudentClass } from "@/features/student/api";

export type ChildSummary = {
  studentId: string;
  fullName: string;
  gradeName: string | null;
  academicYearName: string | null;
  status: AccountStatus;
  coursesCount: number;
  attendanceRatePercent: number | null;
  nextClass: StudentClass | null;
};

export type ChildDetail = {
  studentId: string;
  status: AccountStatus;
  profile: PortalProfile;
  courses: PortalCourse[];
  classes: StudentClass[];
  attendance: MyAttendance;
  assignments: StudentAssignmentListItem[];
  payments: StudentPayment[];
  quizzes: StudentQuizListItem[];
};

export const listChildren = () => api<ChildSummary[]>("/api/parent/children");
export const getChild = (studentId: string) => api<ChildDetail>(`/api/parent/children/${studentId}`);
