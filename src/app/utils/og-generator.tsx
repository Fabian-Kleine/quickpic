import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

// Image metadata
export const size = {
  width: 1200,
  height: 630,
};

// Image generation
export async function GenerateImage(params: {
  title: string;
  description?: string;
}) {
  // Fonts
  const interSemiBold = readFile(
    join(process.cwd(), "src/app/fonts/Inter-SemiBold.ttf"),
  );
  const interLight = readFile(
    join(process.cwd(), "src/app/fonts/Inter-Light.ttf"),
  );

  return new ImageResponse(
    // ImageResponse JSX element
    <div
      style={{
        fontSize: 160,
        background: "black",
        width: "100%",
        height: "100%",
        display: "flex",
        textAlign: "center",
        alignItems: "center",
        justifyContent: "center",
        color: "white",
        fontFamily: "Inter, sans-serif",
      }}
    >
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          textAlign: "center",
          alignItems: "center",
          justifyContent: "center",
          gap: 4,
        }}
      >
        <span style={{ fontWeight: 600 }}>{params.title}</span>
        <span style={{ fontSize: 40, fontWeight: 300 }}>
          {params.description}
        </span>
      </div>
    </div>,
    // ImageResponse options
    {
      // For convenience, we can re-use the exported opengraph-image
      // size config to also set the ImageResponse's width and height.
      ...size,
      fonts: [
        {
          name: "Inter",
          data: await interSemiBold,
          style: "normal",
          weight: 600,
        },
        {
          name: "Inter",
          data: await interLight,
          style: "normal",
          weight: 300,
        },
      ],
    },
  );
}
