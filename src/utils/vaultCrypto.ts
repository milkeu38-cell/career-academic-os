import {
  ALLOWED_RESTORE_KEYS,
  STORAGE_KEYS,
  isExcludedSecretKey,
} from './storageEngine';

export const VAULT_ENVELOPE_VERSION = 1 as const;
export const VAULT_SCHEMA_VERSION = '10.1' as const;
export const VAULT_ALG = 'AES-256-GCM' as const;
export const VAULT_KDF = 'PBKDF2-SHA256' as const;
export const VAULT_PBKDF2_ITERATIONS = 210_000 as const;
export const VAULT_MIN_ITERATIONS = 100_000 as const;
export const VAULT_MAX_ITERATIONS = 2_000_000 as const;
export const PAIRING_CODE_PREFIX = 'CAOS-SYNC-V1:' as const;

const SALT_BYTE_LENGTH = 16;
const IV_BYTE_LENGTH = 12;
const MIN_GCM_CIPHERTEXT_BYTES = 16; // 128-bit GCM auth tag minimum
const BASE64_CHUNK_SIZE = 0x8000; // 32KB chunk avoids call-stack overflow on large buffers

export type VaultCryptoErrorCode =
  | 'WEB_CRYPTO_UNAVAILABLE'
  | 'EMPTY_PASSPHRASE'
  | 'WRONG_PASSPHRASE'
  | 'INVALID_ENVELOPE'
  | 'CHECKSUM_MISMATCH'
  | 'DECOMPRESSION_FAILED'
  | 'INVALID_PAIRING_CODE';

export class VaultCryptoError extends Error {
  readonly code: VaultCryptoErrorCode;

  constructor(code: VaultCryptoErrorCode, message: string, cause?: unknown) {
    super(message);
    this.name = 'VaultCryptoError';
    this.code = code;
    if (cause !== undefined) {
      (this as {cause?: unknown}).cause = cause;
    }
  }
}

export interface VaultAnonymousSummary {
  courses: number;
  archive: number;
  stars: number;
  tracker: number;
  clipped: number;
  syllabi: number;
  ddays: number;
}

export interface EncryptedVaultMeta {
  schemaVersion: typeof VAULT_SCHEMA_VERSION;
  updatedAt: string;
  deviceId: string;
  deviceLabel: string;
  checksum: string;
  summary: VaultAnonymousSummary;
}

export interface EncryptedVaultEnvelope {
  v: typeof VAULT_ENVELOPE_VERSION;
  alg: typeof VAULT_ALG;
  kdf: typeof VAULT_KDF;
  iter: number;
  comp: 'gzip' | 'none';
  salt: string;
  iv: string;
  ct: string;
  meta: EncryptedVaultMeta;
}

export interface VaultPlaintextPayload {
  app: string;
  version: string;
  exported_at: string;
  exported_origin: string;
  data: Record<string, string>;
  _encryptedSecrets?: {
    geminiApiKey?: string;
  };
}

export interface PairingPayload {
  owner: string;
  repo: string;
  branch: string;
  path: string;
  token: string;
  syncGeminiKey: boolean;
}

export interface EncryptVaultOptions {
  deviceId: string;
  deviceLabel: string;
  updatedAt?: string;
  iterations?: number;
  disableCompression?: boolean;
}

export interface DecryptVaultResult {
  payload: VaultPlaintextPayload;
  meta: EncryptedVaultMeta;
}

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder('utf-8', {fatal: false});

function getCryptoApi(): Crypto {
  const c = globalThis.crypto;
  if (!c || !c.subtle || typeof c.getRandomValues !== 'function') {
    throw new VaultCryptoError(
      'WEB_CRYPTO_UNAVAILABLE',
      '브라우저 Web Crypto API(crypto.subtle)를 사용할 수 없습니다. HTTPS 또는 localhost 환경에서 실행해 주세요.',
    );
  }
  return c;
}

/**
 * Return a concrete ArrayBuffer slice so TypeScript 5.9 strict BufferSource checks
 * never reject Uint8Array<ArrayBufferLike>.
 */
function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

interface NodeBufferCtor {
  from(data: ArrayBufferLike, byteOffset: number, byteLength: number): {toString(enc: string): string};
  from(data: string, encoding: string): Uint8Array;
}

