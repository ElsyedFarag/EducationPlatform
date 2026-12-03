// Mirrors the server's Identity rules (8+ chars, upper, lower, digit, symbol).
export function passwordIssue(pw: string): string | null {
  if (pw.length < 8) return "كلمة المرور 8 أحرف على الأقل";
  if (!/[A-Z]/.test(pw)) return "يجب أن تحتوي على حرف إنجليزي كبير";
  if (!/[a-z]/.test(pw)) return "يجب أن تحتوي على حرف إنجليزي صغير";
  if (!/\d/.test(pw)) return "يجب أن تحتوي على رقم";
  if (!/[^A-Za-z0-9]/.test(pw)) return "يجب أن تحتوي على رمز مثل @ أو #";
  return null;
}

export const PHONE_REGEX = /^[0-9+\s-]{7,20}$/;
export const EMAIL_REGEX = /^\S+@\S+\.\S+$/;
