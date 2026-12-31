export const REPO_ROOT: string;
export const DEFAULT_BOT_ENV_PATH: string;
export const PAIRING_CODE_PREFIX: 'CAOS-SYNC-V1:';
export const ENV_VAULT_DEFAULT_PATH: 'bot-env.enc.json';
export const ENV_VAULT_DEFAULT_BRANCH: 'main';
export const ENV_VAULT_ENVELOPE_VERSION: 1;
export const ENV_VAULT_ENVELOPE_TYPE: 'caos-bot-env';
export const ENV_VAULT_ALG: 'AES-256-GCM';
export const ENV_VAULT_KDF: 'PBKDF2-SHA256';
export const ENV_VAULT_PBKDF2_ITERATIONS: 210000;
export const ENV_VAULT_MIN_ITERATIONS: 100000;
export const ENV_VAULT_MAX_ITERATIONS: 2000000;

export type EnvVaultErrorCode =
  | 'EMPTY_PASSPHRASE'
  | 'WRONG_PASSPHRASE'
  | 'INVALID_ENVELOPE'
  | 'CHECKSUM_MISMATCH'
  | 'INVALID_PAIRING_CODE'
  | 'INVALID_INPUT'
  | 'INVALID_CACHE_PATH'
  | 'INVALID_CONFIG'
  | 'CONFIG_NOT_FOUND'
  | 'ENV_FILE_NOT_FOUND'
  | 'PUBLIC_REPO_FORBIDDEN'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'REPO_NOT_FOUND'
  | 'CONFLICT'
  | 'RATE_LIMITED'
  | 'NETWORK_ERROR'
  | 'API_ERROR'
  | 'ABORTED'
  | 'UNKNOWN_COMMAND';

export class EnvVaultError extends Error {
  readonly code: EnvVaultErrorCode;
  readonly httpStatus?: number;
  constructor(
    code: EnvVaultErrorCode,
    message: string,
    options?: {httpStatus?: number; cause?: unknown},
  );
}

export interface DecodedPairingPayload {
  owner: string;
  repo: string;
  branch: string;
  path: string;
  token: string;
  syncGeminiKey: boolean;
}

export interface EnvVaultMeta {
  updatedAt: string;
  deviceLabel: string;
  checksum: string;
  keyCount: number;
}

export interface EncryptedEnvEnvelope {
  v: 1;
  type: 'caos-bot-env';
  alg: 'AES-256-GCM';
  kdf: 'PBKDF2-SHA256';
  iter: number;
  salt: string;
  iv: string;
  ct: string;
  meta: EnvVaultMeta;
}

export interface EnvVaultRepoConfig {
  owner: string;
  repo: string;
  branch?: string;
  envPath?: string;
  token: string;
}

export interface VerifyPrivateRepoResult {
  ok: true;
  fullName: string;
  defaultBranch: string;
  isPrivate: true;
}

export interface PushBotEnvResult {
  status: 'pushed';
  sha: string;
  path: string;
  branch: string;
  keyCount: number;
  checksum: string;
  updatedAt: string;
}

export type PullBotEnvResult =
  | {
      status: 'remote-empty';
      path: string;
      branch: string;
    }
  | {
      status: 'pulled';
      path: string;
      branch: string;
      backedUp: boolean;
      backupPath?: string;
      keyCount: number;
      checksum: string;
      updatedAt: string;
    };

export function sha256Hex(input: string | Uint8Array): string;
export function countEnvKeys(envText: string): number;
export function sanitizeVaultPath(rawPath?: string, fallback?: string): string;
export function encodePairingCode(
  config: Omit<DecodedPairingPayload, 'branch' | 'path' | 'syncGeminiKey'> &
    Partial<Pick<DecodedPairingPayload, 'branch' | 'path' | 'syncGeminiKey'>>,
  passphrase: string,
  iterations?: number,
): Promise<string>;
export function decodePairingCode(
  rawCodeOrFileText: string,
  passphrase: string,
): Promise<DecodedPairingPayload>;
export function isValidEnvEnvelope(value: unknown): value is EncryptedEnvEnvelope;
export function encryptEnvEnvelope(
  envText: string,
  passphrase: string,
  options?: {updatedAt?: string; deviceLabel?: string; iterations?: number},
): Promise<EncryptedEnvEnvelope>;
export function decryptEnvEnvelope(
  envelope: unknown,
  passphrase: string,
): Promise<{content: string; meta: EnvVaultMeta}>;
export function getDefaultCachePath(): string;
export function writeVaultCache(cacheData: Record<string, unknown>, cachePath?: string): string;
export function readVaultCache(cachePath?: string): Record<string, unknown> | null;
export function resolveVaultConfig(
  cache: Record<string, unknown> | null,
  passphrase: string,
): Promise<Required<EnvVaultRepoConfig>>;
export function verifyPrivateVaultRepo(
  config: EnvVaultRepoConfig,
  fetchFn?: typeof fetch,
  options?: {requireWrite?: boolean},
): Promise<VerifyPrivateRepoResult>;
export function pushBotEnv(options: {
  config: EnvVaultRepoConfig;
  passphrase: string;
  envFilePath?: string;
  fetchFn?: typeof fetch;
  deviceLabel?: string;
  iterations?: number;
}): Promise<PushBotEnvResult>;
export function pullBotEnv(options: {
  config: EnvVaultRepoConfig;
  passphrase: string;
  envFilePath?: string;
  fetchFn?: typeof fetch;
}): Promise<PullBotEnvResult>;