function getNodeBufferCtor(): NodeBufferCtor | undefined {
  return (globalThis as {Buffer?: NodeBufferCtor}).Buffer;
}

/**
 * Chunked Base64 encoder that handles arbitrarily large UTF-8 Uint8Array buffers
 * without risking call-stack overflow from Function.prototype.apply.
 */
export function uint8ToBase64(bytes: Uint8Array): string {
  if (bytes.byteLength === 0) return '';
  let binary = '';
  for (let offset = 0; offset < bytes.byteLength; offset += BASE64_CHUNK_SIZE) {
    const end = Math.min(offset + BASE64_CHUNK_SIZE, bytes.byteLength);
    let chunk = '';
    for (let i = offset; i < end; i += 1) {
      chunk += String.fromCharCode(bytes[i]);
    }
    binary += chunk;
  }
  if (typeof globalThis.btoa === 'function') {
    return globalThis.btoa(binary);
  }
  const Buf = getNodeBufferCtor();
  if (Buf) {
    return Buf.from(bytes.buffer, bytes.byteOffset, bytes.byteLength).toString('base64');
  }
  throw new VaultCryptoError('INVALID_ENVELOPE', 'Base64 인코더를 사용할 수 없습니다.');
}

/**
 * Chunked Base64 decoder safe for large payloads and whitespace-formatted GitHub content.
 */
export function base64ToUint8(base64: string): Uint8Array {
  if (typeof base64 !== 'string') {
    throw new VaultCryptoError('INVALID_ENVELOPE', '유효하지 않은 Base64 데이터입니다.');
  }
  const cleaned = base64.replace(/\s+/g, '');
  if (!cleaned) return new Uint8Array(0);
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(cleaned) || cleaned.length % 4 === 1) {
    throw new VaultCryptoError('INVALID_ENVELOPE', '손상된 Base64 형식입니다.');
  }
  try {
    if (typeof globalThis.atob === 'function') {
      const binary = globalThis.atob(cleaned);
      const out = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i += 1) {
        out[i] = binary.charCodeAt(i);
      }
      return out;
    }
    const Buf = getNodeBufferCtor();
    if (Buf) {
      const buf = Buf.from(cleaned, 'base64');
      return new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
    }
    throw new Error('No base64 decoder');
  } catch (err) {
    if (err instanceof VaultCryptoError) throw err;
    throw new VaultCryptoError('INVALID_ENVELOPE', 'Base64 디코딩에 실패했습니다.', err);
  }
}

export function uint8ToBase64Url(bytes: Uint8Array): string {
  return uint8ToBase64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

export function base64UrlToUint8(base64url: string): Uint8Array {
  if (typeof base64url !== 'string' || !/^[A-Za-z0-9_-]+$/.test(base64url)) {
    throw new VaultCryptoError('INVALID_PAIRING_CODE', '손상된 Base64URL 형식입니다.');
  }
  const padded =
    base64url.replace(/-/g, '+').replace(/_/g, '/') +
    '='.repeat((4 - (base64url.length % 4)) % 4);
  return base64ToUint8(padded);
}

export function utf8ToBase64(text: string): string {
  return uint8ToBase64(textEncoder.encode(text));
}

export function base64ToUtf8(base64: string): string {
  return textDecoder.decode(base64ToUint8(base64));
}

async function readAllStreamChunks(readable: ReadableStream<Uint8Array>): Promise<Uint8Array> {
  const reader = readable.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    for (;;) {
      const {done, value} = await reader.read();
      if (done) break;
      if (value && value.byteLength > 0) {
        chunks.push(value);
        total += value.byteLength;
      }
    }
  } finally {
    reader.releaseLock();
  }
  const merged = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return merged;
}

export function isGzipStreamSupported(): boolean {
  return (
    typeof globalThis.CompressionStream === 'function' &&
    typeof globalThis.DecompressionStream === 'function'
  );
}

