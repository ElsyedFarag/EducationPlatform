import { api, apiBlob } from "@/services/http";
import type { LessonType } from "@/features/courses/api";

export type PortalProfile = { fullName: string; email: string; gradeName: string | null; academicYearName: string | null };

export type PortalCourse = {
  id: string;
  title: string;
  description: string | null;
  subjectName: string;
  gradeName: string;
  startDate: string | null;
  endDate: string | null;
  lessonsCount: number;
  completedCount: number;
  access: "Enrolled" | "Registered" | "Public";
  isEnrolled: boolean;
};

export type PortalLessonSummary = {
  id: string;
  title: string;
  type: LessonType;
  videoDurationMinutes: number | null;
  completed: boolean;
  attachmentsCount: number;
};

export type PortalModule = { id: string; title: string; description: string | null; lessons: PortalLessonSummary[] };

export type PortalCourseDetail = Omit<PortalCourse, "description"> & {
  description: string | null;
  modules: PortalModule[];
};

export type PortalAttachment = { id: string; fileName: string; sizeBytes: number; allowDownload: boolean; viewable: boolean };

export type PortalLesson = {
  id: string;
  courseId: string;
  courseTitle: string;
  title: string;
  type: LessonType;
  videoUrl: string | null;
  videoDurationMinutes: number | null;
  externalUrl: string | null;
  textContent: string | null;
  completed: boolean;
  attachments: PortalAttachment[];
  previousLessonId: string | null;
  nextLessonId: string | null;
};

export const getProfile = () => api<PortalProfile>("/api/student/profile");
export const listMyCourses = () => api<PortalCourse[]>("/api/student/courses");
export const getMyCourse = (id: string) => api<PortalCourseDetail>(`/api/student/courses/${id}`);
export const getMyLesson = (id: string) => api<PortalLesson>(`/api/student/lessons/${id}`);
export const setLessonCompleted = (id: string, completed: boolean) =>
  api(`/api/student/lessons/${id}/complete`, { method: completed ? "POST" : "DELETE" });

// Files need the JWT, so they are fetched as blobs (a plain link/href would be unauthorized).
export async function viewAttachment(a: PortalAttachment) {
  const win = window.open("", "_blank"); // opened synchronously so popup blockers allow it
  try {
    const blob = await apiBlob(`/api/student/attachments/${a.id}/file?download=false`);
    const url = URL.createObjectURL(blob);
    if (win) win.location.href = url;
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  } catch (e) {
    win?.close();
    throw e;
  }
}

export async function downloadMyAttachment(a: PortalAttachment) {
  const blob = await apiBlob(`/api/student/attachments/${a.id}/file?download=true`);
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = a.fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// ---------------- live classes + attendance ----------------
import type { TeachingMode } from "@/features/groups/api";
import type { AttendanceStatus, LiveClassStatus } from "@/features/liveclasses/api";

export type StudentClass = {
  id: string;
  title: string | null;
  subjectName: string;
  groupName: string | null;
  startsAt: string;
  durationMinutes: number;
  mode: TeachingMode;
  status: LiveClassStatus;
  location: string | null;
  hasMeetingLink: boolean;
  myAttendance: AttendanceStatus | null;
  recordingUrl: string | null;
};

export type MyAttendance = {
  present: number;
  absent: number;
  late: number;
  excused: number;
  ratePercent: number | null;
  records: { classId: string; title: string | null; subjectName: string; startsAt: string; status: AttendanceStatus }[];
};

export const listMyClasses = () => api<StudentClass[]>("/api/student/classes");
export const checkInToClass = (classId: string, code: string) =>
  api<{ status: AttendanceStatus }>(`/api/student/classes/${classId}/check-in`, { method: "POST", body: { code } });
export const getMyAttendance = () => api<MyAttendance>("/api/student/attendance");

// The meeting link is only returned by the server when the join window is open.
export async function joinClass(classId: string) {
  const win = window.open("", "_blank"); // opened synchronously so popup blockers allow it
  try {
    const res = await api<{ meetingUrl: string }>(`/api/student/classes/${classId}/join`);
    if (win) win.location.href = res.meetingUrl;
  } catch (e) {
    win?.close();
    throw e;
  }
}
