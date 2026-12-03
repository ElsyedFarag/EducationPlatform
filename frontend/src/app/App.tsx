import { lazy, Suspense } from "react";
import { Route, Routes } from "react-router-dom";
import { Spinner } from "@/components/ui";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { AuthLayout } from "@/layouts/AuthLayout";
import { DashboardLayout } from "@/layouts/DashboardLayout";
import { LoginPage } from "@/features/auth/LoginPage";
import { RegisterPage } from "@/features/auth/RegisterPage";
import { ForgotPasswordPage } from "@/features/auth/ForgotPasswordPage";
import { ConfirmEmailPage } from "@/features/auth/ConfirmEmailPage";
import { ResetPasswordPage } from "@/features/auth/ResetPasswordPage";
import { NotFoundPage } from "@/routes/NotFoundPage";
import { ParentLayout } from "@/layouts/ParentLayout";
import { StudentLayout } from "@/layouts/StudentLayout";
import { PublicLayout } from "@/features/public/PublicLayout";
import { LandingPage } from "@/features/landing/LandingPage";
import { ProtectedRoute } from "@/routes/ProtectedRoute";

// Each screen is its own chunk: the first visit downloads only what that page needs.
const RegistrationsPage = lazy(() => import("@/features/registrations/RegistrationsPage").then((m) => ({ default: m.RegistrationsPage })));
const AcademicPage = lazy(() => import("@/features/academic/AcademicPage").then((m) => ({ default: m.AcademicPage })));
const TeacherChatPage = lazy(() => import("@/features/chat/TeacherChatPage").then((m) => ({ default: m.TeacherChatPage })));
const UserChatPage = lazy(() => import("@/features/chat/UserChatPage").then((m) => ({ default: m.UserChatPage })));
const StudentsPage = lazy(() => import("@/features/students/StudentsPage").then((m) => ({ default: m.StudentsPage })));
const StudentDetailPage = lazy(() => import("@/features/students/StudentDetailPage").then((m) => ({ default: m.StudentDetailPage })));
const ParentsPage = lazy(() => import("@/features/parents/ParentsPage").then((m) => ({ default: m.ParentsPage })));
const GroupsPage = lazy(() => import("@/features/groups/GroupsPage").then((m) => ({ default: m.GroupsPage })));
const GroupDetailPage = lazy(() => import("@/features/groups/GroupDetailPage").then((m) => ({ default: m.GroupDetailPage })));
const CoursesPage = lazy(() => import("@/features/courses/CoursesPage").then((m) => ({ default: m.CoursesPage })));
const CourseDetailPage = lazy(() => import("@/features/courses/CourseDetailPage").then((m) => ({ default: m.CourseDetailPage })));
const LiveClassesPage = lazy(() => import("@/features/liveclasses/LiveClassesPage").then((m) => ({ default: m.LiveClassesPage })));
const LiveClassDetailPage = lazy(() => import("@/features/liveclasses/LiveClassDetailPage").then((m) => ({ default: m.LiveClassDetailPage })));
const AttendanceReportPage = lazy(() => import("@/features/liveclasses/AttendanceReportPage").then((m) => ({ default: m.AttendanceReportPage })));
const QuizzesPage = lazy(() => import("@/features/quizzes/QuizzesPage").then((m) => ({ default: m.QuizzesPage })));
const ProfilePage = lazy(() => import("@/features/profile/ProfilePage").then((m) => ({ default: m.ProfilePage })));
const HonorBoardPage = lazy(() => import("@/features/honor/HonorBoardPage").then((m) => ({ default: m.HonorBoardPage })));
const MyHonorPage = lazy(() => import("@/features/honor/MyHonorPage").then((m) => ({ default: m.MyHonorPage })));
const PublicHonorPage = lazy(() => import("@/features/honor/PublicHonorPage").then((m) => ({ default: m.PublicHonorPage })));
const ReviewsAdminPage = lazy(() => import("@/features/reviews/ReviewsAdminPage").then((m) => ({ default: m.ReviewsAdminPage })));
const MyReviewPage = lazy(() => import("@/features/reviews/MyReviewPage").then((m) => ({ default: m.MyReviewPage })));
const PublicReviewsPage = lazy(() => import("@/features/reviews/PublicReviewsPage").then((m) => ({ default: m.PublicReviewsPage })));
const BroadcastPage = lazy(() => import("@/features/broadcast/BroadcastPage").then((m) => ({ default: m.BroadcastPage })));
const QuestionBankPage = lazy(() => import("@/features/quizzes/QuestionBankPage").then((m) => ({ default: m.QuestionBankPage })));
const QuizDetailPage = lazy(() => import("@/features/quizzes/QuizDetailPage").then((m) => ({ default: m.QuizDetailPage })));
const StudentQuizzesPage = lazy(() => import("@/features/student/StudentQuizzesPage").then((m) => ({ default: m.StudentQuizzesPage })));
const StudentQuizPage = lazy(() => import("@/features/student/StudentQuizPage").then((m) => ({ default: m.StudentQuizPage })));
const TakeQuizPage = lazy(() => import("@/features/student/TakeQuizPage").then((m) => ({ default: m.TakeQuizPage })));
const QuizResultPage = lazy(() => import("@/features/student/QuizResultPage").then((m) => ({ default: m.QuizResultPage })));
const PaymentsPage = lazy(() => import("@/features/payments/PaymentsPage").then((m) => ({ default: m.PaymentsPage })));
const ReportsPage = lazy(() => import("@/features/reports/ReportsPage").then((m) => ({ default: m.ReportsPage })));
const StudentPaymentsPage = lazy(() => import("@/features/student/StudentPaymentsPage").then((m) => ({ default: m.StudentPaymentsPage })));
const AssignmentsPage = lazy(() => import("@/features/assignments/AssignmentsPage").then((m) => ({ default: m.AssignmentsPage })));
const AssignmentDetailPage = lazy(() => import("@/features/assignments/AssignmentDetailPage").then((m) => ({ default: m.AssignmentDetailPage })));
const StudentAssignmentsPage = lazy(() => import("@/features/student/StudentAssignmentsPage").then((m) => ({ default: m.StudentAssignmentsPage })));
const StudentAssignmentPage = lazy(() => import("@/features/student/StudentAssignmentPage").then((m) => ({ default: m.StudentAssignmentPage })));
const StudentCheckInPage = lazy(() => import("@/features/student/StudentCheckInPage").then((m) => ({ default: m.StudentCheckInPage })));
const StudentClassesPage = lazy(() => import("@/features/student/StudentClassesPage").then((m) => ({ default: m.StudentClassesPage })));
const ChangePasswordPage = lazy(() => import("@/features/auth/ChangePasswordPage").then((m) => ({ default: m.ChangePasswordPage })));
const NotificationsPage = lazy(() => import("@/features/notifications/NotificationsPage").then((m) => ({ default: m.NotificationsPage })));
const ParentHome = lazy(() => import("@/features/parent/ParentHome").then((m) => ({ default: m.ParentHome })));
const ChildDetailPage = lazy(() => import("@/features/parent/ChildDetailPage").then((m) => ({ default: m.ChildDetailPage })));
const StudentHome = lazy(() => import("@/features/student/StudentHome").then((m) => ({ default: m.StudentHome })));
const StudentCoursePage = lazy(() => import("@/features/student/StudentCoursePage").then((m) => ({ default: m.StudentCoursePage })));
const StudentLessonPage = lazy(() => import("@/features/student/StudentLessonPage").then((m) => ({ default: m.StudentLessonPage })));
const TeacherHome = lazy(() => import("@/features/dashboard/TeacherHome").then((m) => ({ default: m.TeacherHome })));
const SettingsPage = lazy(() => import("@/features/settings/SettingsPage").then((m) => ({ default: m.SettingsPage })));
const PublicCoursePage = lazy(() => import("@/features/public/PublicCoursePage").then((m) => ({ default: m.PublicCoursePage })));
const PublicLessonPage = lazy(() => import("@/features/public/PublicLessonPage").then((m) => ({ default: m.PublicLessonPage })));

