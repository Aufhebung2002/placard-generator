import { describe, expect, it } from "vitest";
import { buildDatedFileName, formatLocalDateStamp } from "./downloadFileName";

describe("download file names", () => {
  it("formats a local date stamp with zero padding", () => {
    expect(formatLocalDateStamp(new Date(2026, 0, 5))).toBe("2026-01-05");
  });

  it("builds dated placard export file names", () => {
    expect(buildDatedFileName("pdf", new Date(2026, 5, 24))).toBe("座签-2026-06-24.pdf");
  });
});
