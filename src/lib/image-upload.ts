export const IMAGE_UPLOAD_OPTIONS = {
  maxSizeMB: 1,
  maxWidthOrHeight: 1920,
  useWebWorker: true,
  initialQuality: 0.82,
  preserveExif: false,
};

/** Browser-only work runs from upload actions, never during SSR. */
export async function compressUploadImage(blob: Blob): Promise<Blob> {
  if (!blob.type.startsWith("image/")) return blob;
  const { default: imageCompression } = await import("browser-image-compression");
  const file = blob instanceof File ? blob : new File([blob], "flow-image.png", { type: blob.type });
  try {
    return await imageCompression(file, IMAGE_UPLOAD_OPTIONS);
  } catch {
    throw new Error("Não foi possível preparar a imagem. Tente uma foto em JPG, PNG ou WebP.");
  }
}