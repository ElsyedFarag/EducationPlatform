import { api } from "@/services/http";

export type ReviewStatus = "Pending" | "Approved" | "Hidden";

export type MyReview = { rating: number; comment: string | null; allowPublish: boolean; status: ReviewStatus; teacherReply: string | null; updatedAt: string };
export type MyReviewInput = { rating: number; comment?: string; allowPublish: boolean };

export type ReviewSummary = { average: number; count: number; distribution: number[] };
export type ReviewAdminSummary = { all: ReviewSummary; pending: number; last30Average: number | null; last30Count: number; previous30Average: number | null };

export type AdminReview = {
  id: string;
  displayName: string;
  authorRole: "Student" | "Parent";
  rating: number;
  comment: string | null;
  allowPublish: boolean;
  status: ReviewStatus;
  teacherReply: string | null;
  createdAt: string;
  updatedAt: string;
};

export type PublicReview = { id: string; displayName: string; authorRole: "Student" | "Parent"; rating: number; comment: string | null; teacherReply: string | null; date: string };

// student / parent (a null body means "no review yet")
// The server answers 204 (no body) when there is no review; React Query needs null, not undefined.
export const getMyReview = async (): Promise<MyReview | null> => (await api<MyReview | undefined>("/api/reviews/mine")) ?? null;
export const saveMyReview = (body: MyReviewInput) => api<MyReview>("/api/reviews/mine", { method: "PUT", body });
export const deleteMyReview = () => api("/api/reviews/mine", { method: "DELETE" });

// teacher
export const listReviews = (status?: ReviewStatus) => api<AdminReview[]>(`/api/reviews${status ? `?status=${status}` : ""}`);
export const reviewsSummary = () => api<ReviewAdminSummary>("/api/reviews/summary");
export const setReviewStatus = (id: string, status: ReviewStatus) => api(`/api/reviews/${id}/status`, { method: "PUT", body: { status } });
export const replyToReview = (id: string, reply: string) => api(`/api/reviews/${id}/reply`, { method: "PUT", body: { reply } });
export const deleteReview = (id: string) => api(`/api/reviews/${id}`, { method: "DELETE" });

// public
export const publicReviewsSummary = () => api<ReviewSummary>("/api/public/reviews/summary", { auth: false });
export const listPublicReviews = (stars?: number, take = 12) =>
  api<PublicReview[]>(`/api/public/reviews?take=${take}${stars ? `&stars=${stars}` : ""}`, { auth: false });
