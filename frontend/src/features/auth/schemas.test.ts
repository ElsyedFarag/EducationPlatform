import { describe, expect, it } from "vitest";
import { loginSchema, registerSchema } from "./schemas";

const valid = {
  fullName: "سارة أحمد",
  email: "sara@example.com",
  phoneNumber: "",
  password: "Abcdef1@",
  confirmPassword: "Abcdef1@",
};

describe("loginSchema", () => {
  it("requires a valid email and a password", () => {
    expect(loginSchema.safeParse({ email: "", password: "x" }).success).toBe(false);
    expect(loginSchema.safeParse({ email: "a@b.co", password: "" }).success).toBe(false);
    expect(loginSchema.safeParse({ email: "a@b.co", password: "x" }).success).toBe(true);
  });
});

describe("registerSchema", () => {
  it("accepts a complete valid form", () => expect(registerSchema.safeParse(valid).success).toBe(true));

  it("rejects mismatching passwords on the confirm field", () => {
    const r = registerSchema.safeParse({ ...valid, confirmPassword: "Different1@" });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0].path).toEqual(["confirmPassword"]);
  });

  it("rejects a weak password and a bad phone number", () => {
    expect(registerSchema.safeParse({ ...valid, password: "abc", confirmPassword: "abc" }).success).toBe(false);
    expect(registerSchema.safeParse({ ...valid, phoneNumber: "12ab" }).success).toBe(false);
  });
});