async function compressGzipIfSupported(
  rawBytes: Uint8Array,
  disableCompression = false,
): Promise<{bytes: Uint8Array; comp: 'gzip' | 'none'}> {
  if (disableCompression || typeof globalThis.CompressionStream !== 'function') {
    return {bytes: rawBytes, comp: 'none'};
  }
  try {
    const cs = new CompressionStream('gzip');
    const writer = cs.writable.getWriter();
    const readPromise = readAllStreamChunks(cs.readable);
    await writer.write(new Uint8Array(toArrayBuffer(rawBytes)));
    await writer.close();
    const compressed = await readPromise;
    return {bytes: compressed, comp: 'gzip'};
  } catch {
    return {bytes: rawBytes, comp: 'none'};
  }
}

async function decompressGzip(compressedBytes: Uint8Array): Promise<Uint8Array> {
  if (typeof globalThis.DecompressionStream !== 'function') {
    throw new VaultCryptoError(
      'DECOMPRESSION_FAILED',
      '이 브라우저는 gzip 압축 해제(DecompressionStream)를 지원하지 않습니다.',
    );
  }
  try {
    const ds = new DecompressionStream('gzip');
    const writer = ds.writable.getWriter();
    const readPromise = readAllStreamChunks(ds.readable);
    await writer.write(new Uint8Array(toArrayBuffer(compressedBytes)));
    await writer.close();
    return await readPromise;
  } catch (err) {
    throw new VaultCryptoError(
      'DECOMPRESSION_FAILED',
      '복호화된 gzip 데이터를 해제하는 중 오류가 발생했습니다.',
      err,
    );
  }
}

function bytesToHex(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.byteLength; i += 1) {
    out += bytes[i].toString(16).padStart(2, '0');
  }
  return out;
}

export async function sha256Hex(input: string | Uint8Array): Promise<string> {
  const c = getCryptoApi();
  const raw = typeof input === 'string' ? textEncoder.encode(input) : input;
  const digest = await c.subtle.digest('SHA-256', toArrayBuffer(raw));
  return bytesToHex(new Uint8Array(digest));
}

function stableSortJsonValue(val: unknown): unknown {
  if (val === null || val === undefined || typeof val !== 'object') {
    return val;
  }
  if (Array.isArray(val)) {
    return val.map(stableSortJsonValue);
  }
  const obj = val as Record<string, unknown>;
  const sorted: Record<string, unknown> = {};
  for (const key of Object.keys(obj).sort()) {
    const v = obj[key];
    if (v !== undefined) {
      sorted[key] = stableSortJsonValue(v);
    }
  }
  return sorted;
}

function stripVolatileProfileMeta(rawProfile: string): string {
  try {
    const parsed = JSON.parse(rawProfile) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return rawProfile;
    }
    const copy = {...(parsed as Record<string, unknown>)};
    delete copy._backupMeta;
    return JSON.stringify(stableSortJsonValue(copy));
  } catch {
    return rawProfile;
  }
}

/**
 * Computes a deterministic SHA-256 content checksum of the vault payload.
 * Volatile device metadata (`exported_at`, `exported_origin`, `profile._backupMeta`) is excluded
 * so identical user data across devices yields the exact same checksum (preventing echo loops
 * and redundant commits), while still binding all domain data and optional encrypted secrets.
 */
