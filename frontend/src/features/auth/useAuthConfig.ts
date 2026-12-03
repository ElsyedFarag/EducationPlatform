import { useQuery } from "@tanstack/react-query";
import { api } from "@/services/http";

export type RegistrationOptions = {
  grades: { id: string; name: string; stage: string | null }[];
  years: { id: string; name: string; isCurrent: boolean }[];
};

/** Grades and academic years the teacher has defined, for the sign-up form. */
export function useRegistrationOptions() {
  return useQuery({
    queryKey: ["registration-options"],
    queryFn: () => api<RegistrationOptions>("/api/public/registration-options", { auth: false }),
    staleTime: 10 * 60 * 1000,
  });
}

export type AuthConfig = { captchaSiteKey: string | null; emailConfirmationRequired: boolean };

/** Public settings that decide whether the CAPTCHA widget shows and whether e-mail must be confirmed. */
export function useAuthConfig() {
  return useQuery({
    queryKey: ["auth-config"],
    queryFn: () => api<AuthConfig>("/api/auth/config", { auth: false }),
    staleTime: 10 * 60 * 1000,
  });
}
