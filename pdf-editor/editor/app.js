/* global pdfjsLib, PDFLib */
if (typeof pdfjsLib === "undefined" || typeof PDFLib === "undefined") {
  throw new Error("PDF libraries failed to load — reload the extension at chrome://extensions");
}
pdfjsLib.GlobalWorkerOptions.workerSrc = chrome.runtime.getURL("lib/pdf.worker.min.js");

const pdfCanvas = document.getElementById("pdf-canvas");
const drawCanvas = document.getElementById("draw-canvas");
const pdfCtx = pdfCanvas.getContext("2d");
const drawCtx = drawCanvas.getContext("2d");
const fileInput = document.getElementById("file-input");
const imageInput = document.getElementById("image-input");
const textInput = document.getElementById("text-input");

const CURSIVE_FONT_FAMILY = '"Dancing Script", cursive';
const imageCache = new Map();

let pdfDoc = null;
let pdfBytes = null;
let pageNum = 1;
let scale = 1.2;
let tool = "select";
let drawing = false;
let startX = 0;
let startY = 0;
let penPoints = [];
let textItemsByPage = {};
const annotationsByPage = {};
let nextGroupId = 1;
let sourceFileName = "document.pdf";
let selectedIndex = -1;
let selectDrag = null;
const undoStack = [];
const redoStack = [];
let sessionSaveTimer = null;
let pendingImage = null;
let erasing = false;
let eraserCommitted = false;

function $(id) {
  return document.getElementById(id);
}

function pageAnns() {
  if (!annotationsByPage[pageNum]) annotationsByPage[pageNum] = [];
  return annotationsByPage[pageNum];
}

function newGroupId() {
  return `g${nextGroupId++}`;
}

function getFontSize() {
  return Number($("font-size").value);
}

function getSigWidth() {
  return Number($("sig-size").value);
}

function annFontSize(ann) {
  if (ann.fontSize) return ann.fontSize;
  if (ann.size) return ann.size * 6 + 12;
  return 16;
}

function measureTextWidth(text, fontSize, fontFamily = "system-ui, sans-serif") {
  drawCtx.save();
  drawCtx.font = `${fontSize}px ${fontFamily}`;
  const width = drawCtx.measureText(text).width;
  drawCtx.restore();
  return width;
}

function cursiveFont(size) {
  return `700 ${size}px ${CURSIVE_FONT_FAMILY}`;
}

function setTool(next) {
  tool = next;
  document.querySelectorAll(".tool").forEach((b) => {
    b.classList.toggle("active", b.dataset.tool === next);
  });
  const cursors = {
    select: "default",
    text: "text",
    "edit-text": "pointer",
    sign: "text",
    check: "copy",
    cross: "copy",
    date: "copy",
    image: pendingImage ? "copy" : "crosshair",
    eraser: "cell",
    line: "crosshair",
  };
  drawCanvas.style.cursor = cursors[next] || "crosshair";
  drawCanvas.classList.toggle("select-mode", next === "select");

  const usesMatchColor = next === "whiteout" || next === "edit-text";
  $("color-label").textContent = usesMatchColor ? "Match" : "Color";
  $("color-wrap").classList.toggle("match-mode", usesMatchColor);

  $("text-size-wrap").hidden = next !== "text" && next !== "edit-text" && next !== "check" && next !== "cross" && next !== "date";
  $("pen-size-wrap").hidden = next !== "pen" && next !== "line";
  $("sig-size-wrap").hidden = next !== "sign";

  if (next === "image" && !pendingImage) {
    imageInput.click();
  }

  if (next === "text" && $("color").value.toLowerCase() === "#ffffff") {
    $("color").value = "#111827";
  }
  if ((next === "whiteout" || next === "edit-text") && $("color").value.toLowerCase() === "#111827") {
    $("color").value = "#ffffff";
  }
}

function updateUI() {
  const hasDoc = !!pdfDoc;
  $("btn-save").disabled = !hasDoc;
  $("btn-export").disabled = !hasDoc;
  $("btn-prev").disabled = !hasDoc || pageNum <= 1;
  $("btn-next").disabled = !hasDoc || pageNum >= (pdfDoc?.numPages || 0);
  $("page-info").textContent = hasDoc
    ? `Page ${pageNum} / ${pdfDoc.numPages}`
    : "No document";
  $("zoom-info").textContent = `${Math.round(scale * 100)}%`;
  $("btn-undo").disabled = !hasDoc || undoStack.length === 0;
  $("btn-redo").disabled = !hasDoc || redoStack.length === 0;
  $("btn-delete").disabled = !hasDoc || selectedIndex < 0;
  $("btn-print").disabled = !hasDoc;
  $("btn-rotate-left").disabled = !hasDoc;
  $("btn-rotate-right").disabled = !hasDoc;
  $("btn-add-page").disabled = !hasDoc;
  $("btn-del-page").disabled = !hasDoc || (pdfDoc?.numPages || 0) <= 1;
  $("empty").hidden = hasDoc;
  $("viewer").hidden = !hasDoc;
  $("font-size-label").textContent = `${getFontSize()}px`;
  $("sig-size-label").textContent = `${getSigWidth()}px`;
}

function showMessage(text, type = "error") {
  const el = $("load-error");
  el.textContent = text;
  el.classList.toggle("info", type === "info");
  el.hidden = false;
  if (type === "info") {
    clearTimeout(showMessage._timer);
    showMessage._timer = setTimeout(() => {
      el.hidden = true;
    }, 4000);
  }
}

function hideMessage() {
  $("load-error").hidden = true;
}

function hasAnyAnnotations() {
  return Object.values(annotationsByPage).some((anns) => anns.length > 0);
}

function hexToRgb(hex) {
  if (!hex || !/^#[0-9a-fA-F]{6}$/.test(hex)) {
    return PDFLib.rgb(0, 0, 0);
  }
  return PDFLib.rgb(
    parseInt(hex.slice(1, 3), 16) / 255,
    parseInt(hex.slice(3, 5), 16) / 255,
    parseInt(hex.slice(5, 7), 16) / 255
  );
}

function dataUrlToBytes(dataUrl) {
  const base64 = dataUrl.split(",")[1];
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function loadImage(dataUrl) {
  const cached = imageCache.get(dataUrl);
  if (cached instanceof HTMLImageElement) {
    return Promise.resolve(cached);
  }
  if (cached) return cached;

  const promise = new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      imageCache.set(dataUrl, img);
      resolve(img);
    };
    img.onerror = reject;
    img.src = dataUrl;
  });
  imageCache.set(dataUrl, promise);
  return promise;
}

function whiteoutForText(str, x, baseline, fontSize, color, groupId) {
  const w = measureTextWidth(str, fontSize) + 4;
  const h = fontSize * 1.05;
  return {
    type: "whiteout",
    x: x - 2,
    y: baseline - fontSize * 0.82,
    w,
    h,
    color,
    groupId,
  };
}

