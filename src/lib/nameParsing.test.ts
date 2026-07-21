import { describe, expect, it } from "vitest";
import { parseNameText, sanitizeName } from "./nameParsing";

describe("name parsing", () => {
  it("splits names connected by Chinese enumeration commas", () => {
    expect(parseNameText("张三、李四、王五")).toEqual(["张三", "李四", "王五"]);
  });

  it("splits names connected by any amount of whitespace", () => {
    expect(parseNameText("张三  李四\t王五　赵六")).toEqual(["张三", "李四", "王五", "赵六"]);
  });

  it("strips unsupported characters from imported names", () => {
    expect(parseNameText("张@三、#李四 王五!")).toEqual(["张三", "李四", "王五"]);
    expect(sanitizeName("·阿不都·热合曼!")).toBe("阿不都·热合曼");
  });
});
