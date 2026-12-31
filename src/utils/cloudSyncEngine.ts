import {
  AI_HISTORY_STORAGE,
  ALLOWED_RESTORE_KEYS,
  API_KEY_STORAGE,
  CLOUD_SYNC_CONFIG_STORAGE,
  KEYS,
  buildBackupPayloadAsync,
  normalizeClippedActivities,
  normalizeCompetencyAxes,
  normalizeInternshipPlan,
  normalizeRoutineTracker,
} from '../core/storage';
import type {
  AcademicMeta,
  InternshipPlanState,
  RoutineTrackerState,
  SimConfig,
  SyllabusAnalysisEntry,
  TrackerEntry,
  UserProfile,
} from '../types/domain';
import {
  CLOUD_SYNC_SESSION_PASS_STORAGE,
  applyAllDomainData,
  createSnapshot,
  isExcludedSecretKey,
  runWithStorageChangeSuppressed,
  wipeAllLocalStorageData,
} from './storageEngine';
import {
  VaultCryptoError,
  base64ToUtf8,
  computeAnonymousSummary,
  computePayloadChecksum,
  decryptVaultEnvelope,
  encryptVaultEnvelope,
  isValidVaultEnvelope,
  utf8ToBase64,
  type EncryptedVaultEnvelope,
  type EncryptedVaultMeta,
  type VaultAnonymousSummary,
  type VaultPlaintextPayload,
} from './vaultCrypto';

const GITHUB_API_BASE = 'https://api.github.com';
const GITHUB_API_VERSION = '2022-11-28';
export const DEFAULT_VAULT_BRANCH = 'main';
export const DEFAULT_VAULT_PATH = 'vault.enc.json';
export const AUTO_PUSH_DEBOUNCE_MS = 3000;
export const VISIBILITY_PULL_MIN_INTERVAL_MS = 30_000;

export type CloudSyncErrorCode =
  | 'PUBLIC_REPO_FORBIDDEN'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'REPO_NOT_FOUND'
  | 'NETWORK_ERROR'
  | 'RATE_LIMITED'
  | 'CONFLICT'
  | 'INVALID_CONFIG'
  | 'MISSING_PASSPHRASE'
  | 'CRYPTO_ERROR'
  | 'API_ERROR';

export class CloudSyncError extends Error {
  readonly code: CloudSyncErrorCode;
  readonly httpStatus?: number;

  constructor(
    code: CloudSyncErrorCode,
    message: string,
    options?: {httpStatus?: number; cause?: unknown},
  ) {
    super(message);
    this.name = 'CloudSyncError';
    this.code = code;
    this.httpStatus = options?.httpStatus;
    if (options?.cause !== undefined) {
      (this as {cause?: unknown}).cause = options.cause;
    }
  }
}

export interface CloudSyncConfig {
  enabled: boolean;
  owner: string;
  repo: string;
  branch: string;
  path: string;
  token: string;
  deviceId: string;
  deviceLabel: string;
  rememberPassphrase: boolean;
  rememberedPassphrase?: string;
  syncGeminiKey: boolean;
  lastSyncedSha: string;
  lastSyncedEtag: string;
  lastSyncedAt: string | null;
  lastSyncedChecksum: string;
}

export interface VerifyPrivateRepoResult {
  ok: true;
  fullName: string;
  defaultBranch: string;
  isPrivate: true;
}

export interface CloudSyncConflict {
  detectedAt: string;
  remoteSha: string;
  remoteEtag: string;
  remoteMeta: EncryptedVaultMeta;
  remotePayload: VaultPlaintextPayload;
  localPayload: VaultPlaintextPayload;
  localSummary: VaultAnonymousSummary;
  localChecksum: string;
  localDeviceLabel: string;
  localUpdatedAt: string;
}

export type PullVaultResult =
  | {
      status: 'up-to-date';
      skippedReason: 'not-modified' | 'checksum-equal';
      sha?: string;
      etag?: string;
      checksum?: string;
    }
  | {
      status: 'remote-empty';
    }
  | {
      status: 'local-ahead';
      remoteSha: string;
      remoteEtag: string;
      localChecksum: string;
    }
  | {
      status: 'pulled';
      sha: string;
      etag: string;
      checksum: string;
      updatedAt: string;
      hydratedData: Record<string, string>;
      syncedGeminiKey?: string;
    }
  | {
      status: 'conflict';
      conflict: CloudSyncConflict;
    };

export type PushVaultResult =
  | {
      status: 'skipped';
      checksum: string;
    }
  | {
      status: 'pushed';
      sha: string;
      checksum: string;
      updatedAt: string;
    }
  | {
      status: 'conflict';
      conflict: CloudSyncConflict;
    };

export interface CloudRevisionItem {
  sha: string;
  shortSha: string;
  date: string;
  message: string;
  deviceLabel: string;
}

export interface RestoreRevisionResult {
  ok: true;
  commitSha: string;
  payload: VaultPlaintextPayload;
  meta: EncryptedVaultMeta;
  hydratedData: Record<string, string>;
  syncedGeminiKey?: string;
}

// Memory-only active passphrase cache (never leaked to backup payloads or logs)
let memoryPassphrase = '';

