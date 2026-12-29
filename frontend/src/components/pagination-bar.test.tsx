// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { I18nProvider } from "../i18n/runtime";
import { PaginationBar } from "./pagination-bar";

const memoryStorage = {
  async read() {
    return "en";
  },
  async write() {},
};

afterEach(() => cleanup());

function renderBar(props: Parameters<typeof PaginationBar>[0]) {
  return render(
    <I18nProvider storage={memoryStorage}>
      <PaginationBar {...props} />
    </I18nProvider>,
  );
}

describe("PaginationBar 公共分页组件", () => {
  it("仅有一页且无下一页时不渲染分页导航", () => {
    const { container } = renderBar({
      page: 1,
      totalPages: 1,
      onPageChange: vi.fn(),
    });
    expect(container.querySelector("nav")).toBeNull();
  });

  it("首页禁用上一页，末页禁用下一页，并能触发页码切换", () => {
    const onPageChange = vi.fn();
    const { rerender } = renderBar({
      page: 1,
      totalPages: 3,
      onPageChange,
    });
    expect(screen.getByRole("button", { name: "Previous" }).hasAttribute("disabled")).toBe(true);
    expect(screen.getByRole("button", { name: "Next" }).hasAttribute("disabled")).toBe(false);
    expect(screen.getByRole("button", { name: "Page 1" }).getAttribute("aria-current")).toBe("page");

    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(onPageChange).toHaveBeenCalledWith(2);

    fireEvent.click(screen.getByRole("button", { name: "Page 3" }));
    expect(onPageChange).toHaveBeenCalledWith(3);

    rerender(
      <I18nProvider storage={memoryStorage}>
        <PaginationBar page={3} totalPages={3} onPageChange={onPageChange} />
      </I18nProvider>,
    );
    expect(screen.getByRole("button", { name: "Previous" }).hasAttribute("disabled")).toBe(false);
    expect(screen.getByRole("button", { name: "Next" }).hasAttribute("disabled")).toBe(true);
  });
});
