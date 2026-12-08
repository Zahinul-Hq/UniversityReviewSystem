import fs from "node:fs";
import http from "node:http";
import type { AddressInfo } from "node:net";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../src/db/index.js", () => ({
  db: {},
  pool: {},
}));

import { createApp } from "../src/app.js";

const VERCEL_FIXED_MTIME = new Date("2018-10-20T01:46:40.000Z");

describe("SPA HTML and asset caching headers", () => {
  let tempPublicDir: string;
  let server: http.Server;
  let baseUrl: string;

  beforeEach(async () => {
    tempPublicDir = fs.mkdtempSync(path.join(os.tmpdir(), "uniopinion-spa-"));
    fs.mkdirSync(path.join(tempPublicDir, "spa", "assets"), { recursive: true });

    const indexPath = path.join(tempPublicDir, "spa", "index.html");
    fs.writeFileSync(
      indexPath,
      '<!doctype html><script src="/spa/assets/index-zZ9Rvmb5.js"></script>',
      "utf8",
    );
    fs.utimesSync(indexPath, VERCEL_FIXED_MTIME, VERCEL_FIXED_MTIME);

    fs.writeFileSync(
      path.join(tempPublicDir, "spa", "assets", "index-DrAyA-lX.js"),
      'console.log("ok");',
      "utf8",
    );

    const app = createApp({ publicDirectory: tempPublicDir });
    server = http.createServer(app);
    await new Promise<void>((resolve) => {
      server.listen(0, "127.0.0.1", () => resolve());
    });
    const address = server.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${address.port}`;
  });

  afterEach(async () => {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
    fs.rmSync(tempPublicDir, { recursive: true, force: true });
  });

  it("serves SPA HTML with Cache-Control no-store and without mtime-based validators", async () => {
    for (const routePath of ["/posts", "/spa/index.html"]) {
      const response = await fetch(`${baseUrl}${routePath}`);

      expect(response.status).toBe(200);
      expect(response.headers.get("content-type")).toBe(
        "text/html; charset=utf-8",
      );
      expect(response.headers.get("cache-control")).toBe("no-store");
      expect(response.headers.get("etag")).toBeNull();
      expect(response.headers.get("last-modified")).toBeNull();
    }
  });

  it("serves updated SPA HTML instead of 304 when size and mtime match across deploys", async () => {
    const indexPath = path.join(tempPublicDir, "spa", "index.html");
    const initialBody = await (await fetch(`${baseUrl}/posts`)).text();
    expect(initialBody).toContain("index-zZ9Rvmb5.js");

    const updatedHtml =
      '<!doctype html><script src="/spa/assets/index-DrAyA-lX.js"></script>';
    expect(Buffer.byteLength(updatedHtml)).toBe(Buffer.byteLength(initialBody));
    fs.writeFileSync(indexPath, updatedHtml, "utf8");
    fs.utimesSync(indexPath, VERCEL_FIXED_MTIME, VERCEL_FIXED_MTIME);

    const revalidated = await fetch(`${baseUrl}/posts`, {
      headers: {
        "If-None-Match": `W/"${Buffer.byteLength(updatedHtml).toString(16)}-${VERCEL_FIXED_MTIME.getTime().toString(16)}"`,
        "If-Modified-Since": VERCEL_FIXED_MTIME.toUTCString(),
      },
    });

    expect(revalidated.status).toBe(200);
    expect(await revalidated.text()).toContain("index-DrAyA-lX.js");
  });

  it("serves hashed Vite assets under /spa/assets with immutable long-term caching", async () => {
    const response = await fetch(`${baseUrl}/spa/assets/index-DrAyA-lX.js`);

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe(
      "public, max-age=31536000, immutable",
    );
  });
});
