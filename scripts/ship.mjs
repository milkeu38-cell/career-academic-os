#!/usr/bin/env node
/**
 * Career & Academic OS v10.2 — Gated Auto-Ship CLI (`npm run ship`)
 *
 * Strictly enforces zero-regression & zero-leakage shipping:
 *   a) Forbidden / sensitive file tracking guard (`bot/.env`, `bot/.env.bak`, `saramin_local.json`, `*.tsbuildinfo`, etc.)
 *   b) 4-stage verification gate:
 *        1. `npx tsc --noEmit`
 *        2. `npm test`
 *        3. `npm run build`
 *        4. `python -m unittest discover -s bot/tests -v`
 *   c) Production `dist/saramin_local.json` zero-leak verification
 *   d) Only when changes exist: `git add -A` -> `git commit` -> `git pull --rebase origin main` -> `git push origin main`
 *   e) Supports `--dry-run` (executes all gates & guards, simulates git commit/rebase/push without modifying git)
 */
import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {detectPythonCommand} from './sync-dev.mjs';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
export const REPO_ROOT = path.resolve(SCRIPT_DIR, '..');
const IS_WIN = process.platform === 'win32';

const FORBIDDEN_PATTERNS = [
  {label: 'bot/.env', regex: /(?:^|\/)bot\/\.env$/i},
  {label: 'bot/.env.* (non-example)', regex: /(?:^|\/)bot\/\.env\.(?!example$).+$/i},
  {label: 'bot/.last_alerted.json', regex: /(?:^|\/)bot\/\.last_alerted\.json$/i},
  {label: 'saramin_local.json', regex: /(?:^|\/)saramin_local\.json$/i},
  {label: '*.tsbuildinfo', regex: /\.tsbuildinfo$/i},
  {label: '.caos-env-vault.json', regex: /(?:^|\/)\.caos-env-vault\.json$/i},
  {label: '*.caos-pair', regex: /\.caos-pair$/i},
];

export function normalizeRepoPath(p) {
  return String(p || '')
    .trim()
    .replace(/^"|"$/g, '')
    .replace(/\\/g, '/')
    .replace(/^\.\//, '');
}

export function findForbiddenPaths(paths) {
  const hits = [];
  const seen = new Set();
  for (const raw of paths || []) {
    const norm = normalizeRepoPath(raw);
    if (!norm || seen.has(norm)) continue;
    for (const rule of FORBIDDEN_PATTERNS) {
      if (rule.regex.test(norm)) {
        seen.add(norm);
        hits.push({path: norm, rule: rule.label});
        break;
      }
    }
  }
  return hits;
}

export function parsePorcelainStatus(stdout) {
  const entries = [];
  const lines = String(stdout || '')
    .split(/\r?\n/)
    .filter((line) => line.length >= 3);
  for (const line of lines) {
    const xy = line.slice(0, 2);
    let filePath = line.slice(3).trim();
    if (filePath.includes(' -> ')) {
      filePath = filePath.split(' -> ').pop().trim();
    }
    const isDeleted = xy === 'D ' || xy === ' D' || xy === 'DD';
    entries.push({
      xy,
      path: normalizeRepoPath(filePath),
      isDeleted,
    });
  }
  return entries;
}

export function findFilesByBasename(dir, targetLower, found = []) {
  if (!fs.existsSync(dir)) return found;
  for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      findFilesByBasename(fullPath, targetLower, found);
    } else if (entry.name.toLowerCase() === targetLower) {
      found.push(fullPath);
    }
  }
  return found;
}

export function buildAutoCommitMessage(changedPaths) {
  const unique = Array.from(new Set((changedPaths || []).map(normalizeRepoPath).filter(Boolean)));
  if (unique.length === 0) return 'chore(auto-ship): sync repository state';
  const buckets = [];
  const seenBuckets = new Set();
  for (const p of unique) {
    const parts = p.split('/');
    const label = parts.length > 1 ? `${parts[0]}/${parts[1]}` : parts[0];
    if (!seenBuckets.has(label)) {
      seenBuckets.add(label);
      buckets.push(label);
    }
  }
  const head = buckets.slice(0, 3).join(', ');
  const suffix = buckets.length > 3 ? ` +${buckets.length - 3}` : '';
  return `chore(auto-ship): update ${head}${suffix} (${unique.length} file${unique.length === 1 ? '' : 's'})`;
}

export function parseCliArgs(argv) {
  let dryRun = false;
  let help = false;
  const msgParts = [];
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--dry-run') {
      dryRun = true;
    } else if (arg === '-h' || arg === '--help') {
      help = true;
    } else if (arg === '-m' || arg === '--message') {
      if (i + 1 < argv.length) {
        msgParts.push(argv[i + 1]);
        i += 1;
      }
    } else if (arg.startsWith('--message=')) {
      msgParts.push(arg.slice('--message='.length));
    } else if (!arg.startsWith('-')) {
      msgParts.push(arg);
    } else {
      throw new Error(`알 수 없는 옵션입니다: ${arg}`);
    }
  }
  return {
    dryRun,
    help,
    message: msgParts.join(' ').trim(),
  };
}