function textBounds(str, x, baseline, fontSize) {
  const w = measureTextWidth(str, fontSize);
  const h = fontSize * 1.05;
  return {
    x,
    y: baseline - fontSize * 0.82,
    w,
    h,
    baseline,
    fontSize,
    str,
  };
}

function textAnnBounds(ann) {
  const fontSize = annFontSize(ann);
  return textBounds(ann.text, ann.x, ann.y, fontSize);
}

function rectsOverlap(a, b, margin = 2) {
  return !(
    a.x + a.w + margin < b.x ||
    b.x + b.w + margin < a.x ||
    a.y + a.h + margin < b.y ||
    b.y + b.h + margin < a.y
  );
}

async function buildTextItems(pageNumber) {
  if (!pdfDoc) return [];
  const page = await pdfDoc.getPage(pageNumber);
  const viewport = page.getViewport({ scale });
  const textContent = await page.getTextContent();
  const items = [];

  for (const item of textContent.items) {
    if (!item.str || !item.str.trim()) continue;
    const tx = pdfjsLib.Util.transform(viewport.transform, item.transform);
    const fontHeight = Math.hypot(tx[2], tx[3]) || 12;
    const scaleX = Math.hypot(tx[0], tx[1]) || 1;
    const width = (item.width || item.str.length * fontHeight * 0.5) * scaleX;
    items.push({
      str: item.str,
      x: tx[4],
      y: tx[5],
      w: width,
      h: fontHeight * 1.05,
      baseline: tx[5],
      fontSize: Math.max(8, fontHeight),
    });
  }

  textItemsByPage[pageNumber] = mergeLineItems(items);
  return textItemsByPage[pageNumber];
}

function mergeLineItems(items) {
  if (items.length === 0) return items;
  const sorted = [...items].sort((a, b) => a.baseline - b.baseline || a.x - b.x);
  const merged = [];
  for (const item of sorted) {
    const prev = merged[merged.length - 1];
    if (
      prev &&
      Math.abs(prev.baseline - item.baseline) < 4 &&
      item.x - (prev.x + prev.w) < 8
    ) {
      prev.str += item.str;
      prev.w = item.x + item.w - prev.x;
      prev.fontSize = Math.max(prev.fontSize, item.fontSize);
      prev.h = Math.max(prev.h, item.h);
    } else {
      merged.push({ ...item });
    }
  }
  return merged;
}

function isPdfTextOccluded(hit) {
  const hitBox = { x: hit.x, y: hit.baseline - hit.fontSize * 0.82, w: hit.w, h: hit.h };
  return pageAnns().some((ann) => {
    if (ann.type !== "whiteout") return false;
    return rectsOverlap(hitBox, ann, 0);
  });
}

function findAnnotationTextAt(x, y) {
  const anns = pageAnns();
  for (let i = anns.length - 1; i >= 0; i--) {
    if (anns[i].type !== "text") continue;
    const b = textAnnBounds(anns[i]);
    if (x >= b.x - 3 && x <= b.x + b.w + 3 && y >= b.y - 3 && y <= b.y + b.h + 3) {
      let whiteoutIdx = -1;
      if (anns[i].groupId) {
        whiteoutIdx = anns.findIndex(
          (a) => a.type === "whiteout" && a.groupId === anns[i].groupId
        );
      } else if (i > 0 && anns[i - 1].type === "whiteout") {
        whiteoutIdx = i - 1;
      }
      return { textIdx: i, whiteoutIdx, bounds: b, ann: anns[i] };
    }
  }
  return null;
}

function findTextAt(x, y) {
  const items = textItemsByPage[pageNum] || [];
  let best = null;
  let bestDist = Infinity;

  for (const item of items) {
    if (isPdfTextOccluded(item)) continue;
    const top = item.baseline - item.fontSize * 0.82;
    const bottom = item.baseline + item.fontSize * 0.15;
    const left = item.x - 2;
    const right = item.x + item.w + 2;

    if (x >= left && x <= right && y >= top && y <= bottom) {
      return item;
    }

    const cx = item.x + item.w / 2;
    const cy = item.baseline - item.fontSize * 0.4;
    const dist = Math.hypot(x - cx, y - cy);
    if (dist < bestDist && dist < 18) {
      bestDist = dist;
      best = item;
    }
  }

  return best && !isPdfTextOccluded(best) ? best : null;
}

function snapshotAnns() {
  return JSON.parse(JSON.stringify(annotationsByPage));
}

function sessionStorageKey() {
  return `pdfAnn-${sourceFileName}-${pdfBytes?.length || 0}`;
}

function scheduleSessionSave() {
  clearTimeout(sessionSaveTimer);
  sessionSaveTimer = setTimeout(persistAnnotations, 300);
}

function persistAnnotations() {
  if (!pdfBytes) return;
  try {
    sessionStorage.setItem(
      sessionStorageKey(),
      JSON.stringify({ annotationsByPage, nextGroupId })
    );
  } catch {
    /* storage full */
  }
}

function restoreAnnotationsIfAny() {
  try {
    const raw = sessionStorage.getItem(sessionStorageKey());
    if (!raw) return;
    const data = JSON.parse(raw);
    if (!data.annotationsByPage || Object.keys(data.annotationsByPage).length === 0) return;
    Object.assign(annotationsByPage, data.annotationsByPage);
    nextGroupId = data.nextGroupId || nextGroupId;
  } catch {
    /* ignore corrupt session data */
  }
}

function clearAnnotationSession() {
  if (!pdfBytes) return;
  sessionStorage.removeItem(sessionStorageKey());
}

function todayDateString() {
  const d = new Date();
  return d.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}

function stampText(kind) {
  if (kind === "check") return "✓";
  if (kind === "cross") return "✗";
  if (kind === "date") return todayDateString();
  return "";
}

function stampColor(kind) {
  if (kind === "check") return "#16a34a";
  if (kind === "cross") return "#dc2626";
  return $("color").value || "#111827";
}

function placeStamp(kind, p) {
  const fontSize = getFontSize();
  const text = stampText(kind);
  commitHistory();
  pageAnns().push({
    type: "stamp",
    stamp: kind,
    text,
    x: p.x,
    y: p.y,
    color: stampColor(kind),
    fontSize,
  });
  redrawAnnotationsAsync();
  updateUI();
}

async function placeImageAnnotation(p) {
  if (!pendingImage) {
    imageInput.click();
    return;
  }
  commitHistory();
  const maxW = Math.min(pendingImage.w, drawCanvas.width * 0.45);
  const aspect = pendingImage.h / pendingImage.w;
  pageAnns().push({
    type: "image",
    dataUrl: pendingImage.dataUrl,
    x: p.x,
    y: p.y - maxW * aspect,
    w: maxW,
    h: maxW * aspect,
  });
  await redrawAnnotationsAsync();
  updateUI();
}

