#!/usr/bin/env node
/**
 * Career & Academic OS v10.2 — Zero-Trust E2EE `bot/.env` Cloud Vault CLI
 *
 * Pure Node 22 built-ins only (`node:crypto`, `node:fs`, `node:os`, `node:path`, `node:readline`, `fetch`):
 *   - 100% binary-compatible with web app `CAOS-SYNC-V1:<base64url>` pairing codes (`src/utils/vaultCrypto.ts`)
 *   - Stores CLI vault cache STRICTLY outside the repository (`~/.caos-env-vault.json`, 0600, never stores passphrase)
 *   - HARD-BLOCKS any non-private repository (`repo.private !== true` -> `PUBLIC_REPO_FORBIDDEN`)
 *   - Encrypts/decrypts `bot/.env` with AES-256-GCM + PBKDF2-SHA256 (210,000 iterations, random 16B salt & 12B IV)
 *   - Supports `npm run env:setup`, `npm run env:push`, `npm run env:pull` and `CAOS_VAULT_PASS`
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {promisify} from 'node:util';

const pbkdf2Async = promisify(crypto.pbkdf2);

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
export const REPO_ROOT = path.resolve(SCRIPT_DIR, '..');
export const DEFAULT_BOT_ENV_PATH = path.join(REPO_ROOT, 'bot', '.env');

export const PAIRING_CODE_PREFIX = 'CAOS-SYNC-V1:';
export const ENV_VAULT_DEFAULT_PATH = 'bot-env.enc.json';
export const ENV_VAULT_DEFAULT_BRANCH = 'main';
export const ENV_VAULT_ENVELOPE_VERSION = 1;
export const ENV_VAULT_ENVELOPE_TYPE = 'caos-bot-env';
export const ENV_VAULT_ALG = 'AES-256-GCM';
export const ENV_VAULT_KDF = 'PBKDF2-SHA256';
export const ENV_VAULT_PBKDF2_ITERATIONS = 210_000;
export const ENV_VAULT_MIN_ITERATIONS = 100_000;
export const ENV_VAULT_MAX_ITERATIONS = 2_000_000;

const SALT_BYTE_LENGTH = 16;
const IV_BYTE_LENGTH = 12;
const GCM_TAG_BYTE_LENGTH = 16;
const GITHUB_API_BASE = 'https://api.github.com';
const GITHUB_API_VERSION = '2022-11-28';

export class EnvVaultError extends Error {
  constructor(code, message, options = {}) {
    super(message);
    this.name = 'EnvVaultError';
    this.code = code;
    if (options.httpStatus !== undefined) this.httpStatus = options.httpStatus;
    if (options.cause !== undefined) this.cause = options.cause;
  }
}

function assertNonEmptyPassphrase(passphrase, msg = '마스터 암호를 입력해 주세요.') {
  if (typeof passphrase !== 'string' || passphrase.trim().length === 0) {
    throw new EnvVaultError('EMPTY_PASSPHRASE', msg);
  }
}

function isValidStrictBase64(value) {
  if (typeof value !== 'string') return false;
  const cleaned = value.replace(/\s+/g, '');
  if (!cleaned || cleaned.length % 4 === 1) return false;
  return /^[A-Za-z0-9+/]*={0,2}$/.test(cleaned);
}

function decodeStrictBase64(value) {
  if (!isValidStrictBase64(value)) {
    throw new EnvVaultError('INVALID_ENVELOPE', '손상된 Base64 형식입니다.');
  }
  return Buffer.from(value.replace(/\s+/g, ''), 'base64');
}

function decodeStrictBase64Url(value) {
  if (
    typeof value !== 'string' ||
    value.length === 0 ||
    value.length % 4 === 1 ||
    !/^[A-Za-z0-9_-]+$/.test(value)
  ) {
    throw new EnvVaultError('INVALID_PAIRING_CODE', '손상된 Base64URL 형식입니다.');
  }
  return Buffer.from(value, 'base64url');
}

async function deriveAes256Key(passphrase, salt, iterations) {
  return pbkdf2Async(Buffer.from(passphrase, 'utf8'), salt, iterations, 32, 'sha256');
}

export function sha256Hex(input) {
  return crypto
    .createHash('sha256')
    .update(typeof input === 'string' ? Buffer.from(input, 'utf8') : input)
    .digest('hex');
}

export function countEnvKeys(envText) {
  let count = 0;
  for (const rawLine of String(envText || '').split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIdx = line.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = line.slice(0, eqIdx).trim();
    const val = line.slice(eqIdx + 1).trim();
    if (/^[A-Za-z_][A-Za-z0-9_]*$/.test(key) && val.length > 0) {
      count += 1;
    }
  }
  return count;
}

function sanitizePlatformLabel(raw) {
  if (typeof raw === 'string' && raw.trim()) {
    return raw.replace(/[\r\n\t]+/g, ' ').trim().slice(0, 48);
  }
  if (process.platform === 'win32') return 'Windows CLI';
  if (process.platform === 'darwin') return 'macOS CLI';
  if (process.platform === 'linux') return 'Linux CLI';
  return 'Node CLI';
}

export function sanitizeVaultPath(rawPath, fallback = ENV_VAULT_DEFAULT_PATH) {
  const cleaned = String(rawPath || fallback)
    .trim()
    .replace(/\\/g, '/')
    .replace(/^\/+|\/+$/g, '');
  if (!cleaned || cleaned.includes('..')) return fallback;
  return cleaned;
}

/**
 * Encodes vault connection details into the exact `CAOS-SYNC-V1:<base64url>` binary format
 * used by `src/utils/vaultCrypto.ts`:
 * `[version:1B][iterations:4B BE][salt:16B][iv:12B][ciphertext || authTag:16B]`
 */
