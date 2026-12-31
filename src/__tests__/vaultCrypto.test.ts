import {describe, expect, it} from 'vitest';
import {API_KEY_STORAGE, CLOUD_SYNC_CONFIG_STORAGE, STORAGE_KEYS} from '../utils/storageEngine';
import {
  PAIRING_CODE_PREFIX,
  VAULT_ALG,
  VAULT_ENVELOPE_VERSION,
  VAULT_KDF,
  VAULT_PBKDF2_ITERATIONS,
  VAULT_SCHEMA_VERSION,
  VaultCryptoError,
  base64ToUint8,
  computePayloadChecksum,
  decodePairingCode,
  decryptVaultEnvelope,
  encodePairingCode,
  encryptVaultEnvelope,
  uint8ToBase64,
  type VaultPlaintextPayload,
} from '../utils/vaultCrypto';

function createSamplePayload(overrides?: Partial<VaultPlaintextPayload>): VaultPlaintextPayload {
  return {
    app: 'SejongCareerOS',
    version: '10.0',
    exported_at: '2027-01-01T00:00:00.000Z',
    exported_origin: 'https://example.github.io',
    data: {
      [STORAGE_KEYS.profile]: JSON.stringify({
        major: 'AI융합전자공학과',
        gpa: '3.92',
        codingPref: 'low',
        mathPref: 'low',
        workStyle: 'people',
        _backupMeta: {dirtyCount: 3, lastBackupAt: '2027-01-01T00:00:00.000Z'},
      }),
      [STORAGE_KEYS.courseGrades]: JSON.stringify({
        'm-21-elec': 'A+',
        'm-22-d1': 'A0',
        'm-31-ec1': 'PLAN',
      }),
      [STORAGE_KEYS.archive]: JSON.stringify([
        {id: 1, title: 'KANC 클린룸 8대공정 실습', detail: '포토·식각 공정 수율 12% 개선 분석'},
      ]),
      [STORAGE_KEYS.starVault]: JSON.stringify([
        {
          id: 'star-1',
          company: 'ASML Korea',
          headline: '민감한 개인 자소서 핵심 제목 SECRET_TITLE_XYZ',
          essay: '개인 자소서 본문 내용 SECRET_ESSAY_BODY_999',
          star: {situation: 'S', task: 'T', action: 'A', result: 'R'},
        },
      ]),
      [STORAGE_KEYS.syllabusAnalyses]: JSON.stringify([
        {id: 'syl-1', courseName: '전자소자설계', professorName: '홍길동교수'},
      ]),
      [STORAGE_KEYS.clippedActivities]: JSON.stringify([
        {id: 'clip-1', title: 'SEMICON Korea 2027 대학생 멘토링'},
      ]),
    },
    ...overrides,
  };
}

