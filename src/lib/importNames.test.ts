import { describe, expect, it } from "vitest";
import { dropLikelyNameHeader, parseCsvFirstColumn, readFirstPopulatedCells, splitCsvLine } from "./importNames";

describe("imported name parsing", () => {
  it("reads quoted CSV cells without splitting embedded commas", () => {
    expect(splitCsvLine('"张,三",办公室')).toEqual(["张,三", "办公室"]);
    expect(splitCsvLine('"李""四",办公室')).toEqual(['李"四', "办公室"]);
  });

  it("skips common name headers in CSV first-column import", () => {
    const csv = "姓名,单位\n张三,办公室\n李四,办公室";

    expect(parseCsvFirstColumn(csv)).toEqual(["张三", "李四"]);
  });

  it("keeps the first value when it is not a known name header", () => {
    const csv = "张三,办公室\n李四,办公室";

    expect(parseCsvFirstColumn(csv)).toEqual(["张三", "李四"]);
  });

  it("does not drop a header-looking single value without following names", () => {
    expect(dropLikelyNameHeader(["姓名"])).toEqual(["姓名"]);
  });

  it("supports XLSX-style first populated cell extraction before header filtering", () => {
    const values = readFirstPopulatedCells([
      [null, "姓名"],
      [null, "张三"],
      ["李四", "办公室"]
    ]);

    expect(dropLikelyNameHeader(values)).toEqual(["张三", "李四"]);
  });
});