export async function encodePairingCode(
  config,
  passphrase,
  iterations = ENV_VAULT_PBKDF2_ITERATIONS,
) {
  assertNonEmptyPassphrase(passphrase, '페어링 코드 생성에 마스터 암호가 필요합니다.');
  if (
    typeof iterations !== 'number' ||
    !Number.isInteger(iterations) ||
    iterations < ENV_VAULT_MIN_ITERATIONS ||
    iterations > ENV_VAULT_MAX_ITERATIONS
  ) {
    throw new EnvVaultError('INVALID_PAIRING_CODE', '유효하지 않은 KDF 반복 횟수입니다.');
  }

  const owner = String(config?.owner || '').trim();
  const repo = String(config?.repo || '').trim();
  const branch = String(config?.branch || ENV_VAULT_DEFAULT_BRANCH).trim() || ENV_VAULT_DEFAULT_BRANCH;
  const vaultPath = sanitizeVaultPath(config?.path, 'vault.enc.json');
  const token = String(config?.token || '').trim();
  if (!owner || !repo || !token) {
    throw new EnvVaultError(
      'INVALID_PAIRING_CODE',
      '저장소 소유자(owner), 저장소 이름(repo), GitHub 토큰이 모두 필요합니다.',
    );
  }

  const normalized = {
    owner,
    repo,
    branch,
    path: vaultPath,
    token,
    syncGeminiKey: Boolean(config?.syncGeminiKey),
  };

  const salt = crypto.randomBytes(SALT_BYTE_LENGTH);
  const iv = crypto.randomBytes(IV_BYTE_LENGTH);
  const aesKey = await deriveAes256Key(passphrase, salt, iterations);

  const cipher = crypto.createCipheriv('aes-256-gcm', aesKey, iv);
  const encrypted = Buffer.concat([
    cipher.update(Buffer.from(JSON.stringify(normalized), 'utf8')),
    cipher.final(),
  ]);
  const authTag = cipher.getAuthTag();
  const ctWithTag = Buffer.concat([encrypted, authTag]);

  const headerLen = 1 + 4 + SALT_BYTE_LENGTH + IV_BYTE_LENGTH;
  const packed = Buffer.allocUnsafe(headerLen + ctWithTag.length);
  packed[0] = ENV_VAULT_ENVELOPE_VERSION;
  packed.writeUInt32BE(iterations, 1);
  salt.copy(packed, 5);
  iv.copy(packed, 5 + SALT_BYTE_LENGTH);
  ctWithTag.copy(packed, headerLen);

  return `${PAIRING_CODE_PREFIX}${packed.toString('base64url')}`;
}

/**
 * Decodes a `CAOS-SYNC-V1:<base64url>` pairing code (or `.caos-pair` file text)
 * with 100% binary interoperability with web app `src/utils/vaultCrypto.ts`.
 */
export async function decodePairingCode(rawCodeOrFileText, passphrase) {
  assertNonEmptyPassphrase(passphrase, '페어링 코드를 복호화할 마스터 암호를 입력해 주세요.');
  const trimmed = String(rawCodeOrFileText || '').trim();
  const match = trimmed.match(/CAOS-SYNC-V1:([A-Za-z0-9_-]+)/);
  if (!match) {
    throw new EnvVaultError(
      'INVALID_PAIRING_CODE',
      '올바른 페어링 코드(CAOS-SYNC-V1:...) 형식이 아닙니다.',
    );
  }

  const packed = decodeStrictBase64Url(match[1]);
  const headerLen = 1 + 4 + SALT_BYTE_LENGTH + IV_BYTE_LENGTH;
  if (packed.length < headerLen + GCM_TAG_BYTE_LENGTH) {
    throw new EnvVaultError('INVALID_PAIRING_CODE', '페어링 코드 데이터가 잘렸거나 손상되었습니다.');
  }

  const version = packed[0];
  const iterations = packed.readUInt32BE(1);
  if (
    version !== ENV_VAULT_ENVELOPE_VERSION ||
    iterations < ENV_VAULT_MIN_ITERATIONS ||
    iterations > ENV_VAULT_MAX_ITERATIONS
  ) {
    throw new EnvVaultError('INVALID_PAIRING_CODE', '지원하지 않는 페어링 코드 버전입니다.');
  }

  const salt = packed.subarray(5, 5 + SALT_BYTE_LENGTH);
  const iv = packed.subarray(5 + SALT_BYTE_LENGTH, headerLen);
  const ctWithTag = packed.subarray(headerLen);
  const ciphertext = ctWithTag.subarray(0, ctWithTag.length - GCM_TAG_BYTE_LENGTH);
  const authTag = ctWithTag.subarray(ctWithTag.length - GCM_TAG_BYTE_LENGTH);

  const aesKey = await deriveAes256Key(passphrase, salt, iterations);

  let plainBuf;
  try {
    const decipher = crypto.createDecipheriv('aes-256-gcm', aesKey, iv);
    decipher.setAuthTag(authTag);
    plainBuf = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  } catch (err) {
    throw new EnvVaultError(
      'WRONG_PASSPHRASE',
      '마스터 암호가 일치하지 않아 페어링 코드를 복호화할 수 없습니다.',
      {cause: err},
    );
  }

  let parsed;
  try {
    parsed = JSON.parse(plainBuf.toString('utf8'));
  } catch (err) {
    throw new EnvVaultError('INVALID_PAIRING_CODE', '페어링 코드 내부 데이터가 손상되었습니다.', {
      cause: err,
    });
  }

  const owner = String(parsed?.owner || '').trim();
  const repo = String(parsed?.repo || '').trim();
  const token = String(parsed?.token || '').trim();
  if (!owner || !repo || !token) {
    throw new EnvVaultError('INVALID_PAIRING_CODE', '페어링 코드에 필수 저장소/토큰 정보가 없습니다.');
  }

  return {
    owner,
    repo,
    branch: String(parsed.branch || ENV_VAULT_DEFAULT_BRANCH).trim() || ENV_VAULT_DEFAULT_BRANCH,
    path: sanitizeVaultPath(parsed.path, 'vault.enc.json'),
    token,
    syncGeminiKey: Boolean(parsed.syncGeminiKey),
  };
}

