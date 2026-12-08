"use client";

import { usePlausible } from "next-plausible";
import { useEffect, useState } from "react";
import { useLocalStorage } from "@/hooks/use-local-storage";
import { OptionSelector } from "@/components/shared/option-selector";
import {
  DEVICE_NAMES,
  DEVICE_PRESETS,
  type DeviceName,
  type ImageFormat,
  IMAGE_FORMATS,
  LIMITS,
} from "@/lib/screenshot/options";

type Screenshot = {
  objectUrl: string;
  width: number;
  height: number;
  fileName: string;
};

const SCALES = [1, 2, 3, 4];

function formatDevice(device: DeviceName) {
  return device === "custom" ? "Custom" : DEVICE_PRESETS[device].label;
}

export function ScreenshotTool() {
  const plausible = usePlausible();

  const [url, setUrl] = useState("");
  const [device, setDevice] = useLocalStorage<DeviceName>(
    "screenshotTool_device",
    "desktop",
  );
  const [format, setFormat] = useLocalStorage<ImageFormat>(
    "screenshotTool_format",
    "png",
  );
  const [scale, setScale] = useLocalStorage<number>("screenshotTool_scale", 2);
  const [fullPage, setFullPage] = useLocalStorage<boolean>(
    "screenshotTool_fullPage",
    false,
  );
  const [darkMode, setDarkMode] = useLocalStorage<boolean>(
    "screenshotTool_darkMode",
    false,
  );
  const [customWidth, setCustomWidth] = useLocalStorage<number>(
    "screenshotTool_customWidth",
    1440,
  );
  const [customHeight, setCustomHeight] = useLocalStorage<number>(
    "screenshotTool_customHeight",
    900,
  );

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [screenshot, setScreenshot] = useState<Screenshot | null>(null);

  // Free the previous image when a new one replaces it
  useEffect(() => {
    return () => {
      if (screenshot) URL.revokeObjectURL(screenshot.objectUrl);
    };
  }, [screenshot]);

  const viewport =
    device === "custom"
      ? { width: customWidth, height: customHeight }
      : DEVICE_PRESETS[device];

  const handleCapture = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!url.trim() || loading) return;

    setLoading(true);
    setError(null);
    plausible("capture-website-screenshot");

    try {
      const response = await fetch("/api/screenshot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          url: url.trim(),
          device,
          format,
          scale,
          fullPage,
          colorScheme: darkMode ? "dark" : "light",
          ...(device === "custom"
            ? { width: customWidth, height: customHeight }
            : {}),
        }),
      });

      if (!response.ok) {
        const data = (await response.json().catch(() => null)) as {
          error?: string;
        } | null;
        throw new Error(data?.error ?? `Request failed (${response.status})`);
      }

      const blob = await response.blob();
      const disposition = response.headers.get("Content-Disposition") ?? "";
      const fileName =
        /filename="([^"]+)"/.exec(disposition)?.[1] ?? `screenshot.${format}`;

      setScreenshot({
        objectUrl: URL.createObjectURL(blob),
        width: Number(response.headers.get("X-Image-Width")) || 0,
        height: Number(response.headers.get("X-Image-Height")) || 0,
        fileName,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  const handleSave = () => {
    if (!screenshot) return;
    const link = document.createElement("a");
    link.href = screenshot.objectUrl;
    link.download = screenshot.fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const inputClass =
    "rounded-lg border border-white/20 bg-white/5 px-3 py-2 text-sm text-white placeholder:text-white/40 focus:border-blue-500 focus:outline-hidden";

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col items-center gap-6 p-6">
      <p className="text-center text-white">
        Take high resolution screenshots of any website. Desktop, tablet or
        mobile.
      </p>

      <form
        onSubmit={handleCapture}
        className="flex w-full max-w-xl flex-col gap-3 sm:flex-row"
      >
        <input
          type="text"
          inputMode="url"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://example.com"
          className={`${inputClass} grow`}
          aria-label="Website URL"
          autoFocus
        />
        <button
          type="submit"
          disabled={loading || !url.trim()}
          className="rounded-lg bg-blue-600 px-4 py-2 font-semibold text-white shadow-md transition-colors duration-200 hover:bg-blue-700 focus:ring-2 focus:ring-blue-500/75 focus:outline-hidden disabled:cursor-not-allowed disabled:opacity-50"
        >
          {loading ? "Capturing..." : "Capture"}
        </button>
      </form>

      <OptionSelector
        title="Device"
        options={DEVICE_NAMES}
        selected={device}
        onChange={setDevice}
        formatOption={formatDevice}
      />

      {device === "custom" && (
        <div className="flex items-center gap-2 text-sm text-white/60">
          <input
            type="number"
            min={LIMITS.minViewport}
            max={LIMITS.maxViewport}
            value={customWidth}
            onChange={(e) => setCustomWidth(Number(e.target.value))}
            className={`${inputClass} w-24`}
            aria-label="Viewport width"
          />
          ×
          <input
            type="number"
            min={LIMITS.minViewport}
            max={LIMITS.maxViewport}
            value={customHeight}
            onChange={(e) => setCustomHeight(Number(e.target.value))}
            className={`${inputClass} w-24`}
            aria-label="Viewport height"
          />
          px
        </div>
      )}

      <div className="flex flex-wrap justify-center gap-6">
        <OptionSelector
          title="Resolution"
          options={SCALES}
          selected={scale}
          onChange={setScale}
          formatOption={(option) => `${option}x`}
        />
        <OptionSelector
          title="Format"
          options={[...IMAGE_FORMATS]}
          selected={format}
          onChange={setFormat}
          formatOption={(option) => option.toUpperCase()}
        />
      </div>

      <div className="flex flex-wrap justify-center gap-6">
        <OptionSelector
          title="Capture"
          options={["viewport", "full page"]}
          selected={fullPage ? "full page" : "viewport"}
          onChange={(value) => setFullPage(value === "full page")}
          formatOption={(option) =>
            option.charAt(0).toUpperCase() + option.slice(1)
          }
        />
        <OptionSelector
          title="Color Scheme"
          options={["light", "dark"]}
          selected={darkMode ? "dark" : "light"}
          onChange={(value) => setDarkMode(value === "dark")}
          formatOption={(option) =>
            option.charAt(0).toUpperCase() + option.slice(1)
          }
        />
      </div>

      <div className="flex flex-col items-center rounded-lg bg-white/5 p-3">
        <span className="text-sm text-white/60">Output Size</span>
        <span className="font-medium text-white">
          {Math.round(viewport.width * scale)}px
          {!fullPage && ` × ${Math.round(viewport.height * scale)}px`}
        </span>
      </div>

      {error && (
        <p className="rounded-lg border border-red-500/40 bg-red-500/10 px-4 py-2 text-sm text-red-300">
          {error}
        </p>
      )}

      {screenshot && !loading && (
        <div className="flex w-full flex-col items-center gap-4">
          <img
            src={screenshot.objectUrl}
            alt={`Screenshot of ${url}`}
            className="max-h-[70vh] w-auto max-w-full rounded-lg border border-white/10 object-contain object-top"
          />
          <p className="text-sm text-white/60">
            {screenshot.width} × {screenshot.height}
          </p>
          <button
            onClick={handleSave}
            className="rounded-lg bg-green-700 px-4 py-2 text-sm font-semibold text-white shadow-md transition-colors duration-200 hover:bg-green-800 focus:ring-2 focus:ring-green-400/75 focus:outline-hidden"
          >
            Save Image
          </button>
        </div>
      )}
    </div>
  );
}
