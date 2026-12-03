import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { MyAvatar, useMyProfile } from "@/features/profile/MyAvatar";
import { usePwaInstall } from "@/pwa/install";

/// Avatar button with the account actions, so headers stay short on phones.
export function AccountMenu({ email, profileTo, passwordTo, extraLinks = [], onLogout }: { email?: string; profileTo: string; passwordTo: string; extraLinks?: { to: string; label: string }[]; onLogout: () => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const { data: me } = useMyProfile();
  const pwa = usePwaInstall();

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="حسابي"
        className="rounded-full ring-2 ring-transparent transition hover:ring-indigo-200"
      >
        <MyAvatar size={36} />
      </button>
      {open && (
        <div role="menu" className="pop-in absolute end-0 top-11 z-30 w-56 overflow-hidden rounded-xl border border-slate-200 bg-white py-1 shadow-[0_12px_32px_rgb(15_23_42/0.15)]">
          <div className="border-b border-slate-100 px-4 py-2">
            {me?.fullName && <p className="truncate text-sm font-semibold text-slate-800">{me.fullName}</p>}
            {email && (
              <p dir="ltr" className="truncate text-start text-xs text-slate-500">
                {email}
              </p>
            )}
          </div>
          <Link role="menuitem" to={profileTo} onClick={() => setOpen(false)} className="block px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
            ملفي الشخصي
          </Link>
          {extraLinks.map((l) => (
            <Link key={l.to} role="menuitem" to={l.to} onClick={() => setOpen(false)} className="block px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
              {l.label}
            </Link>
          ))}
          <Link role="menuitem" to={passwordTo} onClick={() => setOpen(false)} className="block px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
            تغيير كلمة المرور
          </Link>
          {!pwa.isInstalled && (pwa.canPrompt || pwa.needsManualSteps) && (
            <button
              role="menuitem"
              type="button"
              onClick={() => {
                setOpen(false);
                if (pwa.canPrompt) void pwa.install();
                else window.alert("في Safari اضغط زر المشاركة ثم اختر «إضافة إلى الشاشة الرئيسية».");
              }}
              className="block w-full px-4 py-2 text-start text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              تثبيت التطبيق على الجوال
            </button>
          )}
          <button
            role="menuitem"
            type="button"
            onClick={onLogout}
            className="block w-full px-4 py-2 text-start text-sm font-medium text-red-700 hover:bg-red-50"
          >
            تسجيل الخروج
          </button>
        </div>
      )}
    </div>
  );
}
