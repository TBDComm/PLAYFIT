# 길드라인 멀티플레이 허브

홈의 파티 찾기 링크와 `/hub`에서 이용할 수 있습니다. 기존 추천, 스쿼드 및 로그인 경로를 유지합니다. 새 화면은 기존 `lib/squad.ts`의 계산에 직접 선택한 게임을 동일한 가중치로 전달합니다. 카탈로그와 추천 규칙은 `lib/hub.ts`에서 관리합니다.

## Cloudflare Pages

`npm run pages:build`와 `.vercel/output/static` 출력 경로를 사용합니다. `guildeline-hub` 브랜치에서 Supabase 설정이 누락된 경우 허브만 독립적으로 빌드합니다. 이때 루트는 `/hub/`로 연결되며 로그인 없이 브라우저에서 연습할 수 있습니다. 운영 계정과 데이터에는 접근하지 않습니다. 로컬에서 재현하려면 깨끗한 작업 폴더에서 `CF_PAGES_BRANCH=guildeline-hub npm run pages:build`를 실행하세요.

다른 브랜치와 Supabase가 설정된 환경에서는 기존 Next.js 빌드를 실행합니다. 전체 앱을 미리 볼 때는 별도 테스트 프로젝트의 `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`를 사용하세요. 서비스 역할 키는 서버에만 두세요.

- 로그인하지 않거나 D1 바인딩이 없을 때는 연습 모드입니다. 프로필, 북마크, 예시 파티 활동 및 연습 파티를 해당 브라우저에만 저장합니다. 연습 기록은 공유 DB로 전송하지 않습니다.
- 공유 파티를 사용하려면 환경별로 별도의 D1을 준비하고 [초기 스키마](../d1/0001_hub.sql)를 적용하세요. 예를 들어 로컬에 로그인한 Wrangler에서 `npx wrangler d1 execute <DB_NAME> --remote --file=d1/0001_hub.sql`을 실행합니다.
- Pages 프로젝트의 해당 환경에 D1을 `HUB_DB`로 바인딩하고 다시 배포합니다. Wrangler 설정을 사용하는 경우 [Pages 설정](https://developers.cloudflare.com/pages/functions/wrangler-configuration/)을 참고해 선택한 환경에 데이터베이스 이름과 ID를 지정합니다. 관리 화면에서 따로 설정한 기존 바인딩과 환경 변수를 보존하세요.
- 로그인 후 두 계정에서 같은 방에 들어가 투표와 메시지가 공유되는지 확인합니다. 프로필 식별자는 서버가 Supabase 세션에서 검증합니다. API는 당사자 표시만 반환하고 대화는 참가자에게만 노출합니다. 가입할 때의 선호 게임 목록은 파티원 추천에 사용됩니다.
- 목록은 최근 250개와 채팅 최근 40개까지 제공하며 8초마다 갱신합니다. 종료 시 해당 파티를 삭제하며, 만료된 파티는 목록에서 제외한 뒤 다음 생성 시 정리합니다.

게임 이미지와 아이콘의 출처는 Steam 상점 및 커뮤니티입니다. 각 게임의 이름과 이미지는 해당 권리자에게 귀속됩니다. Pretendard 라이선스는 [이 파일](../public/hub-art/pretendard-license.txt)에 있습니다.