function runGitCapture(args, cwd = REPO_ROOT) {
  const res = spawnSync('git', ['-c', 'core.quotePath=false', ...args], {
    cwd,
    encoding: 'utf8',
    shell: false,
    windowsHide: true,
  });
  return {
    ok: res.status === 0 && !res.error,
    status: res.status ?? -1,
    stdout: String(res.stdout || ''),
    stderr: String(res.stderr || ''),
    error: res.error || null,
  };
}

function runStepCommand(label, cmd, args, options = {}) {
  console.log(`\n==> ${label}`);
  const res = spawnSync(cmd, args, {
    cwd: options.cwd ?? REPO_ROOT,
    stdio: 'inherit',
    shell: Boolean(options.shell),
  });
  if (res.error || res.status !== 0) {
    const detail = res.error ? res.error.message : `exit code ${res.status}`;
    throw new Error(`단계 실패 [${label}]: ${detail}`);
  }
  console.log(`  [OK] ${label}`);
}

function assertNoForbiddenTrackedOrPending(cwd = REPO_ROOT) {
  const statusRes = runGitCapture(['status', '--porcelain', '-uall'], cwd);
  if (!statusRes.ok) {
    throw new Error(`git status 실패: ${statusRes.stderr.trim()}`);
  }
  const statusEntries = parsePorcelainStatus(statusRes.stdout);
  const deletedSet = new Set(statusEntries.filter((e) => e.isDeleted).map((e) => e.path));

  const lsRes = runGitCapture(['ls-files'], cwd);
  if (!lsRes.ok) {
    throw new Error(`git ls-files 실패: ${lsRes.stderr.trim()}`);
  }
  const trackedActive = lsRes.stdout
    .split(/\r?\n/)
    .map(normalizeRepoPath)
    .filter((p) => p && !deletedSet.has(p));

  const pendingActive = statusEntries.filter((e) => !e.isDeleted).map((e) => e.path);
  const hits = findForbiddenPaths([...trackedActive, ...pendingActive]);

  if (hits.length > 0) {
    const formatted = hits.map((h) => `  - ${h.path} (차단 규칙: ${h.rule})`).join('\n');
    throw new Error(
      `[SECURITY BLOCK] 민감/금지 파일이 추적 또는 스테이징 대상에 포함되어 있습니다:\n${formatted}\n배포를 즉시 중단합니다.`,
    );
  }
  return statusEntries;
}

function assertDistClean(cwd = REPO_ROOT) {
  const distDir = path.join(cwd, 'dist');
  if (!fs.existsSync(distDir)) {
    throw new Error('[BUILD ERROR] dist/ 디렉터리가 생성되지 않았습니다.');
  }
  const leaked = findFilesByBasename(distDir, 'saramin_local.json');
  if (leaked.length > 0) {
    throw new Error(
      `[SECURITY BLOCK] 프로덕션 dist/에 saramin_local.json 유출 감지: ${leaked.join(', ')}`,
    );
  }
}

function printHelp() {
  console.log(`Career & Academic OS v10.2 — Gated Auto-Ship CLI

사용법:
  npm run ship -- "커밋 메시지"
  npm run ship -- --dry-run
  node scripts/ship.mjs [--dry-run] [-m "커밋 메시지"]

옵션:
  --dry-run            4단계 검증·보안 검사만 실행하고 git commit/push는 시뮬레이션
  -m, --message <msg>  커밋 메시지 지정 (미지정 시 변경 파일 기반 자동 요약)
  -h, --help           도움말 출력
`);
}

