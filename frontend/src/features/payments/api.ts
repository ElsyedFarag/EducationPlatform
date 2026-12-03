import { api, apiPaged } from "@/services/http";
import { downloadBlob, viewBlob } from "@/services/download";

export type PaymentStatus = "Pending" | "Approved" | "Rejected";
export type PaymentCoverage = "Unpaid" | "Pending" | "Paid";

export type Payment = {
  id: string;
  studentId: string;
  studentName: string;
  groupId: string | null;
  groupName: string | null;
  courseId: string | null;
  courseTitle: string | null;
  periodMonth: string | null;
  amount: number;
  transferDate: string; // yyyy-MM-dd
  referenceNumber: string | null;
  note: string | null;
  status: PaymentStatus;
  receiptFileName: string | null;
  isManual: boolean;
  createdAt: string;
  reviewedAt: string | null;
  rejectionReason: string | null;
};

export type PaymentFilters = { status?: PaymentStatus; groupId?: string; courseId?: string; month?: string };

export function pagePayments(f: PaymentFilters, page: number, pageSize: number) {
  const p = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
  if (f.status) p.set("status", f.status);
  if (f.groupId) p.set("groupId", f.groupId);
  if (f.courseId) p.set("courseId", f.courseId);
  if (f.month) p.set("month", f.month);
  return apiPaged<Payment>(`/api/payments?${p}`);
}

export function listPayments(f: PaymentFilters) {
  const p = new URLSearchParams();
  if (f.status) p.set("status", f.status);
  if (f.groupId) p.set("groupId", f.groupId);
  if (f.courseId) p.set("courseId", f.courseId);
  if (f.month) p.set("month", f.month);
  const qs = p.toString();
  return api<Payment[]>(`/api/payments${qs ? `?${qs}` : ""}`);
}

export const getPaymentSummary = () => api<{ pendingCount: number; approvedThisMonth: number }>("/api/payments/summary");
export const approvePayment = (id: string) => api<Payment>(`/api/payments/${id}/approve`, { method: "POST" });
export const rejectPayment = (id: string, reason: string) =>
  api<Payment>(`/api/payments/${id}/reject`, { method: "POST", body: { reason } });

export type ManualPaymentInput = {
  studentId: string;
  groupId?: string;
  courseId?: string;
  periodMonth?: string;
  amount: number;
  transferDate: string;
  note?: string;
};
export const recordManualPayment = (body: ManualPaymentInput) => api<Payment>("/api/payments/manual", { method: "POST", body });

export const viewPaymentReceipt = (id: string) => viewBlob(`/api/payments/${id}/receipt`);
export const downloadPaymentReceipt = (id: string, fileName: string) => downloadBlob(`/api/payments/${id}/receipt`, fileName);

export type GroupReportRow = { studentId: string; studentName: string; coverage: PaymentCoverage; paidAmount: number };
export type GroupReport = {
  groupId: string;
  groupName: string;
  month: string;
  price: number;
  paidCount: number;
  pendingCount: number;
  unpaidCount: number;
  rows: GroupReportRow[];
};
export const getGroupReport = (groupId: string, month: string) =>
  api<GroupReport>(`/api/payments/group-report?groupId=${groupId}&month=${month}`);

// ---------------- student (also shown read-only to parents) ----------------
export type StudentPayment = {
  id: string;
  groupId: string | null;
  groupName: string | null;
  courseId: string | null;
  courseTitle: string | null;
  periodMonth: string | null;
  amount: number;
  transferDate: string;
  referenceNumber: string | null;
  note: string | null;
  status: PaymentStatus;
  receiptFileName: string | null;
  createdAt: string;
  reviewedAt: string | null;
  rejectionReason: string | null;
};

export type PaymentTargets = {
  groups: { id: string; name: string; subjectName: string; price: number }[];
  courses: { id: string; title: string }[];
};

export const listMyPayments = () => api<StudentPayment[]>("/api/student/payments");
export const getPaymentTargets = () => api<PaymentTargets>("/api/student/payments/targets");
export const cancelMyPayment = (id: string) => api(`/api/student/payments/${id}`, { method: "DELETE" });
export const viewMyReceipt = (id: string) => viewBlob(`/api/student/payments/${id}/receipt`);

export type SubmitPaymentInput = {
  groupId?: string;
  courseId?: string;
  periodMonth?: string;
  amount: number;
  transferDate: string;
  referenceNumber?: string;
  note?: string;
  receipt: File;
};

export function submitPayment(p: SubmitPaymentInput) {
  const fd = new FormData();
  if (p.groupId) fd.append("groupId", p.groupId);
  if (p.courseId) fd.append("courseId", p.courseId);
  if (p.periodMonth) fd.append("periodMonth", p.periodMonth);
  fd.append("amount", String(p.amount));
  fd.append("transferDate", p.transferDate);
  if (p.referenceNumber) fd.append("referenceNumber", p.referenceNumber);
  if (p.note) fd.append("note", p.note);
  fd.append("receipt", p.receipt);
  return api<StudentPayment>("/api/student/payments", { method: "POST", body: fd });
}
