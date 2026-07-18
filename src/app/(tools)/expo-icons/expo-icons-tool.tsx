"use client";

import { usePlausible } from "next-plausible";
import { useEffect, useMemo, useState } from "react";
import { useLocalStorage } from "@/hooks/use-local-storage";
import { UploadBox } from "@/components/shared/upload-box";
import { OptionSelector } from "@/components/shared/option-selector";
import { FileDropzone } from "@/components/shared/file-dropzone";
import {
  type FileUploaderResult,
  useFileUploader,
} from "@/hooks/use-file-uploader";
import { createZip } from "@/lib/zip";

type BackgroundColor = "white" | "black";

interface AssetSpec {
  name: string;
  description: string;
  size: number;
  /** Background fill. `null` keeps the layer transparent. */
  background: "solid" | "transparent";
  /** Fraction of the canvas kept empty around the artwork (per side). */
  padding: number;
  /** When true, draw only the background (no source artwork). */
  backgroundOnly?: boolean;
  /** When set, render the artwork as a flat silhouette in this color. */
  monochrome?: boolean;
}

const ASSETS: AssetSpec[] = [
  {
    name: "icon.png",
    description: "Main app icon at full resolution",
    size: 1024,
    background: "solid",
    padding: 0,
  },
  {
    name: "splash-icon.png",
    description: "Icon shown on the splash / loading screen",
    size: 1024,
    background: "solid",
    padding: 0.2,
  },
  {
    name: "favicon.png",
    description: "Browser tab favicon",
    size: 48,
    background: "solid",
    padding: 0,
  },
  {
    name: "android-icon-background.png",
    description: "Android adaptive icon background layer",
    size: 512,
    background: "solid",
    padding: 0,
    backgroundOnly: true,
  },
  {
    name: "android-icon-foreground.png",
    description: "Android adaptive icon foreground layer",
    size: 512,
    background: "transparent",
    padding: 0.25,
  },
  {
    name: "android-icon-monochrome.png",
    description: "Android themed (monochrome) icon layer",
    size: 432,
    background: "transparent",
    padding: 0.25,
    monochrome: true,
  },
];

interface GeneratedAsset {
  spec: AssetSpec;
  dataUrl: string;
  blob: Blob;
}

function renderAsset(
  spec: AssetSpec,
  img: HTMLImageElement,
  backgroundColor: BackgroundColor,
): Promise<GeneratedAsset> {
  return new Promise((resolve, reject) => {
    const canvas = document.createElement("canvas");
    canvas.width = spec.size;
    canvas.height = spec.size;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      reject(new Error("Failed to get canvas context"));
      return;
    }

    if (spec.background === "solid") {
      ctx.fillStyle = backgroundColor;
      ctx.fillRect(0, 0, spec.size, spec.size);
    }

    if (!spec.backgroundOnly) {
      // "Contain" fit within the padded safe area, centered.
      const safe = spec.size * (1 - spec.padding * 2);
      const scale = Math.min(safe / img.width, safe / img.height);
      const drawWidth = img.width * scale;
      const drawHeight = img.height * scale;
      const x = (spec.size - drawWidth) / 2;
      const y = (spec.size - drawHeight) / 2;

      ctx.drawImage(img, x, y, drawWidth, drawHeight);

      if (spec.monochrome) {
        // Keep the artwork's alpha silhouette, recolor it to a flat white.
        ctx.globalCompositeOperation = "source-in";
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, spec.size, spec.size);
        ctx.globalCompositeOperation = "source-over";
      }
    }

    canvas.toBlob((blob) => {
      if (!blob) {
        reject(new Error(`Failed to render ${spec.name}`));
        return;
      }
      resolve({ spec, dataUrl: canvas.toDataURL("image/png"), blob });
    }, "image/png");
  });
}

