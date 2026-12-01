# Components

## Module Context

shadcn/ui 프리미티브와 이를 조합한 화면 컴포넌트가 있는 영역이다. 생성 코드의 기준은 루트의 `components.json`이며, 테마 토큰은 `app/globals.css`에 있다.

## Tech Stack & Constraints

- shadcn/ui `base-nova`. 프리미티브 기반은 `@base-ui/react`다. Radix 패키지를 추가하지 않는다.
- 아이콘은 `lucide-react`만 사용한다.
- 클래스 합성은 `cn` 패키지다. `@/lib/utils`는 이 패키지를 다시 export한다.
- Tailwind CSS 4. `tailwind.config` 파일은 없다. 색, 반경, 폰트 토큰은 `app/globals.css`의 `@theme inline`과 `:root` / `.dark`에 있다.
- Geist는 `--font-sans`, Geist Mono는 `--font-geist-mono`에 연결된다. 변수 이름을 바꾸지 않는다.

## Implementation Patterns

- 새 프리미티브는 저장소 루트에서 `pnpm dlx shadcn@latest add <component>`로 추가한다.
- 앱 코드에서는 `@/components/ui/<name>`으로 import한다.
- 화면 컴포넌트는 `components/ui` 밖에 두고, `components/ui`의 variant를 조합한다.
- 새 variant가 필요할 때만 해당 `cva` 정의에 추가한다. 생성된 구조와 Base UI 슬롯은 유지한다.
- 다크 모드는 `html`에 `dark` 클래스를 붙여 켠다.

## Testing Strategy

컴포넌트 단위 테스트 러너는 없다. `pnpm dev`로 변경한 화면을 열고, 키보드 조작, 로딩, 오류, 빈 상태, 라이트/다크를 확인한다.

## Local Golden Rules

### Do

- 채팅 화면은 상단에 모델/서버 진입, 본문에 메시지와 MCP 결과, 하단에 입력창을 둔다. 입력창의 `/`는 프롬프트 힌트다.
- 버튼과 입력은 시맨틱 요소와 접근 가능한 이름을 유지한다.
- 로딩, 오류, 재시도를 상태에 맞게 보여 준다.

### Don't

- `components/ui` 파일을 다른 라이브러리 기준으로 다시 쓰지 않는다.
- 색상과 반경을 컴포넌트 안에 하드코딩하지 않는다. 테마 토큰을 사용한다.
- `components/ui`에 페이지 데이터 fetch나 LLM 호출을 넣지 않는다.
