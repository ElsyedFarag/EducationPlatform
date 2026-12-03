import { api, apiPaged } from "@/services/http";
import type { AccountStatus } from "@/features/registrations/api";
import type { DayName } from "./labels";

export type TeachingMode = "Online" | "InPerson" | "Hybrid";
export type GroupStatus = "Active" | "Inactive";

export type Slot = { day: DayName; startTime: string; durationMinutes: number };

export type GroupListItem = {
  id: string;
  name: string;
  gradeId: string;
  gradeName: string;
  subjectId: string;
  subjectName: string;
  mode: TeachingMode;
  maxStudents: number;
  price: number;
  status: GroupStatus;
  studentsCount: number;
  slots: Slot[];
};

export type GroupStudent = { id: string; fullName: string; email: string; status: AccountStatus; joinedAt: string };

export type GroupDetail = GroupListItem & {
  description: string | null;
  createdAt: string;
  students: GroupStudent[];
};

export type GroupInput = {
  name: string;
  description?: string;
  gradeId: string;
  subjectId: string;
  mode: TeachingMode;
  maxStudents: number;
  price: number;
  status: GroupStatus;
  slots: Slot[];
};

export type GroupFilters = { search?: string; gradeId?: string; subjectId?: string; status?: GroupStatus };

export function listGroups(f: GroupFilters) {
  const p = new URLSearchParams();
  if (f.search) p.set("search", f.search);
  if (f.gradeId) p.set("gradeId", f.gradeId);
  if (f.subjectId) p.set("subjectId", f.subjectId);
  if (f.status) p.set("status", f.status);
  const qs = p.toString();
  return api<GroupListItem[]>(`/api/groups${qs ? `?${qs}` : ""}`);
}

export const getGroup = (id: string) => api<GroupDetail>(`/api/groups/${id}`);
export const createGroup = (body: GroupInput) => api<GroupDetail>("/api/groups", { method: "POST", body });
export const updateGroup = (id: string, body: GroupInput) => api<GroupDetail>(`/api/groups/${id}`, { method: "PUT", body });
export const deleteGroup = (id: string) => api(`/api/groups/${id}`, { method: "DELETE" });
export const addGroupStudents = (id: string, studentIds: string[]) =>
  api(`/api/groups/${id}/students`, { method: "POST", body: { studentIds } });
export const removeGroupStudent = (id: string, studentId: string) =>
  api(`/api/groups/${id}/students/${studentId}`, { method: "DELETE" });

export function pageGroups(f: GroupFilters, page: number, pageSize: number) {
  const p = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
  if (f.search) p.set("search", f.search);
  if (f.gradeId) p.set("gradeId", f.gradeId);
  if (f.subjectId) p.set("subjectId", f.subjectId);
  if (f.status) p.set("status", f.status);
  return apiPaged<GroupListItem>(`/api/groups?${p}`);
}
