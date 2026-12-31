<!-- ASTRYX:START -->
@./AGENTS.md
<!-- ASTRYX:END -->

# Career & Academic OS v10.2 — Agent Quick Context
- 시작 전 필수: `git pull --rebase --autostash origin main` (VS Code 폴더 오픈 시 `.vscode/tasks.json` -> `node scripts/sync-dev.mjs` 자동 실행).
- 아키텍처 핵심: React 19 + TS + Vite 6 + Meta Astryx (`src/state/*`, `src/utils/*`, `src/core/*`, `src/components/modals/CloudSyncModal.tsx`) + Python 3.11+ 병렬 수집 봇 (`bot/sources/*`) + 무의존 DevOps CLI (`scripts/sync-dev.mjs`, `scripts/ship.mjs`, `scripts/env-vault.mjs`).
- 보안 불변식: Zero-Hardcoding, Public Repo 하드 차단(`PUBLIC_REPO_FORBIDDEN` — 웹 앱 + `scripts/env-vault.mjs`), `sejong_cloud_sync_config_v1` 및 `sejong_gemini_api_key_v1` 수동 백업/복원/스냅샷 절대 격리, `bot/.env`·`bot/.env.bak`·`dist/saramin_local.json`·`*.tsbuildinfo` 유출 0건, CLI 캐시는 `~/.caos-env-vault.json` 전용.
- 4단계 검증 게이트: `npx tsc --noEmit` -> `npm test` -> `npm run build` -> `python -m unittest discover -s bot/tests -v`.
- **Auto-Ship Protocol**: 사용자가 명시적으로 '커밋/푸시 금지' 또는 '로컬 확인만'을 요청하지 않는 한, 코드 수정 완료 후 4단계 검증 게이트 전부 에러 0건 통과 및 민감 파일 미포함 확인 즉시 추가 승인 대기 없이 `commit -> git pull --rebase origin main -> git push origin main` (`npm run ship -- "<메시지>"`)까지 완료해 GitHub Pages 자동 배포를 트리거한다.
- 전체 상세 규칙 및 파일 맵은 `@./AGENTS.md`를 정본(Single Source of Truth)으로 따른다.
