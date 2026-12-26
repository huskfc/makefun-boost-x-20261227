// Boost make.fun's newest posts on X: entry program.
// Reads POSTS.json (1 to 4 X post URLs from one account) and writes
// the same list to /output/posts.json. Node stdlib only, no network,
// deterministic output.
import { readFileSync, mkdirSync, writeFileSync } from "node:fs";

const here = new URL(".", import.meta.url);
const data = JSON.parse(readFileSync(new URL("./POSTS.json", here), "utf8"));
const posts: unknown = data.posts;
if (!Array.isArray(posts) || posts.length < 1 || posts.length > 4) {
  throw new Error("POSTS.json must list 1 to 4 posts");
}
const seen = new Set<string>();
let handle = "";
for (const p of posts) {
  if (typeof p !== "string") throw new Error("post address must be a string");
  const m = /^https:\/\/(?:www\.|mobile\.)?(?:x|twitter)\.com\/([A-Za-z0-9_]+)\/status\/(\d+)$/.exec(p);
  if (!m) throw new Error(`bad post url: ${p}`);
  if (!handle) handle = m[1].toLowerCase();
  if (m[1].toLowerCase() !== handle) throw new Error("posts must be one account");
  if (seen.has(m[2])) throw new Error(`duplicate post id: ${m[2]}`);
  seen.add(m[2]);
}
const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
mkdirSync(outDir, { recursive: true });
writeFileSync(`${outDir}/posts.json`, JSON.stringify({ posts }, null, 2) + "\n");
console.log(posts.join("\n"));
