import { cn } from "@/lib/utils";

type StorageAlertProps = {
  message: string;
  className?: string;
};

export function StorageAlert({ message, className }: StorageAlertProps) {
  return (
    <p className={cn("text-sm text-destructive", className)} role="alert">
      {message}
    </p>
  );
}
