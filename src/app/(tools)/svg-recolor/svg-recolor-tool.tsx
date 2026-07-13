"use client";
import { usePlausible } from "next-plausible";
import { useMemo } from "react";
import { useLocalStorage } from "@/hooks/use-local-storage";
import { recolorSvg } from "@/lib/svg-utils";

import { UploadBox } from "@/components/shared/upload-box";
import { SVGRenderer } from "@/components/shared/svg-renderer";
import { ColorSelector } from "@/components/color-selector";
import {
  type FileUploaderResult,
  useFileUploader,
} from "@/hooks/use-file-uploader";
import { FileDropzone } from "@/components/shared/file-dropzone";

function SaveAsSvgButton({
  svgContent,
  fileName,
}: {
  svgContent: string;
  fileName: string;
}) {
  const plausible = usePlausible();

  const saveSvg = () => {
    const blob = new Blob([svgContent], { type: "image/svg+xml" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${fileName.replace(".svg", "")}-recolored.svg`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <button
      onClick={() => {
        plausible("recolor-svg");
        saveSvg();
      }}
      className="rounded-lg bg-green-700 px-4 py-2 text-sm font-semibold text-white shadow-md transition-colors duration-200 hover:bg-green-800 focus:ring-2 focus:ring-green-400/75 focus:outline-hidden"
    >
      Save as SVG
    </button>
  );
}

function SVGRecolorToolCore(props: { fileUploaderProps: FileUploaderResult }) {
  const { rawContent, imageMetadata, handleFileUploadEvent, cancel } =
    props.fileUploaderProps;

  const [color, setColor] = useLocalStorage<string>(
    "svgRecolor_color",
    "#ffffff",
  );

  const recoloredContent = useMemo(
    () => recolorSvg(rawContent, color),
    [rawContent, color],
  );

  if (!imageMetadata)
    return (
      <UploadBox
        title="Change the color of any SVG. Fast and free."
        subtitle="Paste an SVG file or raw SVG code with Ctrl+V"
        description="Upload SVG"
        accept=".svg"
        onChange={handleFileUploadEvent}
      />
    );

  return (
    <div className="mx-auto flex max-w-2xl flex-col items-center justify-center gap-6 p-6">
      {/* Preview Section */}
      <div className="flex w-full items-center justify-center gap-8 rounded-xl p-6">
        <div className="flex flex-col items-center gap-2">
          <span className="text-sm text-white/60">Original</span>
          <SVGRenderer svgContent={rawContent} />
        </div>
        <div className="flex flex-col items-center gap-2">
          <span className="text-sm text-white/60">Recolored</span>
          <SVGRenderer svgContent={recoloredContent} />
        </div>
      </div>
      <p className="text-lg font-medium text-white/80">{imageMetadata.name}</p>

      {/* Color Controls */}
      <ColorSelector title="New Color" color={color} onChange={setColor} />

      {/* Action Buttons */}
      <div className="flex gap-3">
        <button
          onClick={cancel}
          className="rounded-lg bg-red-700 px-4 py-2 text-sm font-medium text-white/90 transition-colors hover:bg-red-800"
        >
          Cancel
        </button>
        <SaveAsSvgButton
          svgContent={recoloredContent}
          fileName={imageMetadata.name}
        />
      </div>
    </div>
  );
}

export function SVGRecolorTool() {
  const fileUploaderProps = useFileUploader();
  return (
    <FileDropzone
      setCurrentFile={fileUploaderProps.handleFileUpload}
      acceptedFileTypes={["image/svg+xml", ".svg"]}
      dropText="Drop SVG file"
    >
      <SVGRecolorToolCore fileUploaderProps={fileUploaderProps} />
    </FileDropzone>
  );
}