export function isValidEnvEnvelope(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  if (value.v !== ENV_VAULT_ENVELOPE_VERSION) return false;
  if (value.type !== ENV_VAULT_ENVELOPE_TYPE) return false;
  if (value.alg !== ENV_VAULT_ALG) return false;
  if (value.kdf !== ENV_VAULT_KDF) return false;
  if (
    typeof value.iter !== 'number' ||
    !Number.isInteger(value.iter) ||
    value.iter < ENV_VAULT_MIN_ITERATIONS ||
    value.iter > ENV_VAULT_MAX_ITERATIONS
  ) {
    return false;
  }
  if (typeof value.salt !== 'string' || typeof value.iv !== 'string' || typeof value.ct !== 'string') {
    return false;
  }
  const m = value.meta;
  if (!m || typeof m !== 'object' || Array.isArray(m)) return false;
  if (
    typeof m.updatedAt !== 'string' ||
    typeof m.deviceLabel !== 'string' ||
    typeof m.checksum !== 'string' ||
    !/^[0-9a-f]{64}$/i.test(m.checksum) ||
    typeof m.keyCount !== 'number' ||
    !Number.isInteger(m.keyCount) ||
    m.keyCount < 0
  ) {
    return false;
  }
  return true;
}

/**
 * Encrypts `bot/.env` UTF-8 text into a Zero-Trust AES-256-GCM envelope.
 * Outer metadata stores ONLY anonymous integer `keyCount`, platform label, timestamp, and SHA-256 checksum.
 */
export async function encryptEnvEnvelope(envText, passphrase, options = {}) {
  assertNonEmptyPassphrase(passphrase);
  if (typeof envText !== 'string') {
    throw new EnvVaultError('INVALID_INPUT', '암호화할 bot/.env 본문이 유효한 문자열이 아닙니다.');
  }

  const iterations = options.iterations ?? ENV_VAULT_PBKDF2_ITERATIONS;
  if (
    typeof iterations !== 'number' ||
    !Number.isInteger(iterations) ||
    iterations < ENV_VAULT_MIN_ITERATIONS ||
    iterations > ENV_VAULT_MAX_ITERATIONS
  ) {
    throw new EnvVaultError('INVALID_ENVELOPE', '유효하지 않은 KDF 반복 횟수입니다.');
  }

  const plainBuf = Buffer.from(envText, 'utf8');
  const salt = crypto.randomBytes(SALT_BYTE_LENGTH);
  const iv = crypto.randomBytes(IV_BYTE_LENGTH);
  const aesKey = await deriveAes256Key(passphrase, salt, iterations);

  const cipher = crypto.createCipheriv('aes-256-gcm', aesKey, iv);
  const encrypted = Buffer.concat([cipher.update(plainBuf), cipher.final()]);
  const authTag = cipher.getAuthTag();
  const ctWithTag = Buffer.concat([encrypted, authTag]);

  return {
    v: ENV_VAULT_ENVELOPE_VERSION,
    type: ENV_VAULT_ENVELOPE_TYPE,
    alg: ENV_VAULT_ALG,
    kdf: ENV_VAULT_KDF,
    iter: iterations,
    salt: salt.toString('base64'),
    iv: iv.toString('base64'),
    ct: ctWithTag.toString('base64'),
    meta: {
      updatedAt: options.updatedAt || new Date().toISOString(),
      deviceLabel: sanitizePlatformLabel(options.deviceLabel),
      checksum: sha256Hex(plainBuf),
      keyCount: countEnvKeys(envText),
    },
  };
}

/**
 * Decrypts and integrity-verifies a `bot-env.enc.json` E2EE envelope.
 */
