"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { exchangeAuthCode } from "@/lib/supabase/session";

export function AuthCallback() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams(window.location.search);
    const code = params.get("code");
    const authError = params.get("error_code") ?? params.get("error");
    const fail = (message: string) => {
      if (active) setError(message);
    };

    if (authError || !code) {
      const message =
        authError === "otp_expired"
          ? "인증 링크가 만료되었습니다. 다시 가입해 주세요."
          : authError
            ? "인증 링크를 확인하지 못했습니다."
            : "인증 링크가 올바르지 않습니다.";
      queueMicrotask(() => fail(message));
      return () => {
        active = false;
      };
    }

    void exchangeAuthCode(code)
      .then(() => {
        if (active) router.replace("/");
      })
      .catch(() => fail("인증에 실패했습니다. 가입한 브라우저에서 링크를 다시 열어 주세요."));
    return () => {
      active = false;
    };
  }, [router]);

  return (
    <div className="flex h-dvh flex-col items-center justify-center gap-4 bg-background px-4 text-center text-foreground">
      <p className="text-sm text-muted-foreground" role={error ? "alert" : "status"}>
        {error ?? "이메일 인증을 확인하고 있습니다."}
      </p>
      {error ? (
        <Button type="button" variant="outline" onClick={() => router.replace("/")}>
          로그인으로 돌아가기
        </Button>
      ) : null}
    </div>
  );
}
