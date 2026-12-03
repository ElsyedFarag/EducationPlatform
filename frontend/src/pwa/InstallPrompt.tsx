import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { APP_NAME } from "@/components/Brand";
import { isMobileScreen, recentlyDismissed, rememberDismissal, usePwaInstall } from "./install";

// Pages where a banner would get in the way of what the person is doing.
const QUIET_ROUTES = [/\/take$/, /\/check-in$/];

function ShareIcon() {
  return (
    <svg viewBox="0 0 24 24" className="inline h-5 w-5 align-text-bottom text-indigo-600" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M12 16V4" />
      <path d="m8 8 4-4 4 4" />
      <path d="M6 12v7a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1v-7" />
    </svg>
  );
}

/** A bottom sheet that offers to install the site as an app. Shown once in a while, never twice in the same visit. */
export function InstallPrompt() {
  const { canPrompt, needsManualSteps, isInstalled, install } = usePwaInstall();
  const { pathname } = useLocation();
  const [ready, setReady] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [busy, setBusy] = useState(false);

  // Let the person look at the page first: the offer appears after a few seconds, not on arrival.
  useEffect(() => {
    if (isInstalled || recentlyDismissed() || !isMobileScreen()) return;
    const t = window.setTimeout(() => setReady(true), 6000);
    return () => window.clearTimeout(t);
  }, [isInstalled]);

  const offer = canPrompt || needsManualSteps;
  if (!ready || hidden || isInstalled || !offer || QUIET_ROUTES.some((r) => r.test(pathname))) return null;

  const later = () => {
    rememberDismissal();
    setHidden(true);
  };

  const accept = async () => {
    setBusy(true);
    try {
      const ok = await install();
      if (!ok) rememberDismissal(); // they closed the browser's dialog: don't ask again right away
      setHidden(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-label={`تثبيت ${APP_NAME} على الجوال`}
      className="install-sheet fixed inset-x-0 bottom-0 z-30 mx-auto w-full max-w-md px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
    >
      <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-4 shadow-[0_-8px_32px_rgb(15_23_42/0.18)]">
        <div aria-hidden className="absolute inset-x-0 top-0 h-1 bg-gradient-to-l from-indigo-500 via-indigo-600 to-pencil" />
        <button
          type="button"
          onClick={later}
          aria-label="إغلاق"
          className="absolute end-2 top-3 flex h-8 w-8 items-center justify-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-700"
        >
          ✕
        </button>

        <div className="flex items-center gap-3 pe-8">
          <img src="/icon-192.png" alt="" width={52} height={52} className="h-[52px] w-[52px] shrink-0 rounded-xl shadow-sm ring-1 ring-slate-200" />
          <div className="min-w-0">
            <h2 className="text-base font-bold text-slate-900">ثبّت {APP_NAME} على جوالك</h2>
            <p className="text-sm text-slate-500">تفتحه من الشاشة الرئيسية مثل أي تطبيق.</p>
          </div>
        </div>

        {needsManualSteps ? (
          <>
            <ol className="mt-3 space-y-2 rounded-xl bg-slate-50 p-3 text-sm leading-6 text-slate-700">
              <li>
                <b>1.</b> اضغط زر المشاركة <ShareIcon /> أسفل شاشة Safari.
              </li>
              <li>
                <b>2.</b> اختر «إضافة إلى الشاشة الرئيسية».
              </li>
              <li>
                <b>3.</b> اضغط «إضافة» في أعلى الشاشة.
              </li>
            </ol>
            <button
              type="button"
              onClick={later}
              className="mt-3 w-full rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700"
            >
              فهمت
            </button>
          </>
        ) : (
          <>
            <ul className="mt-3 grid gap-1.5 text-sm text-slate-600">
              <li>✓ شاشة كاملة بلا شريط المتصفح</li>
              <li>✓ أسرع في الفتح من الرابط</li>
              <li>✓ لا يأخذ مساحة تُذكر من جوالك</li>
            </ul>
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={() => void accept()}
                disabled={busy}
                className="flex-1 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 active:scale-[0.98] disabled:opacity-60"
              >
                تثبيت التطبيق
              </button>
              <button
                type="button"
                onClick={later}
                className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50"
              >
                ليس الآن
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
