import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Pathways",
    short_name: "Pathways",
    description: "Don't just get there. Be there.",
    start_url: "/",
    display: "standalone",
    background_color: "#faf8ed",
    theme_color: "#faf8ed",
  };
}
