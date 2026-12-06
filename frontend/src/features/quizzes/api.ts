import { api } from "@/services/http";

export type QuestionType = "MultipleChoice" | "TrueFalse" | "Essay";
export type QuizStudentState = "Upcoming" | "Open" | "InProgress" | "Done" | "Closed";

// ---------------- teacher ----------------
export type QuizListItem = {
  id: string;
  title: string;
  groupId: string | null;
  groupName: string | null;
  courseId: string | null;
  courseTitle: string | null;
  /** Group name, course title, or "طلاب محددون (n)". */
  targetLabel: string;
  liveClassId: string | null;
  liveClassLabel: string | null;
  opensAt: string | null;
  closesAt: string | null;
  timeLimitMinutes: number | null;
  maxAttempts: number;
  isPublished: boolean;
  questionsCount: number;
  totalPoints: number;
  totalStudents: number;
  attemptedCount: number;
  pendingReviewCount: number;
};

export type QuizOption = { id: string; text: string; isCorrect: boolean };
export type QuizQuestion = { id: string; text: string; type: QuestionType; points: number; sortOrder: number; options: QuizOption[] };
export type QuizStudentRow = {
  studentId: string;
  studentName: string;
  attemptsCount: number;
  bestScore: number | null;
  lastSubmittedAt: string | null;
  pendingReviewCount: number;
};
export type QuizTargetStudent = { id: string; fullName: string };

export type QuizDetail = {
  id: string;
  title: string;
  description: string | null;
  groupId: string | null;
  groupName: string | null;
  courseId: string | null;
  courseTitle: string | null;
  /** Group name, course title, or "طلاب محددون (n)". */
  targetLabel: string;
  liveClassId: string | null;
  liveClassLabel: string | null;
  opensAt: string | null;
  closesAt: string | null;
  timeLimitMinutes: number | null;
  maxAttempts: number;
  showAnswers: boolean;
  isPublished: boolean;
  totalPoints: number;
  hasAttempts: boolean;
  questions: QuizQuestion[];
  students: QuizStudentRow[];
  /** Only for a quiz aimed at hand-picked students. */
  targetStudents: QuizTargetStudent[];
};

export type QuizInput = {
  title: string;
  description?: string;
  groupId?: string;
  courseId?: string;
  /** Hand-picked students (no group / course). */
  studentIds?: string[];
  liveClassId?: string;
  opensAt?: string; // UTC ISO
  closesAt?: string;
  timeLimitMinutes?: number;
  maxAttempts: number;
  showAnswers: boolean;
  isPublished: boolean;
};

export type QuestionInput = {
  text: string;
  type: QuestionType;
  points: number;
  options: { text: string; isCorrect: boolean }[];
};

export type ReviewItem = {
  questionId: string;
  text: string;
  points: number;
  type: QuestionType;
  /** null = essay answer not graded yet. */
  earned: number | null;
  selectedOptionId: string | null;
  options: QuizOption[];
  /** Essay questions only. */
  textAnswer: string | null;
  feedback: string | null;
};

export type AttemptResult = {
  attemptId: string;
  attemptNumber: number;
  startedAt: string;
  submittedAt: string | null;
  score: number | null;
  maxScore: number;
  timedOut: boolean;
  pendingReview: boolean;
  items: ReviewItem[] | null;
};

export function listQuizzes(f: { groupId?: string; courseId?: string }) {
  const p = new URLSearchParams();
  if (f.groupId) p.set("groupId", f.groupId);
  if (f.courseId) p.set("courseId", f.courseId);
  const qs = p.toString();
  return api<QuizListItem[]>(`/api/quizzes${qs ? `?${qs}` : ""}`);
}

export const getQuiz = (id: string) => api<QuizDetail>(`/api/quizzes/${id}`);
export const createQuiz = (body: QuizInput) => api<QuizDetail>("/api/quizzes", { method: "POST", body });
export const updateQuiz = (id: string, body: QuizInput) => api<QuizDetail>(`/api/quizzes/${id}`, { method: "PUT", body });
export const setQuizPublished = (id: string, isPublished: boolean) =>
  api(`/api/quizzes/${id}/published`, { method: "PUT", body: { isPublished } });
export const deleteQuiz = (id: string) => api(`/api/quizzes/${id}`, { method: "DELETE" });

export const addQuestion = (quizId: string, body: QuestionInput) =>
  api<QuizDetail>(`/api/quizzes/${quizId}/questions`, { method: "POST", body });
