export function ResultView({
  result,
  error,
  pending = false,
  empty,
}: {
  result: string | null;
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
  if (!result) {
    return <p className="text-sm text-muted-foreground">{empty}</p>;
  }
  return (
    <pre
      className="overflow-auto rounded-lg bg-muted p-3 font-mono text-xs whitespace-pre-wrap break-all"
      role="status"
    >
      {result}
    </pre>
  );
}