function eraseAt(x, y) {
  const idx = findAnnAt(x, y);
  if (idx < 0) return false;
  if (!eraserCommitted) {
    commitHistory();
    eraserCommitted = true;
  }
  const anns = pageAnns();
  const ann = anns[idx];
  if (ann?.type === "text") {
    const wo = linkedWhiteoutIndex(idx);
    removeAnnotationIndices([idx, wo]);
  } else {
    anns.splice(idx, 1);
  }
  selectedIndex = -1;
  return true;
}

async function reloadPdfFromBytes() {
  pdfDoc = await pdfjsLib.getDocument({ data: pdfBytes.slice() }).promise;
  textItemsByPage = {};
}

function reindexAnnotationsAfterDelete(deletedPage) {
  const next = {};
  for (const [page, anns] of Object.entries(annotationsByPage)) {
    const p = Number(page);
    if (p < deletedPage) next[p] = anns;
    else if (p > deletedPage) next[p - 1] = anns;
  }
  Object.keys(annotationsByPage).forEach((k) => delete annotationsByPage[k]);
  Object.assign(annotationsByPage, next);
}

function transformPoint90CW(x, y, canvasW) {
  return { x: y, y: canvasW - x };
}

function transformAnn90CW(ann, canvasW) {
  if (ann.type === "pen" && ann.points) {
    ann.points = ann.points.map((p) => transformPoint90CW(p.x, p.y, canvasW));
  } else if (ann.type === "line") {
    const a = transformPoint90CW(ann.x1, ann.y1, canvasW);
    const b = transformPoint90CW(ann.x2, ann.y2, canvasW);
    ann.x1 = a.x;
    ann.y1 = a.y;
    ann.x2 = b.x;
    ann.y2 = b.y;
  } else if (ann.type === "text" || ann.type === "stamp") {
    const p = transformPoint90CW(ann.x, ann.y, canvasW);
    ann.x = p.x;
    ann.y = p.y;
  } else if (ann.x !== undefined && ann.y !== undefined) {
    const p = transformPoint90CW(ann.x, ann.y, canvasW);
    ann.x = p.x;
    ann.y = p.y;
    if (ann.w && ann.h) {
      const tmp = ann.w;
      ann.w = ann.h;
      ann.h = tmp;
    }
  }
}

function transformPoint90CCW(x, y, canvasH) {
  return { x: canvasH - y, y: x };
}

function transformAnn90CCW(ann, canvasW, canvasH) {
  if (ann.type === "pen" && ann.points) {
    ann.points = ann.points.map((p) => transformPoint90CCW(p.x, p.y, canvasH));
  } else if (ann.type === "line") {
    const a = transformPoint90CCW(ann.x1, ann.y1, canvasH);
    const b = transformPoint90CCW(ann.x2, ann.y2, canvasH);
    ann.x1 = a.x;
    ann.y1 = a.y;
    ann.x2 = b.x;
    ann.y2 = b.y;
  } else if (ann.type === "text" || ann.type === "stamp") {
    const p = transformPoint90CCW(ann.x, ann.y, canvasH);
    ann.x = p.x;
    ann.y = p.y;
  } else if (ann.x !== undefined && ann.y !== undefined) {
    const p = transformPoint90CCW(ann.x, ann.y, canvasH);
    ann.x = p.x;
    ann.y = p.y;
    if (ann.w && ann.h) {
      const tmp = ann.w;
      ann.w = ann.h;
      ann.h = tmp;
    }
  }
}

async function rotateCurrentPage(delta) {
  if (!pdfBytes) return;
  commitHistory();
  const canvasW = drawCanvas.width;
  const canvasH = drawCanvas.height;
  for (const ann of pageAnns()) {
    if (delta === 90) transformAnn90CW(ann, canvasW);
    else if (delta === -90) transformAnn90CCW(ann, canvasW, canvasH);
  }

  const doc = await PDFLib.PDFDocument.load(pdfBytes);
  const page = doc.getPages()[pageNum - 1];
  const current = page.getRotation().angle;
  page.setRotation(PDFLib.degrees((current + delta + 360) % 360));
  pdfBytes = await doc.save();
  await reloadPdfFromBytes();
  textItemsByPage = {};
  await renderPage();
  updateUI();
}

async function deleteCurrentPage() {
  if (!pdfBytes || !pdfDoc || pdfDoc.numPages <= 1) return;
  if (!confirm(`Delete page ${pageNum}? This cannot be undone.`)) return;
  commitHistory();
  const doc = await PDFLib.PDFDocument.load(pdfBytes);
  doc.removePage(pageNum - 1);
  pdfBytes = await doc.save();
  reindexAnnotationsAfterDelete(pageNum);
  await reloadPdfFromBytes();
  pageNum = Math.min(pageNum, pdfDoc.numPages);
  textItemsByPage = {};
  await renderPage();
  updateUI();
}

async function addBlankPageAfter() {
  if (!pdfBytes) return;
  commitHistory();
  const doc = await PDFLib.PDFDocument.load(pdfBytes);
  const refPage = doc.getPages()[pageNum - 1];
  const { width, height } = refPage.getSize();
  doc.insertPage(pageNum, [width, height]);
  pdfBytes = await doc.save();

  const next = {};
  for (const [page, anns] of Object.entries(annotationsByPage)) {
    const p = Number(page);
    if (p <= pageNum) next[p] = anns;
    else next[p + 1] = anns;
  }
  Object.keys(annotationsByPage).forEach((k) => delete annotationsByPage[k]);
  Object.assign(annotationsByPage, next);

  await reloadPdfFromBytes();
  pageNum += 1;
  textItemsByPage = {};
  await renderPage();
  updateUI();
}

function printPdf() {
  if (!pdfDoc) return;
  window.print();
}

function commitHistory() {
  undoStack.push(snapshotAnns());
  if (undoStack.length > 60) undoStack.shift();
  redoStack.length = 0;
  scheduleSessionSave();
}

function restoreSnapshot(snap) {
  Object.keys(annotationsByPage).forEach((k) => delete annotationsByPage[k]);
  Object.assign(annotationsByPage, snap);
  selectedIndex = -1;
}

function undo() {
  if (!undoStack.length) return;
  redoStack.push(snapshotAnns());
  restoreSnapshot(undoStack.pop());
  redrawAnnotationsAsync();
  updateUI();
}

function redo() {
  if (!redoStack.length) return;
  undoStack.push(snapshotAnns());
  restoreSnapshot(redoStack.pop());
  redrawAnnotationsAsync();
  updateUI();
}

