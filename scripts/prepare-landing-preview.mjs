import { copyFile, cp, mkdir, readFile, rm, stat, writeFile } from "node:fs/promises";

const file = new URL("../apps/web/.output/public/index.html", import.meta.url);
const source = new URL("../apps/web/.output/public/", import.meta.url);
const output = new URL("../apps/web/.output/landing-preview/", import.meta.url);
const html = await readFile(file, "utf8");
// Статический снимок не подключает приложение и не отправляет запросы к API.
const snapshot = html
  .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, (script) =>
    /type=["']application\/ld\+json["']/i.test(script) ? script : "",
  )
  .replace(/<link\b[^>]*rel=["'](?:modulepreload|preload|manifest)["'][^>]*>/gi, "")
  .replace(/<link\b[^>]*href=["'][^"']+\.js(?:\?[^"']*)?["'][^>]*>/gi, "")
  .replace(/<button\b/gi, "<button disabled")
  .replace(/(<a\b[^>]*?)\s+href=["'](?!#)[^"']*["']/gi, "$1")
  .replace("</head>", '<link rel="stylesheet" href="./landing-preview.css"></head>')
  .replace(/href="\/favicon\.png"/g, 'href="./favicon.png"');
await rm(output, { recursive: true, force: true });
await mkdir(output, { recursive: true });
await cp(new URL("_nuxt/", source), new URL("_nuxt/", output), {
  recursive: true,
  filter: async (path) =>
    (await stat(path)).isDirectory() ||
    /\.(?:css|woff2?|ttf|svg|png|jpe?g|webp|gif|avif)$/i.test(path),
});
await copyFile(new URL("favicon.png", source), new URL("favicon.png", output));
await copyFile(
  new URL("./landing-preview.css", import.meta.url),
  new URL("landing-preview.css", output),
);
await writeFile(new URL("index.html", output), snapshot);
