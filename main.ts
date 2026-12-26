// Boost X entry: validate the recorded post URLs and emit them as JSON.
// Deterministic and offline by design; only Node's standard library is used.

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const sourcePath = join(here, "POSTS.json");

// https://x.com/<handle>/status/<digits>, with www./mobile. prefixes and
// twitter.com accepted as equivalent spellings of the same post URL.
const POST_URL = /^https:\/\/(?:www\.|mobile\.)?(?:x\.com|twitter\.com)\/([A-Za-z0-9_]+)\/status\/(\d+)\/?$/;

function fail(message: string): never {
  throw new Error(`invalid POSTS.json: ${message}`);
}

function loadPosts(): string[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(readFileSync(sourcePath, "utf8"));
  } catch (err) {
    fail(`cannot read or parse POSTS.json (${(err as Error).message})`);
  }

  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    fail("top level must be an object");
  }
  const posts = (parsed as { posts?: unknown }).posts;
  if (!Array.isArray(posts)) {
    fail('"posts" must be an array');
  }
  if (posts.length < 1 || posts.length > 4) {
    fail(`expected between 1 and 4 posts, found ${posts.length}`);
  }

  const seenIds = new Set<string>();
  let expectedHandle: string | null = null;

  for (const entry of posts) {
    if (typeof entry !== "string") {
      fail("every post entry must be a string");
    }
    const match = POST_URL.exec(entry);
    if (!match) {
      fail(`not an X post URL: ${entry}`);
    }
    const [, handle, id] = match;

    // X handles are at most 15 characters; anything longer cannot be a
    // real account, so treat it as a malformed entry.
    if (handle.length > 15) {
      fail(`handle @${handle} exceeds the 15 character limit`);
    }

    const folded = handle.toLowerCase();
    if (expectedHandle === null) {
      expectedHandle = folded;
    } else if (folded !== expectedHandle) {
      fail(`all posts must share one handle, saw @${expectedHandle} and @${folded}`);
    }

    if (seenIds.has(id)) {
      fail(`duplicate post id ${id}`);
    }
    seenIds.add(id);
  }

  return posts as string[];
}

function main(): void {
  const posts = loadPosts();

  const outDir = process.env.MAKEFUN_OUTPUT_DIR
    ? resolve(process.env.MAKEFUN_OUTPUT_DIR)
    : "/output";
  mkdirSync(outDir, { recursive: true });
  writeFileSync(join(outDir, "posts.json"), JSON.stringify({ posts }, null, 2) + "\n", "utf8");

  for (const url of posts) {
    console.log(url);
  }
}

main();
