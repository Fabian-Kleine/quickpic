import { captureScreenshot } from "@/lib/screenshot/capture";
import {
  parseScreenshotOptions,
  ScreenshotOptionsError,
} from "@/lib/screenshot/options";
import { BlockedUrlError } from "@/lib/screenshot/url-guard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Website screenshot API.
 *
 * GET  /api/screenshot?url=example.com&device=mobile&format=png&scale=3
 * POST /api/screenshot  { "url": "example.com", "device": "desktop", ... }
 *
 * Options:
 *   url          (required) http(s) URL, protocol optional
 *   device       desktop | desktop-hd | laptop | tablet | mobile | android | custom
 *   width/height viewport size in CSS pixels (overrides the device preset)
 *   scale        device pixel ratio 1-4 (output = viewport * scale)
 *   mobile/touch emulate a mobile / touch device (overrides the preset)
 *   format       png | jpeg | webp
 *   quality      1-100 (jpeg / webp only)
 *   fullPage     capture the whole scrollable page
 *   colorScheme  light | dark
 *   delay        extra wait after load in ms (max 10000)
 *   download     respond with Content-Disposition: attachment
 */

function errorResponse(message: string, status: number) {
  return Response.json({ error: message }, { status });
}

function fileNameFor(url: string, device: string, format: string) {
  const host = new URL(url).hostname.replace(/[^a-z0-9.-]/gi, "_");
  return `${host}-${device}.${format === "jpeg" ? "jpg" : format}`;
}

async function handle(input: Record<string, unknown>) {
  let options;
  try {
    options = parseScreenshotOptions(input);
  } catch (error) {
    if (error instanceof ScreenshotOptionsError) {
      return errorResponse(error.message, 400);
    }
    throw error;
  }

  try {
    const { image, width, height } = await captureScreenshot(options);
    const download = ["1", "true"].includes(String(input.download));
    const fileName = fileNameFor(options.url, options.device, options.format);

    return new Response(Buffer.from(image), {
      headers: {
        "Content-Type": `image/${options.format}`,
        "Content-Disposition": `${download ? "attachment" : "inline"}; filename="${fileName}"`,
        "Cache-Control": "no-store",
        "X-Image-Width": String(width),
        "X-Image-Height": String(height),
      },
    });
  } catch (error) {
    if (error instanceof BlockedUrlError) {
      return errorResponse(error.message, 403);
    }
    const message = error instanceof Error ? error.message : "Unknown error";
    console.error("[screenshot] capture failed:", message);
    if (/timeout/i.test(message)) {
      return errorResponse("The page took too long to load", 504);
    }
    if (message.includes("net::ERR_")) {
      return errorResponse(`Could not load the page (${message})`, 502);
    }
    return errorResponse("Failed to capture screenshot", 500);
  }
}

export async function GET(request: Request) {
  const params = Object.fromEntries(new URL(request.url).searchParams);
  return handle(params);
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse("Request body must be valid JSON", 400);
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return errorResponse("Request body must be a JSON object", 400);
  }
  return handle(body as Record<string, unknown>);
}