export const updateQuestion = (questionId: string, body: QuestionInput) =>
  api<QuizDetail>(`/api/quizzes/questions/${questionId}`, { method: "PUT", body });
export const deleteQuestion = (questionId: string) => api<QuizDetail>(`/api/quizzes/questions/${questionId}`, { method: "DELETE" });

export const getStudentAttempts = (quizId: string, studentId: string) =>
  api<AttemptResult[]>(`/api/quizzes/${quizId}/students/${studentId}/attempts`);
export type EssayGrade = { questionId: string; points: number; feedback?: string };
export const gradeAttempt = (attemptId: string, grades: EssayGrade[]) =>
  api<AttemptResult>(`/api/quizzes/attempts/${attemptId}/grade`, { method: "POST", body: { grades } });

// ---------------- student (also shown read-only to parents) ----------------
export type StudentQuizListItem = {
  id: string;
  title: string;
  subjectOrCourse: string | null;
  opensAt: string | null;
  closesAt: string | null;
  timeLimitMinutes: number | null;
  maxAttempts: number;
  attemptsUsed: number;
  bestScore: number | null;
  maxScore: number;
  state: QuizStudentState;
  pendingReview: boolean;
};

export type AttemptSummary = {
  attemptId: string;
  attemptNumber: number;
  submittedAt: string | null;
  score: number | null;
  maxScore: number;
  timedOut: boolean;
  pendingReview: boolean;
};

export type StudentQuiz = {
  id: string;
  title: string;
  description: string | null;
  subjectOrCourse: string | null;
  opensAt: string | null;
  closesAt: string | null;
  timeLimitMinutes: number | null;
  maxAttempts: number;
  maxScore: number;
  showAnswers: boolean;
  state: QuizStudentState;
  inProgressAttemptId: string | null;
  attempts: AttemptSummary[];
};

export type TakeQuiz = {
  attemptId: string;
  quizId: string;
  title: string;
  deadlineAt: string | null;
  questions: { id: string; text: string; type: QuestionType; points: number; options: { id: string; text: string }[] }[];
};

export const listMyQuizzes = () => api<StudentQuizListItem[]>("/api/student/quizzes");
export const getMyQuiz = (id: string) => api<StudentQuiz>(`/api/student/quizzes/${id}`);
export const startQuiz = (id: string) => api<TakeQuiz>(`/api/student/quizzes/${id}/start`, { method: "POST" });
export type SubmitAnswer = { questionId: string; optionId: string | null; text?: string };
export const submitQuiz = (attemptId: string, answers: SubmitAnswer[]) =>
  api<AttemptResult>(`/api/student/quiz-attempts/${attemptId}/submit`, { method: "POST", body: { answers } });
export const getAttemptResult = (attemptId: string) => api<AttemptResult>(`/api/student/quiz-attempts/${attemptId}/result`);

// ---------------- question bank (teacher) ----------------
export type BankQuestion = {
  id: string;
  text: string;
  type: QuestionType;
  points: number;
  subjectId: string | null;
  subjectName: string | null;
  options: QuizOption[];
};
export type BankQuestionInput = QuestionInput & { subjectId?: string };

export function listBank(f: { subjectId?: string; search?: string }) {
  const p = new URLSearchParams();
  if (f.subjectId) p.set("subjectId", f.subjectId);
  if (f.search) p.set("search", f.search);
  const qs = p.toString();
  return api<BankQuestion[]>(`/api/question-bank${qs ? `?${qs}` : ""}`);
}
export const createBankQuestion = (body: BankQuestionInput) => api<BankQuestion>("/api/question-bank", { method: "POST", body });
export const updateBankQuestion = (id: string, body: BankQuestionInput) => api<BankQuestion>(`/api/question-bank/${id}`, { method: "PUT", body });
export const deleteBankQuestion = (id: string) => api(`/api/question-bank/${id}`, { method: "DELETE" });
export const saveQuestionToBank = (quizQuestionId: string, subjectId?: string) =>
  api<BankQuestion>(`/api/question-bank/from-quiz-question/${quizQuestionId}`, { method: "POST", body: { subjectId } });
export const addQuestionsFromBank = (quizId: string, questionIds: string[]) =>
  api<QuizDetail>(`/api/quizzes/${quizId}/questions/from-bank`, { method: "POST", body: { questionIds } });
