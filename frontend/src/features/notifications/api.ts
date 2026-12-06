import { api } from "@/services/http";

export type NotificationType =
  | "General"
  | "RegistrationPending"
  | "PaymentSubmitted"
  | "PaymentApproved"
  | "PaymentRejected"
  | "AssignmentPublished"
  | "AssignmentGraded"
  | "QuizPublished"
  | "Announcement"
  | "HonorAward"
  | "ReviewSubmitted"
  | "QuizGraded"
  | "QuizNeedsGrading";

export type AppNotification = {
  id: string;
  type: NotificationType;
  title: string;
  body: string | null;
  linkPath: string | null;
  isRead: boolean;
  createdAt: string;
};

export const listNotifications = (unreadOnly = false, limit = 50) =>
  api<AppNotification[]>(`/api/notifications?unreadOnly=${unreadOnly}&limit=${limit}`);
export const getUnreadCount = () => api<{ count: number }>("/api/notifications/unread-count");
export const markNotificationRead = (id: string) => api(`/api/notifications/${id}/read`, { method: "POST" });
export const markAllNotificationsRead = () => api("/api/notifications/read-all", { method: "POST" });

/** Only same-app paths are followed; anything else (absolute URLs, "//host") is ignored. */
export const isSafeInternalPath = (p: string | null): p is string =>
  !!p && p.startsWith("/") && !p.startsWith("//") && !p.includes("\\");
