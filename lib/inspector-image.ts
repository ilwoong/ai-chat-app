const IMAGE_MIME = /^image\/[a-z0-9.+-]+$/;
const BASE64 = /^[A-Za-z0-9+/]+={0,2}$/;

export const IMAGE_DATA_LIMIT = 5_000_000;

export function imageMime(mimeType: string | undefined) {
  if (!mimeType) return null;
  const mime = mimeType.split(";")[0]?.trim().toLowerCase() ?? "";
  return IMAGE_MIME.test(mime) ? mime : null;
}

export function prepareImage(
  mimeType: string | undefined,
  data: string,
): { mime: string; data: string } | "too-large" | null {
  const mime = imageMime(mimeType);
  if (!mime) return null;
  const payload = data.replace(/\s/g, "");
  if (payload.length > IMAGE_DATA_LIMIT) return "too-large";
  if (payload.length === 0 || payload.length % 4 === 1 || !BASE64.test(payload)) return null;
  return { mime, data: payload };
}

export function imageDataUrl(mimeType: string | undefined, data: string | undefined) {
  if (!data) return null;
  const prepared = prepareImage(mimeType, data);
  if (!prepared || prepared === "too-large") return null;
  return `data:${prepared.mime};base64,${prepared.data}`;
}
