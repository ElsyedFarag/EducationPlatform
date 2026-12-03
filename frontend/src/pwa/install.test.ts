// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import { recentlyDismissed, rememberDismissal } from "./install";

beforeEach(() => localStorage.clear());

describe("install prompt dismissal", () => {
  it("asks when the person never dismissed it", () => expect(recentlyDismissed()).toBe(false));

  it("stays quiet for two weeks after 'not now'", () => {
    const now = Date.now();
    rememberDismissal(now);
    expect(recentlyDismissed(now + 13 * 24 * 3600 * 1000)).toBe(true);
    expect(recentlyDismissed(now + 15 * 24 * 3600 * 1000)).toBe(false);
  });
});