function annBounds(ann) {
  if (ann.type === "text") return textAnnBounds(ann);
  if (ann.type === "stamp") return textAnnBounds(ann);
  if (ann.type === "line") {
    const minX = Math.min(ann.x1, ann.x2);
    const minY = Math.min(ann.y1, ann.y2);
    return {
      x: minX,
      y: minY,
      w: Math.max(Math.abs(ann.x2 - ann.x1), 8),
      h: Math.max(Math.abs(ann.y2 - ann.y1), 8),
    };
  }
  if (ann.type === "whiteout" || ann.type === "highlight" || ann.type === "image") {
    return { x: ann.x, y: ann.y, w: ann.w, h: ann.h };
  }
  if (ann.type === "pen" && ann.points?.length) {
    const xs = ann.points.map((p) => p.x);
    const ys = ann.points.map((p) => p.y);
    const minX = Math.min(...xs);
    const minY = Math.min(...ys);
    return { x: minX, y: minY, w: Math.max(...xs) - minX || 8, h: Math.max(...ys) - minY || 8 };
  }
  return null;
}

function linkedWhiteoutIndex(textIdx) {
  const anns = pageAnns();
  const ann = anns[textIdx];
  if (!ann?.groupId) {
    return textIdx > 0 && anns[textIdx - 1]?.type === "whiteout" ? textIdx - 1 : -1;
  }
  return anns.findIndex((a) => a.type === "whiteout" && a.groupId === ann.groupId);
}

function findAnnAt(x, y) {
  const anns = pageAnns();
  for (let i = anns.length - 1; i >= 0; i--) {
    const b = annBounds(anns[i]);
    if (!b) continue;
    if (x >= b.x - 4 && x <= b.x + b.w + 4 && y >= b.y - 4 && y <= b.y + b.h + 4) {
      return i;
    }
  }
  return -1;
}

function isResizeHit(x, y, b) {
  const handle = 10;
  return x >= b.x + b.w - handle && x <= b.x + b.w + handle && y >= b.y + b.h - handle && y <= b.y + b.h + handle;
}

function drawSelectionBox(b) {
  if (!b) return;
  drawCtx.save();
  drawCtx.strokeStyle = "#2563eb";
  drawCtx.lineWidth = 2;
  drawCtx.setLineDash([5, 4]);
  drawCtx.strokeRect(b.x - 2, b.y - 2, b.w + 4, b.h + 4);
  drawCtx.setLineDash([]);
  drawCtx.fillStyle = "#2563eb";
  drawCtx.fillRect(b.x + b.w - 5, b.y + b.h - 5, 10, 10);
  drawCtx.restore();
}

function deleteSelected() {
  if (selectedIndex < 0) return;
  commitHistory();
  const anns = pageAnns();
  const ann = anns[selectedIndex];
  if (ann?.type === "text") {
    const wo = linkedWhiteoutIndex(selectedIndex);
    removeAnnotationIndices([selectedIndex, wo]);
  } else {
    anns.splice(selectedIndex, 1);
  }
  selectedIndex = -1;
  redrawAnnotationsAsync();
  updateUI();
}

function moveLinkedWhiteout(textIdx, dx, dy) {
  const woIdx = linkedWhiteoutIndex(textIdx);
  if (woIdx < 0) return;
  const wo = pageAnns()[woIdx];
  wo.x += dx;
  wo.y += dy;
}

function resizeAnnotation(ann, b, newW, newH) {
  const minSize = 8;
  newW = Math.max(minSize, newW);
  newH = Math.max(minSize, newH);
  if (ann.type === "text") {
    const scale = newH / b.h;
    ann.fontSize = Math.max(8, Math.round(annFontSize(ann) * scale));
    const woIdx = pageAnns().indexOf(ann);
    const wo = linkedWhiteoutIndex(woIdx);
    if (wo >= 0) {
      const whiteout = pageAnns()[wo];
      const tb = textAnnBounds(ann);
      whiteout.w = tb.w + 4;
      whiteout.h = tb.h + 4;
      whiteout.y = ann.y - annFontSize(ann) * 0.82;
    }
  } else if (ann.type === "image" || ann.type === "whiteout" || ann.type === "highlight") {
    ann.w = newW;
    ann.h = newH;
  } else if (ann.type === "pen") {
    const sx = newW / b.w;
    const sy = newH / b.h;
    ann.points = ann.points.map((p) => ({
      x: b.x + (p.x - b.x) * sx,
      y: b.y + (p.y - b.y) * sy,
    }));
  }
}

function isAsciiText(text) {
  return /^[\x09\x0A\x0D\x20-\x7E]*$/.test(text);
}

async function textAnnToImage(ann) {
  const fontSize = annFontSize(ann);
  const w = Math.ceil(measureTextWidth(ann.text, fontSize) + 8);
  const h = Math.ceil(fontSize * 1.25);
  const canvas = document.createElement("canvas");
  canvas.width = w * 2;
  canvas.height = h * 2;
  const ctx = canvas.getContext("2d");
  ctx.scale(2, 2);
  ctx.font = `${fontSize}px system-ui, sans-serif`;
  ctx.fillStyle = ann.color || "#111827";
  ctx.textBaseline = "alphabetic";
  ctx.fillText(ann.text, 4, fontSize);
  return canvasToTransparentPng(canvas, 250);
}

function downloadPdfBytes(bytes, filename) {
  const blob = new Blob([bytes], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function outputFilename() {
  const base = sourceFileName.replace(/\.pdf$/i, "") || "document";
  return `${base}-edited.pdf`;
}

function removeAnnotationIndices(indices) {
  const sorted = [...new Set(indices.filter((i) => i >= 0))].sort((a, b) => b - a);
  const anns = pageAnns();
  for (const i of sorted) anns.splice(i, 1);
}

function canvasToTransparentPng(sourceCanvas, lightThreshold = 248) {
  const w = sourceCanvas.width;
  const h = sourceCanvas.height;
  const copy = document.createElement("canvas");
  copy.width = w;
  copy.height = h;
  const ctx = copy.getContext("2d");
  ctx.drawImage(sourceCanvas, 0, 0);
  const imgData = ctx.getImageData(0, 0, w, h);
  const { data } = imgData;

  let minX = w;
  let minY = h;
  let maxX = 0;
  let maxY = 0;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      if (r >= lightThreshold && g >= lightThreshold && b >= lightThreshold) {
        data[i + 3] = 0;
      } else if (data[i + 3] > 0) {
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
      }
    }
  }

  ctx.putImageData(imgData, 0, 0);

  if (maxX < minX || maxY < minY) {
    return { dataUrl: copy.toDataURL("image/png"), w: 1, h: 1 };
  }

  const pad = 4;
  const cropX = Math.max(0, minX - pad);
  const cropY = Math.max(0, minY - pad);
  const cropW = Math.min(w - cropX, maxX - minX + 1 + pad * 2);
  const cropH = Math.min(h - cropY, maxY - minY + 1 + pad * 2);

  const cropped = document.createElement("canvas");
  cropped.width = cropW;
  cropped.height = cropH;
  const cctx = cropped.getContext("2d");
  cctx.drawImage(copy, cropX, cropY, cropW, cropH, 0, 0, cropW, cropH);

  return { dataUrl: cropped.toDataURL("image/png"), w: cropW, h: cropH };
}