export async function computePayloadChecksum(payload: VaultPlaintextPayload): Promise<string> {
  const canonicalData: Record<string, string> = {};
  const sourceData =
    payload && payload.data && typeof payload.data === 'object' ? payload.data : {};

  for (const key of Object.keys(sourceData).sort()) {
    if (isExcludedSecretKey(key) || !ALLOWED_RESTORE_KEYS.has(key)) continue;
    const rawVal = sourceData[key];
    if (typeof rawVal !== 'string') continue;
    if (key === STORAGE_KEYS.profile) {
      canonicalData[key] = stripVolatileProfileMeta(rawVal);
    } else {
      try {
        canonicalData[key] = JSON.stringify(stableSortJsonValue(JSON.parse(rawVal)));
      } catch {
        canonicalData[key] = rawVal;
      }
    }
  }

  const canonicalObj: Record<string, unknown> = {data: canonicalData};
  if (payload._encryptedSecrets?.geminiApiKey) {
    canonicalObj._encryptedSecrets = {
      geminiApiKey: String(payload._encryptedSecrets.geminiApiKey),
    };
  }

  return sha256Hex(JSON.stringify(canonicalObj));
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
 * Computes strictly anonymous record counts for outer envelope metadata.
 * NEVER includes personal names, IDs, course names, titles, essays, or secrets.
 */
export function computeAnonymousSummary(data: Record<string, string>): VaultAnonymousSummary {
  const grades = safeParseJson<Record<string, string>>(data[STORAGE_KEYS.courseGrades], {});
  const archive = safeParseJson<unknown[]>(data[STORAGE_KEYS.archive], []);
  const stars = safeParseJson<unknown[]>(data[STORAGE_KEYS.starVault], []);
  const tracker = safeParseJson<Record<string, {status?: string; memo?: string}>>(
    data[STORAGE_KEYS.appTracker],
    {},
  );
  const clipped = safeParseJson<unknown[]>(data[STORAGE_KEYS.clippedActivities], []);
  const syllabi = safeParseJson<unknown[]>(data[STORAGE_KEYS.syllabusAnalyses], []);
  const ddays = safeParseJson<unknown[]>(data[STORAGE_KEYS.dday], []);

  return {
    courses:
      grades && typeof grades === 'object' && !Array.isArray(grades)
        ? Object.values(grades).filter((v) => typeof v === 'string' && v.trim() !== '').length
        : 0,
    archive: Array.isArray(archive) ? archive.length : 0,
    stars: Array.isArray(stars) ? stars.length : 0,
    tracker:
      tracker && typeof tracker === 'object' && !Array.isArray(tracker)
        ? Object.values(tracker).filter((e) => Boolean(e && (e.status || e.memo))).length
        : 0,
    clipped: Array.isArray(clipped) ? clipped.length : 0,
    syllabi: Array.isArray(syllabi) ? syllabi.length : 0,
    ddays: Array.isArray(ddays) ? ddays.length : 0,
  };
}

function sanitizeDeviceLabel(raw: string): string {
  const cleaned = String(raw || '')
    .replace(/[\r\n\t]+/g, ' ')
    .trim()
    .slice(0, 48);
  return cleaned || 'Web Browser';
}

function sanitizeDeviceId(raw: string): string {
  const cleaned = String(raw || '')
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .slice(0, 64);
  return cleaned || 'device-unknown';
}

async function deriveAesGcmKey(
  passphrase: string,
  salt: Uint8Array,
  iterations: number,
  usages: KeyUsage[],
): Promise<CryptoKey> {
  const c = getCryptoApi();
  const baseKey = await c.subtle.importKey(
    'raw',
    toArrayBuffer(textEncoder.encode(passphrase)),
    {name: 'PBKDF2'},
    false,
    ['deriveKey'],
  );
  return c.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: toArrayBuffer(salt),
      iterations,
      hash: 'SHA-256',
    },
    baseKey,
    {name: 'AES-GCM', length: 256},
    false,
    usages,
  );
}

export function isValidVaultEnvelope(value: unknown): value is EncryptedVaultEnvelope {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const e = value as Partial<EncryptedVaultEnvelope>;
  if (e.v !== VAULT_ENVELOPE_VERSION) return false;
  if (e.alg !== VAULT_ALG) return false;
  if (e.kdf !== VAULT_KDF) return false;
  if (
    typeof e.iter !== 'number' ||
    !Number.isInteger(e.iter) ||
    e.iter < VAULT_MIN_ITERATIONS ||
    e.iter > VAULT_MAX_ITERATIONS
  ) {
    return false;
  }
  if (e.comp !== 'gzip' && e.comp !== 'none') return false;
  if (typeof e.salt !== 'string' || typeof e.iv !== 'string' || typeof e.ct !== 'string') {
    return false;
  }
  if (!e.meta || typeof e.meta !== 'object' || Array.isArray(e.meta)) return false;
  const m = e.meta as Partial<EncryptedVaultMeta>;
  if (
    typeof m.schemaVersion !== 'string' ||
    typeof m.updatedAt !== 'string' ||
    typeof m.deviceId !== 'string' ||
    typeof m.deviceLabel !== 'string' ||
    typeof m.checksum !== 'string' ||
    !/^[0-9a-f]{64}$/i.test(m.checksum)
  ) {
    return false;
  }
  if (!m.summary || typeof m.summary !== 'object' || Array.isArray(m.summary)) return false;
  return true;
}

