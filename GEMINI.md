<!-- ASTRYX:START -->
@./AGENTS.md
<!-- ASTRYX:END -->

# Career & Academic OS v13.0 (2027-01-01 기준) — Agent Quick Context
- 시작 전 필수: `git pull --rebase --autostash origin main` (VS Code 폴더 오픈 시 `.vscode/tasks.json` -> `node scripts/sync-dev.mjs` 자동 실행).
- 아키텍처 핵심: React 19 + TS + Vite 6 + Meta Astryx (`src/state/*`, `src/utils/*`, `src/core/*`, `src/components/modals/CloudSyncModal.tsx`) + Gemini 4 Hydrogen / 3.5 Flash-Lite 1클릭 모델 체인 + Python 3.11+ 병렬 수집 봇 (`bot/sources/*`) + 무의존 DevOps CLI (`scripts/sync-dev.mjs`, `scripts/ship.mjs`, `scripts/env-vault.mjs`).
- 도메인·데이터 무결성 기준: 2027 법정 최저임금(시급 10,700원 / 월 2,236,300원 / 인턴 75% 하한 월 1,677,225원), 25학번 영어졸업인증(OPIc IM1+ / TOEIC 800+ 등), 2027~2030 3대 슈퍼사이클(AI 전력기기·HVDC, HBM 어드밴스드 패키징, EU CRA 해외인증) 반영. `COURSES_25 === 98` · `SEJONG_LABS === 29` 고정, `VALUE_CHAIN_COMPANIES >= 28` · `JOBS >= 40` 무손실 확장.
- 보안 불변식: Zero-Hardcoding, Public Repo 하드 차단(`PUBLIC_REPO_FORBIDDEN` — 웹 앱 + `scripts/env-vault.mjs`), `sejong_cloud_sync_config_v1` 및 `sejong_gemini_api_key_v1` 수동 백업/복원/스냅샷 절대 격리, Gemini `x-goog-api-key` 헤더 전용(은퇴 `gemini-2.5-*`/`2.0-*`/`1.5-*` 및 `gemini-4-neon` 차단), `bot/.env`·`bot/.env.bak`·`dist/saramin_local.json`·`*.tsbuildinfo` 유출 0건, CLI 캐시는 `~/.caos-env-vault.json` 전용.
- 4단계 검증 게이트: `npx tsc --noEmit` -> `npm test` -> `npm run build` -> `python -m unittest discover -s bot/tests -v`.
- **Auto-Ship Protocol**: 사용자가 명시적으로 '커밋/푸시 금지' 또는 '로컬 확인만'을 요청하지 않는 한, 코드 수정 완료 후 4단계 검증 게이트 전부 에러 0건 통과 및 민감 파일 미포함 확인 즉시 추가 승인 대기 없이 `commit -> git pull --rebase origin main -> git push origin main` (`npm run ship -- "<메시지>"`)까지 완료해 GitHub Pages 자동 배포를 트리거한다.
- 전체 상세 규칙 및 파일 맵은 `@./AGENTS.md`를 정본(Single Source of Truth)으로 따른다.
