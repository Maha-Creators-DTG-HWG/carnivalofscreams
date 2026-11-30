// Carnival shares its Supabase project, and so its logins, with other Maha
// Creators apps. A signed-in account is a Carnival admin only when its
// app_metadata lists this app. Only the server (service role or SQL) can write
// app_metadata, so a person cannot grant it to themselves.
export const ADMIN_APP = "cos";

type Claims = { is_anonymous?: boolean; app_metadata?: { [key: string]: unknown } } | null | undefined;

export function isAdmin(claims: Claims): boolean {
  if (!claims || claims.is_anonymous) return false;
  const apps = claims.app_metadata?.apps;
  return Array.isArray(apps) && apps.includes(ADMIN_APP);
}
