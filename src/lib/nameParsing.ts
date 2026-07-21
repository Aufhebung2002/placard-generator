import type { NameItem } from "../types";

const nameSeparators = /[\r\n、，,;；|/\\]+|\s+/gu;
const unsupportedNameCharacters = /[^\p{L}\p{M}·•・.-]/gu;
const edgeJoiners = /^[·•・.-]+|[·•・.-]+$/g;

export function parseNameText(rawText: string): string[] {
  return rawText
    .normalize("NFKC")
    .split(nameSeparators)
    .map(sanitizeName)
    .filter(Boolean);
}

export function sanitizeName(value: string): string {
  return value
    .normalize("NFKC")
    .replace(/[\u200B-\u200D\uFEFF]/g, "")
    .replace(unsupportedNameCharacters, "")
    .replace(edgeJoiners, "")
    .trim();
}

export function createNameItems(rawText: string, idPrefix = "name"): NameItem[] {
  const timestamp = Date.now();

  return parseNameText(rawText).map((name, index) => ({
    id: `${idPrefix}-${timestamp}-${index}-${name}`,
    name
  }));
}

export function namesToRawText(names: NameItem[]): string {
  return names
    .map((item) => sanitizeName(item.name))
    .filter(Boolean)
    .join("\n");
}
