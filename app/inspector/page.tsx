import type { Metadata } from "next";

import { AuthGate } from "@/components/auth/auth-gate";
import { InspectorScreen } from "@/components/inspector/inspector-screen";

export const metadata: Metadata = {
  title: "MCP 인스펙터",
  description: "MCP 서버의 도구, 리소스, 프롬프트를 확인하고 테스트합니다.",
};

export default function InspectorPage() {
  return (
    <AuthGate>
      <InspectorScreen />
    </AuthGate>
  );
}
