import { api } from "@/services/http";
import type { TeachingMode } from "@/features/groups/api";

export type LiveClassStatus = "Scheduled" | "Completed" | "Cancelled";
export type AttendanceStatus = "Present" | "Absent" | "Late" | "Excused";

export type LiveClassListItem = {
  id: string;
  title: string | null;
  subjectName: string;
  groupId: string | null;
  groupName: string | null;
  startsAt: string;
  durationMinutes: number;
  mode: TeachingMode;
  status: LiveClassStatus;
  participantsCount: number;
  recordedCount: number;
};

export type Participant = { studentId: string; fullName: string; status: AttendanceStatus | null; note: string | null };

export type LiveClassDetail = {
  id: string;
  title: string | null;
  subjectId: string;
  subjectName: string;
  groupId: string | null;
  groupName: string | null;
  startsAt: string;
  durationMinutes: number;
  mode: TeachingMode;
  meetingUrl: string | null;
  location: string | null;
  status: LiveClassStatus;
  notes: string | null;
  createdAt: string;
  participants: Participant[];
  recordingUrl: string | null;
  checkInCode: string | null;
  checkInExpiresAt: string | null;
};

export type LiveClassInput = {
  title?: string;
  subjectId: string;
  groupId?: string;
  startsAt: string; // UTC ISO
  durationMinutes: number;
  mode: TeachingMode;
  meetingUrl?: string;
  location?: string;
  notes?: string;
  recordingUrl?: string;
  ignoreConflicts?: boolean;
};

export type ClassFilters = { from?: string; to?: string; groupId?: string; status?: LiveClassStatus };

export function listLiveClasses(f: ClassFilters) {
  const p = new URLSearchParams();
  if (f.from) p.set("from", f.from);
  if (f.to) p.set("to", f.to);
  if (f.groupId) p.set("groupId", f.groupId);
  if (f.status) p.set("status", f.status);
  const qs = p.toString();
  return api<LiveClassListItem[]>(`/api/live-classes${qs ? `?${qs}` : ""}`);
}

export const getLiveClass = (id: string) => api<LiveClassDetail>(`/api/live-classes/${id}`);
export const createLiveClass = (body: LiveClassInput) => api<LiveClassDetail>("/api/live-classes", { method: "POST", body });
export const updateLiveClass = (id: string, body: LiveClassInput) =>
  api<LiveClassDetail>(`/api/live-classes/${id}`, { method: "PUT", body });
export const setLiveClassStatus = (id: string, status: LiveClassStatus) =>
  api(`/api/live-classes/${id}/status`, { method: "PUT", body: { status } });
export const deleteLiveClass = (id: string) => api(`/api/live-classes/${id}`, { method: "DELETE" });
export const addParticipants = (id: string, studentIds: string[]) =>
  api(`/api/live-classes/${id}/students`, { method: "POST", body: { studentIds } });
export const removeParticipant = (id: string, studentId: string) =>
  api(`/api/live-classes/${id}/students/${studentId}`, { method: "DELETE" });

export const openCheckIn = (id: string, minutes: number) =>
  api<{ code: string; expiresAt: string }>(`/api/live-classes/${id}/check-in/open`, { method: "POST", body: { minutes } });
export const closeCheckIn = (id: string) => api(`/api/live-classes/${id}/check-in/close`, { method: "POST" });

export type AttendanceRecordInput = { studentId: string; status: AttendanceStatus; note?: string };
export const saveAttendance = (id: string, records: AttendanceRecordInput[]) =>
  api(`/api/live-classes/${id}/attendance`, { method: "PUT", body: { records } });

export type AttendanceReportRow = {
  studentId: string;
  fullName: string;
  present: number;
  absent: number;
  late: number;
  excused: number;
  ratePercent: number | null;
};
export type AttendanceReport = { month: string; classesCount: number; rows: AttendanceReportRow[] };

export function getAttendanceReport(month: string, groupId?: string) {
  const p = new URLSearchParams({ month });
  if (groupId) p.set("groupId", groupId);
  return api<AttendanceReport>(`/api/attendance/report?${p.toString()}`);
}

export type GenerateClassesResult = { created: number; alreadyExisted: number; conflicts: number };
export const generateClasses = (body: { groupId: string; weeks: number; meetingUrl?: string }) =>
  api<GenerateClassesResult>("/api/live-classes/generate", { method: "POST", body });
