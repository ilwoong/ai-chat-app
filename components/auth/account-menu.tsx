"use client";

import { useState } from "react";

import { useAuthSession } from "@/components/auth/auth-gate";
import { Button } from "@/components/ui/button";
import { authErrorMessage } from "@/lib/supabase/errors";
import { signOut } from "@/lib/supabase/session";

export function AccountMenu() {
  const session = useAuthSession();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const email = session.user.email ?? "";

  async function handleSignOut() {
    setPending(true);
    setError(null);
    try {
      await signOut();
    } catch (caught) {
      setError(authErrorMessage(caught));
      setPending(false);
    }
  }

  return (
    <div className="flex min-w-0 items-center gap-2">
      <span className="max-w-32 truncate text-xs text-muted-foreground" title={email}>
        {email}
      </span>
      <Button type="button" variant="outline" size="sm" disabled={pending} aria-invalid={Boolean(error)} onClick={() => void handleSignOut()}>
        로그아웃
      </Button>
      {error ? (
        <span className="max-w-40 truncate text-xs text-destructive" role="alert">
          {error}
        </span>
      ) : null}
    </div>
  );
}
