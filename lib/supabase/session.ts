"use client";

import type { Session, User } from "@supabase/supabase-js";

import { getSupabase } from "@/lib/supabase/browser";

export function isEmailUser(user: User | null | undefined): user is User {
  return Boolean(user && user.is_anonymous !== true && user.email);
}

export async function readSession() {
  const supabase = getSupabase();
  const existing = await supabase.auth.getSession();
  if (existing.error) throw existing.error;
  const session = existing.data.session;
  if (!session) return null;
  if (isEmailUser(session.user)) return session;
  try {
    await supabase.auth.signOut();
  } catch {
    // 이미 삭제된 세션이어도 로그인 화면으로 보낸다.
  }
  return null;
}

export function watchSession(onChange: (session: Session | null) => void) {
  const supabase = getSupabase();
  const { data } = supabase.auth.onAuthStateChange((event, session) => {
    if (session && !isEmailUser(session.user)) {
      if (event !== "SIGNED_OUT") void supabase.auth.signOut().catch(() => undefined);
      onChange(null);
      return;
    }
    onChange(session);
  });
  return () => data.subscription.unsubscribe();
}

export async function requireUserId() {
  const session = await readSession();
  if (!session) throw new Error("로그인이 필요합니다.");
  return session.user.id;
}

export async function accessToken() {
  const session = await readSession();
  if (!session) throw new Error("로그인이 필요합니다.");
  return session.access_token;
}

export async function authorizedInit(init: RequestInit = {}): Promise<RequestInit> {
  const headers = new Headers(init.headers);
  headers.set("authorization", `Bearer ${await accessToken()}`);
  return { ...init, headers };
}

export async function signUpWithEmail(email: string, password: string) {
  const supabase = getSupabase();
  const result = await supabase.auth.signUp({
    email,
    password,
    options: { emailRedirectTo: `${window.location.origin}/auth/callback` },
  });
  if (result.error) throw result.error;
  if (result.data.user && result.data.user.identities?.length === 0) return "exists" as const;
  if (result.data.session && isEmailUser(result.data.user)) return "signed-in" as const;
  return "confirm" as const;
}

export async function signInWithEmail(email: string, password: string) {
  const supabase = getSupabase();
  const result = await supabase.auth.signInWithPassword({ email, password });
  if (result.error) throw result.error;
  if (!isEmailUser(result.data.user)) throw new Error("이메일 인증을 마친 계정으로 로그인해 주세요.");
  return result.data.session;
}

export async function signOut() {
  const supabase = getSupabase();
  const result = await supabase.auth.signOut();
  if (result.error) throw result.error;
}

export async function exchangeAuthCode(code: string) {
  const supabase = getSupabase();
  const result = await supabase.auth.exchangeCodeForSession(code);
  if (result.error) throw result.error;
  if (!isEmailUser(result.data.user)) throw new Error("이메일 인증을 마친 계정으로 로그인해 주세요.");
  return result.data.session;
}
