import { expect, it } from "vitest";
import { desktop } from "./bridge";
it("v1.REQ-001-AC-002 浏览器不提供桌面操作", () =>
  expect(desktop()).toBeUndefined());