export function App() {
  return (
    <ErrorBoundary>
    <Suspense fallback={<Spinner />}>
    <Routes>
      <Route element={<AuthLayout />}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/confirm-email" element={<ConfirmEmailPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
      </Route>

      <Route element={<ProtectedRoute roles={["Teacher"]} />}>
        <Route path="/admin" element={<DashboardLayout />}>
          <Route index element={<TeacherHome />} />
          <Route path="registrations" element={<RegistrationsPage />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="profile" element={<ProfilePage />} />
          <Route path="password" element={<ChangePasswordPage />} />
          <Route path="notifications" element={<NotificationsPage />} />
          <Route path="academic" element={<AcademicPage />} />
          <Route path="chat" element={<TeacherChatPage />} />
          <Route path="students" element={<StudentsPage />} />
          <Route path="students/:id" element={<StudentDetailPage />} />
          <Route path="parents" element={<ParentsPage />} />
          <Route path="groups" element={<GroupsPage />} />
          <Route path="groups/:id" element={<GroupDetailPage />} />
          <Route path="courses" element={<CoursesPage />} />
          <Route path="courses/:id" element={<CourseDetailPage />} />
          <Route path="live-classes" element={<LiveClassesPage />} />
          <Route path="live-classes/:id" element={<LiveClassDetailPage />} />
          <Route path="assignments" element={<AssignmentsPage />} />
          <Route path="assignments/:id" element={<AssignmentDetailPage />} />
          <Route path="quizzes" element={<QuizzesPage />} />
          <Route path="quizzes/:id" element={<QuizDetailPage />} />
          <Route path="broadcast" element={<BroadcastPage />} />
          <Route path="honor" element={<HonorBoardPage />} />
          <Route path="reviews" element={<ReviewsAdminPage />} />
          <Route path="question-bank" element={<QuestionBankPage />} />
          <Route path="payments" element={<PaymentsPage />} />
          <Route path="attendance" element={<AttendanceReportPage />} />
          <Route path="reports" element={<ReportsPage />} />
        </Route>
      </Route>

      <Route element={<ProtectedRoute roles={["Student"]} />}>
        <Route path="/student" element={<StudentLayout />}>
          <Route path="chat" element={<UserChatPage />} />
          <Route index element={<StudentHome />} />
          <Route path="classes" element={<StudentClassesPage />} />
          <Route path="honor" element={<MyHonorPage />} />
          <Route path="review" element={<MyReviewPage />} />
          <Route path="check-in" element={<StudentCheckInPage />} />
          <Route path="profile" element={<ProfilePage />} />
          <Route path="password" element={<ChangePasswordPage />} />
          <Route path="notifications" element={<NotificationsPage />} />
          <Route path="quizzes" element={<StudentQuizzesPage />} />
          <Route path="quizzes/:id" element={<StudentQuizPage />} />
          <Route path="quizzes/:id/take" element={<TakeQuizPage />} />
          <Route path="quiz-attempts/:attemptId" element={<QuizResultPage />} />
          <Route path="payments" element={<StudentPaymentsPage />} />
          <Route path="assignments" element={<StudentAssignmentsPage />} />
          <Route path="assignments/:id" element={<StudentAssignmentPage />} />
          <Route path="courses/:id" element={<StudentCoursePage />} />
          <Route path="lessons/:id" element={<StudentLessonPage />} />
        </Route>
      </Route>
      <Route element={<ProtectedRoute roles={["Parent"]} />}>
        <Route path="/parent" element={<ParentLayout />}>
          <Route index element={<ParentHome />} />
          <Route path="children/:studentId" element={<ChildDetailPage />} />
          <Route path="review" element={<MyReviewPage />} />
          <Route path="chat" element={<UserChatPage />} />
          <Route path="profile" element={<ProfilePage />} />
          <Route path="password" element={<ChangePasswordPage />} />
          <Route path="notifications" element={<NotificationsPage />} />
        </Route>
      </Route>

      <Route path="/" element={<LandingPage />} />
      <Route element={<PublicLayout />}>
        <Route path="/honor" element={<PublicHonorPage />} />
        <Route path="/reviews" element={<PublicReviewsPage />} />
        <Route path="/courses/:id" element={<PublicCoursePage />} />
        <Route path="/learn/:lessonId" element={<PublicLessonPage />} />
      </Route>
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
    </Suspense>
    </ErrorBoundary>
  );
}
