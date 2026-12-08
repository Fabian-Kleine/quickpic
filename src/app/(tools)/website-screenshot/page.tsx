import { ScreenshotTool } from "./screenshot-tool";

export const metadata = {
  title: "Website Screenshot - QuickPic",
  description:
    "Take high resolution screenshots of any website as desktop, tablet or mobile. PNG, JPEG or WebP.",
};

export default function WebsiteScreenshotPage() {
  return <ScreenshotTool />;
}