async function renderCursiveImage(text, displayWidth) {
  const fontSize = Math.max(24, Math.round(displayWidth / Math.max(text.length * 0.45, 3)));
  try {
    await document.fonts.load(cursiveFont(fontSize));
  } catch {
    /* offline fallback uses system cursive */
  }
  const font = cursiveFont(fontSize);
  const textWidth = measureTextWidth(text, fontSize, CURSIVE_FONT_FAMILY);
  const w = Math.ceil(textWidth + 8);
  const h = Math.ceil(fontSize * 1.25);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  ctx.font = font;
  ctx.fillStyle = "#1a1a1a";
  ctx.textBaseline = "alphabetic";
  ctx.fillText(text, 4, fontSize);
  return canvasToTransparentPng(canvas, 255);
}

async function renderPage() {
  if (!pdfDoc) return;

  selectedIndex = -1;
  selectDrag = null;

  const page = await pdfDoc.getPage(pageNum);
  const viewport = page.getViewport({ scale });
  pdfCanvas.width = viewport.width;
  pdfCanvas.height = viewport.height;
  drawCanvas.width = viewport.width;
  drawCanvas.height = viewport.height;

  const renderParams = { viewport, canvas: pdfCanvas };
  try {
    await page.render(renderParams).promise;
  } catch (err) {
    await page.render({ canvasContext: pdfCtx, viewport }).promise;
  }

  await buildTextItems(pageNum);
  await redrawAnnotationsAsync();
  updateUI();
}

function redrawAnnotations() {
  drawCtx.clearRect(0, 0, drawCanvas.width, drawCanvas.height);
  for (const ann of pageAnns()) {
    drawAnnotation(ann);
  }
}

function drawAnnotation(ann) {
  drawCtx.save();
  if (ann.type === "text") {
    const fontSize = annFontSize(ann);
    drawCtx.font = `${fontSize}px system-ui, sans-serif`;
    drawCtx.fillStyle = ann.color;
    drawCtx.textBaseline = "alphabetic";
    drawCtx.fillText(ann.text, ann.x, ann.y);
  } else if (ann.type === "whiteout") {
    drawCtx.fillStyle = ann.color || "#ffffff";
    drawCtx.fillRect(ann.x, ann.y, ann.w, ann.h);
  } else if (ann.type === "highlight") {
    drawCtx.fillStyle = ann.color + "66";
    drawCtx.fillRect(ann.x, ann.y, ann.w, ann.h);
  } else if (ann.type === "pen" && ann.points.length > 1) {
    drawCtx.strokeStyle = ann.color;
    drawCtx.lineWidth = ann.size;
    drawCtx.lineCap = "round";
    drawCtx.lineJoin = "round";
    drawCtx.beginPath();
    drawCtx.moveTo(ann.points[0].x, ann.points[0].y);
    for (let i = 1; i < ann.points.length; i++) {
      drawCtx.lineTo(ann.points[i].x, ann.points[i].y);
    }
    drawCtx.stroke();
  } else if (ann.type === "line") {
    drawCtx.strokeStyle = ann.color;
    drawCtx.lineWidth = ann.size || 2;
    drawCtx.lineCap = "round";
    drawCtx.beginPath();
    drawCtx.moveTo(ann.x1, ann.y1);
    drawCtx.lineTo(ann.x2, ann.y2);
    drawCtx.stroke();
  } else if (ann.type === "stamp") {
    const fontSize = annFontSize(ann);
    drawCtx.font = `bold ${fontSize}px system-ui, sans-serif`;
    drawCtx.fillStyle = ann.color || "#111827";
    drawCtx.textBaseline = "alphabetic";
    drawCtx.fillText(ann.text, ann.x, ann.y);
  } else if (ann.type === "image" && ann.dataUrl) {
    const cached = imageCache.get(ann.dataUrl);
    if (cached instanceof HTMLImageElement) {
      drawCtx.drawImage(cached, ann.x, ann.y, ann.w, ann.h);
    }
  }
  drawCtx.restore();
}

async function redrawAnnotationsAsync() {
  drawCtx.clearRect(0, 0, drawCanvas.width, drawCanvas.height);
  for (const ann of pageAnns()) {
    if (ann.type === "image" && ann.dataUrl) {
      const img = await loadImage(ann.dataUrl);
      drawCtx.drawImage(img, ann.x, ann.y, ann.w, ann.h);
    } else {
      drawAnnotation(ann);
    }
  }
  if (selectedIndex >= 0 && tool === "select") {
    const ann = pageAnns()[selectedIndex];
    if (ann) drawSelectionBox(annBounds(ann));
  }
}

function canvasPoint(e) {
  const rect = drawCanvas.getBoundingClientRect();
  const sx = drawCanvas.width / rect.width;
  const sy = drawCanvas.height / rect.height;
  return {
    x: (e.clientX - rect.left) * sx,
    y: (e.clientY - rect.top) * sy,
  };
}

function previewShape(x, y) {
  redrawAnnotations();
  const color = $("color").value;
  const size = Number($("pen-size").value);
  if (tool === "whiteout") {
    drawCtx.fillStyle = color;
    drawCtx.fillRect(startX, startY, x - startX, y - startY);
    drawCtx.strokeStyle = "rgba(100, 116, 139, 0.55)";
    drawCtx.setLineDash([4, 3]);
    drawCtx.strokeRect(startX, startY, x - startX, y - startY);
    drawCtx.setLineDash([]);
  } else if (tool === "highlight") {
    drawCtx.fillStyle = color + "66";
    drawCtx.fillRect(startX, startY, x - startX, y - startY);
  } else if (tool === "pen" && penPoints.length > 1) {
    drawCtx.strokeStyle = color;
    drawCtx.lineWidth = size;
    drawCtx.beginPath();
    drawCtx.moveTo(penPoints[0].x, penPoints[0].y);
    for (let i = 1; i < penPoints.length; i++) {
      drawCtx.lineTo(penPoints[i].x, penPoints[i].y);
    }
    drawCtx.stroke();
  } else if (tool === "line") {
    drawCtx.strokeStyle = color;
    drawCtx.lineWidth = size;
    drawCtx.lineCap = "round";
    drawCtx.beginPath();
    drawCtx.moveTo(startX, startY);
    drawCtx.lineTo(x, y);
    drawCtx.stroke();
  }
}

function normalizeRect(x0, y0, x1, y1) {
  return {
    x: Math.min(x0, x1),
    y: Math.min(y0, y1),
    w: Math.abs(x1 - x0),
    h: Math.abs(y1 - y0),
  };
}

