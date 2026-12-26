// Boost X entry for make.fun, authored in-session.
//
// What this program does, start to finish:
//   1. Loads POSTS.json from the same folder as this file.
//   2. Checks the list strictly: 1..4 entries, every entry a string
//      pointing at an X/Twitter status, all four from one handle,
//      and no status id repeated.
//   3. Emits {"posts": [...]} as pretty JSON (trailing newline) into
//      $MAKEFUN_OUTPUT_DIR, or /output when that variable is unset,
//      creating the folder first if it does not exist yet.
//   4. Echoes the validated URLs to stdout, one per line.
//
// Node standard library only. No network access, no randomness, no
// clock reads, so identical input always yields identical output.

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

type PostRef = {
  url: string;
  handle: string; // lowercased, for comparison
  id: string;
};

// Accept x.com and twitter.com, with an optional www. or mobile.
// subdomain. Handles are word characters; status ids are digits.
const STATUS_URL =
  /^https:\/\/(?:www\.|mobile\.)?(?:x|twitter)\.com\/([A-Za-z0-9_]+)\/status\/([0-9]+)$/;

function parsePost(value: unknown, index: number): PostRef {
  if (typeof value !== "string") {
    throw new Error(`posts[${index}] is not a string`);
  }
  const match = STATUS_URL.exec(value);
  if (match === null) {
    throw new Error(`posts[${index}] is not an X status URL: ${value}`);
  }
  return { url: value, handle: match[1].toLowerCase(), id: match[2] };
}

function loadPosts(): PostRef[] {
  const here = fileURLToPath(new URL(".", import.meta.url));
  const raw: unknown = JSON.parse(readFileSync(join(here, "POSTS.json"), "utf8"));

  if (typeof raw !== "object" || raw === null || !("posts" in raw)) {
    throw new Error('POSTS.json must be an object with a "posts" array');
  }
  const list: unknown = (raw as { posts: unknown }).posts;
  if (!Array.isArray(list)) {
    throw new Error('"posts" in POSTS.json must be an array');
  }
  if (list.length < 1 || list.length > 4) {
    throw new Error(
      `"posts" must contain between 1 and 4 URLs, got ${list.length}`,
    );
  }

  const refs = list.map((value, index) => parsePost(value, index));

  const firstHandle = refs[0].handle;
  for (const ref of refs) {
    if (ref.handle !== firstHandle) {
      throw new Error(
        `all posts must come from one account, saw @${firstHandle} and @${ref.handle}`,
      );
    }
  }

  const seenIds = new Set<string>();
  for (const ref of refs) {
    if (seenIds.has(ref.id)) {
      throw new Error(`duplicate post id: ${ref.id}`);
    }
    seenIds.add(ref.id);
  }

  return refs;
}

function main(): void {
  const refs = loadPosts();
  const urls = refs.map((ref) => ref.url);

  const outputDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
  mkdirSync(outputDir, { recursive: true });
  const payload = JSON.stringify({ posts: urls }, null, 2) + "\n";
  writeFileSync(join(outputDir, "posts.json"), payload, "utf8");

  for (const url of urls) {
    console.log(url);
  }
}

main();
