"use client";

import { getSupabase } from "@/lib/supabase/browser";

let pending: Promise<string> | null = null;

export function ensureUserId() {
  if (!pending) {
    pending = createUserId().catch((error: unknown) => {
      pending = null;
      throw error;
    });
  }
  return pending;
}

async function createUserId() {
  const supabase = getSupabase();
  const existing = await supabase.auth.getSession();
  if (existing.error) throw existing.error;
  if (existing.data.session?.user.id) return existing.data.session.user.id;

  const signedIn = await supabase.auth.signInAnonymously();
  if (signedIn.error || !signedIn.data.user) {
    throw signedIn.error ?? new Error("익명 로그인에 실패했습니다.");
  }
  return signedIn.data.user.id;
}
