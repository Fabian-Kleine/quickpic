import { ExpoIconsTool } from "./expo-icons-tool";

export const metadata = {
  title: "Expo App Icon Generator - QuickPic",
  description:
    "Turn a single PNG or SVG into every icon an Expo app needs: adaptive icons, favicon, splash icon and more. Download them all as a zip.",
};

export default function ExpoIconsPage() {
  return <ExpoIconsTool />;
}
