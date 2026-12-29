// jsdom 不提供布局观测，原版 Radix 控件挂载时需要此接口。
import { vi } from "vitest";
vi.stubGlobal(
  "ResizeObserver",
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
);
