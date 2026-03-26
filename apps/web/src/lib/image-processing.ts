"use client";

async function loadImage(file: File) {
  const bitmap = await createImageBitmap(file);
  return bitmap;
}

export async function cropAndCompressImage(
  file: File,
  options?: {
    maxSize?: number;
    quality?: number;
    mode?: "square" | "landscape";
  },
) {
  const bitmap = await loadImage(file);
  const maxSize = options?.maxSize ?? 1600;
  const quality = options?.quality ?? 0.82;
  const mode = options?.mode ?? "square";

  const sourceWidth = bitmap.width;
  const sourceHeight = bitmap.height;
  const targetRatio = mode === "square" ? 1 : 16 / 9;

  let cropWidth = sourceWidth;
  let cropHeight = sourceHeight;

  if (sourceWidth / sourceHeight > targetRatio) {
    cropWidth = Math.round(sourceHeight * targetRatio);
  } else {
    cropHeight = Math.round(sourceWidth / targetRatio);
  }

  const sx = Math.max(Math.floor((sourceWidth - cropWidth) / 2), 0);
  const sy = Math.max(Math.floor((sourceHeight - cropHeight) / 2), 0);

  const scale = cropWidth >= cropHeight ? maxSize / cropWidth : maxSize / cropHeight;
  const width = Math.max(Math.round(cropWidth * Math.min(scale, 1)), 1);
  const height = Math.max(Math.round(cropHeight * Math.min(scale, 1)), 1);

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Unable to prepare image.");

  ctx.drawImage(bitmap, sx, sy, cropWidth, cropHeight, 0, 0, width, height);

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", quality));
  bitmap.close();
  if (!blob) throw new Error("Unable to compress image.");

  return new File([blob], `${file.name.replace(/\.[^.]+$/, "")}.webp`, {
    type: "image/webp",
    lastModified: Date.now(),
  });
}

export async function prepareImages(files: FileList | File[], mode: "square" | "landscape" = "landscape") {
  return Promise.all(Array.from(files).map((file) => cropAndCompressImage(file, { mode })));
}

