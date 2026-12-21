import type { ErrorLevel } from "qrdx";
import { getQRSymbol } from "qrdx";
import { useEffect, useState } from "react";

/**
 * Whether `value` fits in a QR code at error correction `level`. The engine
 * throws when the text needs more than the largest QR code (version 40)
 * holds at that level, so this asks the same encoder the preview and the
 * added image use.
 */
export function fitsInQRCode(value: string, level: ErrorLevel): boolean {
  try {
    getQRSymbol({ value, level });
    return true;
  } catch {
    return false;
  }
}

/**
 * Whether `text` is an https web address with a host. Canva's sandbox loads
 * images only over https (its Content Security Policy), so an http logo
 * could never show.
 */
export function isHttpsAddress(text: string): boolean {
  try {
    const url = new URL(text);
    return url.protocol === "https:" && url.hostname !== "";
  } catch {
    return false;
  }
}

/** How long a logo gets to load before the app calls it unusable. */
const LOGO_LOAD_TIMEOUT_MS = 10_000;

/**
 * Whether the image at `src` loads and can be drawn into the exported PNG.
 * The export loads the logo the same way (anonymous CORS, then a canvas),
 * so an image whose server doesn't allow that would leave a blank space
 * where the logo goes.
 */
export function imageLoadsForExport(src: string): Promise<boolean> {
  return new Promise((resolve) => {
    const img = new Image();
    const finish = (loads: boolean) => {
      clearTimeout(timeout);
      img.onload = null;
      img.onerror = null;
      resolve(loads);
    };
    const timeout = setTimeout(() => finish(false), LOGO_LOAD_TIMEOUT_MS);
    img.crossOrigin = "anonymous";
    img.onload = () => {
      try {
        // A canvas the image taints (no CORS) throws on read-back.
        const canvas = document.createElement("canvas");
        canvas.width = 1;
        canvas.height = 1;
        canvas.getContext("2d")?.drawImage(img, 0, 0, 1, 1);
        canvas.toDataURL();
        finish(img.naturalWidth > 0 || img.width > 0);
      } catch {
        finish(false);
      }
    };
    img.onerror = () => finish(false);
    img.src = src;
  });
}

/**
 * - `none`: no address entered (the app uses its own logo)
 * - `invalid`: not an https web address
 * - `checking`: being loaded
 * - `ok`: loads and can go into the export
 * - `unusable`: doesn't load, or its server doesn't allow it in the export
 */
export type LogoStatus = "none" | "invalid" | "checking" | "ok" | "unusable";

/** Waits this long after the last keystroke before loading the image. */
const LOGO_CHECK_DELAY_MS = 400;

/** The status of the logo address the user typed, checked as they type. */
export function useLogoStatus(address: string): LogoStatus {
  const wellFormed = isHttpsAddress(address);
  const [checked, setChecked] = useState<{
    address: string;
    loads: boolean;
  } | null>(null);

  useEffect(() => {
    if (!wellFormed) return;
    let current = true;
    const timer = setTimeout(() => {
      imageLoadsForExport(address).then((loads) => {
        if (current) setChecked({ address, loads });
      });
    }, LOGO_CHECK_DELAY_MS);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [address, wellFormed]);

  if (address === "") return "none";
  if (!wellFormed) return "invalid";
  if (checked?.address !== address) return "checking";
  return checked.loads ? "ok" : "unusable";
}
