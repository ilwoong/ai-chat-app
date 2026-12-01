"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";

import { AuthScreen } from "@/components/auth/auth-screen";
import { bindAccountStores, releaseAccountStores } from "@/lib/account-stores";
import { readSession, watchSession } from "@/lib/supabase/session";

const AuthSessionContext = createContext<Session | null>(null);

export function useAuthSession() {
  const session = useContext(AuthSessionContext);
  if (!session) throw new Error("로그인이 필요합니다.");
  return session;
}

export function AuthGate({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null | undefined>(undefined);

  useEffect(() => {
    let active = true;
    const apply = (value: Session | null) => {
      if (!active) return;
      if (value) bindAccountStores(value.user.id);
      else releaseAccountStores();
      setSession(value);
    };
    void readSession()
      .then(apply)
      .catch(() => apply(null));
    const stop = watchSession(apply);
    return () => {
      active = false;
      stop();
    };
  }, []);

  if (session === undefined) {
    return (
      <div className="flex h-dvh items-center justify-center bg-background text-sm text-muted-foreground">
        로그인 상태를 확인하고 있습니다.
      </div>
    );
  }

  if (!session) return <AuthScreen />;

  return (
    <AuthSessionContext.Provider key={session.user.id} value={session}>
      {children}
    </AuthSessionContext.Provider>
  );
}
