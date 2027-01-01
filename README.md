# Career & Academic OS (v13.0 · 2027-01-01 기준)

세종대학교 AI융합전자공학과 학부생(단일전공 · ABEEK 필수 · 학사 졸업)의 학사/공학인증 관리, 2027~2030 슈퍼사이클 진로 소거법 탐색, 공공·교내·기업 공고 자동 수집, Gemini 4 Hydrogen / 3.5 Flash-Lite 기반 AI 자소서·면접 준비, 그리고 **Zero-Trust E2EE 클라우드 자동 동기화 · DevOps 원클릭 자동화**를 통합한 **개인용 · 비영리(Non-commercial)** 무서버 웹 OS입니다.

## v13.0 핵심 아키텍처

- **프런트엔드 스택**: React 19 + TypeScript 5.9 + Vite 6 + Meta Astryx 디자인 시스템 (`base: './'`, 5대 탭 및 대형 모달 `React.lazy()` 코드 분할)
- **Zero-Trust E2EE 클라우드 자동 동기화 (`src/utils/vaultCrypto.ts`, `src/utils/cloudSyncEngine.ts`, `src/state/CloudSyncContext.tsx`)**:
  - 외부 암호화 라이브러리 0개 — 브라우저 네이티브 `crypto.subtle` (`AES-256-GCM` + `PBKDF2-SHA256` 210,000회) + `CompressionStream('gzip')` (자동 폴백) + GitHub REST API
  - **Public 저장소 하드 차단(`PUBLIC_REPO_FORBIDDEN`)**: 비공개(`private === true`)가 아닌 저장소는 연결 및 Push 원천 차단
  - **무조작 실시간 자동 동기화**: 부팅 즉시 자동 Pull · 수정 후 3초 디바운스 자동 Push · 탭 복귀(30초+) ETag `304` 경량 체크 · 오프라인 큐 자동 복구
  - **3-Way 충돌 감지 + 도메인 스마트 병합 + Git 클라우드 타임머신(최근 10개 리비전)** + **5초 페어링 코드(`CAOS-SYNC-V1:...` / `.caos-pair`)** + **공용 PC 안전 초기화**
- **AI 모델 전략 (`src/core/geminiClient.ts`, `bot/config.py`)**: 2027-01-01 공식 라이프사이클 기준 `gemini-3.5-flash-lite`(고속·PDF 배치 기본) ↔ `gemini-4-hydrogen`(최고 정밀도 · 1M 컨텍스트 · 1순위 폴백) 1클릭 전환 + `gemini-3.8-flash` 2차 안전 폴백, 은퇴 모델(`gemini-2.5-*`/`2.0-*`/`1.5-*`) 및 `gemini-4-neon` 차단, `x-goog-api-key` 헤더 전용
- **무의존 DevOps · E2EE 시크릿 자동화 (`scripts/`, `.vscode/tasks.json`)**:
  - **폴더 오픈 0클릭 자동 동기화**: `.vscode/tasks.json` (`runOn: "folderOpen"`) -> `scripts/sync-dev.mjs` (안전 `git pull --rebase --autostash` · lockfile/requirements 변경 시 자동 재설치 · 오프라인 비차단 경고)
  - **안전 게이트 Auto-Ship**: `scripts/ship.mjs` (`npm run ship`) — 민감 파일 차단 + 4단계 검증 게이트 + `dist/saramin_local.json` 0건 재확인 통과 시에만 `commit -> pull --rebase -> push`
  - **Node 내장 E2EE `bot/.env` 동기화**: `scripts/env-vault.mjs` — 추가 npm 패키지 없이 웹 앱 `CAOS-SYNC-V1:` 페어링 코드와 100% 호환, 홈 캐시(`~/.caos-env-vault.json`) 저장소 바깥 격리, Public 저장소 하드 차단
