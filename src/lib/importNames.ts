import { readSheet } from "read-excel-file/browser";
import type { NameItem } from "../types";
import { createNameItems } from "./nameParsing";

const likelyNameHeaderLabels = new Set([
  "姓名",
  "名字",
  "名称",
  "名单",
  "人员姓名",
  "参会姓名",
  "与会姓名",
  "出席姓名",
  "name",
  "names",
  "fullname"
]);

export async function parseNameFile(file: File): Promise<NameItem[]> {
  const extension = file.name.split(".").pop()?.toLowerCase();

  if (extension === "xlsx") {
    const rows = await readSheet(file);
    const rawText = dropLikelyNameHeader(readFirstPopulatedCells(rows)).join("\n");

    return createNameItems(rawText, file.name);
  }

  const text = await file.text();
  const rawText = extension === "csv" ? parseCsvFirstColumn(text).join("\n") : text;

  return createNameItems(rawText, file.name);
}

export function readFirstPopulatedCells(rows: readonly (readonly unknown[])[]): string[] {
  return rows
    .map((row) => row.find((cell) => cell !== null && cell !== undefined && String(cell).trim()))
    .filter((cell) => cell !== null && cell !== undefined)
    .map(String);
}

export function parseCsvFirstColumn(text: string): string[] {
  const values = text.split(/\r?\n/).map((line) => {
    const cells = splitCsvLine(line);
    return cells.find((cell) => cell.trim().length > 0) ?? "";
  });

  return dropLikelyNameHeader(values);
}

export function splitCsvLine(line: string): string[] {
  const cells: string[] = [];
  let current = "";
  let quoted = false;

  for (let index = 0; index < line.length; index += 1) {
    const char = line[index];
    const next = line[index + 1];

    if (char === '"' && quoted && next === '"') {
      current += '"';
      index += 1;
    } else if (char === '"') {
      quoted = !quoted;
    } else if (char === "," && !quoted) {
      cells.push(current);
      current = "";
    } else {
      current += char;
    }
  }

  cells.push(current);
  return cells;
}

export function dropLikelyNameHeader(values: readonly string[]): string[] {
  const firstPopulatedIndex = values.findIndex((value) => value.trim().length > 0);

  if (firstPopulatedIndex < 0 || !isLikelyNameHeader(values[firstPopulatedIndex])) {
    return [...values];
  }

  const hasFollowingName = values
    .slice(firstPopulatedIndex + 1)
    .some((value) => value.trim().length > 0);

  if (!hasFollowingName) {
    return [...values];
  }

  return values.filter((_, index) => index !== firstPopulatedIndex);
}

function isLikelyNameHeader(value: string): boolean {
  const normalized = value.normalize("NFKC").replace(/[\uFEFF\s:：]/g, "").toLowerCase();

  return likelyNameHeaderLabels.has(normalized);
}