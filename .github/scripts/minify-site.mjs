// 将仓库中的纯静态文件复制到 _site，并压缩 HTML / CSS / JavaScript。
// 不运行 Jekyll，也不把 Markdown 转换成 HTML；Markdown 文件按原样发布。

import {
  copyFile,
  mkdir,
  readFile,
  readdir,
  rm,
  stat,
  writeFile,
} from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { minify as minifyHtml } from "html-minifier-terser";
import { transform } from "esbuild";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const output = path.join(root, "_site");

// 仓库自身的元数据、构建脚本和依赖不会出现在发布产物中。
const ignored = new Set([
  ".git",
  ".github",
  ".gitignore",
  "node_modules",
  "_site",
  "package.json",
  "package-lock.json",
  "README.md",
  ".DS_Store",
  "Thumbs.db",
]);

const htmlOptions = {
  collapseWhitespace: true,
  removeComments: true,
  removeRedundantAttributes: true,
  useShortDoctype: true,
  keepClosingSlash: true,
  minifyCSS: true,
  // qemu/emu.html 的内联脚本使用顶层 await，因此按 ES module 解析。
  minifyJS: { module: true },
};

const stats = {
  html: 0,
  css: 0,
  js: 0,
  copied: 0,
  bytes: 0,
};

function formatSize(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KiB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MiB`;
}

async function processDir(srcDir, dstDir) {
  await mkdir(dstDir, { recursive: true });

  const entries = await readdir(srcDir, { withFileTypes: true });

  for (const entry of entries) {
    if (ignored.has(entry.name)) continue;

    const src = path.join(srcDir, entry.name);
    const dst = path.join(dstDir, entry.name);

    if (entry.isDirectory()) {
      await processDir(src, dst);
      continue;
    }

    if (!entry.isFile()) continue;

    const ext = path.extname(entry.name).toLowerCase();

    if (ext === ".html" || ext === ".htm") {
      const html = await readFile(src, "utf8");
      const result = await minifyHtml(html, htmlOptions);
      await writeFile(dst, result);
      stats.html += 1;
      stats.bytes += Buffer.byteLength(result);
      continue;
    }

    if (ext === ".css") {
      const css = await readFile(src, "utf8");
      const result = await transform(css, {
        loader: "css",
        minify: true,
        legalComments: "none",
      });
      await writeFile(dst, result.code);
      stats.css += 1;
      stats.bytes += Buffer.byteLength(result.code);
      continue;
    }

    if (ext === ".js" || ext === ".mjs" || ext === ".cjs") {
      const js = await readFile(src, "utf8");
      const result = await transform(js, {
        loader: "js",
        minify: true,
        // qemu-system-arm.js 是带顶层 await 的 ES module。
        target: "es2022",
        legalComments: "none",
      });
      await writeFile(dst, result.code);
      stats.js += 1;
      stats.bytes += Buffer.byteLength(result.code);
      continue;
    }

    // 图片、字体、wasm、固件、Markdown 等资源原样复制。
    // 发布前请在本地运行 `npm run optimize:images` 压缩 PNG。
    await copyFile(src, dst);
    stats.copied += 1;
    stats.bytes += (await stat(src)).size;
  }
}

await rm(output, { recursive: true, force: true });
await mkdir(output, { recursive: true });

await processDir(root, output);

// 即使以后改用分支部署，也避免 GitHub Pages 运行 Jekyll。
await writeFile(path.join(output, ".nojekyll"), "");

console.log(
  [
    "Static site built.",
    `HTML minified: ${stats.html}`,
    `CSS minified: ${stats.css}`,
    `JS minified: ${stats.js}`,
    `Other files copied: ${stats.copied}`,
    `Output: ${output} (${formatSize(stats.bytes)})`,
  ].join("\n"),
);
