import { api, apiPaged } from "@/services/http";
import type { AccountStatus } from "@/features/registrations/api";

export type ParentSummary = { id: string; fullName: string; email: string; phoneNumber: string | null };

export type StudentListItem = {
  id: string;
  userId: string;
  fullName: string;
  email: string;
  phoneNumber: string | null;
  gradeId: string | null;
  gradeName: string | null;
  academicYearId: string | null;
  academicYearName: string | null;
  status: AccountStatus;
  createdAt: string;
  parentsCount: number;
};

export type StudentDetail = StudentListItem & { teacherNotes: string | null; parents: ParentSummary[] };

export type StudentFilters = { search?: string; gradeId?: string; status?: AccountStatus };

export type CreateStudentInput = {
  fullName: string;
  email: string;
  phoneNumber?: string;
  password: string;
  gradeId?: string;
  academicYearId?: string;
  teacherNotes?: string;
};

export type UpdateStudentInput = {
  fullName: string;
  phoneNumber?: string;
  gradeId?: string;
  academicYearId?: string;
  teacherNotes?: string;
};

export function pageStudents(f: StudentFilters, page: number, pageSize: number) {
  const p = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
  if (f.search) p.set("search", f.search);
  if (f.gradeId) p.set("gradeId", f.gradeId);
  if (f.status) p.set("status", f.status);
  return apiPaged<StudentListItem>(`/api/students?${p}`);
}

export function listStudents(f: StudentFilters) {
  const p = new URLSearchParams();
  if (f.search) p.set("search", f.search);
  if (f.gradeId) p.set("gradeId", f.gradeId);
  if (f.status) p.set("status", f.status);
  const qs = p.toString();
  return api<StudentListItem[]>(`/api/students${qs ? `?${qs}` : ""}`);
}

export const getStudent = (id: string) => api<StudentDetail>(`/api/students/${id}`);
export const createStudent = (body: CreateStudentInput) => api<StudentDetail>("/api/students", { method: "POST", body });
export const updateStudent = (id: string, body: UpdateStudentInput) =>
  api<StudentDetail>(`/api/students/${id}`, { method: "PUT", body });
export const linkParent = (studentId: string, parentId: string) =>
  api(`/api/students/${studentId}/parents/${parentId}`, { method: "POST" });
export const unlinkParent = (studentId: string, parentId: string) =>
  api(`/api/students/${studentId}/parents/${parentId}`, { method: "DELETE" });

// ---- parents ----
export type Parent = {
  id: string;
  userId: string;
  fullName: string;
  email: string;
  phoneNumber: string | null;
  status: AccountStatus;
  childrenCount: number;
};
export type CreateParentInput = { fullName: string; email: string; phoneNumber?: string; password: string };
export type UpdateParentInput = { fullName: string; phoneNumber?: string };

export const listParents = () => api<Parent[]>("/api/parents");
export const pageParents = (page: number, pageSize: number) => apiPaged<Parent>(`/api/parents?page=${page}&pageSize=${pageSize}`);
export const createParent = (body: CreateParentInput) => api<Parent>("/api/parents", { method: "POST", body });
export const updateParent = (id: string, body: UpdateParentInput) =>
  api<Parent>(`/api/parents/${id}`, { method: "PUT", body });
