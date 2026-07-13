const NON_RECOLORABLE_VALUES = new Set([
  "none",
  "transparent",
  "inherit",
  "context-fill",
  "context-stroke",
]);

const COLOR_PROPERTIES = ["fill", "stroke", "stop-color"] as const;

function isRecolorable(value: string) {
  const normalized = value.trim().toLowerCase();
  return (
    normalized.length > 0 &&
    !normalized.startsWith("url(") &&
    !NON_RECOLORABLE_VALUES.has(normalized)
  );
}

/**
 * Replaces every visible fill/stroke/stop-color in an SVG with the given
 * color. Values like "none" or gradient references are left untouched so
 * stroke-only icons keep their shape. SVGs that rely on the implicit black
 * fill get an explicit fill on the root element instead.
 */
export function recolorSvg(svgContent: string, color: string): string {
  // No-op during SSR prerendering and while no SVG is loaded yet
  if (!svgContent.trim() || typeof DOMParser === "undefined") {
    return svgContent;
  }

  const parser = new DOMParser();
  const svgDoc = parser.parseFromString(svgContent, "image/svg+xml");
  if (svgDoc.querySelector("parsererror")) return svgContent;

  const svgElement = svgDoc.documentElement;
  let recoloredAny = false;

  const recolorStyleText = (css: string) =>
    css.replace(
      /(fill|stroke|stop-color)(\s*:\s*)([^;}"']+)/gi,
      (match, property: string, separator: string, value: string) => {
        if (!isRecolorable(value)) return match;
        recoloredAny = true;
        return `${property}${separator}${color}`;
      },
    );

  for (const element of [
    svgElement,
    ...Array.from(svgElement.querySelectorAll("*")),
  ]) {
    if (element.tagName === "style") {
      element.textContent = recolorStyleText(element.textContent ?? "");
      continue;
    }

    for (const property of COLOR_PROPERTIES) {
      const value = element.getAttribute(property);
      if (value && isRecolorable(value)) {
        element.setAttribute(property, color);
        recoloredAny = true;
      }
    }

    const inlineStyle = element.getAttribute("style");
    if (inlineStyle) {
      element.setAttribute("style", recolorStyleText(inlineStyle));
    }
  }

  if (!recoloredAny) {
    svgElement.setAttribute("fill", color);
  }

  return new XMLSerializer().serializeToString(svgDoc);
}

/** Checks whether a pasted string looks like standalone SVG markup. */
export function isSvgMarkup(text: string): boolean {
  const trimmed = text.trim();
  if (!trimmed.startsWith("<")) return false;
  // Allow an XML declaration, doctype or comments before the root element
  return /^(<\?xml[\s\S]*?\?>\s*|<!DOCTYPE[\s\S]*?>\s*|<!--[\s\S]*?-->\s*)*<svg[\s>]/i.test(
    trimmed,
  );
}
