"use client";

import { Send, Square } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

type ComposerProps = {
  value: string;
  streaming: boolean;
  disabled?: boolean;
  onChange: (value: string) => void;
  onSubmit: () => void;
  onStop: () => void;
};

export function Composer({ value, streaming, disabled = false, onChange, onSubmit, onStop }: ComposerProps) {
  return (
    <form
      className="mx-auto flex w-full max-w-3xl items-end gap-2 px-4 pb-2"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
    >
      <Textarea
        aria-label="메시지"
        placeholder="메시지를 입력하세요. Shift+Enter로 줄바꿈"
        value={value}
        rows={1}
        disabled={disabled}
        className="max-h-40 min-h-16 resize-none"
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => {
          if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
          event.preventDefault();
          onSubmit();
        }}
      />
      {streaming ? (
        <Button type="button" variant="outline" aria-label="응답 중지" onClick={onStop}>
          <Square />
          중지
        </Button>
      ) : (
        <Button type="submit" aria-label="메시지 보내기" disabled={disabled || !value.trim()}>
          <Send />
          보내기
        </Button>
      )}
    </form>
  );
}