function showTextInput(clientX, clientY, cx, cy, initial, fontSize, onCommit) {
  textInput.style.left = `${clientX}px`;
  textInput.style.top = `${clientY}px`;
  textInput.style.font = `${fontSize}px system-ui, sans-serif`;
  textInput.style.minWidth = `${Math.max(160, measureTextWidth(initial || "M", fontSize) + 24)}px`;
  textInput.removeAttribute("hidden");
  textInput.value = initial;
  textInput.focus();
  textInput.select();

  let committed = false;

  const commit = () => {
    if (committed) return;
    committed = true;
    const text = textInput.value;
    textInput.setAttribute("hidden", "");
    cleanup();
    onCommit(text);
  };

  const cleanup = () => {
    textInput.removeEventListener("keydown", onKey);
    textInput.removeEventListener("blur", onBlur);
  };

  function onKey(e) {
    if (e.key === "Enter") {
      e.preventDefault();
      commit();
    } else if (e.key === "Escape") {
      committed = true;
      textInput.setAttribute("hidden", "");
      cleanup();
    }
  }

  function onBlur() {
    setTimeout(() => {
      if (!committed) commit();
    }, 100);
  }

  textInput.addEventListener("keydown", onKey);
  textInput.addEventListener("blur", onBlur);
}

function addTextReplacement(text, x, baseline, fontSize, color, matchColor) {
  const trimmed = text.trim();
  if (!trimmed) return;
  const groupId = newGroupId();
  pageAnns().push(whiteoutForText(trimmed, x, baseline, fontSize, matchColor, groupId));
  pageAnns().push({
    type: "text",
    text: trimmed,
    x,
    y: baseline,
    color,
    fontSize,
    groupId,
  });
}

function placeTextAnnotation(text, x, y, color, fontSize) {
  if (!text.trim()) return;
  commitHistory();
  pageAnns().push({
    type: "text",
    text: text.trim(),
    x,
    y,
    color,
    fontSize,
  });
  redrawAnnotationsAsync();
  updateUI();
}

function handleEditTextClick(e, p) {
  const matchColor = $("color").value;
  const annHit = findAnnotationTextAt(p.x, p.y);
  if (annHit) {
    const { ann, bounds } = annHit;
    showTextInput(e.clientX, e.clientY, p.x, p.y, ann.text, getFontSize(), (newText) => {
      if (!newText.trim()) return;
      commitHistory();
      removeAnnotationIndices([annHit.textIdx, annHit.whiteoutIdx]);
      addTextReplacement(
        newText,
        ann.x,
        bounds.baseline,
        getFontSize(),
        ann.color || "#111827",
        matchColor
      );
      redrawAnnotationsAsync();
      updateUI();
    });
    return;
  }

  const hit = findTextAt(p.x, p.y);
  if (!hit) {
    showMessage(
      "No editable text here. Scanned PDFs have no text layer — use White Out + Add Text instead.",
      "info"
    );
    return;
  }

  showTextInput(e.clientX, e.clientY, p.x, p.y, hit.str, hit.fontSize, (newText) => {
    if (!newText.trim()) return;
    commitHistory();
    addTextReplacement(newText, hit.x, hit.baseline, hit.fontSize, "#111827", matchColor);
    redrawAnnotationsAsync();
    updateUI();
  });
}

async function placeSign(p) {
  const name = $("sign-name-input").value.trim();
  if (!name) {
    $("sign-name-input").focus();
    showMessage("Enter your name in the Sign field first.", "info");
    return;
  }
  commitHistory();
  const w = getSigWidth();
  const { dataUrl, w: srcW, h: srcH } = await renderCursiveImage(name, w);
  const h = w * (srcH / srcW);
  pageAnns().push({
    type: "image",
    dataUrl,
    x: p.x,
    y: p.y - h,
    w,
    h,
  });
  await redrawAnnotationsAsync();
  updateUI();
}

async function openPdf(file) {
  try {
    hideMessage();
    sourceFileName = file.name || "document.pdf";
    selectedIndex = -1;
    selectDrag = null;
    undoStack.length = 0;
    redoStack.length = 0;
    pendingImage = null;
    pdfBytes = new Uint8Array(await file.arrayBuffer());
    pdfDoc = await pdfjsLib.getDocument({ data: pdfBytes.slice() }).promise;
    pageNum = 1;
    Object.keys(annotationsByPage).forEach((k) => delete annotationsByPage[k]);
    Object.keys(textItemsByPage).forEach((k) => delete textItemsByPage[k]);
    await renderPage();
    restoreAnnotationsIfAny();
    await redrawAnnotationsAsync();
    updateUI();
  } catch (err) {
    console.error("Failed to open PDF:", err);
    pdfDoc = null;
    pdfBytes = null;
    const msg = /password/i.test(String(err.message || err))
      ? "This PDF is password-protected. Remove the password in another app, then reopen it here."
      : `Could not open PDF: ${err.message || err}`;
    showMessage(msg, "error");
    updateUI();
  }
}

function requestOpenPdf(file) {
  if (hasAnyAnnotations()) {
    if (!confirm("Open a new PDF? Annotations on the current document will be lost.")) return;
  }
  openPdf(file);
}

async function pageScales(pageIndex, pdfPage) {
  const pageObj = await pdfDoc.getPage(Number(pageIndex));
  const viewport = pageObj.getViewport({ scale });
  const pdfHeight = pdfPage.getHeight();
  const pdfWidth = pdfPage.getWidth();
  return {
    scaleX: pdfWidth / viewport.width,
    scaleY: pdfHeight / viewport.height,
    pdfHeight,
  };
}

