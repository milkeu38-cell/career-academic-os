import {describe, expect, it, vi} from 'vitest';
import {
  base64ToUint8,
  base64ToUtf8,
  decodePairingCode as webDecodePairingCode,
  encodePairingCode as webEncodePairingCode,
  uint8ToBase64,
} from '../utils/vaultCrypto';
import {
  ENV_VAULT_ALG,
  ENV_VAULT_ENVELOPE_TYPE,
  ENV_VAULT_ENVELOPE_VERSION,
  ENV_VAULT_KDF,
  ENV_VAULT_PBKDF2_ITERATIONS,
  EnvVaultError,
  REPO_ROOT,
  decodePairingCode as cliDecodePairingCode,
  decryptEnvEnvelope,
  encodePairingCode as cliEncodePairingCode,
  encryptEnvEnvelope,
  pullBotEnv,
  pushBotEnv,
  readVaultCache,
  resolveVaultConfig,
  verifyPrivateVaultRepo,
  writeVaultCache,
} from '../../scripts/env-vault.mjs';

interface MinimalFs {
  mkdtempSync(prefix: string): string;
  mkdirSync(target: string, options?: {recursive?: boolean}): void;
  writeFileSync(target: string, data: string, encoding: string): void;
  readFileSync(target: string, encoding: string): string;
  rmSync(target: string, options?: {recursive?: boolean; force?: boolean}): void;
}

interface MinimalOs {
  tmpdir(): string;
}

interface MinimalPath {
  join(...paths: string[]): string;
  dirname(p: string): string;
}

async function loadNodeBuiltins(): Promise<{fs: MinimalFs; os: MinimalOs; path: MinimalPath}> {
  const load = <T>(spec: string): Promise<T> => import(/* @vite-ignore */ spec) as Promise<T>;
  const [fsMod, osMod, pathMod] = await Promise.all([
    load<{default: MinimalFs}>('node:fs'),
    load<{default: MinimalOs}>('node:os'),
    load<{default: MinimalPath}>('node:path'),
  ]);
  return {fs: fsMod.default, os: osMod.default, path: pathMod.default};
}

function makeJsonResponse(status: number, body: unknown, headers?: Record<string, string>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json',
      ...(headers || {}),
    },
  });
}

const SAMPLE_BOT_ENV = [
  '# Career & Academic OS Local Bot Secrets (Synthetic Test Fixtures)',
  'SARAMIN_ACCESS_KEY=mock_saramin_key_abc123',
  'DISCORD_WEBHOOK_URL=https://discord.com/api/webhooks/000000000/synthetic-mock-token',
  'GEMINI_API_KEY=AIzaSy-SYNTHETIC-TEST-KEY-987654',
  '',
].join('\n');

