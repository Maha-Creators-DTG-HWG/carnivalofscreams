import { redirect } from "next/navigation";
import { cache } from "react";

import { isAdmin } from "./admin-access";
import { createClient } from "./supabase/server";

// proxy.ts already gates /admin; this repeats the check where the data is
// read, so a page never renders customer data on the proxy's word alone.
// Only accounts whose app_metadata lists Carnival are admins (see
// admin-access.ts); public sign-ups must still stay off in Supabase Auth.
// The layout and the page both ask; cache() makes that one auth check per
// request.
const getClaims = cache(async () => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  return data?.claims;
});

export async function requireAdmin(path: string) {
  const claims = await getClaims();
  if (!claims || claims.is_anonymous) {
    redirect(`/auth/login?${new URLSearchParams({ next: path })}`);
  }
  if (!isAdmin(claims)) {
    redirect(`/auth/login?${new URLSearchParams({ next: path, error: "not-admin" })}`);
  }
  return claims.email ?? "Signed in";
}