export async function decryptEnvEnvelope(envelope, passphrase) {
  if (!isValidEnvEnvelope(envelope)) {
    throw new EnvVaultError(
      'INVALID_ENVELOPE',
      'bot-env.enc.json 암호화 봉투 형식이 올바르지 않거나 손상되었습니다.',
    );
  }
  assertNonEmptyPassphrase(passphrase);

  const salt = decodeStrictBase64(envelope.salt);
  const iv = decodeStrictBase64(envelope.iv);
  const ctWithTag = decodeStrictBase64(envelope.ct);

  if (
    salt.length !== SALT_BYTE_LENGTH ||
    iv.length !== IV_BYTE_LENGTH ||
    ctWithTag.length < GCM_TAG_BYTE_LENGTH
  ) {
    throw new EnvVaultError(
      'INVALID_ENVELOPE',
      '암호화 파라미터(salt/iv/ciphertext) 길이가 손상되었습니다.',
    );
  }

  const ciphertext = ctWithTag.subarray(0, ctWithTag.length - GCM_TAG_BYTE_LENGTH);
  const authTag = ctWithTag.subarray(ctWithTag.length - GCM_TAG_BYTE_LENGTH);
  const aesKey = await deriveAes256Key(passphrase, salt, envelope.iter);

  let plainBuf;
  try {
    const decipher = crypto.createDecipheriv('aes-256-gcm', aesKey, iv);
    decipher.setAuthTag(authTag);
    plainBuf = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  } catch (err) {
    throw new EnvVaultError(
      'WRONG_PASSPHRASE',
      '마스터 암호가 일치하지 않거나 암호문이 변조되었습니다.',
      {cause: err},
    );
  }

  const computedChecksum = sha256Hex(plainBuf);
  if (computedChecksum.toLowerCase() !== envelope.meta.checksum.toLowerCase()) {
    throw new EnvVaultError(
      'CHECKSUM_MISMATCH',
      '복호화된 bot/.env 체크섬이 메타데이터와 일치하지 않습니다.',
    );
  }

  return {
    content: plainBuf.toString('utf8'),
    meta: envelope.meta,
  };
}

export function getDefaultCachePath() {
  return path.join(os.homedir(), '.caos-env-vault.json');
}

function isPathInsideDir(targetPath, baseDir) {
  const rel = path.relative(path.resolve(baseDir), path.resolve(targetPath));
  return rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel));
}

export function writeVaultCache(cacheData, cachePath = getDefaultCachePath()) {
  const resolved = path.resolve(cachePath);
  if (isPathInsideDir(resolved, REPO_ROOT)) {
    throw new EnvVaultError(
      'INVALID_CACHE_PATH',
      '보안 차단: CLI 페어링 캐시는 저장소 내부에 보관할 수 없습니다. 사용자 홈 디렉터리(~/.caos-env-vault.json)만 허용됩니다.',
    );
  }

  // Strip any accidentally passed passphrase fields — master passphrase is NEVER saved to disk
  const sanitized = {...cacheData};
  delete sanitized.passphrase;
  delete sanitized.masterPassphrase;
  delete sanitized.password;

  fs.mkdirSync(path.dirname(resolved), {recursive: true});
  fs.writeFileSync(resolved, `${JSON.stringify(sanitized, null, 2)}\n`, {
    encoding: 'utf8',
    mode: 0o600,
  });
  if (process.platform !== 'win32') {
    try {
      fs.chmodSync(resolved, 0o600);
    } catch {
      // ignore chmod failures on filesystems that don't support POSIX modes
    }
  }
  return resolved;
}

export function readVaultCache(cachePath = getDefaultCachePath()) {
  const resolved = path.resolve(cachePath);
  if (!fs.existsSync(resolved)) return null;
  let parsed;
  try {
    parsed = JSON.parse(fs.readFileSync(resolved, 'utf8'));
  } catch (err) {
    throw new EnvVaultError(
      'INVALID_CONFIG',
      `홈 캐시 파일(${resolved})을 읽을 수 없습니다. 'npm run env:setup'으로 다시 설정하세요.`,
      {cause: err},
    );
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new EnvVaultError('INVALID_CONFIG', '홈 캐시 파일 형식이 손상되었습니다.');
  }
  return parsed;
}

export async function resolveVaultConfig(cache, passphrase) {
  if (!cache || typeof cache !== 'object') {
    throw new EnvVaultError(
      'CONFIG_NOT_FOUND',
      "클라우드 Vault 설정이 없습니다. 먼저 'npm run env:setup'을 실행하세요.",
    );
  }
  const envPath = sanitizeVaultPath(cache.envPath, ENV_VAULT_DEFAULT_PATH);

  if (typeof cache.pairingCode === 'string' && cache.pairingCode.trim()) {
    const decoded = await decodePairingCode(cache.pairingCode, passphrase);
    return {
      owner: decoded.owner,
      repo: decoded.repo,
      branch: String(cache.branch || decoded.branch || ENV_VAULT_DEFAULT_BRANCH).trim() || ENV_VAULT_DEFAULT_BRANCH,
      envPath,
      token: decoded.token,
    };
  }

  const owner = String(cache.owner || '').trim();
  const repo = String(cache.repo || '').trim();
  const token = String(cache.token || '').trim();
  if (!owner || !repo || !token) {
    throw new EnvVaultError(
      'INVALID_CONFIG',
      "캐시에 필수 Vault 정보(owner/repo/token 또는 pairingCode)가 없습니다. 'npm run env:setup'을 다시 실행하세요.",
    );
  }
  return {
    owner,
    repo,
    branch: String(cache.branch || ENV_VAULT_DEFAULT_BRANCH).trim() || ENV_VAULT_DEFAULT_BRANCH,
    envPath,
    token,
  };
}

function assertRepoConfigValid(config) {
  const owner = String(config?.owner || '').trim();
  const repo = String(config?.repo || '').trim();
  const token = String(config?.token || '').trim();
  if (!owner || !repo || !token) {
    throw new EnvVaultError(
      'INVALID_CONFIG',
      'GitHub 저장소 소유자(owner), 저장소 이름(repo), Personal Access Token이 모두 필요합니다.',
    );
  }
  if (!/^[A-Za-z0-9_.-]+$/.test(owner) || !/^[A-Za-z0-9_.-]+$/.test(repo)) {
    throw new EnvVaultError(
      'INVALID_CONFIG',
      'GitHub 저장소 소유자(owner) 또는 저장소 이름(repo)에 허용되지 않은 문자가 포함되어 있습니다.',
    );
  }
}