export function runShip(argv = process.argv.slice(2), cwd = REPO_ROOT) {
  const parsed = parseCliArgs(argv);
  if (parsed.help) {
    printHelp();
    return 0;
  }

  const startMs = Date.now();
  console.log('============================================================');
  console.log(
    ` Career & Academic OS v10.2 — Gated Auto-Ship${parsed.dryRun ? ' [DRY-RUN]' : ''}`,
  );
  console.log('============================================================');

  // (a) Sensitive / forbidden file guard before running gates
  console.log('\n==> [Guard 1/2] 민감·금지 파일 추적 차단 검증');
  assertNoForbiddenTrackedOrPending(cwd);
  console.log('  [OK] 민감·금지 파일 미포함 확인 (bot/.env, saramin_local.json, *.tsbuildinfo 등 0건)');

  // (b) 4-stage mandatory verification gates
  runStepCommand('[Gate 1/4] TypeScript 타입 체크 (npx tsc --noEmit)', 'npx', ['tsc', '--noEmit'], {
    cwd,
    shell: IS_WIN,
  });
  runStepCommand('[Gate 2/4] 프런트엔드 단위 테스트 (npm test)', 'npm', ['test'], {
    cwd,
    shell: IS_WIN,
  });
  runStepCommand('[Gate 3/4] 프로덕션 빌드 (npm run build)', 'npm', ['run', 'build'], {
    cwd,
    shell: IS_WIN,
  });

  const py = detectPythonCommand();
  if (!py) {
    throw new Error(
      '[Gate 4/4] Python 3.11+ 실행 파일을 찾을 수 없어 봇 단위 테스트를 수행할 수 없습니다.',
    );
  }
  runStepCommand(
    `[Gate 4/4] Python 봇 단위 테스트 (${py.cmd} -m unittest discover -s bot/tests -v)`,
    py.cmd,
    [...py.args, '-m', 'unittest', 'discover', '-s', 'bot/tests', '-v'],
    {cwd, shell: false},
  );

  // (c) Re-verify dist/saramin_local.json absence
  console.log('\n==> [Guard 2/2] dist/saramin_local.json 미존재 및 최종 작업 트리 검증');
  assertDistClean(cwd);
  const statusEntries = assertNoForbiddenTrackedOrPending(cwd);
  console.log('  [OK] dist/saramin_local.json 0건 & 민감 파일 0건 확인');

  // (d) Commit -> Pull Rebase -> Push (only when changes exist)
  const changedPaths = statusEntries.map((e) => e.path);
  if (changedPaths.length === 0) {
    const elapsed = ((Date.now() - startMs) / 1000).toFixed(1);
    console.log(`\n[CAOS Ship] 모든 검증 통과 (${elapsed}s). 커밋할 변경 사항이 없어 종료합니다.`);
    return 0;
  }

  const commitMessage = parsed.message || buildAutoCommitMessage(changedPaths);

  if (parsed.dryRun) {
    const elapsed = ((Date.now() - startMs) / 1000).toFixed(1);
    console.log('\n============================================================');
    console.log(` [DRY-RUN 완료] 모든 4단계 게이트 및 보안 가드 통과 (${elapsed}s)`);
    console.log(` 변경 파일 (${changedPaths.length}건):`);
    for (const entry of statusEntries.slice(0, 20)) {
      console.log(`   ${entry.xy} ${entry.path}`);
    }
    if (statusEntries.length > 20) {
      console.log(`   ... 외 ${statusEntries.length - 20}건`);
    }
    console.log(` 예정 커밋 메시지: ${commitMessage}`);
    console.log(' 시뮬레이션 단계: git add -A -> git commit -> git pull --rebase origin main -> git push origin main');
    console.log(' (dry-run 모드이므로 Git 스테이징·커밋·푸시는 실행하지 않았습니다.)');
    console.log('============================================================');
    return 0;
  }

  runStepCommand('[Ship 1/4] 변경 파일 스테이징 (git add -A)', 'git', ['add', '-A'], {cwd});

  // Final defense-in-depth check on staged files before commit
  const stagedRes = runGitCapture(['diff', '--cached', '--name-only', '--diff-filter=ACMR'], cwd);
  const stagedHits = findForbiddenPaths(stagedRes.stdout.split(/\r?\n/));
  if (stagedHits.length > 0) {
    runGitCapture(['reset'], cwd);
    throw new Error(
      `[SECURITY BLOCK] 스테이징 직후 민감 파일 감지됨 (자동 언스테이지 완료): ${stagedHits.map((h) => h.path).join(', ')}`,
    );
  }

  const diffCheck = runGitCapture(['diff', '--cached', '--quiet'], cwd);
  if (diffCheck.status === 0) {
    console.log('\n[CAOS Ship] 스테이징된 실제 변경 사항이 없어 커밋을 생략합니다.');
    return 0;
  }

  runStepCommand('[Ship 2/4] 커밋 생성 (git commit)', 'git', ['commit', '-m', commitMessage], {
    cwd,
  });
  runStepCommand(
    '[Ship 3/4] 원격 최신화 리베이스 (git pull --rebase origin main)',
    'git',
    ['pull', '--rebase', 'origin', 'main'],
    {cwd},
  );
  runStepCommand('[Ship 4/4] 원격 푸시 (git push origin main)', 'git', ['push', 'origin', 'main'], {
    cwd,
  });

  const headSha = runGitCapture(['rev-parse', '--short', 'HEAD'], cwd).stdout.trim();
  const elapsed = ((Date.now() - startMs) / 1000).toFixed(1);
  console.log('\n============================================================');
  console.log(` [SHIP COMPLETE] ${headSha} 푸시 완료 (${elapsed}s)`);
  console.log(` 커밋 메시지: ${commitMessage}`);
  console.log(' GitHub Actions가 GitHub Pages 프로덕션 배포를 자동 트리거합니다.');
  console.log('============================================================');
  return 0;
}

const isMain =
  process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isMain) {
  try {
    const code = runShip();
    process.exit(code);
  } catch (err) {
    console.error(`\n[CAOS Ship][ERROR] ${err instanceof Error ? err.message : String(err)}`);
    process.exit(1);
  }
}