export async function encryptVaultEnvelope(
  payload: VaultPlaintextPayload,
  passphrase: string,
  options: EncryptVaultOptions,
): Promise<EncryptedVaultEnvelope> {
  if (!passphrase || passphrase.trim().length === 0) {
    throw new VaultCryptoError('EMPTY_PASSPHRASE', '마스터 암호를 입력해 주세요.');
  }
  const c = getCryptoApi();
  const iterations = options.iterations ?? VAULT_PBKDF2_ITERATIONS;
  if (iterations < VAULT_MIN_ITERATIONS || iterations > VAULT_MAX_ITERATIONS) {
    throw new VaultCryptoError('INVALID_ENVELOPE', '유효하지 않은 KDF 반복 횟수입니다.');
  }

  // Strip any secret keys that must never enter plaintext domain data
  const sanitizedData: Record<string, string> = {};
  for (const [k, v] of Object.entries(payload.data || {})) {
    if (isExcludedSecretKey(k) || !ALLOWED_RESTORE_KEYS.has(k)) continue;
    if (typeof v === 'string') sanitizedData[k] = v;
  }

  const sanitizedPayload: VaultPlaintextPayload = {
    app: payload.app || 'SejongCareerOS',
    version: payload.version || '10.0',
    exported_at: payload.exported_at || new Date().toISOString(),
    exported_origin: payload.exported_origin || '',
    data: sanitizedData,
    ...(payload._encryptedSecrets?.geminiApiKey
      ? {_encryptedSecrets: {geminiApiKey: String(payload._encryptedSecrets.geminiApiKey)}}
      : {}),
  };

  const checksum = await computePayloadChecksum(sanitizedPayload);
  const summary = computeAnonymousSummary(sanitizedData);
  const rawBytes = textEncoder.encode(JSON.stringify(sanitizedPayload));
  const {bytes: bodyBytes, comp} = await compressGzipIfSupported(
    rawBytes,
    Boolean(options.disableCompression),
  );

  const salt = c.getRandomValues(new Uint8Array(SALT_BYTE_LENGTH));
  const iv = c.getRandomValues(new Uint8Array(IV_BYTE_LENGTH));
  const aesKey = await deriveAesGcmKey(passphrase, salt, iterations, ['encrypt']);
  const cipherBuffer = await c.subtle.encrypt(
    {name: 'AES-GCM', iv: toArrayBuffer(iv)},
    aesKey,
    toArrayBuffer(bodyBytes),
  );

  return {
    v: VAULT_ENVELOPE_VERSION,
    alg: VAULT_ALG,
    kdf: VAULT_KDF,
    iter: iterations,
    comp,
    salt: uint8ToBase64(salt),
    iv: uint8ToBase64(iv),
    ct: uint8ToBase64(new Uint8Array(cipherBuffer)),
    meta: {
      schemaVersion: VAULT_SCHEMA_VERSION,
      updatedAt: options.updatedAt || new Date().toISOString(),
      deviceId: sanitizeDeviceId(options.deviceId),
      deviceLabel: sanitizeDeviceLabel(options.deviceLabel),
      checksum,
      summary,
    },
  };
}