function buildGitHubHeaders(token, accept = 'application/vnd.github+json', extra = {}) {
  return {
    Authorization: `Bearer ${token}`,
    Accept: accept,
    'X-GitHub-Api-Version': GITHUB_API_VERSION,
    'User-Agent': 'career-academic-os-env-vault/10.2',
    ...extra,
  };
}

function encodeGitHubContentPath(filePath) {
  return sanitizeVaultPath(filePath, ENV_VAULT_DEFAULT_PATH)
    .split('/')
    .map((seg) => encodeURIComponent(seg))
    .join('/');
}

async function safeGitHubFetch(url, init, fetchFn = globalThis.fetch) {
  if (typeof fetchFn !== 'function') {
    throw new EnvVaultError('NETWORK_ERROR', 'Fetch API를 사용할 수 없는 Node 환경입니다 (Node 22+ 필요).');
  }
  try {
    return await fetchFn(url, init);
  } catch (err) {
    throw new EnvVaultError(
      'NETWORK_ERROR',
      '네트워크 오류로 GitHub API에 연결하지 못했습니다. 인터넷 연결을 확인하세요.',
      {cause: err},
    );
  }
}

function mapGitHubHttpError(res, config, contextLabel) {
  const status = res.status;
  if (status === 401) {
    return new EnvVaultError(
      'UNAUTHORIZED',
      'GitHub 인증 실패(401): Personal Access Token이 만료되었거나 유효하지 않습니다.',
      {httpStatus: 401},
    );
  }
  if (status === 403) {
    const remaining = res.headers?.get?.('x-ratelimit-remaining');
    if (remaining === '0') {
      return new EnvVaultError(
        'RATE_LIMITED',
        'GitHub API 호출 한도(Rate Limit)를 초과했습니다. 잠시 후 다시 시도하세요.',
        {httpStatus: 403},
      );
    }
    return new EnvVaultError(
      'FORBIDDEN',
      'GitHub 접근 권한 부족(403): Fine-Grained PAT에 해당 Private 저장소의 Contents(Read and write) 권한을 부여하세요.',
      {httpStatus: 403},
    );
  }
  if (status === 404) {
    return new EnvVaultError(
      'REPO_NOT_FOUND',
      `저장소(${config.owner}/${config.repo})를 찾을 수 없습니다(404). 저장소 이름 및 PAT 권한을 확인하세요.`,
      {httpStatus: 404},
    );
  }
  if (status === 409) {
    return new EnvVaultError(
      'CONFLICT',
      '원격 bot-env.enc.json이 다른 기기에서 동시에 변경되었습니다(409 Conflict). 다시 시도하세요.',
      {httpStatus: 409},
    );
  }
  return new EnvVaultError(
    'API_ERROR',
    `${contextLabel} 중 GitHub API 오류가 발생했습니다 (HTTP ${status}).`,
    {httpStatus: status},
  );
}

/**
 * HARD SECURITY GATE: Verifies target repository exists AND `repo.private === true`.
 * Any Public (or indeterminate visibility) repository is immediately rejected with `PUBLIC_REPO_FORBIDDEN`.
 */
export async function verifyPrivateVaultRepo(
  config,
  fetchFn = globalThis.fetch,
  options = {},
) {
  assertRepoConfigValid(config);
  const url = `${GITHUB_API_BASE}/repos/${encodeURIComponent(config.owner)}/${encodeURIComponent(config.repo)}`;
  const res = await safeGitHubFetch(
    url,
    {
      method: 'GET',
      headers: buildGitHubHeaders(config.token),
    },
    fetchFn,
  );

  if (!res.ok) {
    throw mapGitHubHttpError(res, config, '저장소 보안 검증');
  }

  let repoInfo;
  try {
    repoInfo = await res.json();
  } catch (err) {
    throw new EnvVaultError('API_ERROR', 'GitHub 저장소 응답 JSON을 파싱할 수 없습니다.', {
      cause: err,
    });
  }

  if (repoInfo?.private !== true) {
    throw new EnvVaultError(
      'PUBLIC_REPO_FORBIDDEN',
      `보안 차단: Public(공개) 저장소(${config.owner}/${config.repo})에는 bot/.env를 동기화할 수 없습니다. 반드시 Private(비공개) 저장소만 사용하세요.`,
      {httpStatus: res.status},
    );
  }

  if (options.requireWrite && repoInfo.permissions && repoInfo.permissions.push === false) {
    throw new EnvVaultError(
      'FORBIDDEN',
      '저장소 쓰기 권한이 없습니다. Fine-Grained PAT에 Contents: Read and write 권한을 허용하세요.',
      {httpStatus: 403},
    );
  }

  return {
    ok: true,
    fullName: repoInfo.full_name || `${config.owner}/${config.repo}`,
    defaultBranch: repoInfo.default_branch || ENV_VAULT_DEFAULT_BRANCH,
    isPrivate: true,
  };
}

/**
 * Encrypts local `bot/.env` with AES-256-GCM and pushes it to `<private-repo>/bot-env.enc.json` (with SHA CAS).
 */
