import type { LessonType } from "./api";

export const LESSON_TYPE_LABEL: Record<LessonType, string> = {
  Video: "فيديو مسجل",
  Pdf: "ملف PDF",
  File: "ملف تعليمي",
  ExternalLink: "رابط خارجي",
  Text: "نص تعليمي",
  Mixed: "محتوى مختلط",
};

export function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

import type { CourseAccess } from "./api";

export const COURSE_ACCESS_LABEL: Record<CourseAccess, string> = {
  Enrolled: "للمشتركين فقط",
  Registered: "لكل الطلاب المسجّلين",
  Public: "للجميع (حتى بدون حساب)",
};

export const COURSE_ACCESS_HINT: Record<CourseAccess, string> = {
  Enrolled: "يراه فقط من تسجّلهم أنت في الكورس.",
  Registered: "يراه كل طالب أنشأ حساباً، دون اشتراك.",
  Public: "يراه أي زائر في الصفحة الرئيسية دون حساب. المرفقات تبقى لأصحاب الحسابات.",
};
