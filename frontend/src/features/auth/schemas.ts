import { z } from "zod";

export const loginSchema = z.object({
  email: z.string().min(1, "أدخل البريد الإلكتروني").email("البريد الإلكتروني غير صحيح"),
  password: z.string().min(1, "أدخل كلمة المرور"),
});
export type LoginForm = z.infer<typeof loginSchema>;

// Mirrors the server's Identity rules (8+ chars, upper, lower, digit, symbol).
export const registerSchema = z
  .object({
    fullName: z.string().trim().min(3, "الاسم يجب ألا يقل عن 3 أحرف").max(200),
    email: z.string().min(1, "أدخل البريد الإلكتروني").email("البريد الإلكتروني غير صحيح"),
    phoneNumber: z
      .string()
      .regex(/^[0-9+\s-]{7,20}$/, "رقم الجوال غير صحيح")
      .or(z.literal("")),
    password: z
      .string()
      .min(8, "كلمة المرور 8 أحرف على الأقل")
      .regex(/[A-Z]/, "يجب أن تحتوي على حرف إنجليزي كبير")
      .regex(/[a-z]/, "يجب أن تحتوي على حرف إنجليزي صغير")
      .regex(/\d/, "يجب أن تحتوي على رقم")
      .regex(/[^A-Za-z0-9]/, "يجب أن تحتوي على رمز مثل @ أو #"),
    gradeId: z.string().optional(),
    academicYearId: z.string().optional(),
    confirmPassword: z.string(),
  })
  .refine((v) => v.password === v.confirmPassword, {
    path: ["confirmPassword"],
    message: "كلمتا المرور غير متطابقتين",
  });
export type RegisterForm = z.infer<typeof registerSchema>;