async function savePdf() {
  if (!pdfBytes) return;

  $("btn-save").disabled = true;
  $("btn-export").disabled = true;

  try {
    const doc = await PDFLib.PDFDocument.load(pdfBytes);
    const helvetica = await doc.embedFont(PDFLib.StandardFonts.Helvetica);
    const pages = doc.getPages();

    for (const [pageIndex, anns] of Object.entries(annotationsByPage)) {
      const page = pages[Number(pageIndex) - 1];
      if (!page || anns.length === 0) continue;

      const { scaleX, scaleY, pdfHeight } = await pageScales(pageIndex, page);

      for (const ann of anns) {
        if (ann.type === "text" || ann.type === "stamp") {
          const fontSize = annFontSize(ann);
          const text = ann.text;
          if (isAsciiText(text)) {
            page.drawText(text, {
              x: ann.x * scaleX,
              y: pdfHeight - ann.y * scaleY - fontSize * scaleY * 0.15,
              size: fontSize * scaleY,
              font: helvetica,
              color: hexToRgb(ann.color),
            });
          } else {
            const imgData = await textAnnToImage(ann);
            const pngBytes = dataUrlToBytes(imgData.dataUrl);
            const pngImage = await doc.embedPng(pngBytes);
            const tb = textAnnBounds(ann);
            page.drawImage(pngImage, {
              x: ann.x * scaleX,
              y: pdfHeight - ann.y * scaleY - tb.h * scaleY,
              width: tb.w * scaleX,
              height: tb.h * scaleY,
            });
          }
        } else if (ann.type === "whiteout") {
          page.drawRectangle({
            x: ann.x * scaleX,
            y: pdfHeight - (ann.y + ann.h) * scaleY,
            width: ann.w * scaleX,
            height: ann.h * scaleY,
            color: hexToRgb(ann.color || "#ffffff"),
            opacity: 1,
          });
        } else if (ann.type === "highlight") {
          const hl = ann.color && ann.color.startsWith("#") ? ann.color : "#ffff00";
          page.drawRectangle({
            x: ann.x * scaleX,
            y: pdfHeight - (ann.y + ann.h) * scaleY,
            width: ann.w * scaleX,
            height: ann.h * scaleY,
            color: hexToRgb(hl),
            opacity: 0.35,
          });
        } else if (ann.type === "pen" && ann.points.length > 1) {
          for (let i = 1; i < ann.points.length; i++) {
            const p0 = ann.points[i - 1];
            const p1 = ann.points[i];
            page.drawLine({
              start: { x: p0.x * scaleX, y: pdfHeight - p0.y * scaleY },
              end: { x: p1.x * scaleX, y: pdfHeight - p1.y * scaleY },
              thickness: ann.size * ((scaleX + scaleY) / 2),
              color: hexToRgb(ann.color),
            });
          }
        } else if (ann.type === "line") {
          page.drawLine({
            start: { x: ann.x1 * scaleX, y: pdfHeight - ann.y1 * scaleY },
            end: { x: ann.x2 * scaleX, y: pdfHeight - ann.y2 * scaleY },
            thickness: (ann.size || 2) * ((scaleX + scaleY) / 2),
            color: hexToRgb(ann.color),
          });
        } else if (ann.type === "image" && ann.dataUrl) {
          const pngBytes = dataUrlToBytes(ann.dataUrl);
          const pngImage = await doc.embedPng(pngBytes);
          page.drawImage(pngImage, {
            x: ann.x * scaleX,
            y: pdfHeight - (ann.y + ann.h) * scaleY,
            width: ann.w * scaleX,
            height: ann.h * scaleY,
          });
        }
      }
    }

    const saved = await doc.save();
    downloadPdfBytes(saved, outputFilename());
    clearAnnotationSession();
    showMessage("PDF saved — check your Downloads folder.", "info");
  } catch (err) {
    console.error("Save failed:", err);
    showMessage(`Could not save PDF: ${err.message || err}`, "error");
  } finally {
    updateUI();
  }
}

drawCanvas.addEventListener("dblclick", (e) => {
  if (!pdfDoc || tool !== "select") return;
  const p = canvasPoint(e);
  const idx = findAnnAt(p.x, p.y);
  if (idx < 0) return;
  const ann = pageAnns()[idx];
  if (ann.type !== "text" && ann.type !== "stamp") return;
  e.preventDefault();
  selectedIndex = idx;
  const b = annBounds(ann);
  showTextInput(e.clientX, e.clientY, ann.x, ann.y, ann.text, annFontSize(ann), (newText) => {
    if (!newText.trim()) return;
    commitHistory();
    if (ann.groupId) {
      const woIdx = linkedWhiteoutIndex(idx);
      removeAnnotationIndices([idx, woIdx]);
      addTextReplacement(
        newText,
        ann.x,
        ann.y,
        annFontSize(ann),
        ann.color || "#111827",
        $("color").value
      );
    } else {
      ann.text = newText.trim();
    }
    redrawAnnotationsAsync();
    updateUI();
  });
});

drawCanvas.addEventListener("mousedown", (e) => {
  if (!pdfDoc) return;
  const p = canvasPoint(e);

  if (tool === "eraser") {
    e.preventDefault();
    erasing = true;
    eraserCommitted = false;
    eraseAt(p.x, p.y);
    redrawAnnotationsAsync();
    updateUI();
    return;
  }

  if (tool === "check" || tool === "cross" || tool === "date") {
    e.preventDefault();
    placeStamp(tool, p);
    return;
  }

  if (tool === "image") {
    e.preventDefault();
    placeImageAnnotation(p);
    return;
  }

  if (tool === "select") {
    e.preventDefault();
    const anns = pageAnns();
    const idx = findAnnAt(p.x, p.y);
    if (idx >= 0) {
      selectedIndex = idx;
      const ann = anns[idx];
      const b = annBounds(ann);
      const resizing = isResizeHit(p.x, p.y, b);
      let origWo = null;
      if (ann.type === "text") {
        const woIdx = linkedWhiteoutIndex(idx);
        if (woIdx >= 0) origWo = JSON.parse(JSON.stringify(anns[woIdx]));
      }
      if (resizing) commitHistory();
      selectDrag = {
        mode: resizing ? "resize" : "move",
        startX: p.x,
        startY: p.y,
        origBounds: { ...b },
        origAnn: JSON.parse(JSON.stringify(ann)),
        origWo,
        committed: resizing,
      };
      drawCanvas.classList.add("drag-mode");
    } else {
      selectedIndex = -1;
      selectDrag = null;
    }
    redrawAnnotationsAsync();
    updateUI();
    return;
  }

  if (tool === "text") {
    e.preventDefault();
    const fontSize = getFontSize();
    showTextInput(e.clientX, e.clientY, p.x, p.y, "", fontSize, (text) => {
      placeTextAnnotation(text, p.x, p.y, $("color").value, fontSize);
    });
    return;
  }

  if (tool === "edit-text") {
    e.preventDefault();
    handleEditTextClick(e, p);
    return;
  }

  if (tool === "sign") {
    e.preventDefault();
    placeSign(p);
    return;
  }

  if (tool === "whiteout" || tool === "highlight" || tool === "pen" || tool === "line") {
    drawing = true;
    startX = p.x;
    startY = p.y;
    penPoints = [{ x: p.x, y: p.y }];
    return;
  }
});

