import { McpRouteError } from "@/lib/mcp/errors";
import { requireApiUser } from "@/lib/supabase/api-user";

export async function requireMcpUser(request: Request) {
  const user = await requireApiUser(request);
  if (!user) throw new McpRouteError("로그인이 필요합니다.", 401);
  return user;
}
