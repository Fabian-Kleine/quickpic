// Shared between the screenshot API route and the client tool.
// Keep this file free of Node-only imports.

export type DevicePreset = {
  label: string;
  width: number;
  height: number;
  /** Default device pixel ratio for this device */
  scale: number;
  isMobile: boolean;
  hasTouch: boolean;
  userAgent?: string;
};

const IPHONE_UA =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";
const ANDROID_UA =
  "Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36";
const IPAD_UA =
  "Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";

export const DEVICE_PRESETS = {
  desktop: {
    label: "Desktop",
    width: 1440,
    height: 900,
    scale: 2,
    isMobile: false,
    hasTouch: false,
  },
  "desktop-hd": {
    label: "Desktop HD",
    width: 1920,
    height: 1080,
    scale: 2,
    isMobile: false,
    hasTouch: false,
  },
  laptop: {
    label: "Laptop",
    width: 1280,
    height: 800,
    scale: 2,
    isMobile: false,
    hasTouch: false,
  },
  tablet: {
    label: "Tablet",
    width: 820,
    height: 1180,
    scale: 2,
    isMobile: true,
    hasTouch: true,
    userAgent: IPAD_UA,
  },
  mobile: {
    label: "iPhone",
    width: 393,
    height: 852,
    scale: 3,
    isMobile: true,
    hasTouch: true,
    userAgent: IPHONE_UA,
  },
  android: {
    label: "Android",
    width: 412,
    height: 915,
    scale: 3,
    isMobile: true,
    hasTouch: true,
    userAgent: ANDROID_UA,
  },
} satisfies Record<string, DevicePreset>;

export type DeviceName = keyof typeof DEVICE_PRESETS | "custom";
export const DEVICE_NAMES = [
  ...Object.keys(DEVICE_PRESETS),
  "custom",
] as DeviceName[];

export const IMAGE_FORMATS = ["png", "jpeg", "webp"] as const;
export type ImageFormat = (typeof IMAGE_FORMATS)[number];

export const COLOR_SCHEMES = ["light", "dark"] as const;
export type ColorScheme = (typeof COLOR_SCHEMES)[number];

export const LIMITS = {
  minViewport: 200,
  maxViewport: 3840,
  minScale: 1,
  maxScale: 4,
  maxDelayMs: 10_000,
  /** Chromium cannot reliably capture images taller than this (device pixels) */
  maxCapturePixels: 16_384,
} as const;

export type ScreenshotOptions = {
  url: string;
  device: DeviceName;
  width: number;
  height: number;
  scale: number;
  isMobile: boolean;
  hasTouch: boolean;
  userAgent?: string;
  format: ImageFormat;
  quality: number;
  fullPage: boolean;
  colorScheme: ColorScheme;
  delayMs: number;
};

export class ScreenshotOptionsError extends Error {}

type RawInput = Record<string, unknown>;

function num(value: unknown, name: string): number | undefined {
  if (value === undefined || value === null || value === "") return undefined;
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n)) {
    throw new ScreenshotOptionsError(`"${name}" must be a number`);
  }
  return n;
}

function bool(value: unknown): boolean | undefined {
  if (value === undefined || value === null || value === "") return undefined;
  if (typeof value === "boolean") return value;
  return ["1", "true", "yes", "on"].includes(str(value, "").toLowerCase());
}

function str(value: unknown, fallback: string): string {
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }
  return fallback;
}

function clamp(n: number, min: number, max: number) {
  return Math.min(max, Math.max(min, n));
}

function normalizeUrl(raw: unknown): string {
  if (typeof raw !== "string" || raw.trim() === "") {
    throw new ScreenshotOptionsError('"url" is required');
  }
  let value = raw.trim();
  if (!/^[a-z][a-z\d+\-.]*:\/\//i.test(value)) value = `https://${value}`;
  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    throw new ScreenshotOptionsError('"url" is not a valid URL');
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new ScreenshotOptionsError("Only http and https URLs are supported");
  }
  if (parsed.username || parsed.password) {
    throw new ScreenshotOptionsError("URLs with credentials are not allowed");
  }
  return parsed.toString();
}

/**
 * Validates and normalizes raw request input (query params or JSON body)
 * into a complete set of screenshot options.
 */
export function parseScreenshotOptions(input: RawInput): ScreenshotOptions {
  const url = normalizeUrl(input.url);

  const deviceRaw = str(input.device, "desktop").toLowerCase();
  if (!DEVICE_NAMES.includes(deviceRaw as DeviceName)) {
    throw new ScreenshotOptionsError(
      `"device" must be one of: ${DEVICE_NAMES.join(", ")}`,
    );
  }
  const device = deviceRaw as DeviceName;
  const preset: DevicePreset =
    device === "custom" ? DEVICE_PRESETS.desktop : DEVICE_PRESETS[device];

  const width = Math.round(
    clamp(
      num(input.width, "width") ?? preset.width,
      LIMITS.minViewport,
      LIMITS.maxViewport,
    ),
  );
  const height = Math.round(
    clamp(
      num(input.height, "height") ?? preset.height,
      LIMITS.minViewport,
      LIMITS.maxViewport,
    ),
  );
  const scale = clamp(
    num(input.scale, "scale") ?? preset.scale,
    LIMITS.minScale,
    LIMITS.maxScale,
  );

  const isMobile = bool(input.mobile) ?? preset.isMobile;
  const hasTouch = bool(input.touch) ?? preset.hasTouch;

  const formatRaw = str(input.format, "png").toLowerCase();
  const format = (formatRaw === "jpg" ? "jpeg" : formatRaw) as ImageFormat;
  if (!IMAGE_FORMATS.includes(format)) {
    throw new ScreenshotOptionsError(
      `"format" must be one of: ${IMAGE_FORMATS.join(", ")}`,
    );
  }
  const quality = Math.round(
    clamp(num(input.quality, "quality") ?? 90, 1, 100),
  );

  const colorSchemeRaw = str(input.colorScheme, "light").toLowerCase();
  if (!COLOR_SCHEMES.includes(colorSchemeRaw as ColorScheme)) {
    throw new ScreenshotOptionsError('"colorScheme" must be "light" or "dark"');
  }

  const delayMs = Math.round(
    clamp(num(input.delay, "delay") ?? 0, 0, LIMITS.maxDelayMs),
  );

  return {
    url,
    device,
    width,
    height,
    scale,
    isMobile,
    hasTouch,
    userAgent: preset.userAgent,
    format,
    quality,
    fullPage: bool(input.fullPage) ?? false,
    colorScheme: colorSchemeRaw as ColorScheme,
    delayMs,
  };
}