export async function decryptVaultEnvelope(
  envelope: unknown,
  passphrase: string,
): Promise<DecryptVaultResult> {
  if (!isValidVaultEnvelope(envelope)) {
    throw new VaultCryptoError(
      'INVALID_ENVELOPE',
      '암호화 Vault 파일 형식이 올바르지 않거나 손상되었습니다.',
    );
  }
  if (!passphrase || passphrase.trim().length === 0) {
    throw new VaultCryptoError('EMPTY_PASSPHRASE', '마스터 암호를 입력해 주세요.');
  }

  const c = getCryptoApi();
  const salt = base64ToUint8(envelope.salt);
  const iv = base64ToUint8(envelope.iv);
  const ct = base64ToUint8(envelope.ct);

  if (
    salt.byteLength !== SALT_BYTE_LENGTH ||
    iv.byteLength !== IV_BYTE_LENGTH ||
    ct.byteLength < MIN_GCM_CIPHERTEXT_BYTES
  ) {
    throw new VaultCryptoError(
      'INVALID_ENVELOPE',
      'Vault 암호화 파라미터(salt/iv/ciphertext) 길이가 손상되었습니다.',
    );
  }

  const aesKey = await deriveAesGcmKey(passphrase, salt, envelope.iter, ['decrypt']);

  let decryptedBuffer: ArrayBuffer;
  try {
    decryptedBuffer = await c.subtle.decrypt(
      {name: 'AES-GCM', iv: toArrayBuffer(iv)},
      aesKey,
      toArrayBuffer(ct),
    );
  } catch (err) {
    throw new VaultCryptoError(
      'WRONG_PASSPHRASE',
      '마스터 암호가 일치하지 않거나 암호문이 변조되었습니다.',
      err,
    );
  }

  let plainBytes: Uint8Array = new Uint8Array(decryptedBuffer);
  if (envelope.comp === 'gzip') {
    plainBytes = await decompressGzip(plainBytes);
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(textDecoder.decode(plainBytes));
  } catch (err) {
    throw new VaultCryptoError(
      'INVALID_ENVELOPE',
      '복호화된 데이터가 유효한 JSON 형식이 아닙니다.',
      err,
    );
  }

  if (
    !parsed ||
    typeof parsed !== 'object' ||
    Array.isArray(parsed) ||
    !(parsed as Partial<VaultPlaintextPayload>).data ||
    typeof (parsed as Partial<VaultPlaintextPayload>).data !== 'object' ||
    Array.isArray((parsed as Partial<VaultPlaintextPayload>).data)
  ) {
    throw new VaultCryptoError(
      'INVALID_ENVELOPE',
      '복호화된 Vault 페이로드 구조가 유효하지 않습니다.',
    );
  }

  const payload = parsed as VaultPlaintextPayload;
  const computedChecksum = await computePayloadChecksum(payload);
  if (computedChecksum.toLowerCase() !== envelope.meta.checksum.toLowerCase()) {
    throw new VaultCryptoError(
      'CHECKSUM_MISMATCH',
      '복호화된 데이터 체크섬이 메타데이터와 일치하지 않습니다. 파일이 변조되었을 수 있습니다.',
    );
  }

  return {payload, meta: envelope.meta};
}

/**
 * Encodes vault connection details into a single-line AES-256-GCM encrypted pairing string:
 * `CAOS-SYNC-V1:<base64url([version:1B][iter:4B BE][salt:16B][iv:12B][ciphertext])>`
 */
export async function encodePairingCode(
  config: PairingPayload,
  passphrase: string,
  iterations = VAULT_PBKDF2_ITERATIONS,
): Promise<string> {
  if (!passphrase || passphrase.trim().length === 0) {
    throw new VaultCryptoError('EMPTY_PASSPHRASE', '페어링 코드 생성에 마스터 암호가 필요합니다.');
  }
  const owner = String(config.owner || '').trim();
  const repo = String(config.repo || '').trim();
  const branch = String(config.branch || 'main').trim() || 'main';
  const path = String(config.path || 'vault.enc.json').trim().replace(/^\/+/, '') || 'vault.enc.json';
  const token = String(config.token || '').trim();
  if (!owner || !repo || !token) {
    throw new VaultCryptoError(
      'INVALID_PAIRING_CODE',
      '저장소 소유자(owner), 저장소 이름(repo), GitHub 토큰이 모두 필요합니다.',
    );
  }

  const c = getCryptoApi();
  const normalized: PairingPayload = {
    owner,
    repo,
    branch,
    path,
    token,
    syncGeminiKey: Boolean(config.syncGeminiKey),
  };

  const salt = c.getRandomValues(new Uint8Array(SALT_BYTE_LENGTH));
  const iv = c.getRandomValues(new Uint8Array(IV_BYTE_LENGTH));
  const aesKey = await deriveAesGcmKey(passphrase, salt, iterations, ['encrypt']);
  const plainBytes = textEncoder.encode(JSON.stringify(normalized));
  const cipherBuffer = await c.subtle.encrypt(
    {name: 'AES-GCM', iv: toArrayBuffer(iv)},
    aesKey,
    toArrayBuffer(plainBytes),
  );
  const cipherBytes = new Uint8Array(cipherBuffer);

  // Compact binary envelope: [v:1][iter:4 BE][salt:16][iv:12][ct:N]
  const headerLen = 1 + 4 + SALT_BYTE_LENGTH + IV_BYTE_LENGTH;
  const packed = new Uint8Array(headerLen + cipherBytes.byteLength);
  const view = new DataView(packed.buffer);
  packed[0] = VAULT_ENVELOPE_VERSION;
  view.setUint32(1, iterations, false);
  packed.set(salt, 5);
  packed.set(iv, 5 + SALT_BYTE_LENGTH);
  packed.set(cipherBytes, headerLen);

  return `${PAIRING_CODE_PREFIX}${uint8ToBase64Url(packed)}`;
}

