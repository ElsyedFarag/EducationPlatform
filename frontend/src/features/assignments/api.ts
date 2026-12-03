import { api, apiPaged } from "@/services/http";
import { downloadBlob } from "@/services/download";

export type SubmissionStatus = "Assigned" | "Submitted" | "Late" | "Graded";

export type FileInfo = { id: string; fileName: string; contentType: string; sizeBytes: number };

// ---------------- teacher ----------------
export type AssignmentListItem = {
  id: string;
  title: string;
  groupId: string | null;
  groupName: string | null;
  courseId: string | null;
  courseTitle: string | null;
  dueAt: string;
  maxScore: number;
  isPublished: boolean;
  totalStudents: number;
  submittedCount: number;
  gradedCount: number;
};

export type SubmissionRow = {
  studentId: string;
  studentName: string;
  status: SubmissionStatus;
  submittedAt: string | null;
  isLate: boolean;
  score: number | null;
};

export type AssignmentDetail = {
  id: string;
  title: string;
  description: string | null;
  groupId: string | null;
  groupName: string | null;
  courseId: string | null;
  courseTitle: string | null;
  dueAt: string;
  maxScore: number;
  isPublished: boolean;
  attachments: FileInfo[];
  submissions: SubmissionRow[];
};

export type SubmissionDetail = {
  assignmentId: string;
  studentId: string;
  studentName: string;
  status: SubmissionStatus;
  textAnswer: string | null;
  submittedAt: string | null;
  isLate: boolean;
  score: number | null;
  feedback: string | null;
  gradedAt: string | null;
  maxScore: number;
  files: FileInfo[];
};

export type AssignmentInput = {
  title: string;
  description?: string;
  groupId?: string;
  courseId?: string;
  dueAt: string; // UTC ISO
  maxScore: number;
  isPublished: boolean;
};

export type AssignmentFilters = { groupId?: string; courseId?: string };

export function listAssignments(f: AssignmentFilters) {
  const p = new URLSearchParams();
  if (f.groupId) p.set("groupId", f.groupId);
  if (f.courseId) p.set("courseId", f.courseId);
  const qs = p.toString();
  return api<AssignmentListItem[]>(`/api/assignments${qs ? `?${qs}` : ""}`);
}

export const getAssignment = (id: string) => api<AssignmentDetail>(`/api/assignments/${id}`);
export const createAssignment = (body: AssignmentInput) => api<AssignmentDetail>("/api/assignments", { method: "POST", body });
export const updateAssignment = (id: string, body: AssignmentInput) =>
  api<AssignmentDetail>(`/api/assignments/${id}`, { method: "PUT", body });
export const setAssignmentPublished = (id: string, isPublished: boolean) =>
  api(`/api/assignments/${id}/published`, { method: "PUT", body: { isPublished } });
export const deleteAssignment = (id: string) => api(`/api/assignments/${id}`, { method: "DELETE" });

export function uploadAssignmentAttachment(id: string, file: File) {
  const fd = new FormData();
  fd.append("file", file);
  return api<FileInfo>(`/api/assignments/${id}/attachments`, { method: "POST", body: fd });
}
export const deleteAssignmentAttachment = (attachmentId: string) =>
  api(`/api/assignments/attachments/${attachmentId}`, { method: "DELETE" });
export const downloadAssignmentAttachment = (f: FileInfo) =>
  downloadBlob(`/api/assignments/attachments/${f.id}/file`, f.fileName);

export const getSubmission = (assignmentId: string, studentId: string) =>
  api<SubmissionDetail>(`/api/assignments/${assignmentId}/submissions/${studentId}`);
export const gradeSubmission = (assignmentId: string, studentId: string, body: { score: number; feedback?: string }) =>
  api<SubmissionDetail>(`/api/assignments/${assignmentId}/submissions/${studentId}/grade`, { method: "PUT", body });
export const downloadSubmissionFile = (f: FileInfo) =>
  downloadBlob(`/api/assignments/submission-files/${f.id}/file`, f.fileName);

// ---------------- student (also shown read-only to parents) ----------------
export type StudentAssignmentListItem = {
  id: string;
  title: string;
  subjectOrCourse: string | null;
  dueAt: string;
  maxScore: number;
  status: SubmissionStatus;
  submittedAt: string | null;
  score: number | null;
};

export type StudentSubmission = {
  textAnswer: string | null;
  submittedAt: string;
  isLate: boolean;
  score: number | null;
  feedback: string | null;
  gradedAt: string | null;
  files: FileInfo[];
};

export type StudentAssignment = {
  id: string;
  title: string;
  description: string | null;
  subjectOrCourse: string | null;
  dueAt: string;
  maxScore: number;
  status: SubmissionStatus;
  canSubmit: boolean;
  canEdit: boolean;
  attachments: FileInfo[];
  submission: StudentSubmission | null;
};

export const listMyAssignments = () => api<StudentAssignmentListItem[]>("/api/student/assignments");
export const getMyAssignment = (id: string) => api<StudentAssignment>(`/api/student/assignments/${id}`);

export function submitAssignment(id: string, p: { textAnswer: string; keepFileIds: string[]; files: File[] }) {
  const fd = new FormData();
  fd.append("textAnswer", p.textAnswer);
  p.keepFileIds.forEach((k) => fd.append("keepFileIds", k));
  p.files.forEach((f) => fd.append("files", f));
  return api<StudentAssignment>(`/api/student/assignments/${id}/submission`, { method: "POST", body: fd });
}

export const downloadMyAssignmentAttachment = (f: FileInfo) =>
  downloadBlob(`/api/student/assignment-attachments/${f.id}/file`, f.fileName);
export const downloadMySubmissionFile = (f: FileInfo) =>
  downloadBlob(`/api/student/submission-files/${f.id}/file`, f.fileName);

export function pageAssignments(f: AssignmentFilters, page: number, pageSize: number) {
  const p = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
  if (f.groupId) p.set("groupId", f.groupId);
  if (f.courseId) p.set("courseId", f.courseId);
  return apiPaged<AssignmentListItem>(`/api/assignments?${p}`);
}
