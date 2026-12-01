# AGENTS.md

## Operational Commands

패키지 매니저는 `pnpm`만 사용한다. `npm`, `yarn`, `bun`으로 설치하거나 스크립트를 실행하지 않는다.

- 의존성 설치: `pnpm install`
- 개발 서버: `pnpm dev` (`http://localhost:3000`)
- 린트: `pnpm lint`
- 타입 체크: `pnpm exec tsc --noEmit`
- 프로덕션 빌드: `pnpm build`
- 프로덕션 실행: `pnpm start`
- UI 컴포넌트 추가: `pnpm dlx shadcn@latest add <component>`

테스트 러너는 없다. UI를 바꾼 뒤에는 `pnpm dev`로 해당 화면을 브라우저에서 확인한다.

## Golden Rules

### Immutable

- 시크릿은 `.env.local`에만 둔다. `.env.local.example`만 빈 값으로 커밋하고, 그 외 `.env*`는 커밋하지 않는다. 시크릿은 클라이언트 번들, 로그, 응답에 넣지 않는다.
- Gemini를 포함한 LLM 호출과 MCP 서버 통신은 서버에서만 한다. 브라우저에서 LLM이나 MCP 서버를 직접 호출하지 않는다.
- 대화와 MCP 서버 설정은 Supabase Postgres에 저장한다. 브라우저는 `NEXT_PUBLIC_SUPABASE_URL`과 publishable key로만 접속하고, 이메일 인증을 마친 세션의 `auth.uid()`에 해당하는 행만 RLS로 읽고 쓴다. 익명 로그인은 쓰지 않는다. service role 키는 클라이언트에 넣지 않는다. ORM은 쓰지 않는다. 스키마 변경은 Supabase 마이그레이션으로 한다.
- `next.config.ts`의 `cacheComponents`와 `partialPrefetching`을 끄지 않는다.
- 소스 파일은 500줄을 넘기지 않는다. 넘기면 책임을 나눠 분리한다.

### Do

- App Router와 TypeScript를 유지한다. 기본은 Server Component이고, 브라우저 상호작용이 있을 때만 `"use client"`를 붙인다.
- UI 프리미티브는 shadcn/ui로 추가한다. 스타일은 Tailwind CSS와 `app/globals.css`의 CSS 변수를 사용한다.
- 아이콘은 `lucide-react`를 사용한다.
- 채팅을 구현할 때는 Route Handler에서 스트리밍하고, 클라이언트 중단은 `AbortController`로 연결한다.
- 외부 API 오류는 401, 403, 429, 5xx를 안정적인 코드와 사용자용 메시지로 바꾼다.
- 요청된 범위만 구현한다.

### Don't

- API 키를 소스에 하드코딩하지 않는다.
- 요청 없이 전역 상태 라이브러리, 로그인 화면, ORM을 추가하지 않는다. 채팅 전에 쓰는 이메일 가입·로그인 화면은 예외다.
- shadcn/ui에 있는 프리미티브를 직접 다시 만들지 않는다.
- `clsx`와 `tailwind-merge`를 새로 도입하지 않는다. 클래스 합성은 `cn`을 사용한다.
- 테마를 `prefers-color-scheme`로 되돌리지 않는다. 다크 모드는 `html`의 `dark` 클래스다.

## Project Context

MCP 호스트/클라이언트형 AI 채팅 앱이다. 모델과 외부 도구 연결은 서버가 담당하고, 브라우저에는 대화와 도구 결과만 보여 준다.

Tech stack: Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, shadcn/ui (`base-nova`, Base UI), Lucide, pnpm. LLM 기본 대상은 서버 측 Gemini API다.

## Standards & References

- 린트 설정은 `eslint.config.mjs`다. 별도 포매터 스크립트는 없다.
- import 별칭은 `@/*`다. UI, 유틸, 훅 경로는 `components.json`의 `aliases`를 따른다.
- 커밋은 사용자가 요청할 때만 만든다. 메시지는 Conventional Commits로, 한 줄에 변경 이유를 쓴다.
- 화면 구성과 접근성 기준은 [components/AGENTS.md](./components/AGENTS.md)를 따른다.

### Maintenance Policy

규칙과 코드가 어긋나면 그 규칙을 그대로 따르지 말고, 해당 `AGENTS.md` 수정을 먼저 제안한다.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
