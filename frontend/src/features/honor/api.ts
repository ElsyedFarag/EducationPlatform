import { api } from "@/services/http";

export type HonorCategory = "TopScore" | "MostImproved" | "Committed" | "Custom";

export type HonorAward = {
  id: string;
  studentId: string;
  studentName: string;
  gradeName: string | null;
  category: HonorCategory;
  title: string;
  awardedOn: string; // yyyy-MM-dd
  isPublished: boolean;
  showPhoto: boolean;
  showcaseConsent: boolean;
};

export type HonorInput = {
  studentId: string;
  category: HonorCategory;
  title: string;
  awardedOn?: string;
  isPublished: boolean;
  showPhoto: boolean;
};

export type HonorSuggestion = {
  studentId: string;
  fullName: string;
  gradeName: string | null;
  category: HonorCategory;
  value: number;
  detail: string;
  showcaseConsent: boolean;
};

export type PublicHonor = {
  id: string;
  displayName: string;
  stage: string | null;
  category: HonorCategory;
  title: string;
  awardedOn: string;
  photoUrl: string | null;
};

export type MyHonor = { id: string; studentName: string; category: HonorCategory; title: string; awardedOn: string };

// teacher
export const listHonor = () => api<HonorAward[]>("/api/honor");
export const listSuggestions = (days: number) => api<HonorSuggestion[]>(`/api/honor/suggestions?days=${days}`);
export const createHonor = (body: HonorInput) => api<HonorAward>("/api/honor", { method: "POST", body });
export const updateHonor = (id: string, body: HonorInput) => api<HonorAward>(`/api/honor/${id}`, { method: "PUT", body });
export const deleteHonor = (id: string) => api(`/api/honor/${id}`, { method: "DELETE" });
export const setStudentConsent = (studentId: string, allow: boolean) =>
  api(`/api/honor/students/${studentId}/consent`, { method: "PUT", body: { allow } });

// public
export const listPublicHonor = (take = 12) => api<PublicHonor[]>(`/api/public/honor?take=${take}`, { auth: false });

// student
export const listMyHonor = () => api<MyHonor[]>("/api/student/honor");
export const getMyConsent = () => api<{ consent: boolean }>("/api/student/honor/consent");
export const setMyConsent = (allow: boolean) => api<{ consent: boolean }>("/api/student/honor/consent", { method: "PUT", body: { allow } });

// parent
export const getChildConsent = (studentId: string) => api<{ consent: boolean }>(`/api/parent/children/${studentId}/showcase`);
export const setChildConsent = (studentId: string, allow: boolean) =>
  api<{ consent: boolean }>(`/api/parent/children/${studentId}/showcase`, { method: "PUT", body: { allow } });
