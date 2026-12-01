import { imageDataUrl } from "@/lib/inspector-image";
import type { InspectorContent, ResourceContent } from "@/lib/inspector-types";

export function describeResourceItem(item: ResourceContent) {
  if (imageDataUrl(item.mimeType, item.blob)) {
    return [item.text, item.blobNote].filter(Boolean).join("\n\n");
  }
  const lines = [`MIME: ${item.mimeType ?? "알 수 없음"}`, `URI: ${item.uri}`];
  if (item.text !== undefined) lines.push("", item.text);
  if (item.blobNote) lines.push("", item.blobNote);
  if (item.blob) lines.push(item.blob);
  return lines.join("\n");
}

export function describeBlock(block: InspectorContent) {
  if (imageDataUrl(block.mimeType, block.data)) return block.text ?? "";
  const lines: string[] = [];
  if (block.text) lines.push(block.text);
  if (block.name) lines.push(block.name);
  if (block.uri) lines.push(`URI: ${block.uri}`);
  if (block.mimeType && block.type !== "text") lines.push(`MIME: ${block.mimeType}`);
  if (block.data && block.type !== "image") lines.push(block.data);
  if (lines.length === 0) lines.push(block.type);
  return lines.join("\n");
}