export async function pushBotEnv({
  config,
  passphrase,
  envFilePath = DEFAULT_BOT_ENV_PATH,
  fetchFn = globalThis.fetch,
  deviceLabel,
  iterations = ENV_VAULT_PBKDF2_ITERATIONS,
}) {
  assertRepoConfigValid(config);
  assertNonEmptyPassphrase(passphrase);

  // HARD BLOCK: Must verify private === true BEFORE touching or sending ciphertext
  await verifyPrivateVaultRepo(config, fetchFn, {requireWrite: true});

  const resolvedEnvPath = path.resolve(envFilePath);
  if (!fs.existsSync(resolvedEnvPath)) {
    throw new EnvVaultError(
      'ENV_FILE_NOT_FOUND',
      `로컬 bot/.env 파일을 찾을 수 없습니다: ${resolvedEnvPath}`,
    );
  }
  const rawEnvText = fs.readFileSync(resolvedEnvPath, 'utf8');
  const nowIso = new Date().toISOString();
  const envelope = await encryptEnvEnvelope(rawEnvText, passphrase, {
    updatedAt: nowIso,
    deviceLabel,
    iterations,
  });

  const branch = String(config.branch || ENV_VAULT_DEFAULT_BRANCH).trim() || ENV_VAULT_DEFAULT_BRANCH;
  const envPath = sanitizeVaultPath(config.envPath, ENV_VAULT_DEFAULT_PATH);
  const encodedPath = encodeGitHubContentPath(envPath);
  const baseContentUrl = `${GITHUB_API_BASE}/repos/${encodeURIComponent(config.owner)}/${encodeURIComponent(config.repo)}/contents/${encodedPath}`;

  // Fetch existing file SHA for Compare-And-Swap update
  let existingSha = '';
  const getRes = await safeGitHubFetch(
    `${baseContentUrl}?ref=${encodeURIComponent(branch)}`,
    {
      method: 'GET',
      headers: buildGitHubHeaders(config.token),
    },
    fetchFn,
  );
  if (getRes.status === 200) {
    try {
      const existingMeta = await getRes.json();
      if (typeof existingMeta?.sha === 'string') {
        existingSha = existingMeta.sha;
      }
    } catch {
      existingSha = '';
    }
  } else if (getRes.status !== 404) {
    throw mapGitHubHttpError(getRes, config, '기존 bot-env.enc.json 조회');
  }

  const body = {
    message: `sync(bot-env): encrypted env @ ${nowIso.slice(0, 16).replace('T', ' ')}Z`,
    content: Buffer.from(`${JSON.stringify(envelope, null, 2)}\n`, 'utf8').toString('base64'),
    branch,
    ...(existingSha ? {sha: existingSha} : {}),
  };

  const putRes = await safeGitHubFetch(
    baseContentUrl,
    {
      method: 'PUT',
      headers: buildGitHubHeaders(config.token, 'application/vnd.github+json', {
        'Content-Type': 'application/json',
      }),
      body: JSON.stringify(body),
    },
    fetchFn,
  );

  if (!putRes.ok) {
    throw mapGitHubHttpError(putRes, config, 'bot-env.enc.json 업로드');
  }

  let putJson = {};
  try {
    putJson = await putRes.json();
  } catch {
    putJson = {};
  }

  return {
    status: 'pushed',
    sha: putJson?.content?.sha || existingSha || '',
    path: envPath,
    branch,
    keyCount: envelope.meta.keyCount,
    checksum: envelope.meta.checksum,
    updatedAt: nowIso,
  };
}

/**
 * Downloads and decrypts `<private-repo>/bot-env.enc.json` into local `bot/.env`.
 * - Verifies `private === true` first.
 * - If remote file does not exist (404), returns `{ status: 'remote-empty' }` cleanly without error.
 * - If local `bot/.env` already exists, backs it up to `bot/.env.bak` before overwriting.
 */
export async function pullBotEnv({
  config,
  passphrase,
  envFilePath = DEFAULT_BOT_ENV_PATH,
  fetchFn = globalThis.fetch,
}) {
  assertRepoConfigValid(config);
  assertNonEmptyPassphrase(passphrase);

  // HARD BLOCK: Must verify private === true first
  await verifyPrivateVaultRepo(config, fetchFn, {requireWrite: false});

  const branch = String(config.branch || ENV_VAULT_DEFAULT_BRANCH).trim() || ENV_VAULT_DEFAULT_BRANCH;
  const envPath = sanitizeVaultPath(config.envPath, ENV_VAULT_DEFAULT_PATH);
  const encodedPath = encodeGitHubContentPath(envPath);
  const url = `${GITHUB_API_BASE}/repos/${encodeURIComponent(config.owner)}/${encodeURIComponent(config.repo)}/contents/${encodedPath}?ref=${encodeURIComponent(branch)}`;

  const res = await safeGitHubFetch(
    url,
    {
      method: 'GET',
      headers: buildGitHubHeaders(config.token),
    },
    fetchFn,
  );

  if (res.status === 404) {
    return {
      status: 'remote-empty',
      path: envPath,
      branch,
    };
  }
  if (!res.ok) {
    throw mapGitHubHttpError(res, config, '원격 bot-env.enc.json 조회');
  }

  let contentMeta;
  try {
    contentMeta = await res.json();
  } catch (err) {
    throw new EnvVaultError('API_ERROR', '원격 파일 메타데이터를 파싱할 수 없습니다.', {cause: err});
  }

  let rawEnvelopeText = '';
  if (
    typeof contentMeta?.content === 'string' &&
    contentMeta.content.trim().length > 0 &&
    contentMeta.encoding === 'base64'
  ) {
    rawEnvelopeText = decodeStrictBase64(contentMeta.content).toString('utf8');
  } else {
    const rawRes = await safeGitHubFetch(
      url,
      {
        method: 'GET',
        headers: buildGitHubHeaders(config.token, 'application/vnd.github.raw+json'),
      },
      fetchFn,
    );
    if (!rawRes.ok) {
      throw mapGitHubHttpError(rawRes, config, '원격 bot-env.enc.json 다운로드');
    }
    rawEnvelopeText = await rawRes.text();
  }

  let parsedEnvelope;
  try {
    parsedEnvelope = JSON.parse(rawEnvelopeText);
  } catch (err) {
    throw new EnvVaultError('INVALID_ENVELOPE', '원격 bot-env.enc.json이 올바른 JSON이 아닙니다.', {
      cause: err,
    });
  }

  const {content, meta} = await decryptEnvEnvelope(parsedEnvelope, passphrase);

  const resolvedEnvPath = path.resolve(envFilePath);
  fs.mkdirSync(path.dirname(resolvedEnvPath), {recursive: true});

  let backedUp = false;
  let backupPath;
  if (fs.existsSync(resolvedEnvPath)) {
    backupPath = path.join(path.dirname(resolvedEnvPath), '.env.bak');
    fs.copyFileSync(resolvedEnvPath, backupPath);
    if (process.platform !== 'win32') {
      try {
        fs.chmodSync(backupPath, 0o600);
      } catch {
        // ignore
      }
    }
    backedUp = true;
  }

  fs.writeFileSync(resolvedEnvPath, content, {encoding: 'utf8', mode: 0o600});
  if (process.platform !== 'win32') {
    try {
      fs.chmodSync(resolvedEnvPath, 0o600);
    } catch {
      // ignore
    }
  }

  return {
    status: 'pulled',
    path: envPath,
    branch,
    backedUp,
    backupPath,
    keyCount: meta.keyCount,
    checksum: meta.checksum,
    updatedAt: meta.updatedAt,
  };
}

