export function anonymousSetupUrl() {
  const raw = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!raw) return null;
  try {
    const ref = new URL(raw).hostname.split(".")[0];
    return ref ? `https://supabase.com/dashboard/project/${ref}/auth/providers` : null;
  } catch {
    return null;
  }
}

export function storageErrorMessage(error: unknown) {
  if (error instanceof Error && error.message === "Supabase 환경 변수가 없습니다.") return error.message;

  const status = readStatus(error);
  const code = readCode(error);
  if (status === 401 || code === "PGRST301") return "저장소 인증이 만료되었습니다. 페이지를 새로고침해 주세요.";
  if (status === 403 || code === "42501") return "이 데이터를 저장할 권한이 없습니다.";
  if (status === 422 && isAnonymousDisabled(error)) {
    return "Supabase 익명 로그인이 꺼져 있습니다. Authentication에서 Anonymous sign-ins를 켜 주세요.";
  }
  if (status === 429) return "요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.";
  if (status !== undefined && status >= 500) return "저장소에 연결하지 못했습니다. 잠시 후 다시 시도해 주세요.";
  return "저장소에 연결하지 못했습니다. 잠시 후 다시 시도해 주세요.";
}

function readStatus(error: unknown) {
  if (!error || typeof error !== "object" || !("status" in error)) return undefined;
  return typeof error.status === "number" ? error.status : undefined;
}

function readCode(error: unknown) {
  if (!error || typeof error !== "object" || !("code" in error)) return undefined;
  return typeof error.code === "string" ? error.code : undefined;
}

function isAnonymousDisabled(error: unknown) {
  if (!error || typeof error !== "object" || !("message" in error)) return false;
  return typeof error.message === "string" && /anonymous sign-ins are disabled/i.test(error.message);
}
