export function authErrorMessage(error: unknown) {
  if (error instanceof Error && error.message === "로그인이 필요합니다.") return error.message;
  if (error instanceof Error && error.message === "이메일 인증을 마친 계정으로 로그인해 주세요.") return error.message;

  const status = readStatus(error);
  const code = readCode(error);
  const message = error instanceof Error ? error.message : "";
  if (status === 429 || /rate limit/i.test(message)) return "요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.";
  if (code === "email_not_confirmed" || /email not confirmed/i.test(message)) {
    return "이메일 인증을 마친 뒤 로그인해 주세요.";
  }
  if (code === "invalid_credentials" || /invalid login credentials/i.test(message)) {
    return "이메일 또는 비밀번호가 올바르지 않습니다.";
  }
  if (code === "user_already_exists" || /already registered/i.test(message)) {
    return "이미 가입된 이메일입니다. 로그인해 주세요.";
  }
  if (code === "email_address_invalid" || /email address .* is invalid/i.test(message) || /unable to validate email address/i.test(message)) {
    return "이메일 형식을 확인해 주세요.";
  }
  if (/error sending confirmation email/i.test(message)) {
    return "인증 메일을 보내지 못했습니다. 잠시 후 다시 시도해 주세요.";
  }
  if (/password/i.test(message) && /(at least|short|weak|character|6)/i.test(message)) {
    return "비밀번호는 6자 이상이어야 합니다.";
  }
  if (status !== undefined && status >= 500) return "인증 서버에 연결하지 못했습니다. 잠시 후 다시 시도해 주세요.";
  return "인증에 실패했습니다. 다시 시도해 주세요.";
}

export function storageErrorMessage(error: unknown) {
  if (error instanceof Error && error.message === "Supabase 환경 변수가 없습니다.") return error.message;
  if (error instanceof Error && error.message === "로그인이 필요합니다.") return error.message;

  const status = readStatus(error);
  const code = readCode(error);
  if (status === 401 || code === "PGRST301") return "저장소 인증이 만료되었습니다. 다시 로그인해 주세요.";
  if (status === 403 || code === "42501") return "이 데이터를 저장할 권한이 없습니다.";
  if (status === 429) return "요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.";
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
