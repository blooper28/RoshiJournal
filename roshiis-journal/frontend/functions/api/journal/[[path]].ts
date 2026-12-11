// Cloudflare Pages Function: serves /api/journal/* with essays and sessions in Workers KV.
// Setup (Pages project → Settings → Bindings): add a KV namespace binding named JOURNAL_KV.
// Optional secrets (Settings → Variables and Secrets): OWNER_ID, OWNER_PASSWORD.
import { handleJournalApi, type JournalStore } from "../../../server/journal-api.ts";

interface KVNamespace {
  get(key: string): Promise<string | null>;
  put(key: string, value: string, options?: { expirationTtl?: number }): Promise<void>;
  delete(key: string): Promise<void>;
}

interface Env {
  JOURNAL_KV?: KVNamespace;
  OWNER_ID?: string;
  OWNER_PASSWORD?: string;
}

export const onRequest = async ({ request, env }: { request: Request; env: Env }): Promise<Response> => {
  const kv = env.JOURNAL_KV;
  if (!kv) {
    return new Response(JSON.stringify({ error: "Storage is not set up: bind a KV namespace named JOURNAL_KV to this Pages project." }), {
      status: 503,
      headers: { "Content-Type": "application/json" },
    });
  }
  const store: JournalStore = {
    get: (key) => kv.get(key),
    put: (key, value, options) => kv.put(key, value, options?.ttlSeconds ? { expirationTtl: Math.max(60, options.ttlSeconds) } : undefined),
    delete: (key) => kv.delete(key),
  };
  return handleJournalApi(request, store, { OWNER_ID: env.OWNER_ID, OWNER_PASSWORD: env.OWNER_PASSWORD });
};