// ============================================================================
// Interactive CLI helpers (readline + masked secret prompt)
// ============================================================================

function promptLine(question) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
      terminal: Boolean(process.stdin.isTTY),
    });
    rl.question(question, (answer) => {
      rl.close();
      resolve(answer.trim());
    });
  });
}

function promptSecret(question) {
  if (!process.stdin.isTTY) {
    return promptLine(question);
  }
  return new Promise((resolve, reject) => {
    const stdin = process.stdin;
    const stdout = process.stdout;
    stdout.write(question);

    const wasRaw = Boolean(stdin.isRaw);
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding('utf8');

    let value = '';
    const cleanup = () => {
      stdin.removeListener('data', onData);
      stdin.setRawMode(wasRaw);
      stdin.pause();
    };

    const onData = (chunk) => {
      for (const ch of chunk) {
        if (ch === '\r' || ch === '\n') {
          cleanup();
          stdout.write('\n');
          resolve(value);
          return;
        }
        if (ch === '\u0003') {
          cleanup();
          stdout.write('\n');
          reject(new EnvVaultError('ABORTED', '사용자가 입력을 취소했습니다.'));
          return;
        }
        if (ch === '\u007f' || ch === '\b') {
          if (value.length > 0) {
            value = value.slice(0, -1);
            stdout.write('\b \b');
          }
          continue;
        }
        value += ch;
        stdout.write('*');
      }
    };

    stdin.on('data', onData);
  });
}

async function resolvePassphraseInteractive(promptLabel = 'E2EE 마스터 암호 입력: ') {
  const fromEnv = process.env.CAOS_VAULT_PASS;
  if (typeof fromEnv === 'string' && fromEnv.trim().length > 0) {
    return fromEnv;
  }
  const entered = await promptSecret(promptLabel);
  assertNonEmptyPassphrase(entered);
  return entered;
}

async function cliSetup() {
  console.log('============================================================');
  console.log(' Career & Academic OS v10.2 — E2EE bot/.env Vault 세팅');
  console.log('============================================================');
  console.log('웹 앱 [클라우드 동기화 -> 페어링]에서 발급한 `CAOS-SYNC-V1:...` 코드');
  console.log('(또는 `.caos-pair` 파일 경로)를 붙여넣거나, Enter를 눌러 직접 입력할 수 있습니다.\n');

  const input = await promptLine('페어링 코드 또는 .caos-pair 경로 (직접 입력은 빈 Enter): ');

  let pairingCodeToSave = '';
  let resolvedConfig;

  if (input) {
    let rawPairingText = input;
    if (!input.includes(PAIRING_CODE_PREFIX) && fs.existsSync(input)) {
      rawPairingText = fs.readFileSync(input, 'utf8');
    }
    const passphrase = await resolvePassphraseInteractive('웹 앱과 동일한 E2EE 마스터 암호 입력: ');
    const decoded = await decodePairingCode(rawPairingText, passphrase);
    const matchedCode = rawPairingText.match(/CAOS-SYNC-V1:[A-Za-z0-9_-]+/);
    pairingCodeToSave = matchedCode ? matchedCode[0] : await encodePairingCode(decoded, passphrase);
    resolvedConfig = {
      owner: decoded.owner,
      repo: decoded.repo,
      branch: decoded.branch,
      envPath: ENV_VAULT_DEFAULT_PATH,
      token: decoded.token,
    };
  } else {
    const owner = await promptLine('GitHub 사용자/조직(owner): ');
    const repo =
      (await promptLine('Private Vault 저장소 이름 [career-academic-os-vault]: ')) ||
      'career-academic-os-vault';
    const branch = (await promptLine('브랜치 [main]: ')) || ENV_VAULT_DEFAULT_BRANCH;
    const token = await promptSecret('GitHub Fine-Grained PAT (입력 숨김): ');
    const passphrase = await resolvePassphraseInteractive(
      'E2EE 마스터 암호 (토큰 보호 및 bot/.env 암복호화용, 저장되지 않음): ',
    );

    resolvedConfig = {
      owner,
      repo,
      branch,
      envPath: ENV_VAULT_DEFAULT_PATH,
      token,
    };
    pairingCodeToSave = await encodePairingCode(
      {
        owner,
        repo,
        branch,
        path: 'vault.enc.json',
        token,
        syncGeminiKey: false,
      },
      passphrase,
    );
  }

  console.log(`\n==> Private 저장소 보안 검증 중 (${resolvedConfig.owner}/${resolvedConfig.repo})...`);
  const verified = await verifyPrivateVaultRepo(resolvedConfig, globalThis.fetch, {
    requireWrite: true,
  });

  const cachePath = writeVaultCache({
    version: ENV_VAULT_ENVELOPE_VERSION,
    mode: 'pairing',
    pairingCode: pairingCodeToSave,
    ownerHint: resolvedConfig.owner,
    repoHint: resolvedConfig.repo,
    branch: resolvedConfig.branch || verified.defaultBranch,
    envPath: ENV_VAULT_DEFAULT_PATH,
    updatedAt: new Date().toISOString(),
  });

  console.log(`  [OK] Private 저장소 확인 완료: ${verified.fullName} (private: true)`);
  console.log(`  [OK] 암호화 페어링 캐시 저장 완료: ${cachePath}`);
  console.log('       (마스터 암호는 디스크에 절대 저장되지 않으며, 토큰도 E2EE 페어링 코드로 보호됩니다.)');
  console.log('\n다음 명령으로 bot/.env를 동기화하세요:');
  console.log('  npm run env:push   # 현재 PC의 bot/.env 암호화 업로드');
  console.log('  npm run env:pull   # 다른 PC에서 bot/.env 복호화 복원');
}

