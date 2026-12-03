import { api } from "@/services/http";

export type AcademicYear = { id: string; name: string; startDate: string; endDate: string; isCurrent: boolean };
export type YearInput = { name: string; startDate: string; endDate: string; isCurrent: boolean };

export type Grade = { id: string; name: string; stage: string | null; sortOrder: number; isActive: boolean; subjectIds: string[] };
export type GradeInput = { name: string; stage?: string; sortOrder: number; isActive: boolean };

export type Subject = { id: string; name: string; description: string | null; isActive: boolean };
export type SubjectInput = { name: string; description?: string; isActive: boolean };

export interface Crud<T, I> {
  list(): Promise<T[]>;
  create(body: I): Promise<T>;
  update(id: string, body: I): Promise<T>;
  remove(id: string): Promise<void>;
}

function crud<T, I>(base: string): Crud<T, I> {
  return {
    list: () => api<T[]>(base),
    create: (body) => api<T>(base, { method: "POST", body }),
    update: (id, body) => api<T>(`${base}/${id}`, { method: "PUT", body }),
    remove: (id) => api(`${base}/${id}`, { method: "DELETE" }),
  };
}

export const yearsApi = crud<AcademicYear, YearInput>("/api/academic-years");
export const subjectsApi = crud<Subject, SubjectInput>("/api/subjects");
export const seedDefaults = () => api<{ gradesAdded: number; yearAdded: boolean }>("/api/grades/seed-defaults", { method: "POST" });

export const gradesApi = {
  ...crud<Grade, GradeInput>("/api/grades"),
  setSubjects: (id: string, subjectIds: string[]) =>
    api(`/api/grades/${id}/subjects`, { method: "PUT", body: { subjectIds } }),
};
