import { api, apiBlob } from "@/services/http";

export type MyProfile = {
  fullName: string;
  email: string;
  phoneNumber: string | null;
  role: "Teacher" | "Student" | "Parent";
  /** Changes whenever the picture changes (null when there is none); used to refresh the cached image. */
  photoVersion: string | null;
  gradeName: string | null;
  academicYearName: string | null;
};

export const getMyProfile = () => api<MyProfile>("/api/profile");
export const updateMyProfile = (body: { fullName: string; phoneNumber?: string }) =>
  api<MyProfile>("/api/profile", { method: "PUT", body });
export const uploadMyPhoto = (file: File) => {
  const form = new FormData();
  form.append("file", file);
  return api<MyProfile>("/api/profile/photo", { method: "POST", body: form });
};
export const removeMyPhoto = () => api<MyProfile>("/api/profile/photo", { method: "DELETE" });
export const fetchMyPhoto = () => apiBlob("/api/profile/photo");
