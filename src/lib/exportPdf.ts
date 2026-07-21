import html2canvas from "html2canvas";
import { PDFDocument } from "pdf-lib";
import type { LayoutResult } from "../types";
import { buildDatedFileName } from "./downloadFileName";

const PRINT_CAPTURE_SCALE = 4;
const PRINT_BLACK = "#000000";
const PRINT_WHITE = "#ffffff";
const RED_PAPER_BLACK_THRESHOLD = 245;

export async function exportImagePdfFromPages(layout: LayoutResult, pageNodes: HTMLElement[]) {
  if (pageNodes.length === 0) {
    throw new Error("没有可导出的页面。");
  }

  const pdf = await PDFDocument.create();

  for (let index = 0; index < pageNodes.length; index += 1) {
    const node = pageNodes[index];
    const canvas = await capturePage(node);
    const image = await pdf.embedPng(await canvasToPngBytes(canvas));
    const page = pdf.addPage([mmToPt(layout.pageWidth), mmToPt(layout.pageHeight)]);

    page.drawImage(image, {
      x: 0,
      y: 0,
      width: mmToPt(layout.pageWidth),
      height: mmToPt(layout.pageHeight)
    });
  }

  const bytes = await pdf.save();
  const arrayBuffer = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(arrayBuffer).set(bytes);
  const blob = new Blob([arrayBuffer], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = buildDatedFileName("pdf");
  anchor.click();
  URL.revokeObjectURL(url);
}

async function capturePage(node: HTMLElement) {
  const host = document.createElement("div");
  host.style.position = "fixed";
  host.style.left = "-10000px";
  host.style.top = "0";
  host.style.zIndex = "-1";
  host.style.pointerEvents = "none";
  host.style.background = PRINT_WHITE;

  const clone = node.cloneNode(true) as HTMLElement;
  prepareCloneForRedPaperPrint(clone);

  host.appendChild(clone);
  document.body.appendChild(host);

  try {
    const canvas = await html2canvas(clone, {
      backgroundColor: PRINT_WHITE,
      scale: Math.max(PRINT_CAPTURE_SCALE, window.devicePixelRatio || 1),
      useCORS: true
    });

    return enhanceCanvasForRedPaperPrint(canvas);
  } finally {
    host.remove();
  }
}

function prepareCloneForRedPaperPrint(clone: HTMLElement) {
  const elements = [clone, ...Array.from(clone.querySelectorAll<HTMLElement>("*"))];

  clone.style.display = "block";
  clone.style.position = "relative";
  clone.style.transform = "none";
  clone.style.background = PRINT_WHITE;
  clone.style.backgroundColor = PRINT_WHITE;
  clone.style.border = "0";
  clone.style.boxShadow = "none";
  clone.style.outline = "0";

  clone.querySelectorAll(".selected").forEach((element) => element.classList.remove("selected"));

  for (const element of elements) {
    element.style.backgroundColor = "transparent";
    element.style.backgroundImage = "none";
    element.style.boxShadow = "none";
    element.style.outline = "0";
    element.style.textShadow = "none";
    element.style.filter = "none";
  }

  clone.style.backgroundColor = PRINT_WHITE;

  clone.querySelectorAll<HTMLElement>(".page-frame").forEach((element) => {
    element.style.background = PRINT_WHITE;
    element.style.backgroundColor = PRINT_WHITE;
    element.style.border = "0";
    element.style.boxShadow = "none";
    element.style.outline = "0";
  });

  clone.querySelectorAll<HTMLElement>(".placard-block").forEach((element) => {
    element.style.background = "transparent";
    element.style.backgroundColor = "transparent";
    element.style.border = "0";
    element.style.boxShadow = "none";
    element.style.outline = "0";
  });

  clone.querySelectorAll<HTMLElement>(".name-slot, .name-track, .name-character").forEach((element) => {
    element.style.color = PRINT_BLACK;
    element.style.textShadow = "none";
  });

  clone.querySelectorAll<HTMLElement>(".cut-outline").forEach((element) => {
    element.style.borderColor = PRINT_BLACK;
  });

  clone.querySelectorAll<HTMLElement>(".fold-line").forEach((element) => {
    element.style.borderTopColor = PRINT_BLACK;
  });
}

function enhanceCanvasForRedPaperPrint(canvas: HTMLCanvasElement) {
  const context = canvas.getContext("2d", { willReadFrequently: true });

  if (!context) {
    return canvas;
  }

  const imageData = context.getImageData(0, 0, canvas.width, canvas.height);
  applyRedPaperPrintEnhancement(imageData.data);
  context.putImageData(imageData, 0, 0);
  return canvas;
}

export function applyRedPaperPrintEnhancement(data: Uint8ClampedArray) {
  for (let index = 0; index < data.length; index += 4) {
    const [red, green, blue, alpha] = normalizeRedPaperPrintPixel(
      data[index],
      data[index + 1],
      data[index + 2],
      data[index + 3]
    );

    data[index] = red;
    data[index + 1] = green;
    data[index + 2] = blue;
    data[index + 3] = alpha;
  }

  return data;
}

export function normalizeRedPaperPrintPixel(red: number, green: number, blue: number, alpha: number) {
  if (alpha < 128) {
    return [255, 255, 255, 255] as const;
  }

  const luminance = 0.2126 * red + 0.7152 * green + 0.0722 * blue;
  const printBlack = luminance < RED_PAPER_BLACK_THRESHOLD;

  return printBlack ? ([0, 0, 0, 255] as const) : ([255, 255, 255, 255] as const);
}

async function canvasToPngBytes(canvas: HTMLCanvasElement) {
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((result) => {
      if (result) {
        resolve(result);
      } else {
        reject(new Error("页面截图转换失败。"));
      }
    }, "image/png");
  });

  return blob.arrayBuffer();
}

function mmToPt(value: number) {
  return (value * 72) / 25.4;
}
