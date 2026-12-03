import { useState } from "react";
import { usePwaInstall } from "./install";

/** Small "install the app" link for places where a banner would be too much (sign-in page, student header). */
export function InstallButton({ className = "" }: { className?: string }) {
  const { canPrompt, needsManualSteps, isInstalled, install } = usePwaInstall();
  const [help, setHelp] = useState(false);

  if (isInstalled || (!canPrompt && !needsManualSteps)) return null; // desktop browsers without install support: show nothing

  return (
    <div className={className}>
      <button
        type="button"
        onClick={() => (canPrompt ? void install() : setHelp((h) => !h))}
        className="text-sm font-semibold text-indigo-700 hover:underline"
      >
        تثبيت التطبيق على الجوال
      </button>
      {help && (
        <p className="mt-2 rounded-lg bg-slate-50 p-3 text-xs leading-6 text-slate-600">
          في Safari اضغط زر المشاركة ثم اختر «إضافة إلى الشاشة الرئيسية» ثم «إضافة».
        </p>
      )}
    </div>
  );
}
