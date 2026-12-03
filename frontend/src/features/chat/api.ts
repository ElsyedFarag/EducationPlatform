import { api } from "@/services/http";

export type ChatMessage = { id: string; mine: boolean; body: string; createdAt: string; read: boolean };
export type ChatThread = { userId: string; name: string; role: "Student" | "Parent"; lastMessage: string | null; lastAt: string | null; unread: number };

// Student / parent: one conversation with the teacher.
export const myMessages = () => api<ChatMessage[]>("/api/chat/me/messages");
export const sendMine = (body: string) => api<ChatMessage>("/api/chat/me/messages", { method: "POST", body: { body } });
export const markMineRead = () => api("/api/chat/me/read", { method: "POST" });
export const myUnread = () => api<{ count: number }>("/api/chat/me/unread");

// Teacher: many conversations.
export const listThreads = (search?: string) =>
  api<ChatThread[]>(`/api/chat/threads${search ? `?search=${encodeURIComponent(search)}` : ""}`);
export const threadMessages = (userId: string) => api<ChatMessage[]>(`/api/chat/threads/${userId}/messages`);
export const sendToThread = (userId: string, body: string) =>
  api<ChatMessage>(`/api/chat/threads/${userId}/messages`, { method: "POST", body: { body } });
export const markThreadRead = (userId: string) => api(`/api/chat/threads/${userId}/read`, { method: "POST" });
export const teacherUnread = () => api<{ count: number }>("/api/chat/unread");