/**
 * Decodes a `CAOS-SYNC-V1:...` pairing code (also extracts it cleanly from a `.caos-pair` file).
 */
export async function decodePairingCode(
  rawCodeOrFileText: string,
  passphrase: string,
): Promise<PairingPayload> {
  if (!passphrase || passphrase.trim().length === 0) {
    throw new VaultCryptoError('EMPTY_PASSPHRASE', '페어링 코드를 복호화할 마스터 암호를 입력해 주세요.');
  }
  const trimmed = String(rawCodeOrFileText || '').trim();
  const match = trimmed.match(/CAOS-SYNC-V1:([A-Za-z0-9_-]+)/);
  if (!match) {
    throw new VaultCryptoError(
      'INVALID_PAIRING_CODE',
      '올바른 페어링 코드(CAOS-SYNC-V1:...) 형식이 아닙니다.',
    );
  }

  const packed = base64UrlToUint8(match[1]);
  const headerLen = 1 + 4 + SALT_BYTE_LENGTH + IV_BYTE_LENGTH;
  if (packed.byteLength < headerLen + MIN_GCM_CIPHERTEXT_BYTES) {
    throw new VaultCryptoError('INVALID_PAIRING_CODE', '페어링 코드 데이터가 잘렸거나 손상되었습니다.');
  }

  const version = packed[0];
  const view = new DataView(packed.buffer, packed.byteOffset, packed.byteLength);
  const iterations = view.getUint32(1, false);
  if (
    version !== VAULT_ENVELOPE_VERSION ||
    iterations < VAULT_MIN_ITERATIONS ||
    iterations > VAULT_MAX_ITERATIONS
  ) {
    throw new VaultCryptoError('INVALID_PAIRING_CODE', '지원하지 않는 페어링 코드 버전입니다.');
  }

  const salt = packed.slice(5, 5 + SALT_BYTE_LENGTH);
  const iv = packed.slice(5 + SALT_BYTE_LENGTH, headerLen);
  const ct = packed.slice(headerLen);

  const c = getCryptoApi();
  const aesKey = await deriveAesGcmKey(passphrase, salt, iterations, ['decrypt']);

  let plainBuffer: ArrayBuffer;
  try {
    plainBuffer = await c.subtle.decrypt(
      {name: 'AES-GCM', iv: toArrayBuffer(iv)},
      aesKey,
      toArrayBuffer(ct),
    );
  } catch (err) {
    throw new VaultCryptoError(
      'WRONG_PASSPHRASE',
      '마스터 암호가 일치하지 않아 페어링 코드를 복호화할 수 없습니다.',
      err,
    );
  }

  let parsed: Partial<PairingPayload>;
  try {
    parsed = JSON.parse(textDecoder.decode(new Uint8Array(plainBuffer))) as Partial<PairingPayload>;
  } catch (err) {
    throw new VaultCryptoError('INVALID_PAIRING_CODE', '페어링 코드 내부 데이터가 손상되었습니다.', err);
  }

  const owner = String(parsed?.owner || '').trim();
  const repo = String(parsed?.repo || '').trim();
  const token = String(parsed?.token || '').trim();
  if (!owner || !repo || !token) {
    throw new VaultCryptoError('INVALID_PAIRING_CODE', '페어링 코드에 필수 저장소/토큰 정보가 없습니다.');
  }

  return {
    owner,
    repo,
    branch: String(parsed.branch || 'main').trim() || 'main',
    path: String(parsed.path || 'vault.enc.json').trim().replace(/^\/+/, '') || 'vault.enc.json',
    token,
    syncGeminiKey: Boolean(parsed.syncGeminiKey),
  };
}