export function generateDeviceId(): string {
  try {
    if (globalThis.crypto && typeof globalThis.crypto.randomUUID === 'function') {
      return globalThis.crypto.randomUUID();
    }
    if (globalThis.crypto && typeof globalThis.crypto.getRandomValues === 'function') {
      const buf = globalThis.crypto.getRandomValues(new Uint8Array(16));
      buf[6] = (buf[6] & 0x0f) | 0x40;
      buf[8] = (buf[8] & 0x3f) | 0x80;
      const hex = Array.from(buf, (b) => b.toString(16).padStart(2, '0')).join('');
      return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
    }
  } catch {
    // fallback below
  }
  return `dev-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function inferDeviceLabel(): string {
  try {
    if (typeof navigator === 'undefined' || !navigator.userAgent) return 'Web Browser';
    const ua = navigator.userAgent;
    let os = 'Desktop';
    if (/iPhone|iPad|iPod/i.test(ua)) os = 'iOS';
    else if (/Android/i.test(ua)) os = 'Android';
    else if (/Windows/i.test(ua)) os = 'Windows';
    else if (/Macintosh|Mac OS X/i.test(ua)) os = 'macOS';
    else if (/Linux/i.test(ua)) os = 'Linux';

    let browser = 'Browser';
    if (/Edg\//i.test(ua)) browser = 'Edge';
    else if (/Chrome\//i.test(ua) && !/Chromium/i.test(ua)) browser = 'Chrome';
    else if (/Safari\//i.test(ua) && !/Chrome\//i.test(ua)) browser = 'Safari';
    else if (/Firefox\//i.test(ua)) browser = 'Firefox';

    return `${os} · ${browser}`;
  } catch {
    return 'Web Browser';
  }
}

export function sanitizeVaultPath(rawPath?: string): string {
  const cleaned = String(rawPath || DEFAULT_VAULT_PATH)
    .trim()
    .replace(/\\/g, '/')
    .replace(/^\/+|\/+$/g, '');
  if (!cleaned || cleaned.includes('..')) return DEFAULT_VAULT_PATH;
  return cleaned;
}

export function createDefaultCloudSyncConfig(): CloudSyncConfig {
  return {
    enabled: false,
    owner: '',
    repo: '',
    branch: DEFAULT_VAULT_BRANCH,
    path: DEFAULT_VAULT_PATH,
    token: '',
    deviceId: generateDeviceId(),
    deviceLabel: inferDeviceLabel(),
    rememberPassphrase: true,
    syncGeminiKey: false,
    lastSyncedSha: '',
    lastSyncedEtag: '',
    lastSyncedAt: null,
    lastSyncedChecksum: '',
  };
}

function safeLocalGet(key: string): string | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeLocalSet(key: string, value: string): boolean {
  try {
    if (typeof localStorage === 'undefined') return false;
    localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

function safeLocalRemove(key: string): void {
  try {
    if (typeof localStorage !== 'undefined') localStorage.removeItem(key);
  } catch {
    // ignore
  }
}

function safeSessionGet(key: string): string | null {
  try {
    if (typeof sessionStorage === 'undefined') return null;
    return sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSessionSet(key: string, value: string): void {
  try {
    if (typeof sessionStorage !== 'undefined') sessionStorage.setItem(key, value);
  } catch {
    // ignore
  }
}

function safeSessionRemove(key: string): void {
  try {
    if (typeof sessionStorage !== 'undefined') sessionStorage.removeItem(key);
  } catch {
    // ignore
  }
}

export function readCloudSyncConfig(): CloudSyncConfig {
  const defaults = createDefaultCloudSyncConfig();
  const raw = safeLocalGet(CLOUD_SYNC_CONFIG_STORAGE);
  if (!raw) return defaults;
  try {
    const parsed = JSON.parse(raw) as Partial<CloudSyncConfig>;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return defaults;
    const rememberPassphrase =
      typeof parsed.rememberPassphrase === 'boolean' ? parsed.rememberPassphrase : true;
    return {
      enabled: Boolean(parsed.enabled),
      owner: typeof parsed.owner === 'string' ? parsed.owner.trim() : '',
      repo: typeof parsed.repo === 'string' ? parsed.repo.trim() : '',
      branch:
        typeof parsed.branch === 'string' && parsed.branch.trim()
          ? parsed.branch.trim()
          : DEFAULT_VAULT_BRANCH,
      path: sanitizeVaultPath(parsed.path),
      token: typeof parsed.token === 'string' ? parsed.token.trim() : '',
      deviceId:
        typeof parsed.deviceId === 'string' && parsed.deviceId.trim()
          ? parsed.deviceId.trim()
          : defaults.deviceId,
      deviceLabel:
        typeof parsed.deviceLabel === 'string' && parsed.deviceLabel.trim()
          ? parsed.deviceLabel.trim().slice(0, 48)
          : defaults.deviceLabel,
      rememberPassphrase,
      ...(rememberPassphrase && typeof parsed.rememberedPassphrase === 'string' && parsed.rememberedPassphrase
        ? {rememberedPassphrase: parsed.rememberedPassphrase}
        : {}),
      syncGeminiKey: Boolean(parsed.syncGeminiKey),
      lastSyncedSha: typeof parsed.lastSyncedSha === 'string' ? parsed.lastSyncedSha : '',
      lastSyncedEtag: typeof parsed.lastSyncedEtag === 'string' ? parsed.lastSyncedEtag : '',
      lastSyncedAt: typeof parsed.lastSyncedAt === 'string' ? parsed.lastSyncedAt : null,
      lastSyncedChecksum:
        typeof parsed.lastSyncedChecksum === 'string' ? parsed.lastSyncedChecksum : '',
    };
  } catch {
    return defaults;
  }
}

export function writeCloudSyncConfig(patch: Partial<CloudSyncConfig>): CloudSyncConfig {
  const current = readCloudSyncConfig();
  const next: CloudSyncConfig = {
    ...current,
    ...patch,
    owner: (patch.owner !== undefined ? patch.owner : current.owner).trim(),
    repo: (patch.repo !== undefined ? patch.repo : current.repo).trim(),
    branch:
      (patch.branch !== undefined ? patch.branch : current.branch).trim() || DEFAULT_VAULT_BRANCH,
    path: sanitizeVaultPath(patch.path !== undefined ? patch.path : current.path),
    token: (patch.token !== undefined ? patch.token : current.token).trim(),
    deviceLabel:
      (patch.deviceLabel !== undefined ? patch.deviceLabel : current.deviceLabel)
        .trim()
        .slice(0, 48) || inferDeviceLabel(),
  };

  if (!next.rememberPassphrase) {
    delete next.rememberedPassphrase;
  }
  safeLocalSet(CLOUD_SYNC_CONFIG_STORAGE, JSON.stringify(next));
  return next;
}

export function clearCloudSyncConfig(): void {
  memoryPassphrase = '';
  safeSessionRemove(CLOUD_SYNC_SESSION_PASS_STORAGE);
  safeLocalRemove(CLOUD_SYNC_CONFIG_STORAGE);
}

export function getActivePassphrase(config?: CloudSyncConfig): string {
  if (memoryPassphrase) return memoryPassphrase;
  const cfg = config || readCloudSyncConfig();
  if (cfg.rememberPassphrase && cfg.rememberedPassphrase) {
    memoryPassphrase = cfg.rememberedPassphrase;
    return memoryPassphrase;
  }
  const sessionPass = safeSessionGet(CLOUD_SYNC_SESSION_PASS_STORAGE);
  if (sessionPass) {
    memoryPassphrase = sessionPass;
    return memoryPassphrase;
  }
  return '';
}

export function setActivePassphrase(passphrase: string, remember: boolean): CloudSyncConfig {
  const clean = String(passphrase || '');
  memoryPassphrase = clean;
  if (remember && clean) {
    safeSessionRemove(CLOUD_SYNC_SESSION_PASS_STORAGE);
    return writeCloudSyncConfig({rememberPassphrase: true, rememberedPassphrase: clean});
  }
  if (clean) {
    safeSessionSet(CLOUD_SYNC_SESSION_PASS_STORAGE, clean);
  } else {
    safeSessionRemove(CLOUD_SYNC_SESSION_PASS_STORAGE);
  }
  return writeCloudSyncConfig({rememberPassphrase: false, rememberedPassphrase: undefined});
}

export function clearActivePassphrase(): void {
  memoryPassphrase = '';
  safeSessionRemove(CLOUD_SYNC_SESSION_PASS_STORAGE);
  const current = readCloudSyncConfig();
  if (current.rememberedPassphrase) {
    writeCloudSyncConfig({rememberedPassphrase: undefined});
  }
}

export function resetCloudSyncMemoryForTests(): void {
  memoryPassphrase = '';
}

export function isConfigComplete(config: CloudSyncConfig): boolean {
  return Boolean(config.owner.trim() && config.repo.trim() && config.token.trim());
}

function assertConfigValid(config: CloudSyncConfig): void {
  if (!config.owner.trim() || !config.repo.trim() || !config.token.trim()) {
    throw new CloudSyncError(
      'INVALID_CONFIG',
      'GitHub 저장소 소유자(owner), 저장소 이름(repo), Personal Access Token을 모두 입력해 주세요.',
    );
  }
  if (!/^[A-Za-z0-9_.-]+$/.test(config.owner) || !/^[A-Za-z0-9_.-]+$/.test(config.repo)) {
    throw new CloudSyncError(
      'INVALID_CONFIG',
      'GitHub 소유자(owner) 또는 저장소 이름(repo)에 허용되지 않은 문자가 포함되어 있습니다.',
    );
  }
}

function assertPassphrasePresent(passphrase: string): void {
  if (!passphrase || !passphrase.trim()) {
    throw new CloudSyncError('MISSING_PASSPHRASE', 'E2EE 마스터 암호를 입력해 주세요.');
  }
}

function encodeGitHubContentPath(vaultPath: string): string {
  return sanitizeVaultPath(vaultPath)
    .split('/')
    .map((seg) => encodeURIComponent(seg))
    .join('/');
}

function buildGitHubHeaders(
  token: string,
  accept = 'application/vnd.github+json',
  extra?: Record<string, string>,
): Record<string, string> {
  return {
    Authorization: `Bearer ${token}`,
    'X-GitHub-Api-Version': GITHUB_API_VERSION,
    Accept: accept,
    ...(extra || {}),
  };
}

async function safeGitHubFetch(
  url: string,
  init: RequestInit,
  fetchFn: typeof fetch = globalThis.fetch,
): Promise<Response> {
  if (typeof fetchFn !== 'function') {
    throw new CloudSyncError('NETWORK_ERROR', 'Fetch API를 사용할 수 없는 환경입니다.');
  }
  try {
    return await fetchFn(url, init);
  } catch (err) {
    throw new CloudSyncError(
      'NETWORK_ERROR',
      '네트워크 오류로 GitHub API에 연결하지 못했습니다. 온라인 복귀 시 자동 재전송됩니다.',
      {cause: err},
    );
  }
}

function mapGitHubHttpError(
  res: Response,
  config: CloudSyncConfig,
  contextLabel: string,
): CloudSyncError {
  const status = res.status;
  if (status === 401) {
    return new CloudSyncError(
      'UNAUTHORIZED',
      'GitHub 인증 실패(401): Personal Access Token이 만료되었거나 잘못되었습니다.',
      {httpStatus: 401},
    );
  }
  if (status === 403) {
    const remaining = res.headers?.get?.('x-ratelimit-remaining');
    if (remaining === '0') {
      return new CloudSyncError(
        'RATE_LIMITED',
        'GitHub API 호출 한도(Rate Limit)를 초과했습니다. 잠시 후 자동으로 다시 시도합니다.',
        {httpStatus: 403},
      );
    }
    return new CloudSyncError(
      'FORBIDDEN',
      'GitHub 접근 권한 부족(403): Fine-Grained PAT에 해당 Private 저장소의 Contents(Read and write) 권한이 있는지 확인해 주세요.',
      {httpStatus: 403},
    );
  }
  if (status === 404) {
    return new CloudSyncError(
      'REPO_NOT_FOUND',
      `저장소(${config.owner}/${config.repo})를 찾을 수 없습니다(404). 저장소 이름 오타 또는 PAT의 저장소 접근 범위를 확인해 주세요.`,
      {httpStatus: 404},
    );
  }
  if (status === 409) {
    return new CloudSyncError(
      'CONFLICT',
      '원격 클라우드 저장소가 다른 기기에서 먼저 업데이트되었습니다(409 Conflict).',
      {httpStatus: 409},
    );
  }
  return new CloudSyncError(
    'API_ERROR',
    `${contextLabel} 중 GitHub API 오류가 발생했습니다 (HTTP ${status}).`,
    {httpStatus: status},
  );
}

/**
 * Verifies the target repository exists, is accessible with the PAT,
 * and HARD-BLOCKS any non-private repository (`private !== true`).
 */
export async function verifyPrivateVaultRepo(
  config: CloudSyncConfig,
  fetchFn: typeof fetch = globalThis.fetch,
): Promise<VerifyPrivateRepoResult> {
  assertConfigValid(config);
  const url = `${GITHUB_API_BASE}/repos/${encodeURIComponent(config.owner)}/${encodeURIComponent(config.repo)}`;
  const res = await safeGitHubFetch(
    url,
    {
      method: 'GET',
      headers: buildGitHubHeaders(config.token),
      cache: 'no-store',
    },
    fetchFn,
  );

  if (!res.ok) {
    throw mapGitHubHttpError(res, config, '저장소 검증');
  }

  let repoInfo: {
    private?: unknown;
    full_name?: string;
    default_branch?: string;
    permissions?: {push?: boolean; admin?: boolean};
  };
  try {
    repoInfo = (await res.json()) as typeof repoInfo;
  } catch (err) {
    throw new CloudSyncError('API_ERROR', 'GitHub 저장소 응답 JSON을 해석할 수 없습니다.', {
      cause: err,
    });
  }

  // HARD SECURITY LOCK: Never allow Public (or indeterminate visibility) repositories
  if (repoInfo?.private !== true) {
    throw new CloudSyncError(
      'PUBLIC_REPO_FORBIDDEN',
      '보안 차단: Public(공개) 저장소는 클라우드 Vault로 사용할 수 없습니다. GitHub 저장소 설정에서 반드시 Private(비공개) 저장소로 전환하거나 새 Private 저장소를 만들어 주세요.',
      {httpStatus: res.status},
    );
  }

  if (repoInfo.permissions && repoInfo.permissions.push === false) {
    throw new CloudSyncError(
      'FORBIDDEN',
      '저장소 쓰기 권한이 없습니다. Fine-Grained PAT에서 Contents: Read and write 권한을 허용해 주세요.',
      {httpStatus: 403},
    );
  }

  return {
    ok: true,
    fullName: repoInfo.full_name || `${config.owner}/${config.repo}`,
    defaultBranch: repoInfo.default_branch || DEFAULT_VAULT_BRANCH,
    isPrivate: true,
  };
}

type RemoteEnvelopeFetchResult =
  | {kind: 'not-modified'}
  | {kind: 'not-found'}
  | {kind: 'found'; envelope: EncryptedVaultEnvelope; sha: string; etag: string};

async function fetchRemoteVaultEnvelope(
  config: CloudSyncConfig,
  options?: {ref?: string; useEtag?: boolean; fetchFn?: typeof fetch},
): Promise<RemoteEnvelopeFetchResult> {
  assertConfigValid(config);
  const fetchFn = options?.fetchFn ?? globalThis.fetch;
  const ref = options?.ref || config.branch || DEFAULT_VAULT_BRANCH;
  const encodedPath = encodeGitHubContentPath(config.path);
  const url = `${GITHUB_API_BASE}/repos/${encodeURIComponent(config.owner)}/${encodeURIComponent(config.repo)}/contents/${encodedPath}?ref=${encodeURIComponent(ref)}`;

  const extraHeaders: Record<string, string> = {};
  if (options?.useEtag && config.lastSyncedEtag) {
    extraHeaders['If-None-Match'] = config.lastSyncedEtag;
  }

  const res = await safeGitHubFetch(
    url,
    {
      method: 'GET',
      headers: buildGitHubHeaders(config.token, 'application/vnd.github+json', extraHeaders),
      cache: 'no-store',
    },
    fetchFn,
  );

  if (res.status === 304) {
    return {kind: 'not-modified'};
  }
  if (res.status === 404) {
    return {kind: 'not-found'};
  }
  if (!res.ok) {
    throw mapGitHubHttpError(res, config, '원격 Vault 조회');
  }

  const etag = res.headers?.get?.('etag') || '';
  let contentMeta: {
    sha?: string;
    content?: string;
    encoding?: string;
    size?: number;
    git_url?: string;
  };
  try {
    contentMeta = (await res.json()) as typeof contentMeta;
  } catch (err) {
    throw new CloudSyncError('API_ERROR', '원격 Vault 메타데이터를 파싱할 수 없습니다.', {
      cause: err,
    });
  }

  const sha = typeof contentMeta?.sha === 'string' ? contentMeta.sha : '';
  let rawEnvelopeText = '';

  const hasInlineBase64 =
    typeof contentMeta.content === 'string' &&
    contentMeta.content.trim().length > 0 &&
    contentMeta.encoding === 'base64';

  if (hasInlineBase64) {
    try {
      rawEnvelopeText = base64ToUtf8(contentMeta.content as string);
    } catch (err) {
      throw new CloudSyncError('CRYPTO_ERROR', '원격 Vault Base64 디코딩에 실패했습니다.', {
        cause: err,
      });
    }
  } else {
    // >1MB GitHub Contents API fallback: download raw JSON up to 100MB, then Git Blob API fallback
    const rawRes = await safeGitHubFetch(
      url,
      {
        method: 'GET',
        headers: buildGitHubHeaders(config.token, 'application/vnd.github.raw+json'),
        cache: 'no-store',
      },
      fetchFn,
    );

    if (rawRes.ok) {
      rawEnvelopeText = await rawRes.text();
    } else if (
      typeof contentMeta.git_url === 'string' &&
      contentMeta.git_url.startsWith(`${GITHUB_API_BASE}/`)
    ) {
      const blobRes = await safeGitHubFetch(
        contentMeta.git_url,
        {
          method: 'GET',
          headers: buildGitHubHeaders(config.token),
          cache: 'no-store',
        },
        fetchFn,
      );
      if (!blobRes.ok) {
        throw mapGitHubHttpError(blobRes, config, '대용량 Vault Blob 다운로드');
      }
      const blobJson = (await blobRes.json()) as {content?: string};
      if (!blobJson?.content) {
        throw new CloudSyncError('API_ERROR', '대용량 Vault Blob 응답이 비어 있습니다.');
      }
      rawEnvelopeText = base64ToUtf8(blobJson.content);
    } else {
      throw mapGitHubHttpError(rawRes, config, '대용량 Vault Raw 다운로드');
    }
  }

  let parsedEnvelope: unknown;
  try {
    parsedEnvelope = JSON.parse(rawEnvelopeText);
  } catch (err) {
    throw new CloudSyncError(
      'CRYPTO_ERROR',
      '원격 Vault 파일이 올바른 JSON 형식이 아닙니다.',
      {cause: err},
    );
  }

  if (!isValidVaultEnvelope(parsedEnvelope)) {
    throw new CloudSyncError(
      'CRYPTO_ERROR',
      '원격 Vault 파일이 Career & Academic OS E2EE 규격(v1)과 일치하지 않습니다.',
    );
  }

  return {kind: 'found', envelope: parsedEnvelope, sha, etag};
}

export async function buildLocalVaultPayload(
  config: Pick<CloudSyncConfig, 'syncGeminiKey'>,
): Promise<VaultPlaintextPayload> {
  const base = await buildBackupPayloadAsync();
  const cleanData: Record<string, string> = {};
  for (const [k, v] of Object.entries(base.data || {})) {
    if (isExcludedSecretKey(k) || !ALLOWED_RESTORE_KEYS.has(k)) continue;
    cleanData[k] = v;
  }

  const payload: VaultPlaintextPayload = {
    app: base.app,
    version: base.version,
    exported_at: base.exported_at,
    exported_origin: base.exported_origin,
    data: cleanData,
  };

  if (config.syncGeminiKey) {
    const localKey = (safeLocalGet(API_KEY_STORAGE) || '').trim();
    if (localKey) {
      payload._encryptedSecrets = {geminiApiKey: localKey};
    }
  }

  return payload;
}

function safeParseJson<T>(raw: unknown, fallback: T): T {
  if (typeof raw !== 'string') return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

/**
 * Determines whether a payload contains meaningful user-entered data
 * (ignoring auto-seeded default profile & official upcoming D-Days on fresh devices).
 */
export function hasMeaningfulPayloadData(payload: VaultPlaintextPayload): boolean {
  const data = payload?.data || {};
  const summary = computeAnonymousSummary(data);
  if (
    summary.courses > 0 ||
    summary.archive > 0 ||
    summary.stars > 0 ||
    summary.tracker > 0 ||
    summary.clipped > 0 ||
    summary.syllabi > 0
  ) {
    return true;
  }
  const checklist = safeParseJson<unknown[]>(data[KEYS.checklist], []);
  const customRoadmap = safeParseJson<unknown[]>(data[KEYS.customRoadmap], []);
  const customCourses = safeParseJson<unknown[]>(data[KEYS.customCourses], []);
  const labBookmarks = safeParseJson<unknown[]>(data[KEYS.labBookmarks], []);
  const aiHist = safeParseJson<unknown[]>(data[AI_HISTORY_STORAGE], []);
  return (
    (Array.isArray(checklist) && checklist.length > 0) ||
    (Array.isArray(customRoadmap) && customRoadmap.length > 0) ||
    (Array.isArray(customCourses) && customCourses.length > 0) ||
    (Array.isArray(labBookmarks) && labBookmarks.length > 0) ||
    (Array.isArray(aiHist) && aiHist.length > 0)
  );
}

/**
 * Builds a complete hydration dictionary covering all 19 ALLOWED_RESTORE_KEYS so
 * React contexts update immediately (including clearing keys removed on another device)
 * without requiring a hard page reload.
 */
export function buildFullHydrationMap(applied: Record<string, string>): Record<string, string> {
  const arrayKeys = new Set<string>([
    KEYS.checklist,
    KEYS.customRoadmap,
    KEYS.archive,
    KEYS.dday,
    KEYS.takenCourses,
    KEYS.customCourses,
    KEYS.labBookmarks,
    KEYS.starVault,
    KEYS.syllabusAnalyses,
    KEYS.clippedActivities,
    KEYS.competencyAxes,
    AI_HISTORY_STORAGE,
  ]);
  const full: Record<string, string> = {};
  for (const key of ALLOWED_RESTORE_KEYS) {
    if (isExcludedSecretKey(key)) continue;
    if (applied[key] !== undefined) {
      full[key] = applied[key];
    } else {
      full[key] = arrayKeys.has(key) ? '[]' : '{}';
    }
  }
  return full;
}

export async function applyVaultPayloadToLocal(
  payload: VaultPlaintextPayload,
  config: Pick<CloudSyncConfig, 'syncGeminiKey'>,
): Promise<{hydratedData: Record<string, string>; syncedGeminiKey?: string}> {
  const cleanIncoming: Record<string, string> = {};
  for (const [k, v] of Object.entries(payload.data || {})) {
    if (isExcludedSecretKey(k) || !ALLOWED_RESTORE_KEYS.has(k)) continue;
    if (typeof v === 'string') cleanIncoming[k] = v;
  }

  // Normalize _backupMeta inside profile so dirtyCount resets cleanly without triggering write echo
  const nowIso = new Date().toISOString();
  const rawProf = safeParseJson<Record<string, unknown>>(cleanIncoming[KEYS.profile], {});
  const normalizedProf =
    rawProf && typeof rawProf === 'object' && !Array.isArray(rawProf) ? {...rawProf} : {};
  normalizedProf._backupMeta = {
    lastBackupAt: payload.exported_at || nowIso,
    dirtyCount: 0,
    lastModifiedAt: nowIso,
    lastOrigin: typeof location !== 'undefined' ? location.origin : '',
  };
  cleanIncoming[KEYS.profile] = JSON.stringify(normalizedProf);

  const applied = await applyAllDomainData(cleanIncoming, {suppressEvents: true});

  let syncedGeminiKey: string | undefined;
  if (config.syncGeminiKey && payload._encryptedSecrets?.geminiApiKey) {
    const cleanKey = String(payload._encryptedSecrets.geminiApiKey).trim();
    if (cleanKey) {
      safeLocalSet(API_KEY_STORAGE, cleanKey);
      syncedGeminiKey = cleanKey;
    }
  }

  return {
    hydratedData: buildFullHydrationMap(applied),
    syncedGeminiKey,
  };
}

function buildConflictObject(params: {
  remoteSha: string;
  remoteEtag: string;
  remoteMeta: EncryptedVaultMeta;
  remotePayload: VaultPlaintextPayload;
  localPayload: VaultPlaintextPayload;
  localChecksum: string;
  localDeviceLabel: string;
}): CloudSyncConflict {
  return {
    detectedAt: new Date().toISOString(),
    remoteSha: params.remoteSha,
    remoteEtag: params.remoteEtag,
    remoteMeta: params.remoteMeta,
    remotePayload: params.remotePayload,
    localPayload: params.localPayload,
    localSummary: computeAnonymousSummary(params.localPayload.data),
    localChecksum: params.localChecksum,
    localDeviceLabel: params.localDeviceLabel,
    localUpdatedAt: params.localPayload.exported_at || new Date().toISOString(),
  };
}

/**
 * Pulls latest encrypted vault from GitHub using ETag (`If-None-Match`).
 * - `304 Not Modified` returns immediately at 0 cost.
 * - `404` returns `remote-empty` (caller can initialize with Push).
 * - If remote changed and local is clean (or brand-new device), creates a local 3-slot snapshot
 *   and losslessly applies remote data.
 * - If both local and remote changed with different checksums, returns `CloudSyncConflict`
 *   without overwriting a single byte.
 */
export async function pullFromVault(
  config: CloudSyncConfig,
  passphrase: string,
  options?: {ignoreEtag?: boolean; fetchFn?: typeof fetch},
): Promise<PullVaultResult> {
  assertConfigValid(config);
  assertPassphrasePresent(passphrase);

  const remote = await fetchRemoteVaultEnvelope(config, {
    useEtag: !options?.ignoreEtag,
    fetchFn: options?.fetchFn,
  });

  if (remote.kind === 'not-modified') {
    return {status: 'up-to-date', skippedReason: 'not-modified'};
  }
  if (remote.kind === 'not-found') {
    return {status: 'remote-empty'};
  }

  let decrypted: {payload: VaultPlaintextPayload; meta: EncryptedVaultMeta};
  try {
    decrypted = await decryptVaultEnvelope(remote.envelope, passphrase);
  } catch (err) {
    if (err instanceof VaultCryptoError) {
      throw new CloudSyncError('CRYPTO_ERROR', err.message, {cause: err});
    }
    throw err;
  }

  const localPayload = await buildLocalVaultPayload(config);
  const localChecksum = await computePayloadChecksum(localPayload);
  const remoteChecksum = decrypted.meta.checksum;

  if (remoteChecksum === localChecksum) {
    writeCloudSyncConfig({
      lastSyncedSha: remote.sha,
      lastSyncedEtag: remote.etag,
      lastSyncedAt: new Date().toISOString(),
      lastSyncedChecksum: remoteChecksum,
    });
    return {
      status: 'up-to-date',
      skippedReason: 'checksum-equal',
      sha: remote.sha,
      etag: remote.etag,
      checksum: remoteChecksum,
    };
  }

  const hasBaseline = Boolean(config.lastSyncedChecksum);
  const localChanged = hasBaseline
    ? localChecksum !== config.lastSyncedChecksum
    : hasMeaningfulPayloadData(localPayload);
  const remoteChanged = hasBaseline ? remoteChecksum !== config.lastSyncedChecksum : true;

  if (localChanged && remoteChanged) {
    return {
      status: 'conflict',
      conflict: buildConflictObject({
        remoteSha: remote.sha,
        remoteEtag: remote.etag,
        remoteMeta: decrypted.meta,
        remotePayload: decrypted.payload,
        localPayload,
        localChecksum,
        localDeviceLabel: config.deviceLabel,
      }),
    };
  }

  if (localChanged && !remoteChanged) {
    writeCloudSyncConfig({
      lastSyncedSha: remote.sha,
      lastSyncedEtag: remote.etag,
    });
    return {
      status: 'local-ahead',
      remoteSha: remote.sha,
      remoteEtag: remote.etag,
      localChecksum,
    };
  }

  // Safe fast-forward pull: create local 3-slot snapshot before applying
  try {
    await createSnapshot('클라우드 자동 동기화(Pull) 직전 자동 스냅샷');
  } catch {
    // Snapshot creation must not block recovery/pull
  }

  const applied = await applyVaultPayloadToLocal(decrypted.payload, config);
  const nowIso = new Date().toISOString();
  writeCloudSyncConfig({
    lastSyncedSha: remote.sha,
    lastSyncedEtag: remote.etag,
    lastSyncedAt: nowIso,
    lastSyncedChecksum: remoteChecksum,
  });

  return {
    status: 'pulled',
    sha: remote.sha,
    etag: remote.etag,
    checksum: remoteChecksum,
    updatedAt: decrypted.meta.updatedAt,
    hydratedData: applied.hydratedData,
    syncedGeminiKey: applied.syncedGeminiKey,
  };
}

function sanitizeCommitMessageDevice(label: string): string {
  const clean = String(label || 'Web Browser')
    .replace(/[\r\n\t]+/g, ' ')
    .trim()
    .slice(0, 40);
  return clean || 'Web Browser';
}

/**
 * Encrypts and atomically pushes the current local payload to the GitHub Private Vault.
 * - Always verifies the target repo is strictly Private (`PUBLIC_REPO_FORBIDDEN` hard block).
 * - Skips redundant commits when `checksum === lastSyncedChecksum` (unless `force: true`).
 * - Converts `409 Conflict` into a lossless `CloudSyncConflict` object by re-fetching remote.
 */
export async function pushToVault(
  config: CloudSyncConfig,
  passphrase: string,
  options?: {
    force?: boolean;
    overrideSha?: string;
    commitMessagePrefix?: string;
    payloadOverride?: VaultPlaintextPayload;
    fetchFn?: typeof fetch;
  },
): Promise<PushVaultResult> {
  assertConfigValid(config);
  assertPassphrasePresent(passphrase);
  const fetchFn = options?.fetchFn ?? globalThis.fetch;

  // HARD SECURITY LOCK: Always verify repository is private before pushing any ciphertext
  await verifyPrivateVaultRepo(config, fetchFn);

  const localPayload = options?.payloadOverride ?? (await buildLocalVaultPayload(config));
  const localChecksum = await computePayloadChecksum(localPayload);

  if (
    !options?.force &&
    config.lastSyncedChecksum &&
    config.lastSyncedSha &&
    localChecksum === config.lastSyncedChecksum
  ) {
    return {status: 'skipped', checksum: localChecksum};
  }

  const nowIso = new Date().toISOString();
  let envelope: EncryptedVaultEnvelope;
  try {
    envelope = await encryptVaultEnvelope(localPayload, passphrase, {
      deviceId: config.deviceId,
      deviceLabel: config.deviceLabel,
      updatedAt: nowIso,
    });
  } catch (err) {
    if (err instanceof VaultCryptoError) {
      throw new CloudSyncError('CRYPTO_ERROR', err.message, {cause: err});
    }
    throw err;
  }

  const encodedPath = encodeGitHubContentPath(config.path);
  const url = `${GITHUB_API_BASE}/repos/${encodeURIComponent(config.owner)}/${encodeURIComponent(config.repo)}/contents/${encodedPath}`;
  const shaToSend = options?.overrideSha ?? config.lastSyncedSha;
  const prefix = options?.commitMessagePrefix || 'sync(vault)';
  const commitMessage = `${prefix}: ${sanitizeCommitMessageDevice(config.deviceLabel)} @ ${nowIso.slice(0, 16).replace('T', ' ')}Z`;

  const bodyObj: Record<string, string> = {
    message: commitMessage,
    content: utf8ToBase64(JSON.stringify(envelope, null, 2)),
    branch: config.branch || DEFAULT_VAULT_BRANCH,
  };
  if (shaToSend) {
    bodyObj.sha = shaToSend;
  }

  const res = await safeGitHubFetch(
    url,
    {
      method: 'PUT',
      headers: buildGitHubHeaders(config.token, 'application/vnd.github+json', {
        'Content-Type': 'application/json',
      }),
      body: JSON.stringify(bodyObj),
    },
    fetchFn,
  );

  // Convert 409 Conflict (or 422 SHA mismatch when remote file already exists) to CloudSyncConflict
  if (res.status === 409 || (res.status === 422 && !shaToSend)) {
    const latestRemote = await fetchRemoteVaultEnvelope(config, {
      useEtag: false,
      fetchFn,
    });
    if (latestRemote.kind === 'found') {
      let decrypted: {payload: VaultPlaintextPayload; meta: EncryptedVaultMeta};
      try {
        decrypted = await decryptVaultEnvelope(latestRemote.envelope, passphrase);
      } catch (err) {
        if (err instanceof VaultCryptoError) {
          throw new CloudSyncError('CRYPTO_ERROR', err.message, {cause: err});
        }
        throw err;
      }
      return {
        status: 'conflict',
        conflict: buildConflictObject({
          remoteSha: latestRemote.sha,
          remoteEtag: latestRemote.etag,
          remoteMeta: decrypted.meta,
          remotePayload: decrypted.payload,
          localPayload,
          localChecksum,
          localDeviceLabel: config.deviceLabel,
        }),
      };
    }
    throw mapGitHubHttpError(res, config, '클라우드 Push');
  }

  if (!res.ok) {
    throw mapGitHubHttpError(res, config, '클라우드 Push');
  }

  let putJson: {content?: {sha?: string}};
  try {
    putJson = (await res.json()) as {content?: {sha?: string}};
  } catch {
    putJson = {};
  }

  const newSha = putJson?.content?.sha || shaToSend || '';
  writeCloudSyncConfig({
    lastSyncedSha: newSha,
    lastSyncedEtag: '',
    lastSyncedAt: nowIso,
    lastSyncedChecksum: localChecksum,
  });

  return {
    status: 'pushed',
    sha: newSha,
    checksum: localChecksum,
    updatedAt: nowIso,
  };
}

function parseIsoTimestamp(val?: string | null): number {
  if (!val || typeof val !== 'string') return 0;
  const ms = Date.parse(val);
  return Number.isFinite(ms) ? ms : 0;
}

function extractItemTimestamp(item: Record<string, unknown>): number {
  const candidates = [
    item.updatedAt,
    item.clippedAt,
    item.createdAt,
    item.date,
  ];
  for (const c of candidates) {
    if (typeof c === 'string') {
      const ms = parseIsoTimestamp(c);
      if (ms > 0) return ms;
    }
  }
  return 0;
}

function mergeArrayById<T extends Record<string, unknown>>(
  localArr: T[],
  remoteArr: T[],
  remoteIsNewer: boolean,
): T[] {
  const byId = new Map<string, T>();
  const order: string[] = [];

  for (const item of localArr) {
    if (!item || typeof item !== 'object') continue;
    const id = String(item.id ?? '');
    if (!id) continue;
    if (!byId.has(id)) order.push(id);
    byId.set(id, item);
  }

  for (const item of remoteArr) {
    if (!item || typeof item !== 'object') continue;
    const id = String(item.id ?? '');
    if (!id) continue;
    const existing = byId.get(id);
    if (!existing) {
      order.push(id);
      byId.set(id, item);
    } else {
      const localTs = extractItemTimestamp(existing);
      const remoteTs = extractItemTimestamp(item);
      if (remoteTs > localTs || (remoteTs === localTs && remoteIsNewer)) {
        byId.set(id, item);
      }
    }
  }

  return order.map((id) => byId.get(id)!).filter(Boolean);
}

function mergeStringSet(localArr: string[], remoteArr: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const s of [...localArr, ...remoteArr]) {
    if (typeof s !== 'string' || !s.trim() || seen.has(s)) continue;
    seen.add(s);
    out.push(s);
  }
  return out;
}

function syllabusMergeKey(entry: SyllabusAnalysisEntry): string {
  const courseKey = (entry.courseCode || entry.courseName || '')
    .toLowerCase()
    .replace(/\s+/g, '');
  const profKey = (entry.professorName || '').toLowerCase().replace(/\s+/g, '');
  if (courseKey && profKey) return `${courseKey}|${profKey}`;
  return `id:${entry.id}`;
}

function mergeSyllabusArrays(
  localList: SyllabusAnalysisEntry[],
  remoteList: SyllabusAnalysisEntry[],
  remoteIsNewer: boolean,
): SyllabusAnalysisEntry[] {
  const byKey = new Map<string, SyllabusAnalysisEntry>();
  const order: string[] = [];

  for (const item of localList) {
    if (!item || typeof item !== 'object') continue;
    const key = syllabusMergeKey(item);
    if (!byKey.has(key)) order.push(key);
    byKey.set(key, item);
  }

  for (const inc of remoteList) {
    if (!inc || typeof inc !== 'object') continue;
    const key = syllabusMergeKey(inc);
    const existing = byKey.get(key);
    if (!existing) {
      order.push(key);
      byKey.set(key, inc);
      continue;
    }

    const localTs = parseIsoTimestamp(existing.updatedAt);
    const remoteTs = parseIsoTimestamp(inc.updatedAt);
    const winner = remoteTs > localTs || (remoteTs === localTs && remoteIsNewer) ? inc : existing;
    const loser = winner === inc ? existing : inc;

    // Preserve review notes, personal memo, and checked pre-study items from either side
    const winnerChecks = winner.aiInsights?.preStudyChecklist || [];
    const loserChecks = loser.aiInsights?.preStudyChecklist || [];
    const mergedChecksMap = new Map<string, (typeof winnerChecks)[number]>();
    for (const c of [...loserChecks, ...winnerChecks]) {
      const ck = c.id || c.text;
      const prev = mergedChecksMap.get(ck);
      mergedChecksMap.set(ck, prev ? {...c, done: Boolean(prev.done || c.done)} : c);
    }

    byKey.set(key, {
      ...winner,
      reviewLayer: {
        rawReviewsText:
          winner.reviewLayer?.rawReviewsText || loser.reviewLayer?.rawReviewsText || '',
        lastAnalyzedAt:
          winner.reviewLayer?.lastAnalyzedAt || loser.reviewLayer?.lastAnalyzedAt || null,
        synthesis: winner.reviewLayer?.synthesis || loser.reviewLayer?.synthesis || null,
      },
      userMeta: {
        priority:
          winner.userMeta?.priority && winner.userMeta.priority !== '미지정'
            ? winner.userMeta.priority
            : loser.userMeta?.priority || '미지정',
        personalMemo:
          winner.userMeta?.personalMemo || loser.userMeta?.personalMemo || '',
      },
      aiInsights: {
        ...winner.aiInsights,
        preStudyChecklist: Array.from(mergedChecksMap.values()),
      },
    });
  }

  return order.map((k) => byKey.get(k)!).filter(Boolean);
}

/**
 * Domain-aware lossless 2-way smart merge for conflict resolution.
 * - `courseGrades`: keeps non-empty values; on differing grades picks the newer payload,
 *   and re-derives `takenCourses` consistently.
 * - Array domains (`starVault`, `archive`, `clippedActivities`, `dday`, `competencyAxes`,
 *   `customCourses`, `customRoadmap`, `aiHistory`): ID union with newest `updatedAt` priority.
 * - `syllabusAnalyses`: smart merge keyed by course + professor while preserving user memos/reviews.
 * - Secret keys (`sejong_cloud_sync_config_v1`, `sejong_gemini_api_key_v1`) are NEVER injected into `data`.
 */
export function mergeVaultPayloads(
  localPayload: VaultPlaintextPayload,
  remotePayload: VaultPlaintextPayload,
  options?: {includeSecrets?: boolean},
): VaultPlaintextPayload {
  const localTs = parseIsoTimestamp(localPayload.exported_at);
  const remoteTs = parseIsoTimestamp(remotePayload.exported_at);
  const remoteIsNewer = remoteTs >= localTs;

  const ld = localPayload.data || {};
  const rd = remotePayload.data || {};
  const mergedData: Record<string, string> = {};

  // 1. courseGrades & derived takenCourses
  const localGrades = safeParseJson<Record<string, string>>(ld[KEYS.courseGrades], {});
  const remoteGrades = safeParseJson<Record<string, string>>(rd[KEYS.courseGrades], {});
  const mergedGrades: Record<string, string> = {};
  const allGradeKeys = new Set([...Object.keys(localGrades), ...Object.keys(remoteGrades)]);
  for (const cid of allGradeKeys) {
    const lv = typeof localGrades[cid] === 'string' ? localGrades[cid].trim() : '';
    const rv = typeof remoteGrades[cid] === 'string' ? remoteGrades[cid].trim() : '';
    if (lv && !rv) mergedGrades[cid] = lv;
    else if (!lv && rv) mergedGrades[cid] = rv;
    else if (lv && rv) mergedGrades[cid] = lv === rv ? lv : remoteIsNewer ? rv : lv;
  }
  mergedData[KEYS.courseGrades] = JSON.stringify(mergedGrades);
  mergedData[KEYS.takenCourses] = JSON.stringify(
    Object.entries(mergedGrades)
      .filter(([, g]) => Boolean(g) && g !== 'PLAN' && g !== 'F' && g !== 'NP')
      .map(([id]) => id),
  );

  // 2. ID-keyed entity arrays
  const localStar = safeParseJson<Array<Record<string, unknown>>>(ld[KEYS.starVault], []);
  const remoteStar = safeParseJson<Array<Record<string, unknown>>>(rd[KEYS.starVault], []);
  mergedData[KEYS.starVault] = JSON.stringify(
    mergeArrayById(localStar, remoteStar, remoteIsNewer),
  );

  const localArchive = safeParseJson<Array<Record<string, unknown>>>(ld[KEYS.archive], []);
  const remoteArchive = safeParseJson<Array<Record<string, unknown>>>(rd[KEYS.archive], []);
  mergedData[KEYS.archive] = JSON.stringify(
    mergeArrayById(localArchive, remoteArchive, remoteIsNewer),
  );

  const localClipped = normalizeClippedActivities(safeParseJson<unknown>(ld[KEYS.clippedActivities], []));
  const remoteClipped = normalizeClippedActivities(safeParseJson<unknown>(rd[KEYS.clippedActivities], []));
  mergedData[KEYS.clippedActivities] = JSON.stringify(
    mergeArrayById(
      localClipped as unknown as Array<Record<string, unknown>>,
      remoteClipped as unknown as Array<Record<string, unknown>>,
      remoteIsNewer,
    ),
  );

  const localDday = safeParseJson<Array<Record<string, unknown>>>(ld[KEYS.dday], []);
  const remoteDday = safeParseJson<Array<Record<string, unknown>>>(rd[KEYS.dday], []);
  const mergedDday = mergeArrayById(localDday, remoteDday, remoteIsNewer).sort((a, b) =>
    String(a.date || '').localeCompare(String(b.date || '')),
  );
  mergedData[KEYS.dday] = JSON.stringify(mergedDday);

  const localAxes = normalizeCompetencyAxes(safeParseJson<unknown>(ld[KEYS.competencyAxes], []));
  const remoteAxes = normalizeCompetencyAxes(safeParseJson<unknown>(rd[KEYS.competencyAxes], []));
  mergedData[KEYS.competencyAxes] = JSON.stringify(
    mergeArrayById(
      localAxes as unknown as Array<Record<string, unknown>>,
      remoteAxes as unknown as Array<Record<string, unknown>>,
      remoteIsNewer,
    ),
  );

  const localCustomCourses = safeParseJson<Array<Record<string, unknown>>>(ld[KEYS.customCourses], []);
  const remoteCustomCourses = safeParseJson<Array<Record<string, unknown>>>(rd[KEYS.customCourses], []);
  mergedData[KEYS.customCourses] = JSON.stringify(
    mergeArrayById(localCustomCourses, remoteCustomCourses, remoteIsNewer),
  );

  const localCustomRm = safeParseJson<Array<Record<string, unknown>>>(ld[KEYS.customRoadmap], []);
  const remoteCustomRm = safeParseJson<Array<Record<string, unknown>>>(rd[KEYS.customRoadmap], []);
  mergedData[KEYS.customRoadmap] = JSON.stringify(
    mergeArrayById(localCustomRm, remoteCustomRm, remoteIsNewer),
  );

  const localAiHist = safeParseJson<Array<Record<string, unknown>>>(ld[AI_HISTORY_STORAGE], []);
  const remoteAiHist = safeParseJson<Array<Record<string, unknown>>>(rd[AI_HISTORY_STORAGE], []);
  mergedData[AI_HISTORY_STORAGE] = JSON.stringify(
    mergeArrayById(localAiHist, remoteAiHist, remoteIsNewer).slice(0, 30),
  );

  // 3. String set arrays
  const localChecklist = safeParseJson<string[]>(ld[KEYS.checklist], []);
  const remoteChecklist = safeParseJson<string[]>(rd[KEYS.checklist], []);
  mergedData[KEYS.checklist] = JSON.stringify(mergeStringSet(localChecklist, remoteChecklist));

  const localLabs = safeParseJson<string[]>(ld[KEYS.labBookmarks], []);
  const remoteLabs = safeParseJson<string[]>(rd[KEYS.labBookmarks], []);
  mergedData[KEYS.labBookmarks] = JSON.stringify(mergeStringSet(localLabs, remoteLabs));

  // 4. Syllabus records (course + professor smart merge)
  const localSyllabi = safeParseJson<SyllabusAnalysisEntry[]>(ld[KEYS.syllabusAnalyses], []);
  const remoteSyllabi = safeParseJson<SyllabusAnalysisEntry[]>(rd[KEYS.syllabusAnalyses], []);
  mergedData[KEYS.syllabusAnalyses] = JSON.stringify(
    mergeSyllabusArrays(localSyllabi, remoteSyllabi, remoteIsNewer),
  );

  // 5. App tracker map
  const localTracker = safeParseJson<Record<string, TrackerEntry>>(ld[KEYS.appTracker], {});
  const remoteTracker = safeParseJson<Record<string, TrackerEntry>>(rd[KEYS.appTracker], {});
  const mergedTracker: Record<string, TrackerEntry> = {...localTracker};
  for (const [id, rEntry] of Object.entries(remoteTracker)) {
    const lEntry = mergedTracker[id];
    if (!lEntry) {
      mergedTracker[id] = rEntry;
    } else {
      const lTs = parseIsoTimestamp(lEntry.updatedAt);
      const rTs = parseIsoTimestamp(rEntry.updatedAt);
      if (rTs > lTs || (rTs === lTs && remoteIsNewer)) {
        mergedTracker[id] = rEntry;
      }
    }
  }
  mergedData[KEYS.appTracker] = JSON.stringify(mergedTracker);

  // 6. Profile merge
  const localProf = safeParseJson<Partial<UserProfile>>(ld[KEYS.profile], {});
  const remoteProf = safeParseJson<Partial<UserProfile>>(rd[KEYS.profile], {});
  const baseProf = remoteIsNewer ? {...localProf, ...remoteProf} : {...remoteProf, ...localProf};
  baseProf.exps = mergeStringSet(
    Array.isArray(localProf.exps) ? localProf.exps : [],
    Array.isArray(remoteProf.exps) ? remoteProf.exps : [],
  );
  baseProf.exploreVotes = remoteIsNewer
    ? {...(localProf.exploreVotes || {}), ...(remoteProf.exploreVotes || {})}
    : {...(remoteProf.exploreVotes || {}), ...(localProf.exploreVotes || {})};
  const mergedMemos = {...(localProf.researchMemos || {})};
  for (const [k, rMemo] of Object.entries(remoteProf.researchMemos || {})) {
    const lMemo = mergedMemos[k];
    if (!lMemo || parseIsoTimestamp(rMemo.updatedAt) >= parseIsoTimestamp(lMemo.updatedAt)) {
      mergedMemos[k] = rMemo;
    }
  }
  if (Object.keys(mergedMemos).length > 0) baseProf.researchMemos = mergedMemos;
  baseProf._uiPrefs = remoteIsNewer
    ? {...(localProf._uiPrefs || {}), ...(remoteProf._uiPrefs || {})}
    : {...(remoteProf._uiPrefs || {}), ...(localProf._uiPrefs || {})};
  mergedData[KEYS.profile] = JSON.stringify(baseProf);

  // 7. SimConfig & AcademicMeta
  const localSim = safeParseJson<Partial<SimConfig>>(ld[KEYS.simConfig], {});
  const remoteSim = safeParseJson<Partial<SimConfig>>(rd[KEYS.simConfig], {});
  mergedData[KEYS.simConfig] = JSON.stringify({
    maxCredits: (remoteIsNewer ? remoteSim.maxCredits : localSim.maxCredits) ?? localSim.maxCredits ?? remoteSim.maxCredits ?? 18,
    overrides: remoteIsNewer
      ? {...(localSim.overrides || {}), ...(remoteSim.overrides || {})}
      : {...(remoteSim.overrides || {}), ...(localSim.overrides || {})},
  });

  const localMeta = safeParseJson<Partial<AcademicMeta>>(ld[KEYS.academicMeta], {});
  const remoteMeta = safeParseJson<Partial<AcademicMeta>>(rd[KEYS.academicMeta], {});
  mergedData[KEYS.academicMeta] = JSON.stringify(
    remoteIsNewer ? {...localMeta, ...remoteMeta} : {...remoteMeta, ...localMeta},
  );

  // 8. Routine tracker & Internship plan
  const localRoutine = normalizeRoutineTracker(safeParseJson<unknown>(ld[KEYS.routineTracker], null));
  const remoteRoutine = normalizeRoutineTracker(safeParseJson<unknown>(rd[KEYS.routineTracker], null));
  const primaryRoutine: RoutineTrackerState = remoteIsNewer ? remoteRoutine : localRoutine;
  const secondaryRoutine: RoutineTrackerState = remoteIsNewer ? localRoutine : remoteRoutine;
  const mergedHistoryMap = new Map(
    secondaryRoutine.jobdaMonthlyCount.history.map((h) => [h.monthKey, h]),
  );
  for (const h of primaryRoutine.jobdaMonthlyCount.history) {
    const prev = mergedHistoryMap.get(h.monthKey);
    mergedHistoryMap.set(
      h.monthKey,
      prev && prev.count > h.count ? prev : h,
    );
  }
  const mergedRoutine: RoutineTrackerState = {
    jobdaMonthlyCount: {
      monthKey: primaryRoutine.jobdaMonthlyCount.monthKey,
      count:
        primaryRoutine.jobdaMonthlyCount.monthKey === secondaryRoutine.jobdaMonthlyCount.monthKey
          ? Math.max(primaryRoutine.jobdaMonthlyCount.count, secondaryRoutine.jobdaMonthlyCount.count)
          : primaryRoutine.jobdaMonthlyCount.count,
      target: primaryRoutine.jobdaMonthlyCount.target,
      history: Array.from(mergedHistoryMap.values())
        .sort((a, b) => b.monthKey.localeCompare(a.monthKey))
        .slice(0, 24),
    },
    dismissedSeasonAlerts: {
      ...secondaryRoutine.dismissedSeasonAlerts,
      ...primaryRoutine.dismissedSeasonAlerts,
    },
  };
  mergedData[KEYS.routineTracker] = JSON.stringify(mergedRoutine);

  const localIntern = normalizeInternshipPlan(safeParseJson<unknown>(ld[KEYS.internshipPlan], null));
  const remoteIntern = normalizeInternshipPlan(safeParseJson<unknown>(rd[KEYS.internshipPlan], null));
  const internRemoteNewer =
    parseIsoTimestamp(remoteIntern.updatedAt) > parseIsoTimestamp(localIntern.updatedAt) ||
    (parseIsoTimestamp(remoteIntern.updatedAt) === parseIsoTimestamp(localIntern.updatedAt) &&
      remoteIsNewer);
  const mergedIntern: InternshipPlanState = internRemoteNewer ? remoteIntern : localIntern;
  mergedData[KEYS.internshipPlan] = JSON.stringify(mergedIntern);

  // Defense-in-depth: never let secret keys leak into merged data
  delete mergedData[API_KEY_STORAGE];
  delete mergedData[CLOUD_SYNC_CONFIG_STORAGE];

  const mergedPayload: VaultPlaintextPayload = {
    app: 'SejongCareerOS',
    version: '10.0',
    exported_at: new Date().toISOString(),
    exported_origin: typeof location !== 'undefined' ? location.origin : '',
    data: mergedData,
  };

  if (options?.includeSecrets) {
    const localSecret = localPayload._encryptedSecrets?.geminiApiKey?.trim();
    const remoteSecret = remotePayload._encryptedSecrets?.geminiApiKey?.trim();
    const chosenSecret = remoteIsNewer ? remoteSecret || localSecret : localSecret || remoteSecret;
    if (chosenSecret) {
      mergedPayload._encryptedSecrets = {geminiApiKey: chosenSecret};
    }
  }

  return mergedPayload;
}

function parseDeviceFromCommitMessage(msg: string): string {
  const m = String(msg || '').match(/^(?:sync|restore)\(vault\):\s*([^@\n]+?)(?:\s*@|$)/i);
  if (m && m[1]?.trim()) return m[1].trim();
  return 'Unknown Device';
}

/**
 * Lists up to `limit` (default 10) recent Git commit revisions for the vault file.
 */
export async function listCloudRevisions(
  config: CloudSyncConfig,
  limit = 10,
  fetchFn: typeof fetch = globalThis.fetch,
): Promise<CloudRevisionItem[]> {
  assertConfigValid(config);
  const safeLimit = Math.max(1, Math.min(30, Math.round(limit)));
  const url = `${GITHUB_API_BASE}/repos/${encodeURIComponent(config.owner)}/${encodeURIComponent(config.repo)}/commits?path=${encodeURIComponent(sanitizeVaultPath(config.path))}&sha=${encodeURIComponent(config.branch || DEFAULT_VAULT_BRANCH)}&per_page=${safeLimit}`;

  const res = await safeGitHubFetch(
    url,
    {
      method: 'GET',
      headers: buildGitHubHeaders(config.token),
      cache: 'no-store',
    },
    fetchFn,
  );

  if (res.status === 404) return [];
  if (!res.ok) {
    throw mapGitHubHttpError(res, config, '클라우드 타임머신 이력 조회');
  }

  let rows: Array<{
    sha?: string;
    commit?: {
      message?: string;
      committer?: {date?: string};
      author?: {date?: string};
    };
  }>;
  try {
    rows = (await res.json()) as typeof rows;
  } catch {
    return [];
  }

  if (!Array.isArray(rows)) return [];
  return rows
    .filter((r) => typeof r?.sha === 'string' && r.sha.length >= 7)
    .map((r) => {
      const sha = r.sha as string;
      const message = String(r.commit?.message || '').split('\n')[0];
      const date = r.commit?.committer?.date || r.commit?.author?.date || '';
      return {
        sha,
        shortSha: sha.slice(0, 7),
        date,
        message,
        deviceLabel: parseDeviceFromCommitMessage(message),
      };
    });
}

/**
 * Restores a historical revision from Git Cloud Time Machine:
 * downloads encrypted file at `?ref={commitSha}`, decrypts it, creates a local 3-slot snapshot,
 * and applies it cleanly to local storage.
 */
export async function restoreCloudRevision(
  config: CloudSyncConfig,
  passphrase: string,
  commitSha: string,
  options?: {fetchFn?: typeof fetch},
): Promise<RestoreRevisionResult> {
  assertConfigValid(config);
  assertPassphrasePresent(passphrase);
  const cleanSha = String(commitSha || '').trim();
  if (!/^[0-9a-f]{7,40}$/i.test(cleanSha)) {
    throw new CloudSyncError('INVALID_CONFIG', '올바르지 않은 커밋 SHA입니다.');
  }

  const remote = await fetchRemoteVaultEnvelope(config, {
    ref: cleanSha,
    useEtag: false,
    fetchFn: options?.fetchFn,
  });
  if (remote.kind !== 'found') {
    throw new CloudSyncError('API_ERROR', '선택한 리비전에서 암호화 Vault 파일을 찾을 수 없습니다.');
  }

  let decrypted: {payload: VaultPlaintextPayload; meta: EncryptedVaultMeta};
  try {
    decrypted = await decryptVaultEnvelope(remote.envelope, passphrase);
  } catch (err) {
    if (err instanceof VaultCryptoError) {
      throw new CloudSyncError('CRYPTO_ERROR', err.message, {cause: err});
    }
    throw err;
  }

  try {
    await createSnapshot(`클라우드 타임머신(${cleanSha.slice(0, 7)}) 복원 직전 자동 스냅샷`);
  } catch {
    // Do not block restore if local snapshot creation fails
  }

  const applied = await applyVaultPayloadToLocal(decrypted.payload, config);
  return {
    ok: true,
    commitSha: cleanSha,
    payload: decrypted.payload,
    meta: decrypted.meta,
    hydratedData: applied.hydratedData,
    syncedGeminiKey: applied.syncedGeminiKey,
  };
}

/**
 * Safe logout for shared/public PCs:
 * NEVER touches the remote GitHub Private Vault.
 * Completely wipes local sync token, passphrase, API key, IndexedDB, snapshots, and localStorage data.
 */
export async function wipeLocalDeviceForSharedPc(): Promise<void> {
  clearCloudSyncConfig();
  await wipeAllLocalStorageData();
  await runWithStorageChangeSuppressed(() => {
    memoryPassphrase = '';
  });
}