async function cliPush() {
  const cache = readVaultCache();
  if (!cache) {
    throw new EnvVaultError(
      'CONFIG_NOT_FOUND',
      "페어링 설정(~/.caos-env-vault.json)이 없습니다. 먼저 'npm run env:setup'을 실행하세요.",
    );
  }
  const passphrase = await resolvePassphraseInteractive();
  const config = await resolveVaultConfig(cache, passphrase);

  console.log(`==> [env:push] ${config.owner}/${config.repo}/${config.envPath} 암호화 업로드 중...`);
  const result = await pushBotEnv({
    config,
    passphrase,
    envFilePath: DEFAULT_BOT_ENV_PATH,
  });
  console.log(
    `  [OK] E2EE 업로드 완료 | 파일: ${result.path} | 키 개수: ${result.keyCount}건 | SHA: ${result.sha.slice(0, 7) || '-'}`,
  );
}

async function cliPull() {
  const cache = readVaultCache();
  if (!cache) {
    throw new EnvVaultError(
      'CONFIG_NOT_FOUND',
      "페어링 설정(~/.caos-env-vault.json)이 없습니다. 먼저 'npm run env:setup'을 실행하세요.",
    );
  }
  const passphrase = await resolvePassphraseInteractive();
  const config = await resolveVaultConfig(cache, passphrase);

  console.log(`==> [env:pull] ${config.owner}/${config.repo}/${config.envPath} 복호화 복원 중...`);
  const result = await pullBotEnv({
    config,
    passphrase,
    envFilePath: DEFAULT_BOT_ENV_PATH,
  });

  if (result.status === 'remote-empty') {
    console.log(
      `  [INFO] 원격 저장소에 아직 ${result.path} 파일이 없습니다. 먼저 키가 있는 PC에서 'npm run env:push'를 실행하세요.`,
    );
    return;
  }

  if (result.backedUp && result.backupPath) {
    console.log(`  [BACKUP] 기존 bot/.env 백업 완료: ${result.backupPath}`);
  }
  console.log(
    `  [OK] bot/.env 복호화 복원 완료 | 키 개수: ${result.keyCount}건 | 기준 시각: ${result.updatedAt}`,
  );
}

function printUsage() {
  console.log(`Career & Academic OS v10.2 — Zero-Trust E2EE bot/.env Vault CLI

사용법:
  npm run env:setup   # 웹 앱 페어링 코드(CAOS-SYNC-V1:...) 또는 수동 정보로 ~/.caos-env-vault.json 세팅
  npm run env:push    # 로컬 bot/.env를 AES-256-GCM 암호화하여 Private Vault에 업로드
  npm run env:pull    # Private Vault의 bot-env.enc.json을 복호화하여 로컬 bot/.env 복원 (.env.bak 백업)

선택 환경변수:
  CAOS_VAULT_PASS     # 지정 시 마스터 암호 프롬프트 생략
`);
}

async function main(argv = process.argv.slice(2)) {
  const cmd = (argv[0] || '').toLowerCase();
  if (!cmd || cmd === '-h' || cmd === '--help') {
    printUsage();
    return;
  }
  if (cmd === 'setup') {
    await cliSetup();
  } else if (cmd === 'push') {
    await cliPush();
  } else if (cmd === 'pull') {
    await cliPull();
  } else {
    throw new EnvVaultError('UNKNOWN_COMMAND', `알 수 없는 명령입니다: ${cmd}`);
  }
}

const isMain =
  process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isMain) {
  main().catch((err) => {
    const code = err instanceof EnvVaultError ? ` [${err.code}]` : '';
    console.error(`\n[CAOS EnvVault][ERROR]${code} ${err instanceof Error ? err.message : String(err)}`);
    process.exit(1);
  });
}
