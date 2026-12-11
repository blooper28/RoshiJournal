// Local `yarn dev` / `yarn preview`: serve /api/journal/* from a JSON file (frontend/.journal-dev/store.json).
// POST /api/journal/__dev/reset wipes it (used by the Playwright suite); this route exists only locally.
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import path from "node:path";
import { handleJournalApi, type JournalStore } from "./journal-api.ts";

export function fileStore(dir: string): JournalStore & { reset: () => void } {
  const file = path.join(dir, "store.json");
  const read = (): Record<string, string> => {
    try {
      return JSON.parse(readFileSync(file, "utf8")) as Record<string, string>;
    } catch {
      return {};
    }
  };
  const write = (data: Record<string, string>) => {
    mkdirSync(dir, { recursive: true });
    writeFileSync(file, JSON.stringify(data));
  };
  return {
    get: async (key) => read()[key] ?? null,
    put: async (key, value) => write({ ...read(), [key]: value }),
    delete: async (key) => {
      const data = read();
      delete data[key];
      write(data);
    },
    reset: () => rmSync(file, { force: true }),
  };
}

export function journalDevMiddleware(store: ReturnType<typeof fileStore>, env: { OWNER_ID?: string; OWNER_PASSWORD?: string }) {
  return async (req: IncomingMessage, res: ServerResponse, next: () => void) => {
    if (!req.url?.startsWith("/api/journal")) return next();
    try {
      if (req.url === "/api/journal/__dev/reset" && req.method === "POST") {
        store.reset();
        res.statusCode = 204;
        return res.end();
      }
      const chunks: Buffer[] = [];
      for await (const chunk of req) chunks.push(chunk as Buffer);
      const headers = new Headers();
      for (const [key, value] of Object.entries(req.headers)) if (typeof value === "string") headers.set(key, value);
      const request = new Request(`http://${req.headers.host ?? "localhost"}${req.url}`, {
        method: req.method,
        headers,
        body: req.method === "GET" || req.method === "HEAD" ? undefined : Buffer.concat(chunks),
      });
      const response = await handleJournalApi(request, store, env);
      res.statusCode = response.status;
      response.headers.forEach((value, key) => res.setHeader(key, value));
      res.end(Buffer.from(await response.arrayBuffer()));
    } catch (error) {
      res.statusCode = 500;
      res.end(JSON.stringify({ error: String(error) }));
    }
  };
}