- **도메인 슬라이스 상태 관리**: `UiContext` / `AcademicContext` / `CareerFeedContext` / `PortfolioAiContext` / `CloudSyncContext` 분리 (`useCareerOs()` 하위 호환 유지)
- **IndexedDB 하이브리드 영속화 엔진 (`src/utils/storageEngine.ts`)**: `localStorage` 동기 부팅 + IndexedDB 300ms 디바운스 저장 + 폴백 + **3-슬롯 자동 스냅샷/롤백**
- **초고속 통합 검색 & 크로스-탭 딥링크 (`src/utils/globalSearchIndex.ts`, `src/utils/navigationBus.ts`)**: 98과목 · 29연구실 · 42+직무 · 32+개사(AI 전력기기/HVDC · HBM 패키징 · EU CRA 해외인증 슈퍼사이클 반영) · 공고 피드 · STAR · 강의계획서 통합 색인(초성/동의어 검색) 및 딥링크
- **모듈형 병렬 수집 파이프라인 (`bot/sources/`)**: `ThreadPoolExecutor` 병렬 수집 + 장애 격리 + **Stale-While-Revalidate** + 재직자 전용 자동 드롭 + 학년/자격(`eligibilityTag`) 및 3축 정밀 스코어링

## 원클릭 자동화 명령어 (1줄 복사)

### 1) 새 Windows PC 1줄 부트스트랩 (저장소 미설치 PC에서도 즉시 실행)
```powershell
irm https://raw.githubusercontent.com/milkeu38-cell/career-academic-os/main/scripts/bootstrap.ps1 | iex
```
- `$HOME\career-academic-os` 경로로 `git clone` -> `npm ci` -> `pip install -r bot/requirements.txt` -> 스모크 테스트까지 무인 완료합니다.
- 런타임 자동 설치까지 포함하려면 실행 전 `$env:CAOS_AUTO_INSTALL="1"`을 지정하세요.

### 2) 로컬 원클릭 안전 배포 (`scripts/ship.mjs`)
```bash
npm run ship -- "메시지"
```
- 민감 파일 추적 차단 -> 4단계 게이트(`tsc` · `npm test` · `npm run build` · `bot unittest`) -> `dist/saramin_local.json` 0건 검증을 전부 통과한 뒤에만 `git add -A` -> `git commit` -> `git pull --rebase origin main` -> `git push origin main`을 수행합니다.
- 커밋/푸시 없이 검증만 시뮬레이션하려면 `npm run ship -- --dry-run`을 실행하세요.

### 3) `bot/.env` Zero-Trust E2EE 클라우드 동기화 (`scripts/env-vault.mjs`)
```bash
npm run env:setup
npm run env:push
npm run env:pull
```
- `npm run env:setup`: 웹 앱에서 발급한 `CAOS-SYNC-V1:...` 페어링 코드(또는 `owner/repo/token`)를 입력받아 저장소 바깥 `~/.caos-env-vault.json`에 안전 저장합니다(마스터 암호 미저장, 선택적 `CAOS_VAULT_PASS` 환경변수 지원).
- `npm run env:push`: Private 저장소(`private === true`) 검증 후 로컬 `bot/.env`를 `AES-256-GCM`(`PBKDF2-SHA256`, 210,000회)으로 암호화해 `bot-env.enc.json`에 업로드합니다.
- `npm run env:pull`: Private 저장소 검증 후 복호화하여 `bot/.env`로 복원합니다(기존 파일 존재 시 `bot/.env.bak` 자동 백업).

## 다른 PC에서 5초 만에 이어가기

