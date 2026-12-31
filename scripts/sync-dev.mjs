#!/usr/bin/env node
/**
 * Career & Academic OS v10.2 — Cross-Platform Folder-Open Auto-Sync (Windows / Codespaces / Linux)
 *
 * Pure Node 22 standard modules only (zero external npm packages):
 *   1) Inspects `git status --porcelain` and runs `git pull --rebase --autostash origin main` safely.
 *   2) Detects `package-lock.json` changes (or missing `node_modules`) -> runs `npm ci`.
 *      Detects `bot/requirements.txt` changes -> runs `<python> -m pip install -r bot/requirements.txt`.
 *   3) Checks `bot/.env` and `~/.caos-env-vault.json` pairing cache -> prints recovery hint if needed.
 *   4) Prints a concise summary and degrades gracefully to warnings when offline (never blocks IDE).
 */
import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
export const REPO_ROOT = path.resolve(SCRIPT_DIR, '..');
const IS_WIN = process.platform === 'win32';

function runCapture(cmd, args, options = {}) {
  const res = spawnSync(cmd, args, {
    cwd: options.cwd ?? REPO_ROOT,
    encoding: 'utf8',
    timeout: options.timeout ?? 20_000,
    shell: Boolean(options.shell),
    env: {...process.env, GIT_TERMINAL_PROMPT: '0', ...(options.env || {})},
    windowsHide: true,
  });
  return {
    ok: res.status === 0 && !res.error,
    status: res.status ?? -1,
    stdout: String(res.stdout || '').trim(),
    stderr: String(res.stderr || '').trim(),
    error: res.error || null,
  };
}

function runInherited(cmd, args, options = {}) {
  const res = spawnSync(cmd, args, {
    cwd: options.cwd ?? REPO_ROOT,
    stdio: 'inherit',
    timeout: options.timeout ?? 300_000,
    shell: Boolean(options.shell),
    env: {...process.env, ...(options.env || {})},
  });
  return {
    ok: res.status === 0 && !res.error,
    status: res.status ?? -1,
    error: res.error || null,
  };
}

export function detectPythonCommand() {
  const candidates = IS_WIN
    ? [
        {cmd: 'python', args: []},
        {cmd: 'py', args: ['-3']},
        {cmd: 'python3', args: []},
      ]
    : [
        {cmd: 'python3', args: []},
        {cmd: 'python', args: []},
      ];

  for (const cand of candidates) {
    const check = runCapture(cand.cmd, [...cand.args, '--version'], {timeout: 5_000});
    const out = `${check.stdout} ${check.stderr}`;
    const match = out.match(/Python\s+(\d+)\.(\d+)/i);
    if (check.ok && match) {
      const major = Number(match[1]);
      const minor = Number(match[2]);
      if (major > 3 || (major === 3 && minor >= 11)) {
        return {...cand, version: `${major}.${minor}`};
      }
    }
  }
  return null;
}

function isNetworkOrOfflineFailure(stderr, stdout, err) {
  if (err && (err.code === 'ETIMEDOUT' || err.code === 'ENOENT')) return true;
  const combined = `${stderr}\n${stdout}`;
  return (
    /could not resolve host/i.test(combined) ||
    /unable to access/i.test(combined) ||
    /failed to connect/i.test(combined) ||
    /network is unreachable/i.test(combined) ||
    /connection timed out/i.test(combined) ||
    /temporary failure in name resolution/i.test(combined) ||
    /could not read from remote repository/i.test(combined) ||
    /operation timed out/i.test(combined) ||
    /ssl/i.test(combined)
  );
}

function isRebaseConflict(stderr, stdout) {
  const combined = `${stderr}\n${stdout}`;
  return (
    /CONFLICT\b/.test(combined) ||
    /could not apply/i.test(combined) ||
    /rebase in progress/i.test(combined) ||
    /merge conflict/i.test(combined)
  );
}

