import { api } from "@/services/http";
import type { LessonType } from "@/features/courses/api";

export type PublicCourse = { id: string; title: string; description: string | null; subjectName: string; gradeName: string; lessonsCount: number };
export type PublicLessonSummary = { id: string; title: string; type: LessonType; videoDurationMinutes: number | null };
export type PublicModule = { id: string; title: string; description: string | null; lessons: PublicLessonSummary[] };
export type PublicCourseDetail = PublicCourse & { modules: PublicModule[] };
export type PublicLesson = {
  id: string;
  courseId: string;
  courseTitle: string;
  title: string;
  type: LessonType;
  videoUrl: string | null;
  videoDurationMinutes: number | null;
  externalUrl: string | null;
  textContent: string | null;
  previousLessonId: string | null;
  nextLessonId: string | null;
};

export const listPublicCourses = () => api<PublicCourse[]>("/api/public/courses", { auth: false });
export const getPublicCourse = (id: string) => api<PublicCourseDetail>(`/api/public/courses/${id}`, { auth: false });
export const getPublicLesson = (id: string) => api<PublicLesson>(`/api/public/lessons/${id}`, { auth: false });
