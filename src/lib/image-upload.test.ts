import { beforeEach, describe, expect, it, vi } from "vitest";
import { compressUploadImage } from "./image-upload";

const compress = vi.hoisted(() => vi.fn());
vi.mock("browser-image-compression", () => ({ default: compress }));
beforeEach(() => compress.mockReset());

describe("Image preparation before upload", () => {
  it("passes bounded size, dimensions and quality to the compressor", async () => {
    const photo = new File(["original"], "photo.jpg", { type: "image/jpeg" });
    const result = new File(["small"], "photo.jpg", { type: "image/jpeg" });
    compress.mockResolvedValueOnce(result);
    expect(await compressUploadImage(photo)).toBe(result);
    expect(compress).toHaveBeenCalledWith(photo, {
      maxSizeMB: 1, maxWidthOrHeight: 1920, initialQuality: 0.82, useWebWorker: true, preserveExif: false,
    });
  });
  it("does not send a failed compression result to storage", async () => {
    compress.mockRejectedValueOnce(new Error("decode failed"));
    await expect(compressUploadImage(new File(["invalid"], "photo.jpg", { type: "image/jpeg" }))).rejects.toThrow();
  });
  it("leaves video files intact instead of treating them as images", async () => {
    const video = new Blob(["video"], { type: "video/mp4" });
    expect(await compressUploadImage(video)).toBe(video);
    expect(compress).not.toHaveBeenCalled();
  });
});