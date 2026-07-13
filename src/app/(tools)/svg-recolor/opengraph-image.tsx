import { GenerateImage } from "@/app/utils/og-generator";

export const runtime = "edge";

export const alt = "SVG Color Changer - QuickPic";
export const contentType = "image/png";

export const size = {
  width: 1200,
  height: 630,
};

// Image generation
export default async function Image() {
  return await GenerateImage({
    title: "SVG 🎨 Recolor",
    description: "Change the color of any SVG.",
  });
}
