import { Component, type ErrorInfo, type ReactNode } from "react";

type State = { failed: boolean };

/** Last line of defence: a crash in one screen shows a way out instead of a blank page. */
export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { failed: false };

  static getDerivedStateFromError(): State {
    return { failed: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("UI crash", error, info.componentStack);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 p-6 text-center">
        <h1 className="text-2xl font-bold">حدث خطأ غير متوقع</h1>
        <p className="max-w-sm text-slate-600">لم تُفقد بياناتك. أعد تحميل الصفحة، وإن تكرر الخطأ فأخبر المدرس.</p>
        <button
          type="button"
          onClick={() => location.reload()}
          className="rounded-lg bg-indigo-600 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
        >
          إعادة تحميل الصفحة
        </button>
      </div>
    );
  }
}
