import { anonymousSetupUrl } from "@/lib/supabase/errors";
import { cn } from "@/lib/utils";

type StorageAlertProps = {
  message: string;
  className?: string;
};

export function StorageAlert({ message, className }: StorageAlertProps) {
  const setupUrl = message.includes("익명 로그인") ? anonymousSetupUrl() : null;
  return (
    <p className={cn("text-sm text-destructive", className)} role="alert">
      {message}
      {setupUrl ? (
        <>
          {" "}
          <a className="underline" href={setupUrl} target="_blank" rel="noreferrer">
            설정 열기
          </a>
        </>
      ) : null}
    </p>
  );
}
