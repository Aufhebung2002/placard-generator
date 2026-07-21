export type ExportFileExtension = "pdf";

export function formatLocalDateStamp(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

export function buildDatedFileName(extension: ExportFileExtension, date = new Date()): string {
  return `座签-${formatLocalDateStamp(date)}.${extension}`;
}
