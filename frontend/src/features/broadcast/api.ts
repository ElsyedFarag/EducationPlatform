import { api } from "@/services/http";

export type BroadcastTarget = "all" | "groups" | "courses" | "grade";

export type BroadcastRequest = {
  target: BroadcastTarget;
  targetIds: string[];
  title: string;
  body?: string;
  includeParents: boolean;
};

export type BroadcastCounts = { students: number; parents: number };

export const previewBroadcast = (body: BroadcastRequest) =>
  api<BroadcastCounts>("/api/broadcasts/preview", { method: "POST", body });
export const sendBroadcast = (body: BroadcastRequest) => api<BroadcastCounts>("/api/broadcasts", { method: "POST", body });
