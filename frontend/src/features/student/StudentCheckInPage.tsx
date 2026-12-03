import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Alert, Button } from "@/components/ui";
import { ATTENDANCE_LABEL } from "@/features/liveclasses/labels";
import { errorMessage } from "@/utils/errors";
import { checkInToClass } from "./api";

/// Opened from the teacher's QR code. Needs an explicit tap so merely opening a link never records attendance.
export function StudentCheckInPage() {
  const [params] = useSearchParams();
  const classId = params.get("c") ?? "";
  const code = params.get("k") ?? "";
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const valid = /^[0-9a-f-]{36}$/i.test(classId) && /^\d{6}$/.test(code);

  const confirm = async () => {
    setBusy(true);
    setError(null);
    try {
      const r = await checkInToClass(classId, code);
      setResult(ATTENDANCE_LABEL[r.status].text);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="card mx-auto max-w-md space-y-4 p-6 text-center">
      <h2 className="text-xl font-bold">تسجيل الحضور</h2>
      {!valid ? (
        <Alert>الرابط غير صحيح. امسح الرمز من جديد أو اكتب الرمز في صفحة حصصي.</Alert>
      ) : result ? (
        <Alert tone="success">تم تسجيل حضورك ({result}).</Alert>
      ) : (
        <>
          <p className="text-slate-600">اضغط للتأكيد أنك حاضر في هذه الحصة.</p>
          <Button disabled={busy} onClick={() => void confirm()}>
            {busy ? "جارٍ التسجيل..." : "تأكيد حضوري"}
          </Button>
          {error && <Alert tone="warning">{error}</Alert>}
        </>
      )}
      <Link to="/student/classes" className="block text-sm text-indigo-600 hover:underline">
        حصصي
      </Link>
    </div>
  );
}
