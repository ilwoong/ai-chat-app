import { createClient, type User } from "@supabase/supabase-js";

export async function requireApiUser(request: Request): Promise<User | null> {
  const header = request.headers.get("authorization");
  const token = header?.toLowerCase().startsWith("bearer ") ? header.slice(7).trim() : "";
  if (!token) return null;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return null;

  const supabase = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const result = await supabase.auth.getUser(token);
  const user = result.data.user;
  if (result.error || !user || user.is_anonymous === true || !user.email) return null;
  return user;
}
