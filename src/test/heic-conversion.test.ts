import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";

function tools(primary: ReturnType<typeof vi.fn>, fallback: ReturnType<typeof vi.fn>) {
  const host = { CMS: { registerWidget: vi.fn() }, h: vi.fn(), createClass: vi.fn(), HeicTo: primary, heic2any: fallback, IFInclusaoImage: undefined as any };
  new Function("window", readFileSync("public/admin/multi-image-widget.js", "utf8"))(host);
  return host.IFInclusaoImage;
}
function mockDecode(ok = true) {
  vi.stubGlobal("URL", { createObjectURL: vi.fn(() => "blob:photo"), revokeObjectURL: vi.fn() });
  vi.stubGlobal("Image", class {
    naturalWidth = ok ? 120 : 0;
    naturalHeight = ok ? 80 : 0;
    onload?: () => void;
    onerror?: () => void;
    set src(_value: string) { queueMicrotask(() => ok ? this.onload?.() : this.onerror?.()); }
  });
}
const file = () => new File(["heic"], "foto.HEIC", { type: "image/heic" });
const jpeg = () => new Blob(["jpeg"], { type: "image/jpeg" });

describe("safe HEIC conversion", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("uses the modern decoder and serializes conversions across fields", async () => {
    mockDecode();
    let active = 0;
    let peak = 0;
    const primary = vi.fn(async () => {
      active++;
      peak = Math.max(peak, active);
      await new Promise(resolve => setTimeout(resolve, 5));
      active--;
      return jpeg();
    });
    const fallback = vi.fn();
    const api = tools(primary, fallback);
    const results = await Promise.all([api.fromHeic(file()), api.fromHeic(file()), api.fromHeic(file())]);
    expect(peak).toBe(1);
    expect(primary).toHaveBeenCalledTimes(3);
    expect(fallback).not.toHaveBeenCalled();
    expect(results.map(f => [f.name, f.type])).toEqual(Array(3).fill(["foto.jpg", "image/jpeg"]));
  });

  it("tries the legacy decoder if the modern decoder cannot read the original", async () => {
    mockDecode();
    const fallback = vi.fn().mockResolvedValue([jpeg()]);
    const converted = await tools(vi.fn().mockRejectedValue(new Error("unsupported")), fallback).fromHeic(file());
    expect(fallback).toHaveBeenCalledTimes(1);
    expect(converted.type).toBe("image/jpeg");
  });

  it("does not persist an empty conversion result", async () => {
    mockDecode();
    const api = tools(vi.fn().mockResolvedValue(new Blob([], { type: "image/jpeg" })), vi.fn().mockResolvedValue(undefined));
    const persist = vi.fn();
    await expect(api.fromHeic(file()).then((f: File) => api.prepareAndPersist({ onPersistMedia: persist }, f))).rejects.toThrow();
    expect(persist).not.toHaveBeenCalled();
  });

  it("rejects converted JPEG files the browser cannot decode", async () => {
    mockDecode(false);
    const api = tools(vi.fn().mockResolvedValue(jpeg()), vi.fn().mockResolvedValue(jpeg()));
    const persist = vi.fn();
    await expect(api.fromHeic(file()).then((f: File) => api.prepareAndPersist({ onPersistMedia: persist }, f))).rejects.toThrow();
    expect(persist).not.toHaveBeenCalled();
  });
});