### 1) 웹 앱 실사용 데이터 자동 동기화 (어느 PC · 노트북 · 스마트폰에서나)
1. **최초 1회(2분)**: 앱 우측 상단 `[☁️ 클라우드 동기화]` 클릭 -> GitHub **Private** 저장소(`career-academic-os-vault`) 생성 -> 단일 저장소 `Contents: Read and write` Fine-Grained PAT 발급 -> `owner/repo` · 토큰 · 마스터 암호 입력 후 `[연결 테스트 & 동기화 시작]`.
2. **새 PC · 스마트폰(5초)**: 기존 PC의 `[📱 페어링 · 보안 옵션]` 탭에서 `[📋 5초 페어링 코드 생성·복사]` 또는 `[💾 .caos-pair 파일 저장]` -> 새 기기에서 코드 붙여넣기(또는 파일 드롭) + 마스터 암호 입력 -> 1클릭 즉시 연결 & 자동 불러오기.
3. **학교/공용 PC 보호**: `이 기기에 암호 기억` 옵션을 끄면 탭을 닫는 즉시 암호가 소멸하며, 사용 종료 시 `[🧹 공용 PC용 로그아웃·로컬 초기화]`로 클라우드 데이터는 보존한 채 로컬 흔적만 완전 삭제할 수 있습니다.

### 2) 폴더 오픈 0클릭 자동 동기화 & GitHub Codespaces
- **VS Code / IDE 폴더 오픈**: `.vscode/tasks.json` (`runOn: "folderOpen"`)이 `node scripts/sync-dev.mjs`를 백그라운드 자동 실행해 `git pull --rebase --autostash origin main`, 의존성 변경 시 자동 재설치, `bot/.env` 복원 안내를 5초 내 완료합니다(오프라인 시 경고만 출력).
- **GitHub Codespaces (설치 0초)**: **Code -> Codespaces -> Create codespace on main** 클릭 시 `.devcontainer/devcontainer.json`이 Node 22 + Python 3.12 + 의존성을 자동 구성하고 포트 `5173`을 포워딩합니다.
- `AGENTS.md`와 `GEMINI.md`에 v13.0 아키텍처·2027 공식 기준·파일 맵·보안 불변식·Auto-Ship Protocol이 정본으로 유지되어 어느 PC에서도 에이전트 맥락이 100% 복원됩니다.

## 운영 및 보안 원칙

- **개인정보 Zero-Hardcoding**: 실명, 학번, 실제 성적, 개인 이메일, API 키, PAT, Webhook을 저장소 코드·로그·문서에 포함하지 않음
- **Public 저장소 하드 차단**: 웹 앱(`cloudSyncEngine.ts`)과 CLI(`scripts/env-vault.mjs`) 모두 `repo.private === true`가 아니면 `PUBLIC_REPO_FORBIDDEN`으로 즉시 차단
- **민감 설정 키 절대 격리**: `sejong_cloud_sync_config_v1` 및 `sejong_gemini_api_key_v1`은 수동 백업 JSON 내보내기, 3-슬롯 스냅샷, 수동 복원(`ALLOWED_RESTORE_KEYS`)에서 절대 제외됨 *(Gemini 키는 `syncGeminiKey: true` opt-in 시에만 E2EE 암호문 내부 `_encryptedSecrets`로 동기화)*
- **이중 피드 및 로컬 시크릿 물리 격리**:
  - 공개 피드(`web/activities.json`): GitHub Actions 매일 KST 07:00 `--no-saramin`으로 갱신 후 GitHub Pages 배포
  - 로컬 전용 파일(`web/saramin_local.json`, `bot/.env`, `bot/.env.bak`, `*.tsbuildinfo`): `.gitignore` 차단 + `scripts/ship.mjs` 사전/스테이징 이중 가드 + `vite.config.ts` 프로덕션 `dist/saramin_local.json` 0건 강제 검증

## 로컬 실행 및 4단계 검증 게이트

```bash
# 프런트엔드 개발 서버 및 수동 동기화
npm ci
npm run sync
npm run dev

# 4단계 검증 게이트 (전부 0 에러 통과 필수)
npx tsc --noEmit
npm test
npm run build
python -m unittest discover -s bot/tests -v

# Python 공고 수집 봇 테스트 실행
pip install -r bot/requirements.txt
python bot/crawler.py --no-saramin --dry-run --verbose
```