export function runSyncDev(options = {}) {
  const cwd = options.cwd ?? REPO_ROOT;
  const startMs = Date.now();
  const logs = [];
  const warnings = [];

  const log = (line) => {
    logs.push(line);
    console.log(line);
  };
  const warn = (line) => {
    warnings.push(line);
    console.warn(line);
  };

  log('[CAOS Sync] Career & Academic OS v10.2 — 개발 환경 자동 동기화 시작');

  // 1. Check git working tree status
  const statusRes = runCapture('git', ['status', '--porcelain'], {cwd, timeout: 10_000});
  if (!statusRes.ok) {
    warn('[CAOS Sync][WARN] Git 저장소 상태를 확인할 수 없습니다. 동기화를 건너뜁니다.');
    return {ok: false, offline: false, elapsedMs: Date.now() - startMs, warnings};
  }
  const dirtyFiles = statusRes.stdout ? statusRes.stdout.split(/\r?\n/).filter(Boolean) : [];
  const beforeHead = runCapture('git', ['rev-parse', 'HEAD'], {cwd, timeout: 5_000}).stdout;
  const branch =
    runCapture('git', ['rev-parse', '--abbrev-ref', 'HEAD'], {cwd, timeout: 5_000}).stdout ||
    'unknown';

  // 2. Safe git pull --rebase --autostash origin main
  let pullSummary = '최신 상태 (변경 없음)';
  let changedFiles = [];
  let offline = false;

  const pullRes = runCapture('git', ['pull', '--rebase', '--autostash', 'origin', 'main'], {
    cwd,
    timeout: 20_000,
  });

  if (!pullRes.ok) {
    if (isRebaseConflict(pullRes.stderr, pullRes.stdout)) {
      pullSummary = '리베이스 충돌 감지 (수동 해결 필요)';
      warn(
        '[CAOS Sync][WARN] git pull --rebase 중 충돌이 발생했습니다. `git status`로 확인 후 해결하거나 `git rebase --abort`로 복구하세요.',
      );
    } else if (isNetworkOrOfflineFailure(pullRes.stderr, pullRes.stdout, pullRes.error)) {
      offline = true;
      pullSummary = '오프라인/네트워크 불가 — 원격 동기화 건너뜀';
      warn(
        '[CAOS Sync][WARN] 네트워크 오프라인 또는 원격 접근 불가 상태입니다. 로컬 작업 환경을 그대로 유지합니다.',
      );
    } else {
      offline = true;
      const reason = (pullRes.stderr || pullRes.stdout || 'unknown error').split(/\r?\n/)[0];
      pullSummary = `원격 동기화 건너뜀 (${reason.slice(0, 80)})`;
      warn(`[CAOS Sync][WARN] git pull 경고: ${reason}`);
    }
  } else {
    const afterHead = runCapture('git', ['rev-parse', 'HEAD'], {cwd, timeout: 5_000}).stdout;
    if (beforeHead && afterHead && beforeHead !== afterHead) {
      const countOut = runCapture('git', ['rev-list', '--count', `${beforeHead}..${afterHead}`], {
        cwd,
        timeout: 5_000,
      }).stdout;
      const diffOut = runCapture('git', ['diff', '--name-only', beforeHead, afterHead], {
        cwd,
        timeout: 5_000,
      }).stdout;
      changedFiles = diffOut ? diffOut.split(/\r?\n/).filter(Boolean) : [];
      pullSummary = `${countOut || '?'}개 커밋 반영 (${beforeHead.slice(0, 7)} -> ${afterHead.slice(0, 7)}, ${changedFiles.length}개 파일)`;
    }
  }

  // 3. Auto-install dependencies if lockfile / requirements changed (or node_modules missing)
  const depActions = [];
  const lockChanged = changedFiles.includes('package-lock.json');
  const missingNodeModules = !fs.existsSync(path.join(cwd, 'node_modules'));

  if (lockChanged || missingNodeModules) {
    const reason = lockChanged ? 'package-lock.json 변경 감지' : 'node_modules 미존재';
    log(`[CAOS Sync] ${reason} -> npm ci 자동 실행 중...`);
    const npmCmd = fs.existsSync(path.join(cwd, 'package-lock.json')) ? 'ci' : 'install';
    const npmRes = runInherited('npm', [npmCmd], {cwd, shell: IS_WIN, timeout: 300_000});
    if (npmRes.ok) {
      depActions.push(`npm ${npmCmd} 완료`);
    } else {
      depActions.push(`npm ${npmCmd} 실패(경고)`);
      warn(`[CAOS Sync][WARN] npm ${npmCmd} 실행에 실패했습니다. 네트워크 연결 후 수동 실행하세요.`);
    }
  } else {
    depActions.push('Node 의존성 최신(생략)');
  }

  const reqChanged = changedFiles.includes('bot/requirements.txt');
  if (reqChanged && fs.existsSync(path.join(cwd, 'bot', 'requirements.txt'))) {
    const py = detectPythonCommand();
    if (py) {
      log(`[CAOS Sync] bot/requirements.txt 변경 감지 -> pip install 실행 중 (${py.cmd})...`);
      const pipRes = runInherited(
        py.cmd,
        [...py.args, '-m', 'pip', 'install', '-r', 'bot/requirements.txt'],
        {cwd, timeout: 300_000},
      );
      if (pipRes.ok) {
        depActions.push('pip install 완료');
      } else {
        depActions.push('pip install 실패(경고)');
        warn('[CAOS Sync][WARN] pip install 실행에 실패했습니다. 필요 시 수동으로 재실행하세요.');
      }
    } else {
      depActions.push('Python 3.11+ 미감지(pip 생략)');
      warn('[CAOS Sync][WARN] bot/requirements.txt가 변경되었지만 Python 3.11+를 찾을 수 없습니다.');
    }
  } else {
    depActions.push('Python 의존성 최신(생략)');
  }

  // 4. Check bot/.env and ~/.caos-env-vault.json cache
  const botEnvPath = path.join(cwd, 'bot', '.env');
  const vaultCachePath = path.join(os.homedir(), '.caos-env-vault.json');
  const hasBotEnv = fs.existsSync(botEnvPath);
  const hasVaultCache = fs.existsSync(vaultCachePath);

  let envStatus = 'bot/.env 존재';
  if (!hasBotEnv && hasVaultCache) {
    envStatus = 'bot/.env 미존재 (홈 페어링 캐시 감지됨)';
    log(
      '[CAOS Sync][INFO] bot/.env 파일이 없지만 ~/.caos-env-vault.json 페어링 캐시가 존재합니다. `npm run env:pull`을 실행해 E2EE 복원하세요.',
    );
  } else if (!hasBotEnv) {
    envStatus = 'bot/.env 미존재 (선택: `npm run env:setup` 또는 `bot/.env.example` 참고)';
  }

  const elapsedSec = ((Date.now() - startMs) / 1000).toFixed(2);
  log(
    `[CAOS Sync] 요약 (${elapsedSec}s) | 브랜치: ${branch} | 로컬 변경: ${dirtyFiles.length}건 | Git: ${pullSummary} | 의존성: ${depActions.join(', ')} | 환경: ${envStatus}`,
  );

  return {
    ok: true,
    offline,
    branch,
    dirtyCount: dirtyFiles.length,
    changedFiles,
    hasBotEnv,
    hasVaultCache,
    elapsedMs: Date.now() - startMs,
    warnings,
  };
}

const isMain =
  process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isMain) {
  runSyncDev();
}
