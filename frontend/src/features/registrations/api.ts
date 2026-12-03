import { api } from "@/services/http";

export type AccountStatus = "Pending" | "Approved" | "Rejected" | "Suspended";

export type Registration = {
  userId: string;
  studentId: string;
  fullName: string;
  email: string;
  phoneNumber: string | null;
  status: AccountStatus;
  createdAt: string;
  rejectionReason: string | null;
};

export const listRegistrations = (status?: AccountStatus) =>
  api<Registration[]>(`/api/registrations${status ? `?status=${status}` : ""}`);

export const approveRegistration = (userId: string) =>
  api(`/api/registrations/${userId}/approve`, { method: "POST" });

export const rejectRegistration = (userId: string, reason?: string) =>
  api(`/api/registrations/${userId}/reject`, { method: "POST", body: { reason: reason || null } });

export const suspendAccount = (userId: string) =>
  api(`/api/registrations/${userId}/suspend`, { method: "POST" });

export const reactivateAccount = (userId: string) =>
  api(`/api/registrations/${userId}/reactivate`, { method: "POST" });
