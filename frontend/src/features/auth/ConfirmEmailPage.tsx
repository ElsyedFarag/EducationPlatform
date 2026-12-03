import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Alert } from "@/components/ui";
import { api } from "@/services/http";
import { errorMessage } from "@/utils/errors";

export function ConfirmEmailPage() {
  const [params] = useSearchParams();
  const email = params.get("email") ?? "";
  const token = params.get("token") ?? "";
  const [state, setState] = useState<"working" | "ok" | "error">(email && token ? "working" : "error");
  const [message, setMessage] = useState(email && token ? "" : "رابط التأكيد ناقص. افتحه من رسالة البريد كاملاً.");
  const started = useRef(false); // StrictMode runs effects twice; the token is single-use

  useEffect(() => {
    if (!email || !token || started.current) return;
    started.current = true;
    api("/api/auth/confirm-email", { method: "POST", auth: false, body: { email, token } })
      .then(() => setState("ok"))
      .catch((e) => {
        setMessage(errorMessage(e));
        setState("error");
      });
  }, [email, token]);

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-bold">تأكيد البريد الإلكتروني</h2>
      {state === "working" && <p className="text-sm text-slate-600">جارٍ التأكيد...</p>}
      {state === "ok" && <Alert tone="success">تم تأكيد بريدك. يمكنك الآن تسجيل الدخول.</Alert>}
      {state === "error" && <Alert>{message}</Alert>}
      <Link to="/login" className="block text-center font-semibold text-indigo-700 hover:underline">
        {state === "error" ? "العودة لتسجيل الدخول وطلب رابط جديد" : "تسجيل الدخول"}
      </Link>
    </div>
  );
}
