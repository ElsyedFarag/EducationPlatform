import { ApiError } from "@/services/http";

export const errorMessage = (e: unknown): string =>
  e instanceof ApiError ? e.message : "تعذر تنفيذ العملية";
