import { api, apiBlob, apiPaged } from "@/services/http";
import type { AccountStatus } from "@/features/registrations/api";

export type LessonType = "Video" | "Pdf" | "File" | "ExternalLink" | "Text" | "Mixed";

export type CourseListItem = {
  id: string;
  title: string;
  gradeId: string;
  gradeName: string;
  subjectId: string;
  subjectName: string;
  startDate: string | null;
  endDate: string | null;
  isPublished: boolean;
  modulesCount: number;
  lessonsCount: number;
  enrolledCount: number;
  access: CourseAccess;
};

export type LessonSummary = {
  id: string;
  title: string;
  type: LessonType;
  isPublished: boolean;
  sortOrder: number;
  attachmentsCount: number;
};

export type CourseModule = {
  id: string;
  title: string;
  description: string | null;
  sortOrder: number;
  lessons: LessonSummary[];
};

export type CourseDetail = {
  id: string;
  title: string;
  description: string | null;
  gradeId: string;
  gradeName: string;
  subjectId: string;
  subjectName: string;
  startDate: string | null;
  endDate: string | null;
  isPublished: boolean;
  enrolledCount: number;
  createdAt: string;
  modules: CourseModule[];
  access: CourseAccess;
};

export type CourseAccess = "Enrolled" | "Registered" | "Public";

export type CourseInput = {
  title: string;
  description?: string;
  gradeId: string;
  subjectId: string;
  startDate?: string;
  endDate?: string;
  isPublished: boolean;
  access: CourseAccess;
};

export type ModuleInput = { title: string; description?: string };

export type Attachment = {
  id: string;
  fileName: string;
  contentType: string;
  sizeBytes: number;
  allowDownload: boolean;
  createdAt: string;
};

export type Lesson = {
  id: string;
  moduleId: string;
  courseId: string;
  title: string;
  type: LessonType;
  videoUrl: string | null;
  videoDurationMinutes: number | null;
  externalUrl: string | null;
  textContent: string | null;
  isPublished: boolean;
  sortOrder: number;
  attachments: Attachment[];
};

export type LessonInput = {
  title: string;
  type: LessonType;
  videoUrl?: string;
  videoDurationMinutes?: number;
  externalUrl?: string;
  textContent?: string;
  isPublished: boolean;
};

export type EnrolledStudent = {
  id: string;
  fullName: string;
  email: string;
  gradeName: string | null;
  status: AccountStatus;
  enrolledAt: string;
};

export type CourseFilters = { search?: string; gradeId?: string; subjectId?: string; published?: boolean };

export function listCourses(f: CourseFilters) {
  const p = new URLSearchParams();
  if (f.search) p.set("search", f.search);
  if (f.gradeId) p.set("gradeId", f.gradeId);
  if (f.subjectId) p.set("subjectId", f.subjectId);
  if (f.published !== undefined) p.set("published", String(f.published));
  const qs = p.toString();
  return api<CourseListItem[]>(`/api/courses${qs ? `?${qs}` : ""}`);
}

export const getCourse = (id: string) => api<CourseDetail>(`/api/courses/${id}`);
export const createCourse = (body: CourseInput) => api<CourseDetail>("/api/courses", { method: "POST", body });
export const updateCourse = (id: string, body: CourseInput) => api<CourseDetail>(`/api/courses/${id}`, { method: "PUT", body });
export const setCoursePublished = (id: string, isPublished: boolean) =>
  api(`/api/courses/${id}/published`, { method: "PUT", body: { isPublished } });
export const deleteCourse = (id: string) => api(`/api/courses/${id}`, { method: "DELETE" });

// modules
export const createModule = (courseId: string, body: ModuleInput) =>
  api<CourseModule>(`/api/courses/${courseId}/modules`, { method: "POST", body });
export const updateModule = (id: string, body: ModuleInput) => api<CourseModule>(`/api/modules/${id}`, { method: "PUT", body });
export const deleteModule = (id: string) => api(`/api/modules/${id}`, { method: "DELETE" });
export const reorderModules = (courseId: string, ids: string[]) =>
  api(`/api/courses/${courseId}/modules/order`, { method: "PUT", body: { ids } });

// lessons
export const getLesson = (id: string) => api<Lesson>(`/api/lessons/${id}`);
export const createLesson = (moduleId: string, body: LessonInput) =>
  api<Lesson>(`/api/modules/${moduleId}/lessons`, { method: "POST", body });
export const updateLesson = (id: string, body: LessonInput) => api<Lesson>(`/api/lessons/${id}`, { method: "PUT", body });
export const setLessonPublished = (id: string, isPublished: boolean) =>
  api(`/api/lessons/${id}/published`, { method: "PUT", body: { isPublished } });
export const deleteLesson = (id: string) => api(`/api/lessons/${id}`, { method: "DELETE" });
export const reorderLessons = (moduleId: string, ids: string[]) =>
  api(`/api/modules/${moduleId}/lessons/order`, { method: "PUT", body: { ids } });

// attachments
export function uploadAttachment(lessonId: string, file: File, allowDownload: boolean) {
  const form = new FormData();
  form.append("file", file);
  form.append("allowDownload", String(allowDownload));
  return api<Attachment>(`/api/lessons/${lessonId}/attachments`, { method: "POST", body: form });
}
export const setAttachmentDownload = (id: string, allowDownload: boolean) =>
  api(`/api/lessons/attachments/${id}`, { method: "PUT", body: { allowDownload } });
export const deleteAttachment = (id: string) => api(`/api/lessons/attachments/${id}`, { method: "DELETE" });

export async function downloadAttachment(a: Attachment) {
  const blob = await apiBlob(`/api/lessons/attachments/${a.id}/file`);
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = a.fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// enrollments
export const listCourseStudents = (courseId: string) => api<EnrolledStudent[]>(`/api/courses/${courseId}/students`);
export const enrollStudents = (courseId: string, studentIds: string[]) =>
  api(`/api/courses/${courseId}/students`, { method: "POST", body: { studentIds } });
export const enrollGroup = (courseId: string, groupId: string) =>
  api(`/api/courses/${courseId}/groups/${groupId}`, { method: "POST" });
export const unenrollStudent = (courseId: string, studentId: string) =>
  api(`/api/courses/${courseId}/students/${studentId}`, { method: "DELETE" });

export function pageCourses(f: CourseFilters, page: number, pageSize: number) {
  const p = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
  if (f.search) p.set("search", f.search);
  if (f.gradeId) p.set("gradeId", f.gradeId);
  if (f.subjectId) p.set("subjectId", f.subjectId);
  if (f.published !== undefined) p.set("published", String(f.published));
  return apiPaged<CourseListItem>(`/api/courses?${p}`);
}
