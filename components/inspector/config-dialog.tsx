"use client";

import { useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";

type ConfigDialogProps = {
  mode: "import" | "export" | null;
  json: string;
  onOpenChange: (open: boolean) => void;
  onImport: (text: string) => string | null;
};

export function ConfigDialog({ mode, json, onOpenChange, onImport }: ConfigDialogProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  function close(open: boolean) {
    if (!open) {
      setDraft("");
      setError(null);
      setCopied(false);
    }
    onOpenChange(open);
  }

  async function copyJson() {
    try {
      await navigator.clipboard.writeText(json);
      setCopied(true);
      setError(null);
    } catch {
      setCopied(false);
      setError("복사하지 못했습니다.");
    }
  }

  function downloadJson() {
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "mcp-servers.json";
    link.click();
    URL.revokeObjectURL(url);
  }

  function importDraft() {
    const message = onImport(draft);
    setError(message);
    if (!message) close(false);
  }

  async function readFile(file: File | undefined) {
    if (!file) return;
    try {
      setDraft(await file.text());
      setError(null);
    } catch {
      setError("파일을 읽지 못했습니다.");
    }
  }

  return (
    <Dialog open={mode !== null} onOpenChange={close}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{mode === "export" ? "설정 내보내기" : "설정 가져오기"}</DialogTitle>
          <DialogDescription>
            {mode === "export"
              ? "mcpServers 형식의 JSON입니다. STDIO는 command, Streamable HTTP는 url을 사용합니다."
              : "가져오면 현재 서버 목록이 이 JSON으로 바뀝니다. type이 없으면 command 또는 url로 전송 방식을 정합니다."}
          </DialogDescription>
        </DialogHeader>
        {mode === "export" ? (
          <Textarea readOnly value={json} aria-label="내보낼 MCP 설정" className="min-h-64 font-mono text-xs" />
        ) : (
          <div className="flex flex-col gap-2">
            <Textarea
              value={draft}
              aria-label="가져올 MCP 설정"
              placeholder={'{\n  "mcpServers": {\n    "filesystem": {\n      "command": "npx",\n      "args": ["-y", "@modelcontextprotocol/server-filesystem", "."]\n    }\n  }\n}'}
              className="min-h-64 font-mono text-xs"
              onChange={(event) => {
                setDraft(event.target.value);
                setError(null);
              }}
            />
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              className="sr-only"
              aria-label="MCP 설정 JSON 파일"
              onChange={(event) => {
                void readFile(event.target.files?.[0]);
                event.target.value = "";
              }}
            />
            <Button type="button" variant="outline" size="sm" className="self-start" onClick={() => fileRef.current?.click()}>
              JSON 파일 선택
            </Button>
          </div>
        )}
        {error ? (
          <p className="text-sm text-destructive" role="alert">
            {error}
          </p>
        ) : null}
        {copied ? (
          <p className="text-sm text-muted-foreground" role="status">
            복사했습니다.
          </p>
        ) : null}
        <DialogFooter>
          {mode === "export" ? (
            <>
              <Button type="button" variant="outline" onClick={() => void copyJson()}>
                복사
              </Button>
              <Button type="button" onClick={downloadJson}>
                파일로 저장
              </Button>
            </>
          ) : (
            <Button type="button" onClick={importDraft} disabled={!draft.trim()}>
              가져오기
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