drawCanvas.addEventListener("mousemove", (e) => {
  const p = canvasPoint(e);

  if (erasing) {
    if (eraseAt(p.x, p.y)) redrawAnnotationsAsync();
    return;
  }

  if (selectDrag && selectedIndex >= 0) {
    if (!selectDrag.committed && selectDrag.mode === "move") {
      if (Math.hypot(p.x - selectDrag.startX, p.y - selectDrag.startY) <= 2) return;
      commitHistory();
      selectDrag.committed = true;
    }

    const anns = pageAnns();
    const ann = anns[selectedIndex];
    if (!ann) return;
    const orig = selectDrag.origAnn;

    if (selectDrag.mode === "move") {
      const dx = p.x - selectDrag.startX;
      const dy = p.y - selectDrag.startY;
      if (ann.type === "pen") {
        ann.points = orig.points.map((pt) => ({ x: pt.x + dx, y: pt.y + dy }));
      } else if (ann.type === "line") {
        ann.x1 = orig.x1 + dx;
        ann.y1 = orig.y1 + dy;
        ann.x2 = orig.x2 + dx;
        ann.y2 = orig.y2 + dy;
      } else if (ann.type === "text") {
        ann.x = orig.x + dx;
        ann.y = orig.y + dy;
        if (selectDrag.origWo) {
          const woIdx = linkedWhiteoutIndex(selectedIndex);
          if (woIdx >= 0) {
            anns[woIdx].x = selectDrag.origWo.x + dx;
            anns[woIdx].y = selectDrag.origWo.y + dy;
          }
        }
      } else {
        ann.x = orig.x + dx;
        ann.y = orig.y + dy;
      }
    } else {
      Object.assign(ann, JSON.parse(JSON.stringify(orig)));
      const newW = selectDrag.origBounds.w + (p.x - selectDrag.startX);
      const newH = selectDrag.origBounds.h + (p.y - selectDrag.startY);
      resizeAnnotation(ann, selectDrag.origBounds, newW, newH);
    }

    redrawAnnotationsAsync();
    return;
  }

  if (!drawing) return;
  if (tool === "pen") {
    penPoints.push({ x: p.x, y: p.y });
  }
  previewShape(p.x, p.y);
});

drawCanvas.addEventListener("mouseup", (e) => {
  if (erasing) {
    erasing = false;
    eraserCommitted = false;
    updateUI();
    return;
  }

  if (selectDrag) {
    selectDrag = null;
    drawCanvas.classList.remove("drag-mode");
    updateUI();
    return;
  }

  if (!drawing) return;
  drawing = false;
  const p = canvasPoint(e);
  const color = $("color").value;
  const size = Number($("pen-size").value);

  if (tool === "whiteout" || tool === "highlight") {
    const rect = normalizeRect(startX, startY, p.x, p.y);
    if (rect.w > 4 && rect.h > 4) {
      commitHistory();
      pageAnns().push({
        type: tool === "whiteout" ? "whiteout" : "highlight",
        ...rect,
        color:
          tool === "whiteout"
            ? color.startsWith("#")
              ? color
              : "#ffffff"
            : color.startsWith("#")
              ? color
              : "#ffff00",
      });
    }
  } else if (tool === "pen" && penPoints.length > 1) {
    commitHistory();
    pageAnns().push({ type: "pen", points: [...penPoints], color, size });
  } else if (tool === "line") {
    const dist = Math.hypot(p.x - startX, p.y - startY);
    if (dist > 4) {
      commitHistory();
      pageAnns().push({ type: "line", x1: startX, y1: startY, x2: p.x, y2: p.y, color, size });
    }
  }

  redrawAnnotationsAsync();
  updateUI();
});

document.querySelectorAll(".tool").forEach((btn) => {
  btn.addEventListener("click", () => setTool(btn.dataset.tool));
});

$("btn-open").addEventListener("click", () => fileInput.click());
$("btn-open-empty").addEventListener("click", () => fileInput.click());
fileInput.addEventListener("change", () => {
  const file = fileInput.files?.[0];
  if (file) requestOpenPdf(file);
  fileInput.value = "";
});

imageInput.addEventListener("change", async () => {
  const file = imageInput.files?.[0];
  if (!file) return;
  try {
    const dataUrl = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
    const img = await loadImage(dataUrl);
    pendingImage = { dataUrl, w: img.width, h: img.height };
    setTool("image");
    showMessage("Click on the PDF to place the image.", "info");
  } catch {
    showMessage("Could not load image.", "error");
  }
  imageInput.value = "";
});

function loadPdfFile(file) {
  if (file && (file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf"))) {
    requestOpenPdf(file);
  }
}

document.body.addEventListener("dragover", (e) => {
  e.preventDefault();
  e.dataTransfer.dropEffect = "copy";
});
document.body.addEventListener("drop", (e) => {
  e.preventDefault();
  const file = e.dataTransfer.files?.[0];
  loadPdfFile(file);
});

$("btn-save").addEventListener("click", savePdf);
$("btn-export").addEventListener("click", savePdf);
$("btn-print").addEventListener("click", printPdf);
$("btn-rotate-left").addEventListener("click", () => rotateCurrentPage(-90));
$("btn-rotate-right").addEventListener("click", () => rotateCurrentPage(90));
$("btn-add-page").addEventListener("click", addBlankPageAfter);
$("btn-del-page").addEventListener("click", deleteCurrentPage);
$("btn-redo").addEventListener("click", redo);
$("btn-delete").addEventListener("click", deleteSelected);
$("btn-undo").addEventListener("click", undo);

document.addEventListener("keydown", (e) => {
  const tag = document.activeElement?.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || document.activeElement?.isContentEditable) return;
  if (!textInput.hasAttribute("hidden")) return;
  if ((e.key === "Delete" || e.key === "Backspace") && tool === "select" && selectedIndex >= 0) {
    e.preventDefault();
    deleteSelected();
    return;
  }
  if (e.ctrlKey || e.metaKey) {
    if (e.key === "z" && !e.shiftKey) {
      e.preventDefault();
      undo();
    } else if (e.key === "y" || (e.key === "z" && e.shiftKey)) {
      e.preventDefault();
      redo();
    }
  }
});

$("font-size").addEventListener("input", updateUI);
$("sig-size").addEventListener("input", updateUI);

$("btn-prev").addEventListener("click", async () => {
  if (pageNum > 1) {
    pageNum--;
    await renderPage();
  }
});
$("btn-next").addEventListener("click", async () => {
  if (pdfDoc && pageNum < pdfDoc.numPages) {
    pageNum++;
    await renderPage();
  }
});
$("btn-zoom-in").addEventListener("click", async () => {
  scale = Math.min(scale + 0.2, 3);
  textItemsByPage = {};
  await renderPage();
});
$("btn-zoom-out").addEventListener("click", async () => {
  scale = Math.max(scale - 0.2, 0.4);
  textItemsByPage = {};
  await renderPage();
});

const reviewLink = document.getElementById("leave-review");
if (reviewLink) {
  reviewLink.href = PDF_EDITOR_STORE_REVIEW_URL;
  reviewLink.target = "_blank";
  reviewLink.addEventListener("click", (e) => {
    e.preventDefault();
    window.open(PDF_EDITOR_STORE_REVIEW_URL, "_blank", "noopener,noreferrer");
  });
}

setTool("select");
updateUI();
