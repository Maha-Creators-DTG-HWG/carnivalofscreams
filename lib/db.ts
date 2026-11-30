import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const globalForDb = globalThis as unknown as {
  carnivalDb?: SupabaseClient;
};

// Server-only client. The secret key bypasses RLS; never import this from a
// client component.
export function getDb() {
  if (!globalForDb.carnivalDb) {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key =
      process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !key) {
      throw new Error("Supabase is not configured");
    }
    // Carnival's tables live in their own schema once the Supabase project is
    // shared with other apps (SUPABASE_DB_SCHEMA=cos); "public" until then.
    globalForDb.carnivalDb = createClient(url, key, {
      // The client is untyped (no generated Database), so naming the schema "public"
      // to the type checker changes nothing at runtime.
      db: { schema: (process.env.SUPABASE_DB_SCHEMA ?? "public") as "public" },
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return globalForDb.carnivalDb;
}
