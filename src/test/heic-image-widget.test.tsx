import React from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";

function loadSingleImageControl() {
  const widgets: Record<string, React.ComponentType<any>> = {};
  const host: Record<string, any> = {
    CMS: { registerWidget: vi.fn((name, control) => { widgets[name] = control; }) },
    h: React.createElement,
    heic2any: (globalThis as any).heic2any,
    HeicTo: (globalThis as any).HeicTo,
    createClass: (spec: any) => {
      class Widget extends React.Component<any, any> {
        constructor(props: any) {
          super(props);
          Object.keys(spec).forEach((key) => { (this as any)[key] = spec[key].bind(this); });
          this.state = spec.getInitialState?.call(this) ?? {};
        }
        render() { return spec.render.call(this); }
      }
      return Widget;
    },
  };
  new Function("window", readFileSync("public/admin/multi-image-widget.js", "utf8"))(host);
  new Function("window", readFileSync("public/admin/heic-image-widget.js", "utf8"))(host);
  if (!widgets.heicimage) throw new Error("Single-image widget was not registered");
  return widgets.heicimage;
}

const field = { get: (k: string) => ({ public_folder: "/fotos" } as Record<string, string>)[k] };

function select(container: HTMLElement, file: File) {
  const input = container.querySelector("input");
  if (!input) throw new Error("Missing selection input");
  fireEvent.change(input, { target: { files: [file] } });
}

describe("single-image HEIC upload", () => {
  afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

  it("converts HEIC to JPG and associates the generated URL with the photo", async () => {
    vi.stubGlobal("Image", class {
      naturalWidth = 100;
      naturalHeight = 80;
      onload?: () => void;
      set src(_value: string) { queueMicrotask(() => this.onload?.()); }
    });
    vi.stubGlobal("URL", { createObjectURL: vi.fn(() => "blob:converted"), revokeObjectURL: vi.fn() });
    vi.stubGlobal("heic2any", vi.fn().mockResolvedValue(new Blob(["jpg"], { type: "image/jpeg" })));
    const Control = loadSingleImageControl();
    const persist = vi.fn().mockResolvedValue({ type: "ADD_DRAFT_ENTRY_MEDIA_FILE" });
    const changed = vi.fn();
    const { container } = render(<Control value="" onChange={changed} onPersistMedia={persist} field={field} />);

    select(container, new File(["heic"], "retrato.HEIC", { type: "image/heic" }));
    fireEvent.click(await screen.findByRole("button", { name: "Adicionar foto" }));

    await waitFor(() => expect(changed).toHaveBeenCalledTimes(1));
    expect(persist.mock.calls[0][0].name).toMatch(/-retrato\.jpg$/);
    expect(persist.mock.calls[0][0].type).toBe("image/jpeg");
    expect(changed).toHaveBeenCalledWith(`/fotos/${persist.mock.calls[0][0].name}`);
  });

  it("keeps an ordinary JPG unchanged", async () => {
    vi.stubGlobal("URL", { createObjectURL: vi.fn(() => "blob:jpg"), revokeObjectURL: vi.fn() });
    const heic2any = vi.fn();
    vi.stubGlobal("heic2any", heic2any);
    const Control = loadSingleImageControl();
    const persist = vi.fn().mockResolvedValue({});
    const { container } = render(<Control value="" onChange={vi.fn()} onPersistMedia={persist} field={field} />);

    select(container, new File(["jpg"], "evento.jpg", { type: "image/jpeg" }));
    fireEvent.click(await screen.findByRole("button", { name: "Adicionar foto" }));

    await waitFor(() => expect(persist).toHaveBeenCalledTimes(1));
    expect(heic2any).not.toHaveBeenCalled();
    expect(persist.mock.calls[0][0].name).toMatch(/-evento\.jpg$/);
  });

  it("shows a clear error and keeps the preview when persistence fails", async () => {
    vi.stubGlobal("URL", { createObjectURL: vi.fn(() => "blob:preview"), revokeObjectURL: vi.fn() });
    const Control = loadSingleImageControl();
    const persist = vi.fn().mockResolvedValue({ type: "MEDIA_PERSIST_FAILURE" });
    const changed = vi.fn();
    const { container } = render(<Control value="" onChange={changed} onPersistMedia={persist} field={field} />);

    select(container, new File(["jpg"], "palestra.jpg", { type: "image/jpeg" }));
    fireEvent.click(await screen.findByRole("button", { name: "Adicionar foto" }));

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain('Não foi possível adicionar a foto "palestra.jpg"');
    expect(changed).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Adicionar foto" })).toBeTruthy();
    expect(screen.getByAltText("palestra.jpg")).toBeTruthy();
  });
});
