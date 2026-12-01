import { ApiError } from "@google/genai";

export function isAbortError(error: unknown) {
  return error instanceof Error && error.name === "AbortError";
}

function readStatus(error: unknown) {
  if (error instanceof ApiError) return error.status;
  if (!error || typeof error !== "object") return undefined;
  const status = "status" in error ? error.status : undefined;
  if (typeof status === "number") return status;
  const statusCode = "statusCode" in error ? error.statusCode : undefined;
  return typeof statusCode === "number" ? statusCode : undefined;
}

export function geminiErrorMessage(error: unknown) {
  const status = readStatus(error);
  if (status === 400) return "요청을 처리할 수 없습니다. 메시지 내용을 확인해 주세요.";
  if (status === 401 || status === 403) return "API 키 인증에 실패했습니다.";
  if (status === 404) return "설정한 모델을 찾을 수 없습니다.";
  if (status === 429) return "요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.";
  if (typeof status === "number" && status >= 500) {
    return "Gemini 서버 오류입니다. 잠시 후 다시 시도해 주세요.";
  }
  return "응답을 가져오지 못했습니다. 다시 시도해 주세요.";
}