describe('v10.1 Zero-Trust E2EE Vault Crypto Engine (vaultCrypto.ts)', () => {
  it('encrypts and decrypts payloads round-trip with AES-256-GCM + PBKDF2-SHA256 (210k) and gzip', async () => {
    const payload = createSamplePayload({
      _encryptedSecrets: {geminiApiKey: 'AIzaSy-TEST-ONLY-SECRET'},
    });
    const envelope = await encryptVaultEnvelope(payload, 'StrongMasterPass!2027', {
      deviceId: 'dev-alpha-01',
      deviceLabel: 'Windows · Chrome',
    });

    expect(envelope.v).toBe(VAULT_ENVELOPE_VERSION);
    expect(envelope.alg).toBe(VAULT_ALG);
    expect(envelope.kdf).toBe(VAULT_KDF);
    expect(envelope.iter).toBe(VAULT_PBKDF2_ITERATIONS);
    expect(['gzip', 'none']).toContain(envelope.comp);
    expect(envelope.meta.schemaVersion).toBe(VAULT_SCHEMA_VERSION);
    expect(envelope.meta.deviceId).toBe('dev-alpha-01');
    expect(envelope.meta.deviceLabel).toBe('Windows · Chrome');
    expect(envelope.meta.checksum).toMatch(/^[0-9a-f]{64}$/);
    expect(envelope.meta.summary).toEqual({
      courses: 3,
      archive: 1,
      stars: 1,
      tracker: 0,
      clipped: 1,
      syllabi: 1,
      ddays: 0,
    });

    const {payload: decrypted, meta} = await decryptVaultEnvelope(
      envelope,
      'StrongMasterPass!2027',
    );
    expect(meta.checksum).toBe(envelope.meta.checksum);
    expect(JSON.parse(decrypted.data[STORAGE_KEYS.courseGrades])).toEqual({
      'm-21-elec': 'A+',
      'm-22-d1': 'A0',
      'm-31-ec1': 'PLAN',
    });
    expect(decrypted._encryptedSecrets?.geminiApiKey).toBe('AIzaSy-TEST-ONLY-SECRET');
  });

  it('supports comp: "none" fallback cleanly and strips disallowed secret keys from data', async () => {
    const payload = createSamplePayload();
    payload.data[API_KEY_STORAGE] = 'should-never-survive-in-data';
    payload.data[CLOUD_SYNC_CONFIG_STORAGE] = '{"token":"ghp_should_be_stripped"}';

    const envelope = await encryptVaultEnvelope(payload, 'FallbackPass!99', {
      deviceId: 'dev-fallback',
      deviceLabel: 'Legacy Browser',
      disableCompression: true,
    });

    expect(envelope.comp).toBe('none');
    const {payload: decrypted} = await decryptVaultEnvelope(envelope, 'FallbackPass!99');
    expect(decrypted.data[API_KEY_STORAGE]).toBeUndefined();
    expect(decrypted.data[CLOUD_SYNC_CONFIG_STORAGE]).toBeUndefined();
  });

  it('rejects wrong passphrase with explicit VaultCryptoError(WRONG_PASSPHRASE)', async () => {
    const envelope = await encryptVaultEnvelope(createSamplePayload(), 'CorrectPass#1', {
      deviceId: 'dev-1',
      deviceLabel: 'PC',
    });

    await expect(decryptVaultEnvelope(envelope, 'WrongPass#2')).rejects.toSatisfy(
      (err: unknown) => err instanceof VaultCryptoError && err.code === 'WRONG_PASSPHRASE',
    );
  });

  it('rejects tampered ciphertext, tampered checksum, and malformed envelopes', async () => {
    const envelope = await encryptVaultEnvelope(createSamplePayload(), 'IntegrityPass#1', {
      deviceId: 'dev-1',
      deviceLabel: 'PC',
    });

    // 1. Flip a byte inside ciphertext
    const ctBytes = base64ToUint8(envelope.ct);
    ctBytes[0] ^= 0xff;
    const tamperedCt = {...envelope, ct: uint8ToBase64(ctBytes)};
    await expect(decryptVaultEnvelope(tamperedCt, 'IntegrityPass#1')).rejects.toBeInstanceOf(
      VaultCryptoError,
    );

    // 2. Tamper outer checksum while keeping ciphertext valid
    const fakeChecksum =
      (envelope.meta.checksum.startsWith('a') ? 'b' : 'a') + envelope.meta.checksum.slice(1);
    const tamperedChecksum = {
      ...envelope,
      meta: {...envelope.meta, checksum: fakeChecksum},
    };
    await expect(decryptVaultEnvelope(tamperedChecksum, 'IntegrityPass#1')).rejects.toSatisfy(
      (err: unknown) => err instanceof VaultCryptoError && err.code === 'CHECKSUM_MISMATCH',
    );

    // 3. Completely malformed envelope
    await expect(decryptVaultEnvelope({v: 99, broken: true}, 'IntegrityPass#1')).rejects.toSatisfy(
      (err: unknown) => err instanceof VaultCryptoError && err.code === 'INVALID_ENVELOPE',
    );
  });

  it('encodes and decodes 5-second pairing codes (CAOS-SYNC-V1:...) including .caos-pair file text', async () => {
    const pairingInput = {
      owner: 'sejong-student-vault',
      repo: 'career-academic-os-vault',
      branch: 'main',
      path: 'vault.enc.json',
      token: 'github_pat_mock_token_1234567890',
      syncGeminiKey: true,
    };

    const code = await encodePairingCode(pairingInput, 'PairMaster#2027');
    expect(code.startsWith(PAIRING_CODE_PREFIX)).toBe(true);
    expect(code).not.toContain('\n');
    // Plaintext token/repo must NOT appear in encrypted pairing string
    expect(code).not.toContain('github_pat_mock');
    expect(code).not.toContain('career-academic-os-vault');

    // Direct decode
    const decoded = await decodePairingCode(code, 'PairMaster#2027');
    expect(decoded).toEqual(pairingInput);

    // Extract from .caos-pair file with comments
    const fileContent = `# Career OS Pairing File\n# Keep safe\n${code}\n`;
    const decodedFromFile = await decodePairingCode(fileContent, 'PairMaster#2027');
    expect(decodedFromFile).toEqual(pairingInput);

    // Wrong passphrase
    await expect(decodePairingCode(code, 'WrongPairPass')).rejects.toSatisfy(
      (err: unknown) => err instanceof VaultCryptoError && err.code === 'WRONG_PASSPHRASE',
    );

    // Corrupted pairing string
    await expect(decodePairingCode('INVALID-CODE-123', 'PairMaster#2027')).rejects.toSatisfy(
      (err: unknown) => err instanceof VaultCryptoError && err.code === 'INVALID_PAIRING_CODE',
    );
  });

  it('guarantees zero PII/plaintext leakage in outer envelope metadata and handles large chunked Base64', async () => {
    const payload = createSamplePayload({
      _encryptedSecrets: {geminiApiKey: 'AIzaSy-DO-NOT-LEAK-IN-META'},
    });
    const envelope = await encryptVaultEnvelope(payload, 'ZeroLeakPass!2027', {
      deviceId: 'dev-privacy',
      deviceLabel: 'Windows · Edge',
    });

    const outerMetaJson = JSON.stringify(envelope.meta);
    expect(outerMetaJson).not.toContain('SECRET_TITLE_XYZ');
    expect(outerMetaJson).not.toContain('SECRET_ESSAY_BODY_999');
    expect(outerMetaJson).not.toContain('ASML Korea');
    expect(outerMetaJson).not.toContain('KANC');
    expect(outerMetaJson).not.toContain('홍길동교수');
    expect(outerMetaJson).not.toContain('AIzaSy-DO-NOT-LEAK-IN-META');
    expect(outerMetaJson).not.toContain('3.92');

    // Deterministic checksum ignores volatile exported_at / _backupMeta
    const payloadVariant = createSamplePayload({
      exported_at: '2028-05-05T12:34:56.000Z',
      exported_origin: 'http://localhost:5173',
      _encryptedSecrets: {geminiApiKey: 'AIzaSy-DO-NOT-LEAK-IN-META'},
    });
    const cs1 = await computePayloadChecksum(payload);
    const cs2 = await computePayloadChecksum(payloadVariant);
    expect(cs1).toBe(cs2);

    // Chunked Base64 safety on >150KB binary buffer (no stack overflow)
    const largeBuf = new Uint8Array(160_000);
    for (let i = 0; i < largeBuf.length; i += 1) {
      largeBuf[i] = i % 251;
    }
    const encoded = uint8ToBase64(largeBuf);
    const decoded = base64ToUint8(encoded);
    expect(decoded.byteLength).toBe(largeBuf.byteLength);
    expect(decoded[0]).toBe(largeBuf[0]);
    expect(decoded[159_999]).toBe(largeBuf[159_999]);
  });
});
