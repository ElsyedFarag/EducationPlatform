import { describe, expect, it } from "vitest";
import { passwordIssue } from "./password";

describe("passwordIssue", () => {
  it("accepts a password that meets every rule", () => expect(passwordIssue("Abcdef1@")).toBeNull());

  it.each([
    ["Ab1@", "too short"],
    ["abcdefg1@", "no capital letter"],
    ["ABCDEFG1@", "no small letter"],
    ["Abcdefgh@", "no digit"],
    ["Abcdefg12", "no symbol"],
  ])("rejects %s (%s)", (pw) => expect(passwordIssue(pw)).not.toBeNull());
});
