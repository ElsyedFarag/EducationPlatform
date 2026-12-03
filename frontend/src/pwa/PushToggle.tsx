import { useEffect, useState } from "react";
import { Alert, Button } from "@/components/ui";
import { disablePush, enablePush, getPushState, pushSupported, type PushState } from "./push";
import { isStandalone } from "./install";

const isIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent);

/** Switch for phone/browser notifications. Hidden when the server has no push keys yet. */
export function PushToggle() {
  const [state, setState] = useState<PushState | "loading">("loading");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    void getPushState().then((s) => alive && setState(s));
    return () => {
      alive = false;
    };
  }, []);

  if (state === "loading" || state === "unavailable") return null;

  // iPhone only supports push for a site that was added to the home screen.
  if (state === "unsupported") {
    if (isIos() && !isStandalone())
      return <p className="rounded-lg bg-slate-50 p-3 text-sm leading-6 text-slate-600">لتصلك التنبيهات على الآيفون: أضف المنصة إلى الشاشة الرئيسية من Safari، ثم افتحها من هناك وفعّل التنبيهات.</p>;
    return null;
  }

  const toggle = async () => {
    setBusy(true);
    setError(null);
    try {
      if (state === "on") {
        await disablePush();
        setState("off");
      } else {
        setState(await enablePush());
      }
    } catch {
      setError("تعذر تغيير إعداد التنبيهات. حاول مرة أخرى.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-slate-800">تنبيهات على جوالك</p>
          <p className="text-xs text-slate-500">تصلك الواجبات والحصص والرسائل حتى لو كان الموقع مغلقاً.</p>
        </div>
        {state === "denied" ? (
          <span className="text-xs text-red-600">محظورة من إعدادات المتصفح</span>
        ) : (
          <Button type="button" variant={state === "on" ? "ghost" : "primary"} disabled={busy} onClick={() => void toggle()}>
            {busy ? "…" : state === "on" ? "إيقاف التنبيهات" : "تفعيل التنبيهات"}
          </Button>
        )}
      </div>
      {state === "denied" && <p className="text-xs leading-6 text-slate-500">لتفعيلها: اضغط أيقونة القفل بجوار عنوان الموقع، ثم اسمح بالإشعارات.</p>}
      {error && <Alert>{error}</Alert>}
    </div>
  );
}

export { pushSupported };
