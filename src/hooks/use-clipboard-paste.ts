"use client";

import { useEffect, useCallback } from "react";
import { isSvgMarkup } from "@/lib/svg-utils";

interface UseClipboardPasteProps {
  onPaste: (file: File) => void;
  acceptedFileTypes: string[];
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return (
    target instanceof HTMLInputElement ||
    target instanceof HTMLTextAreaElement ||
    target.isContentEditable
  );
}

export function useClipboardPaste({
  onPaste,
  acceptedFileTypes,
}: UseClipboardPasteProps) {
  const handlePaste = useCallback(
    async (event: ClipboardEvent) => {
      const items = event.clipboardData?.items;
      if (!items) return;

      for (const item of Array.from(items)) {
        if (item.type.startsWith("image/")) {
          const file = item.getAsFile();
          if (!file) continue;

          const isAcceptedType = acceptedFileTypes.some(
            (type) =>
              type === "image/*" ||
              type === item.type ||
              file.name.toLowerCase().endsWith(type.replace("*", "")),
          );

          if (isAcceptedType) {
            event.preventDefault();
            onPaste(file);
            return;
          }
        }
      }

      // Fall back to raw SVG markup pasted as text (e.g. copied from an
      // editor), unless the user is pasting into a text field.
      const acceptsSvg = acceptedFileTypes.some(
        (type) =>
          type === "image/*" || type === "image/svg+xml" || type === ".svg",
      );
      if (!acceptsSvg || isEditableTarget(event.target)) return;

      const text = event.clipboardData?.getData("text/plain");
      if (text && isSvgMarkup(text)) {
        event.preventDefault();
        const file = new File([text], "pasted.svg", { type: "image/svg+xml" });
        onPaste(file);
      }
    },
    [onPaste, acceptedFileTypes],
  );

  useEffect(() => {
    const handler = (event: ClipboardEvent) => {
      void handlePaste(event);
    };

    document.addEventListener("paste", handler);
    return () => document.removeEventListener("paste", handler);
  }, [handlePaste]);
}
