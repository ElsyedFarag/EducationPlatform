// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Pagination } from "./Pagination";

afterEach(cleanup);

describe("Pagination", () => {
  it("renders nothing when everything fits on one page", () => {
    const { container } = render(<Pagination page={1} total={20} onPage={() => {}} />);
    expect(container.firstChild).toBeNull();
  });

  it("moves to the next and previous page", () => {
    const onPage = vi.fn();
    render(<Pagination page={2} total={65} onPage={onPage} />);
    fireEvent.click(screen.getByText("التالي"));
    fireEvent.click(screen.getByText("السابق"));
    expect(onPage).toHaveBeenNthCalledWith(1, 3);
    expect(onPage).toHaveBeenNthCalledWith(2, 1);
  });

  it("disables the buttons at the ends", () => {
    render(<Pagination page={1} total={65} onPage={() => {}} />);
    expect((screen.getByText("السابق") as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByText("التالي") as HTMLButtonElement).disabled).toBe(false);
  });
});
