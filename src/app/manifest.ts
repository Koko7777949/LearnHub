import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "LearnHub — Online Courses Platform",
    short_name: "LearnHub",
    description:
      "A transparent online course marketplace: browse and buy courses, teach with a 70/30 revenue split, track sales in the instructor revenue ledger. Multilingual (12 languages incl. Arabic RTL).",
    start_url: "/",
    display: "standalone",
    background_color: "#0f172a",
    theme_color: "#4f46e5",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
