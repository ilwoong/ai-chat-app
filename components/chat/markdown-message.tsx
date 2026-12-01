"use client";

import { Check, Copy } from "lucide-react";
import { type ComponentProps, useEffect, useRef, useState } from "react";
import Markdown, { type Components, type ExtraProps } from "react-markdown";
import remarkGfm from "remark-gfm";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type Tagged<Tag extends keyof React.JSX.IntrinsicElements> = ComponentProps<Tag> & ExtraProps;

const components: Components = {
  a: MarkdownLink,
  blockquote: MarkdownQuote,
  code: MarkdownCode,
  h1: MarkdownHeading,
  h2: MarkdownHeading,
  h3: MarkdownHeading,
  h4: MarkdownHeading,
  h5: MarkdownHeading,
  h6: MarkdownHeading,
  hr: MarkdownRule,
  img: MarkdownImage,
  input: MarkdownCheckbox,
  li: MarkdownItem,
  ol: MarkdownOrderedList,
  p: MarkdownParagraph,
  pre: MarkdownPre,
  table: MarkdownTable,
  td: MarkdownCell,
  th: MarkdownHeaderCell,
  ul: MarkdownList,
};

export function MarkdownMessage({ content }: { content: string }) {
  return (
    <div className="leading-6 break-words">
      <Markdown remarkPlugins={[remarkGfm]} components={components}>
        {content}
      </Markdown>
    </div>
  );
}

function MarkdownParagraph({ children }: Tagged<"p">) {
  return <p className="mb-2 last:mb-0">{children}</p>;
}

function MarkdownHeading({ children, node }: Tagged<"h1">) {
  const className = cn("mb-2 font-semibold last:mb-0", node?.tagName === "h1" ? "text-base" : "text-sm");
  if (node?.tagName === "h2") return <h2 className={className}>{children}</h2>;
  if (node?.tagName === "h3") return <h3 className={className}>{children}</h3>;
  return <h1 className={className}>{children}</h1>;
}

function MarkdownList({ children, className }: Tagged<"ul">) {
  const tasks = className?.includes("contains-task-list");
  return <ul className={cn("mb-2 last:mb-0", tasks ? "list-none pl-0" : "list-disc pl-5")}>{children}</ul>;
}

function MarkdownOrderedList({ children }: Tagged<"ol">) {
  return <ol className="mb-2 list-decimal pl-5 last:mb-0">{children}</ol>;
}

function MarkdownItem({ children, className }: Tagged<"li">) {
  return <li className={cn("mt-1", className?.includes("task-list-item") && "list-none")}>{children}</li>;
}

function MarkdownQuote({ children }: Tagged<"blockquote">) {
  return <blockquote className="mb-2 border-l-2 border-border pl-3 text-muted-foreground last:mb-0">{children}</blockquote>;
}

function MarkdownRule() {
  return <hr className="my-3 border-border" />;
}

function MarkdownLink({ children, href }: Tagged<"a">) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className="font-medium underline underline-offset-4">
      {children}
    </a>
  );
}

function MarkdownImage({ alt, src }: Tagged<"img">) {
  return (
    // Markdown image URLs are not known ahead of time, so they cannot use next/image.
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt={alt ?? ""} className="my-2 max-h-80 max-w-full rounded-lg" />
  );
}

function MarkdownPre({ children }: Tagged<"pre">) {
  const preRef = useRef<HTMLPreElement>(null);
  const resetTimer = useRef<number | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    return () => {
      if (resetTimer.current) window.clearTimeout(resetTimer.current);
    };
  }, []);

  async function copyCode() {
    const text = (preRef.current?.textContent ?? "").replace(/\n$/, "");
    const didCopy = copyWithSelection(text) || (await writeClipboard(text));
    if (!didCopy) return;
    setCopied(true);
    if (resetTimer.current) window.clearTimeout(resetTimer.current);
    resetTimer.current = window.setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="relative mb-2 last:mb-0">
      <Button
        type="button"
        variant="outline"
        size="xs"
        className="absolute top-2 right-2"
        aria-label={copied ? "코드가 복사되었습니다" : "코드 복사"}
        onClick={() => void copyCode()}
      >
        {copied ? <Check /> : <Copy />}
        {copied ? "복사됨" : "복사"}
      </Button>
      <pre
        ref={preRef}
        className="overflow-x-auto rounded-lg bg-background p-3 pr-20 font-mono text-[0.85em] leading-5"
      >
        {children}
      </pre>
    </div>
  );
}

function copyWithSelection(text: string) {
  const area = document.createElement("textarea");
  area.value = text;
  area.setAttribute("readonly", "");
  area.style.position = "fixed";
  area.style.top = "0";
  area.style.left = "0";
  area.style.opacity = "0";
  document.body.append(area);
  area.focus();
  area.select();
  area.setSelectionRange(0, area.value.length);
  let copied = false;
  try {
    copied = document.execCommand("copy");
  } catch {
    copied = false;
  }
  area.remove();
  return copied;
}

async function writeClipboard(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const area = document.createElement("textarea");
      area.value = text;
      area.setAttribute("readonly", "");
      area.style.position = "fixed";
      area.style.left = "-9999px";
      document.body.append(area);
      area.select();
      const copied = document.execCommand("copy");
      area.remove();
      return copied;
    } catch {
      return false;
    }
  }
}

function MarkdownCode({ children, className }: Tagged<"code">) {
  const block = Boolean(className) || String(children).endsWith("\n");
  if (block) {
    return <code className={cn("font-mono", className)}>{children}</code>;
  }
  return <code className="rounded-md bg-background px-1 py-0.5 font-mono text-[0.85em]">{children}</code>;
}

function MarkdownTable({ children }: Tagged<"table">) {
  return (
    <div className="mb-2 overflow-x-auto last:mb-0">
      <table className="w-full border-collapse text-left">{children}</table>
    </div>
  );
}

function MarkdownHeaderCell({ children }: Tagged<"th">) {
  return <th className="border border-border bg-background px-2 py-1 font-medium">{children}</th>;
}

function MarkdownCell({ children }: Tagged<"td">) {
  return <td className="border border-border px-2 py-1 align-top">{children}</td>;
}

function MarkdownCheckbox({ checked }: Tagged<"input">) {
  return <input type="checkbox" checked={Boolean(checked)} disabled className="mr-2 align-middle" />;
}
