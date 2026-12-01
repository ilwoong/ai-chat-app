import type { ReactNode } from "react";

export function ResultView({
  result,
  error,
  pending = false,
  empty,
}: {
  result: ReactNode;
  error?: string | null;
  pending?: boolean;
  empty: string;
}) {
  if (pending) {
    return (
      <p className="text-sm text-muted-foreground" role="status">
        실행 중...
      </p>
    );
  }
  if (error) {
    return (
      <p className="text-sm whitespace-pre-wrap break-all text-destructive" role="alert">
        {error}
      </p>
    );
  }
  if (result == null || result === "") {
    return <p className="text-sm text-muted-foreground">{empty}</p>;
  }
  if (typeof result === "string") {
    return (
      <pre
        className="overflow-auto rounded-lg bg-muted p-3 font-mono text-xs whitespace-pre-wrap break-all"
        role="status"
      >
        {result}
      </pre>
    );
  }
  return (
    <div className="flex flex-col gap-3" role="status">
      {result}
    </div>
  );
}
