/// <reference types="vitest/config" />
import { defineConfig, loadEnv, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { fileURLToPath, URL } from "node:url";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

// Link previews (WhatsApp, Telegram, X) and search engines read the static HTML and never run JavaScript,
// so the title / description / Open Graph tags are written into index.html at build time from the same
// VITE_* values the landing page uses.
function seo(env: Record<string, string>): Plugin {
  return {
    name: "nibras-seo",
    transformIndexHtml(html) {
      const teacher = env.VITE_TEACHER_NAME?.trim();
      const subject = env.VITE_SUBJECT?.trim();
      const base = (env.VITE_PUBLIC_URL ?? "").trim().replace(/\/+$/, "");
      const title = teacher ? `الأستاذ ${teacher}${subject ? ` · ${subject}` : ""} | نبراس` : "نبراس · منصة تعليمية";
      const desc =
        env.VITE_BIO?.trim().slice(0, 160) ||
        (teacher
          ? `المنصة التعليمية للأستاذ ${teacher}${subject ? ` في ${subject}` : ""}: الحصص المباشرة والواجبات والاختبارات ومتابعة المستوى.`
          : "منصة تعليمية: الحصص المباشرة والواجبات والاختبارات ومتابعة المستوى.");
      const abs = (p: string) => (base ? `${base}${p}` : p); // og:image must be absolute for WhatsApp
      const tags = [
        `<meta name="description" content="${esc(desc)}" />`,
        base ? `<link rel="canonical" href="${esc(base)}/" />` : "",
        `<meta property="og:type" content="website" />`,
        `<meta property="og:locale" content="ar_AR" />`,
        `<meta property="og:site_name" content="نبراس" />`,
        `<meta property="og:title" content="${esc(title)}" />`,
        `<meta property="og:description" content="${esc(desc)}" />`,
        base ? `<meta property="og:url" content="${esc(base)}/" />` : "",
        `<meta property="og:image" content="${esc(abs("/og-image.png"))}" />`,
        `<meta property="og:image:width" content="1200" />`,
        `<meta property="og:image:height" content="630" />`,
        `<meta name="twitter:card" content="summary_large_image" />`,
        `<meta name="twitter:title" content="${esc(title)}" />`,
        `<meta name="twitter:description" content="${esc(desc)}" />`,
        `<meta name="twitter:image" content="${esc(abs("/og-image.png"))}" />`,
      ].filter(Boolean);
      return html
        .replace(/<title>.*?<\/title>/, `<title>${esc(title)}</title>`)
        .replace("</head>", `    ${tags.join("\n    ")}\n  </head>`);
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "VITE_");
  // Where the API listens during development (the https profile of EducationPlatform.API by default).
  const apiTarget = env.VITE_API_URL?.trim() || "https://localhost:7144";
  return {
    plugins: [react(), tailwindcss(), seo(env)],
    resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
    test: { environment: "jsdom", include: ["src/**/*.test.{ts,tsx}"] },
    server: {
      port: 5173,
      // The browser only ever talks to localhost:5173, so the httpOnly refresh cookie is first-party.
      proxy: {
        "/api": { target: apiTarget, secure: false, changeOrigin: true },
        "/hubs": { target: apiTarget, secure: false, changeOrigin: true, ws: true },
      },
    },
  };
});