function ExpoIconsToolCore(props: { fileUploaderProps: FileUploaderResult }) {
  const { imageContent, imageMetadata, handleFileUploadEvent, cancel } =
    props.fileUploaderProps;

  const [backgroundColor, setBackgroundColor] =
    useLocalStorage<BackgroundColor>("expoIcons_backgroundColor", "white");

  const [assets, setAssets] = useState<GeneratedAsset[]>([]);
  const plausible = usePlausible();

  useEffect(() => {
    if (!imageContent || !imageMetadata) return;

    let cancelled = false;
    const img = new Image();
    img.onload = async () => {
      const generated = await Promise.all(
        ASSETS.map((spec) => renderAsset(spec, img, backgroundColor)),
      );
      if (!cancelled) setAssets(generated);
    };
    img.src = imageContent;

    return () => {
      cancelled = true;
    };
  }, [imageContent, imageMetadata, backgroundColor]);

  const baseName = useMemo(() => {
    if (!imageMetadata) return "expo-icons";
    const name = imageMetadata.name;
    const dot = name.lastIndexOf(".");
    return dot > 0 ? name.substring(0, dot) : name;
  }, [imageMetadata]);

  const downloadSingle = (asset: GeneratedAsset) => {
    const link = document.createElement("a");
    link.href = asset.dataUrl;
    link.download = asset.spec.name;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const downloadAll = async () => {
    if (assets.length === 0) return;
    plausible("generate-expo-icons");

    const entries = await Promise.all(
      assets.map(async (asset) => ({
        name: asset.spec.name,
        data: new Uint8Array(await asset.blob.arrayBuffer()),
      })),
    );

    const zip = createZip(entries);
    const url = URL.createObjectURL(zip);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${baseName}-expo-icons.zip`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  if (!imageMetadata) {
    return (
      <UploadBox
        title="Generate every icon your Expo app needs from a single image."
        subtitle="Upload a square PNG or SVG (paste from clipboard works too)"
        description="Upload Image"
        accept="image/*,.svg"
        onChange={handleFileUploadEvent}
      />
    );
  }

  return (
    <div className="mx-auto flex max-w-3xl flex-col items-center justify-center gap-6 p-6">
      <p className="text-lg font-medium text-white/80">{imageMetadata.name}</p>

      <div className="flex gap-6 text-base">
        <div className="flex flex-col items-center rounded-lg bg-white/5 p-3">
          <span className="text-sm text-white/60">Source</span>
          <span className="font-medium text-white">
            {imageMetadata.width} × {imageMetadata.height}
          </span>
        </div>
        <div className="flex flex-col items-center rounded-lg bg-white/5 p-3">
          <span className="text-sm text-white/60">Files</span>
          <span className="font-medium text-white">{ASSETS.length}</span>
        </div>
      </div>

      <OptionSelector
        title="Background Color"
        options={["white", "black"]}
        selected={backgroundColor}
        onChange={setBackgroundColor}
        formatOption={(option) =>
          option.charAt(0).toUpperCase() + option.slice(1)
        }
      />

      <div className="grid w-full grid-cols-2 gap-4 sm:grid-cols-3">
        {assets.map((asset) => (
          <button
            key={asset.spec.name}
            onClick={() => downloadSingle(asset)}
            title={`Download ${asset.spec.name}`}
            className="group flex flex-col items-center gap-2 rounded-xl bg-white/5 p-3 transition-colors hover:bg-white/10"
          >
            <div className="flex h-24 w-24 items-center justify-center overflow-hidden rounded-lg bg-[conic-gradient(#808080_90deg,transparent_90deg_180deg,#808080_180deg_270deg,transparent_270deg)] bg-size-[16px_16px]">
              <img
                src={asset.dataUrl}
                alt={asset.spec.name}
                className="max-h-24 max-w-24"
              />
            </div>
            <span className="text-center text-xs font-medium text-white/90 group-hover:text-white">
              {asset.spec.name}
            </span>
            <span className="text-center text-[11px] text-white/50">
              {asset.spec.size}×{asset.spec.size}
            </span>
          </button>
        ))}
      </div>

      <div className="flex gap-3">
        <button
          onClick={cancel}
          className="rounded-lg bg-red-700 px-4 py-2 text-sm font-medium text-white/90 transition-colors hover:bg-red-800"
        >
          Cancel
        </button>
        <button
          onClick={() => void downloadAll()}
          disabled={assets.length === 0}
          className="rounded-lg bg-green-700 px-4 py-2 text-sm font-semibold text-white shadow-md transition-colors duration-200 hover:bg-green-800 focus:ring-2 focus:ring-green-400/75 focus:outline-hidden disabled:cursor-not-allowed disabled:opacity-50"
        >
          Download All (.zip)
        </button>
      </div>
    </div>
  );
}

export function ExpoIconsTool() {
  const fileUploaderProps = useFileUploader();

  return (
    <FileDropzone
      setCurrentFile={fileUploaderProps.handleFileUpload}
      acceptedFileTypes={["image/*", ".jpg", ".jpeg", ".png", ".webp", ".svg"]}
      dropText="Drop image file"
    >
      <ExpoIconsToolCore fileUploaderProps={fileUploaderProps} />
    </FileDropzone>
  );
}
