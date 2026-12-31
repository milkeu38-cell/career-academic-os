<!-- ASTRYX:START -->
@./AGENTS.md
<!-- ASTRYX:END -->

# Career & Academic OS v10.1 — Agent Quick Context
- 시작 전 필수: `git pull --rebase --autostash origin main`
- 아키텍처 핵심: React 19 + TS + Vite 6 + Meta Astryx (`src/state/*`, `src/utils/*`, `src/core/*`, `src/components/modals/CloudSyncModal.tsx`) + Python 3.11+ 병렬 수집 봇 (`bot/sources/*`).
- 보안 불변식: Zero-Hardcoding, Public Repo 하드 차단(`PUBLIC_REPO_FORBIDDEN`), `sejong_cloud_sync_config_v1` 및 `sejong_gemini_api_key_v1` 수동 백업/복원/스냅샷 절대 격리, `dist/saramin_local.json` 0건.
- 3단계 검증 게이트: `npx tsc --noEmit` -> `npm test` + `python -m unittest discover -s bot/tests -v` -> `npm run build`.
- 전체 상세 규칙 및 파일 맵은 `@./AGENTS.md`를 정본(Single Source of Truth)으로 따른다.
