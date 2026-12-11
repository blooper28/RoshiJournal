// Netlify Function (v2): serves /api/journal/* with essays and sessions in Netlify Blobs.
// Optional env vars (Site configuration → Environment variables, mark as secret):
//   OWNER_ID, OWNER_PASSWORD — replace the default owner login.
import { getStore } from "@netlify/blobs";
import { handleJournalApi, type JournalStore } from "../../server/journal-api.ts";

export default async (request: Request): Promise<Response> => {
  const blobs = getStore({ name: "roshiis-journal", consistency: "strong" });
  const store: JournalStore = {
    get: (key) => blobs.get(key, { type: "text" }),
    put: async (key, value) => {
      await blobs.set(key, value);
    },
    delete: (key) => blobs.delete(key),
  };
  return handleJournalApi(request, store, { OWNER_ID: process.env.OWNER_ID, OWNER_PASSWORD: process.env.OWNER_PASSWORD });
};

export const config = { path: "/api/journal/*" };