describe('v10.2 Node E2EE bot/.env Vault CLI (scripts/env-vault.mjs)', () => {
  it('100% interoperates with web app vaultCrypto.ts CAOS-SYNC-V1 pairing codes in both directions', async () => {
    const pairingPayload = {
      owner: 'sejong-vault-owner',
      repo: 'career-academic-os-vault',
      branch: 'main',
      path: 'vault.enc.json',
      token: 'github_pat_synthetic_interop_token_001',
      syncGeminiKey: true,
    };
    const passphrase = 'CrossPlatform!Master#2027_한글';

    // Web App (Web Crypto API) -> Node CLI (node:crypto)
    const webCode = await webEncodePairingCode(pairingPayload, passphrase);
    const decodedByCli = await cliDecodePairingCode(webCode, passphrase);
    expect(decodedByCli).toEqual(pairingPayload);

    // Multi-line .caos-pair file extraction by Node CLI
    const pairFileText = `# Career & Academic OS Pairing File\n# Created by Web App\n${webCode}\n`;
    const decodedFromFile = await cliDecodePairingCode(pairFileText, passphrase);
    expect(decodedFromFile).toEqual(pairingPayload);

    // Reverse: Node CLI -> Web App
    const cliCode = await cliEncodePairingCode(pairingPayload, passphrase);
    const decodedByWeb = await webDecodePairingCode(cliCode, passphrase);
    expect(decodedByWeb).toEqual(pairingPayload);

    // Wrong passphrase rejection
    await expect(cliDecodePairingCode(webCode, 'WrongPassphrase!')).rejects.toSatisfy(
      (err: unknown) => err instanceof EnvVaultError && err.code === 'WRONG_PASSPHRASE',
    );

    // Malformed pairing code rejection
    await expect(cliDecodePairingCode('NOT-A-PAIRING-CODE', passphrase)).rejects.toSatisfy(
      (err: unknown) => err instanceof EnvVaultError && err.code === 'INVALID_PAIRING_CODE',
    );
  });

  it('encrypts and decrypts bot/.env round-trip with AES-256-GCM, blocks wrong passphrases, and leaks zero secrets in metadata', async () => {
    const passphrase = 'BotEnvVault!Pass#2027';
    const envelope = await encryptEnvEnvelope(SAMPLE_BOT_ENV, passphrase, {
      deviceLabel: 'Windows CLI',
    });

    expect(envelope.v).toBe(ENV_VAULT_ENVELOPE_VERSION);
    expect(envelope.type).toBe(ENV_VAULT_ENVELOPE_TYPE);
    expect(envelope.alg).toBe(ENV_VAULT_ALG);
    expect(envelope.kdf).toBe(ENV_VAULT_KDF);
    expect(envelope.iter).toBe(ENV_VAULT_PBKDF2_ITERATIONS);
    expect(envelope.meta.keyCount).toBe(3);
    expect(envelope.meta.checksum).toMatch(/^[0-9a-f]{64}$/);

    // Plaintext keys and secret values must never appear anywhere in serialized envelope
    const serialized = JSON.stringify(envelope);
    expect(serialized).not.toContain('SARAMIN_ACCESS_KEY');
    expect(serialized).not.toContain('mock_saramin_key_abc123');
    expect(serialized).not.toContain('DISCORD_WEBHOOK_URL');
    expect(serialized).not.toContain('synthetic-mock-token');
    expect(serialized).not.toContain('AIzaSy-SYNTHETIC-TEST-KEY-987654');

    // Exact UTF-8 round-trip
    const {content, meta} = await decryptEnvEnvelope(envelope, passphrase);
    expect(content).toBe(SAMPLE_BOT_ENV);
    expect(meta.checksum).toBe(envelope.meta.checksum);
    expect(meta.keyCount).toBe(3);

    // Wrong passphrase fails with WRONG_PASSPHRASE
    await expect(decryptEnvEnvelope(envelope, 'TotallyWrongPass#999')).rejects.toSatisfy(
      (err: unknown) => err instanceof EnvVaultError && err.code === 'WRONG_PASSPHRASE',
    );

    // Tampered ciphertext fails authentication
    const ctBytes = base64ToUint8(envelope.ct);
    ctBytes[0] ^= 0xff;
    await expect(
      decryptEnvEnvelope({...envelope, ct: uint8ToBase64(ctBytes)}, passphrase),
    ).rejects.toSatisfy(
      (err: unknown) => err instanceof EnvVaultError && err.code === 'WRONG_PASSPHRASE',
    );

    // Tampered outer checksum fails with CHECKSUM_MISMATCH
    const tamperedChecksum =
      (envelope.meta.checksum.startsWith('0') ? '1' : '0') + envelope.meta.checksum.slice(1);
    await expect(
      decryptEnvEnvelope(
        {...envelope, meta: {...envelope.meta, checksum: tamperedChecksum}},
        passphrase,
      ),
    ).rejects.toSatisfy(
      (err: unknown) => err instanceof EnvVaultError && err.code === 'CHECKSUM_MISMATCH',
    );
  });

  it('HARD-BLOCKS Public repositories (private !== true) on verify, push, and pull', async () => {
    const {fs, os, path} = await loadNodeBuiltins();
    const publicConfig = {
      owner: 'student-user',
      repo: 'career-academic-os',
      branch: 'main',
      envPath: 'bot-env.enc.json',
      token: 'github_pat_synthetic_public_check',
    };

    const mockFetchPublic = vi.fn(async () =>
      makeJsonResponse(200, {
        full_name: 'student-user/career-academic-os',
        default_branch: 'main',
        private: false,
        permissions: {push: true},
      }),
    );

    await expect(verifyPrivateVaultRepo(publicConfig, mockFetchPublic)).rejects.toSatisfy(
      (err: unknown) => err instanceof EnvVaultError && err.code === 'PUBLIC_REPO_FORBIDDEN',
    );

    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'caos-env-public-block-'));
    try {
      const envFilePath = path.join(tmpDir, '.env');
      fs.writeFileSync(envFilePath, SAMPLE_BOT_ENV, 'utf8');

      const mockFetchPush = vi.fn(async () =>
        makeJsonResponse(200, {
          full_name: 'student-user/career-academic-os',
          default_branch: 'main',
          private: false,
          permissions: {push: true},
        }),
      );
      await expect(
        pushBotEnv({
          config: publicConfig,
          passphrase: 'VaultPass#2027',
          envFilePath,
          fetchFn: mockFetchPush,
        }),
      ).rejects.toSatisfy(
        (err: unknown) => err instanceof EnvVaultError && err.code === 'PUBLIC_REPO_FORBIDDEN',
      );
      // Must abort right after GET /repos and NEVER call PUT /contents
      expect(mockFetchPush).toHaveBeenCalledTimes(1);

      const mockFetchPull = vi.fn(async () =>
        makeJsonResponse(200, {
          full_name: 'student-user/career-academic-os',
          default_branch: 'main',
          // missing private boolean must also be rejected
        }),
      );
      await expect(
        pullBotEnv({
          config: publicConfig,
          passphrase: 'VaultPass#2027',
          envFilePath,
          fetchFn: mockFetchPull,
        }),
      ).rejects.toSatisfy(
        (err: unknown) => err instanceof EnvVaultError && err.code === 'PUBLIC_REPO_FORBIDDEN',
      );
      expect(mockFetchPull).toHaveBeenCalledTimes(1);
    } finally {
      fs.rmSync(tmpDir, {recursive: true, force: true});
    }
  });

  it('pushes with SHA CAS, pulls gracefully on 404, and creates .env.bak before overwriting existing bot/.env', async () => {
    const {fs, os, path} = await loadNodeBuiltins();
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'caos-env-roundtrip-'));
    try {
      const envPathA = path.join(tmpDir, 'pc-a', '.env');
      const envPathB = path.join(tmpDir, 'pc-b', '.env');
      fs.mkdirSync(path.dirname(envPathA), {recursive: true});
      fs.mkdirSync(path.dirname(envPathB), {recursive: true});
      fs.writeFileSync(envPathA, SAMPLE_BOT_ENV, 'utf8');
      fs.writeFileSync(envPathB, 'OLD_KEY=old_local_value\n', 'utf8');

      const config = {
        owner: 'student-user',
        repo: 'career-academic-os-vault',
        branch: 'main',
        envPath: 'bot-env.enc.json',
        token: 'github_pat_synthetic_private_ok',
      };
      const passphrase = 'RoundTrip!Vault#2027';

      const mockState: {
        remoteStoredBase64: string | null;
        remoteSha: string;
        lastPutBody: Record<string, unknown> | null;
      } = {
        remoteStoredBase64: null,
        remoteSha: '',
        lastPutBody: null,
      };

      const mockFetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        const method = (init?.method || 'GET').toUpperCase();

        if (
          url === 'https://api.github.com/repos/student-user/career-academic-os-vault' &&
          method === 'GET'
        ) {
          return makeJsonResponse(200, {
            full_name: 'student-user/career-academic-os-vault',
            default_branch: 'main',
            private: true,
            permissions: {push: true},
          });
        }

        if (url.includes('/contents/bot-env.enc.json') && method === 'GET') {
          if (!mockState.remoteStoredBase64) {
            return makeJsonResponse(404, {message: 'Not Found'});
          }
          return makeJsonResponse(200, {
            sha: mockState.remoteSha,
            encoding: 'base64',
            content: mockState.remoteStoredBase64,
          });
        }

        if (url.includes('/contents/bot-env.enc.json') && method === 'PUT') {
          const parsedBody = JSON.parse(String(init?.body || '{}')) as Record<string, unknown>;
          mockState.lastPutBody = parsedBody;
          mockState.remoteStoredBase64 = String(parsedBody.content || '');
          mockState.remoteSha = mockState.remoteSha ? 'sha_revision_002' : 'sha_revision_001';
          return makeJsonResponse(200, {content: {sha: mockState.remoteSha}});
        }

        return makeJsonResponse(500, {message: `Unexpected request: ${method} ${url}`});
      });

      // 1. Pull before first push returns remote-empty without throwing
      const emptyPull = await pullBotEnv({
        config,
        passphrase,
        envFilePath: envPathB,
        fetchFn: mockFetch,
      });
      expect(emptyPull.status).toBe('remote-empty');

      // 2. First push creates bot-env.enc.json without sha
      const push1 = await pushBotEnv({
        config,
        passphrase,
        envFilePath: envPathA,
        fetchFn: mockFetch,
      });
      expect(push1.status).toBe('pushed');
      expect(push1.sha).toBe('sha_revision_001');
      expect(push1.keyCount).toBe(3);
      expect(mockState.lastPutBody?.sha).toBeUndefined();

      // Uploaded ciphertext must not contain plaintext keys
      const uploadedJson = base64ToUtf8(String(mockState.remoteStoredBase64));
      expect(uploadedJson).not.toContain('mock_saramin_key_abc123');
      expect(uploadedJson).not.toContain('AIzaSy-SYNTHETIC-TEST-KEY-987654');

      // 3. Second push sends existing sha (CAS)
      const push2 = await pushBotEnv({
        config,
        passphrase,
        envFilePath: envPathA,
        fetchFn: mockFetch,
      });
      expect(push2.sha).toBe('sha_revision_002');
      expect(mockState.lastPutBody?.sha).toBe('sha_revision_001');

      // 4. Pull on PC-B backs up existing .env to .env.bak and restores exact decrypted content
      const pulled = await pullBotEnv({
        config,
        passphrase,
        envFilePath: envPathB,
        fetchFn: mockFetch,
      });
      expect(pulled.status).toBe('pulled');
      if (pulled.status === 'pulled') {
        expect(pulled.backedUp).toBe(true);
        expect(pulled.backupPath).toBe(path.join(path.dirname(envPathB), '.env.bak'));
        expect(fs.readFileSync(pulled.backupPath!, 'utf8')).toBe('OLD_KEY=old_local_value\n');
      }
      expect(fs.readFileSync(envPathB, 'utf8')).toBe(SAMPLE_BOT_ENV);
    } finally {
      fs.rmSync(tmpDir, {recursive: true, force: true});
    }
  });

  it('refuses to write CLI cache inside the repository and never persists plaintext passphrases', async () => {
    const {fs, os, path} = await loadNodeBuiltins();
    const insideRepoPath = path.join(REPO_ROOT, '.caos-env-vault.json');
    expect(() => writeVaultCache({owner: 'a'}, insideRepoPath)).toThrowError(EnvVaultError);
    try {
      writeVaultCache({owner: 'a'}, insideRepoPath);
    } catch (err) {
      expect(err instanceof EnvVaultError && err.code === 'INVALID_CACHE_PATH').toBe(true);
    }

    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'caos-env-cache-'));
    try {
      const outsideCachePath = path.join(tmpDir, '.caos-env-vault.json');
      const passphrase = 'CacheSecret!Pass#2027';
      const pairingCode = await webEncodePairingCode(
        {
          owner: 'student-user',
          repo: 'career-academic-os-vault',
          branch: 'main',
          path: 'vault.enc.json',
          token: 'github_pat_synthetic_cache_token',
          syncGeminiKey: false,
        },
        passphrase,
      );

      writeVaultCache(
        {
          version: 1,
          mode: 'pairing',
          pairingCode,
          passphrase: 'MUST_BE_STRIPPED',
          masterPassphrase: 'MUST_BE_STRIPPED_TOO',
          envPath: 'bot-env.enc.json',
        },
        outsideCachePath,
      );

      const rawDisk = fs.readFileSync(outsideCachePath, 'utf8');
      expect(rawDisk).not.toContain('MUST_BE_STRIPPED');
      expect(rawDisk).not.toContain('github_pat_synthetic_cache_token');

      const cache = readVaultCache(outsideCachePath);
      const resolved = await resolveVaultConfig(cache, passphrase);
      expect(resolved).toEqual({
        owner: 'student-user',
        repo: 'career-academic-os-vault',
        branch: 'main',
        envPath: 'bot-env.enc.json',
        token: 'github_pat_synthetic_cache_token',
      });
    } finally {
      fs.rmSync(tmpDir, {recursive: true, force: true});
    }
  });
});
