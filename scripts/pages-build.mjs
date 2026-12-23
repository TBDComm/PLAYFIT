import { spawnSync } from "node:child_process";
import { cp, mkdir, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";

// Keep the existing Next.js pipeline for main, other branches and fully
// configured deployments. The standalone preview needs no Supabase secrets.
const preview = process.env.CF_PAGES_BRANCH === "guildeline-hub";
const configured = ["NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_ANON_KEY",
  "SUPABASE_SERVICE_ROLE_KEY"].every(key => process.env[key]?.trim());
if (!preview || configured) {
  const result = spawnSync("npm", ["run", "pages:next"], {
    stdio: "inherit", shell: process.platform === "win32",
  });
  if (result.error) throw result.error;
  process.exit(result.status ?? 1);
}

console.log("Building the standalone Guildeline hub preview");
const { build } = await import("esbuild");
const out = ".vercel/output/static";
if (existsSync(out + "/_worker.js")) {
  throw new Error("Use a clean build directory for the standalone preview.");
}
await mkdir(out + "/hub", { recursive: true });
await build({
  entryPoints: { lobby: "scripts/hub-preview.tsx" },
  outdir: out,
  bundle: true,
  minify: true,
  target: "es2020",
  format: "esm",
  jsx: "automatic",
  external: ["/hub-art/*"],
  define: { "process.env.NODE_ENV": '"production"' },
});
await cp("public/hub-art", out + "/hub-art", { recursive: true });
await cp("public/guildeline-logo.png", out + "/guildeline-logo.png");
await cp("scripts/hub-preview.html", out + "/hub/index.html");
await writeFile(out + "/_redirects",
  ["/ /hub/ 302", ...["squad", "blog", "about"].map(p =>
    `/${p} https://guildeline.com/${p} 302`)].join("\n") + "\n");
await writeFile(out + "/_headers", "/*\n  X-Robots-Tag: noindex\n");
