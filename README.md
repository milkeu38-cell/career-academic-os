# Career & Academic OS (v10.0)

세종대학교 AI융합전자공학과 학부생(단일전공 · ABEEK 필수 · 학사 졸업)의 학사/공학인증 관리, 진로 소거법 탐색, 공공·교내·기업 공고 자동 수집 및 AI 자소서·면접 준비를 통합한 **개인용 · 비영리(Non-commercial)** 무서버 웹 OS입니다.

## v10.0 핵심 아키텍처

- **프런트엔드 스택**: React 19 + TypeScript + Vite 6 + Meta Astryx 디자인 시스템 (`base: './'`, 5대 탭 `React.lazy()` 코드 분할)
- **도메인 슬라이스 상태 관리**: `UiContext` / `AcademicContext` / `CareerFeedContext` / `PortfolioAiContext` 분리로 입력·토글 시 무관한 탭·모달 리렌더링 차단 (`useCareerOs()` 하위 호환 유지)
- **IndexedDB 하이브리드 영속화 엔진 (`src/utils/storageEngine.ts`)**: 경량 UI 부팅 설정은 `localStorage` 동기 로드, 누적 대용량 도메인 데이터는 IndexedDB 비동기 디바운스(300ms) 저장 + 폴백 + **3-슬롯 자동 스냅샷/롤백** 지원
- **초고속 통합 검색 & 크로스-탭 딥링크 (`src/utils/globalSearchIndex.ts`, `src/utils/navigationBus.ts`)**: 98과목 · 29연구실 · 40직무 · 28개사 · 공고 피드 · STAR · 강의계획서 통합 색인(한글 초성 검색 · 한영 별칭 · TOP-K 가중치 정렬) 및 타입-세이프 탭 간 딥링크
- **모듈형 병렬 수집 파이프라인 (`bot/sources/`)**: `ThreadPoolExecutor` 병렬 수집 + 장애 격리 + **Stale-While-Revalidate**(장애 소스 직전 유효 공고 보존) + 재직자 전용 자동 드롭 + 학년/자격(`eligibilityTag`) 및 3축 정밀 스코어링

## 운영 및 보안 원칙

- **개인정보 Zero-Hardcoding**: 실명, 학번, 실제 성적, 개인 이메일, API 키, Webhook을 저장소 코드·로그·문서에 포함하지 않음
- **브라우저 전용 BYOK & API 키 보호**: 개인 데이터와 Gemini API 키(`sejong_gemini_api_key_v1`)는 사용자 브라우저에만 보관되며, API 키는 백업 JSON 내보내기에서 자동 제외되고 복원 시 절대 덮어쓰지 않음 (`x-goog-api-key` HTTP 헤더 전용)
- **이중 피드 물리 격리**:
  - 공개 피드(`web/activities.json`): GitHub Actions 매일 KST 07:00 `--no-saramin`으로 갱신 후 GitHub Pages 배포
  - 로컬 전용 사람인 피드(`web/saramin_local.json`): `.gitignore` 차단 + 프로덕션 빌드 0건 검증 게이트 + `localhost`/`127.0.0.1` 환경에서만 요청(프로덕션 404 콘솔 에러 0건)
  - 사람인 Open API 연동 시 일일 호출 한도(500회/일 이하)를 준수하며 공식 출처(`Powered by 취업 사람인`) 및 원본 공고 링크를 유지

## 주요 기능

- **홈 · 할 일/일정**: 5축 취업 준비도 레이더, 학사/ABEEK 요약, 통합 D-Day 및 연·월간 달력, 스펙·경험 포트폴리오 아카이브
- **진로 · 기업 · 연구실**: 6대 직무군 소거법, 3축(코딩·수학·소통) 40직무 진단, 10대 트랙 비교 & 28개사 밸류체인, 29명 교수님 연구실 매칭 · 1-Page CV PDF
- **학사 · 시간표 · 강의계획서**: 25학번 학사/ABEEK(총130·전필33·MSC27·설계9+) 실시간 검증, 재수강 ROI 시뮬레이터, 7학기 시뮬레이터, 강의계획서 · 교수분석 & 에타 후기 교차 검증
- **공고 · 지원관리**: 교내(세종대/두드림) · 반도체 전문기관(KANC/KSIA/IDEC/KTL/KSA) · 공공/인턴(잡알리오/UST) · 뉴스 · 로컬 사람인 통합 허브, 지원 상태 파이프라인 & CSV 내보내기
- **AI 스튜디오 · STAR**: 개인 Gemini API(BYOK) 기반 JD 역산, 전공 브리지 튜터, 모의면접, STAR 영구 보관함 & 치트시트 PDF

## 로컬 실행 및 검증

```bash
# 프런트엔드 개발 서버 (web/activities.json 및 로컬 web/saramin_local.json 자동 서빙)
npm install
npm run dev

# 타입 검사 · 단위 테스트 · 프로덕션 빌드
npx tsc --noEmit
npm test
npm run build

# Python 공고 수집 봇 (공개 피드 전용 드라이런 / 실행)
pip install -r bot/requirements.txt
python bot/crawler.py --no-saramin --dry-run --verbose
python -m unittest discover -s bot/tests -v
```
