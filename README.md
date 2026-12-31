# Career & Academic OS (v10.1)

세종대학교 AI융합전자공학과 학부생(단일전공 · ABEEK 필수 · 학사 졸업)의 학사/공학인증 관리, 진로 소거법 탐색, 공공·교내·기업 공고 자동 수집, AI 자소서·면접 준비, 그리고 **Zero-Trust E2EE 클라우드 자동 동기화**를 통합한 **개인용 · 비영리(Non-commercial)** 무서버 웹 OS입니다.

## v10.1 핵심 아키텍처

- **프런트엔드 스택**: React 19 + TypeScript 5.9 + Vite 6 + Meta Astryx 디자인 시스템 (`base: './'`, 5대 탭 및 대형 모달 `React.lazy()` 코드 분할)
- **Zero-Trust E2EE 클라우드 자동 동기화 (`src/utils/vaultCrypto.ts`, `src/utils/cloudSyncEngine.ts`, `src/state/CloudSyncContext.tsx`)**:
  - 외부 암호화 라이브러리 0개 — 브라우저 네이티브 `crypto.subtle` (`AES-256-GCM` + `PBKDF2-SHA256` 210,000회) + `CompressionStream('gzip')` (자동 폴백) + GitHub REST API
  - **Public 저장소 하드 차단(`PUBLIC_REPO_FORBIDDEN`)**: 비공개(`private === true`)가 아닌 저장소는 연결 및 Push 원천 차단
  - **무조작 실시간 자동 동기화**: 부팅 즉시 자동 Pull · 수정 후 3초 디바운스 자동 Push · 탭 복귀(30초+) ETag `304` 경량 체크 · 오프라인 큐 자동 복구
  - **3-Way 충돌 감지 + 도메인 스마트 병합 + Git 클라우드 타임머신(최근 10개 리비전)** + **5초 페어링 코드(`CAOS-SYNC-V1:...` / `.caos-pair`)** + **공용 PC 안전 초기화**
- **도메인 슬라이스 상태 관리**: `UiContext` / `AcademicContext` / `CareerFeedContext` / `PortfolioAiContext` / `CloudSyncContext` 분리로 무관한 탭·모달 리렌더링 차단 (`useCareerOs()` 하위 호환 유지)
- **IndexedDB 하이브리드 영속화 엔진 (`src/utils/storageEngine.ts`)**: 경량 UI 부팅 설정은 `localStorage` 동기 로드, 대용량 도메인 데이터는 IndexedDB 300ms 디바운스 저장 + 폴백 + **3-슬롯 자동 스냅샷/롤백**
- **초고속 통합 검색 & 크로스-탭 딥링크 (`src/utils/globalSearchIndex.ts`, `src/utils/navigationBus.ts`)**: 98과목 · 29연구실 · 40직무 · 28개사 · 공고 피드 · STAR · 강의계획서 통합 색인(초성/동의어 검색) 및 딥링크
- **모듈형 병렬 수집 파이프라인 (`bot/sources/`)**: `ThreadPoolExecutor` 병렬 수집 + 장애 격리 + **Stale-While-Revalidate** + 재직자 전용 자동 드롭 + 학년/자격(`eligibilityTag`) 및 3축 정밀 스코어링

## 다른 PC에서 5초 만에 이어가기

### 1) 웹 앱 실사용 데이터 자동 동기화 (어느 PC · 노트북 · 스마트폰에서나)
1. **최초 1회(2분)**: 앱 우측 상단 `[☁️ 클라우드 동기화]` 클릭 → GitHub **Private** 저장소(`career-academic-os-vault`) 생성 → 단일 저장소 `Contents: Read and write` Fine-Grained PAT 발급 → `owner/repo` · 토큰 · 마스터 암호 입력 후 `[연결 테스트 & 동기화 시작]`.
2. **새 PC · 스마트폰(5초)**: 기존 PC의 `[📱 페어링 · 보안 옵션]` 탭에서 `[📋 5초 페어링 코드 생성·복사]` 또는 `[💾 .caos-pair 파일 저장]` → 새 기기에서 코드 붙여넣기(또는 파일 드롭) + 마스터 암호 입력 → 1클릭 즉시 연결 & 자동 불러오기.
3. **학교/공용 PC 보호**: `이 기기에 암호 기억` 옵션을 끄면 탭을 닫는 즉시 암호가 소멸하며, 사용 종료 시 `[🧹 공용 PC용 로그아웃·로컬 초기화]`로 클라우드 데이터는 보존한 채 로컬 흔적만 완전 삭제할 수 있습니다.

### 2) GitHub Codespaces 1클릭 클라우드 개발 (설치 0초)
- GitHub 저장소에서 **Code → Codespaces → Create codespace on main** 클릭 시 `.devcontainer/devcontainer.json`이 Node 22 + Python 3.12 + `npm ci` + `pip install -r bot/requirements.txt`를 자동 구성하고 포트 `5173`을 자동 포워딩합니다.

### 3) 새 Windows PC 1클릭 로컬 부트스트랩 (`scripts/bootstrap.ps1` & `scripts/sync-dev.ps1`)
```powershell
# 새 PC 최초 1회 부트스트랩 (Git / Node 22+ / Python 3.11+ 점검, clone/pull, 의존성 설치, bot/.env 템플릿 복사, 스모크 검증)
powershell -ExecutionPolicy Bypass -File .\scripts\bootstrap.ps1 -StartDev
# (런타임 미설치 PC에서 winget 자동 설치까지 포함하려면 -AutoInstall 추가)

# 다른 PC에서 개발 재개 시 1클릭 최신 동기화 (lockfile/requirements 변경 시 자동 재설치 + 테스트)
powershell -ExecutionPolicy Bypass -File .\scripts\sync-dev.ps1 -StartDev
```
- `AGENTS.md`와 `GEMINI.md`에 v10.1 아키텍처·파일 맵·보안 불변식·검증 게이트가 최신화되어 있어 어느 PC에서 IDE 에이전트를 열어도 별도 설명 없이 100% 맥락이 자동 복원됩니다.

## 운영 및 보안 원칙

- **개인정보 Zero-Hardcoding**: 실명, 학번, 실제 성적, 개인 이메일, API 키, PAT, Webhook을 저장소 코드·로그·문서에 포함하지 않음
- **민감 설정 키 절대 격리**: `sejong_cloud_sync_config_v1` 및 `sejong_gemini_api_key_v1`은 수동 백업 JSON 내보내기, 3-슬롯 스냅샷, 수동 복원(`ALLOWED_RESTORE_KEYS`)에서 절대 제외됨 *(Gemini 키는 `syncGeminiKey: true` opt-in 시에만 E2EE 암호문 내부 `_encryptedSecrets`로 동기화)*
- **이중 피드 물리 격리**:
  - 공개 피드(`web/activities.json`): GitHub Actions 매일 KST 07:00 `--no-saramin`으로 갱신 후 GitHub Pages 배포
  - 로컬 전용 사람인 피드(`web/saramin_local.json`): `.gitignore` 차단 + 프로덕션 빌드 0건 검증 게이트 + `localhost`/`127.0.0.1` 환경에서만 요청 (`bot/.env.example` 참고)

## 로컬 실행 및 3단계 검증 게이트

```bash
# 프런트엔드 개발 서버
npm ci
npm run dev

# 3단계 검증 게이트 (전부 0 에러 통과 필수)
npx tsc --noEmit
npm test
npm run build

# Python 공고 수집 봇
pip install -r bot/requirements.txt
python bot/crawler.py --no-saramin --dry-run --verbose
python -m unittest discover -s bot/tests -v
```
