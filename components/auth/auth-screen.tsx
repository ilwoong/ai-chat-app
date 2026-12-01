"use client";

import { useState, type FormEvent } from "react";

import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authErrorMessage } from "@/lib/supabase/errors";
import { signInWithEmail, signUpWithEmail } from "@/lib/supabase/session";

type Mode = "login" | "signup";

export function AuthScreen() {
  const [mode, setMode] = useState<Mode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextEmail = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(nextEmail)) {
      setError("이메일 형식을 확인해 주세요.");
      setNotice(null);
      return;
    }
    if (password.length < 6) {
      setError("비밀번호는 6자 이상이어야 합니다.");
      setNotice(null);
      return;
    }

    setPending(true);
    setError(null);
    setNotice(null);
    try {
      if (mode === "signup") {
        const result = await signUpWithEmail(nextEmail, password);
        if (result === "exists") {
          setError("이미 가입된 이메일입니다. 로그인해 주세요.");
          setMode("login");
        } else if (result === "confirm") {
          setNotice("인증 메일을 보냈습니다. 이 브라우저에서 메일의 링크를 열어 주세요.");
        }
      } else {
        await signInWithEmail(nextEmail, password);
      }
    } catch (caught) {
      setError(authErrorMessage(caught));
    } finally {
      setPending(false);
    }
  }

  function switchMode(next: Mode) {
    setMode(next);
    setError(null);
    setNotice(null);
  }

  const signup = mode === "signup";

  return (
    <div className="flex h-dvh flex-col bg-background text-foreground">
      <div className="flex justify-end px-4 py-3">
        <ThemeToggle />
      </div>
      <div className="flex flex-1 items-center justify-center px-4 pb-16">
        <form className="flex w-full max-w-sm flex-col gap-5" onSubmit={(event) => void handleSubmit(event)}>
          <div className="flex flex-col gap-1">
            <h1 className="text-xl font-semibold">{signup ? "회원 가입" : "로그인"}</h1>
            <p className="text-sm text-muted-foreground">이메일 인증을 마치면 채팅방을 사용할 수 있습니다.</p>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="auth-email">이메일</Label>
            <Input
              id="auth-email"
              type="email"
              autoComplete="email"
              value={email}
              required
              disabled={pending}
              onChange={(event) => setEmail(event.target.value)}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="auth-password">비밀번호</Label>
            <Input
              id="auth-password"
              type="password"
              autoComplete={signup ? "new-password" : "current-password"}
              value={password}
              required
              minLength={6}
              disabled={pending}
              onChange={(event) => setPassword(event.target.value)}
            />
            <p className="text-xs text-muted-foreground">비밀번호는 6자 이상입니다.</p>
          </div>
          {error ? (
            <p className="text-sm text-destructive" role="alert">
              {error}
            </p>
          ) : null}
          {notice ? (
            <p className="text-sm text-muted-foreground" role="status">
              {notice}
            </p>
          ) : null}
          <Button type="submit" disabled={pending}>
            {pending ? "처리하는 중..." : signup ? "가입 메일 보내기" : "로그인"}
          </Button>
          <Button
            type="button"
            variant="ghost"
            disabled={pending}
            onClick={() => switchMode(signup ? "login" : "signup")}
          >
            {signup ? "이미 계정이 있으면 로그인" : "계정이 없으면 회원 가입"}
          </Button>
        </form>
      </div>
    </div>
  );
}
