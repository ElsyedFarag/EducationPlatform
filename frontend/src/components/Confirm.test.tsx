// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { ConfirmHost, confirmDialog } from "./Confirm";

afterEach(cleanup);

describe("confirmDialog", () => {
  it("resolves true when the user confirms", async () => {
    render(<ConfirmHost />);
    let result: Promise<boolean> = Promise.resolve(false);
    act(() => {
      result = confirmDialog("حذف العنصر؟");
    });
    expect(screen.getByText("حذف العنصر؟")).toBeTruthy();
    fireEvent.click(screen.getByText("نعم، تأكيد"));
    await expect(result).resolves.toBe(true);
  });

  it("resolves false when the user backs out", async () => {
    render(<ConfirmHost />);
    let result: Promise<boolean> = Promise.resolve(true);
    act(() => {
      result = confirmDialog({ message: "متأكد؟", cancelLabel: "تراجع" });
    });
    fireEvent.click(screen.getByText("تراجع"));
    await expect(result).resolves.toBe(false);
  });
});
