import { BackupPayload, EncryptedBackupEnvelope, SecurityMeta } from '../types';

export const PBKDF2_ITERATIONS = 150000;
const SALT_BYTES = 16;
const IV_BYTES = 12;

export function isWebCryptoAvailable(): boolean {
  return typeof globalThis.crypto !== 'undefined' && Boolean(globalThis.crypto.subtle);
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
}

function constantTimeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

async function importPbkdf2BaseKey(secret: string): Promise<CryptoKey> {
  const enc = new TextEncoder();
  return crypto.subtle.importKey('raw', enc.encode(secret), 'PBKDF2', false, [
    'deriveBits',
    'deriveKey',
  ]);
}

async function deriveVerifierBytes(
  pin: string,
  salt: Uint8Array,
  iterations: number
): Promise<Uint8Array> {
  const baseKey = await importPbkdf2BaseKey(pin);
  const bits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: toArrayBuffer(salt),
      iterations,
      hash: 'SHA-256',
    },
    baseKey,
    256
  );
  return new Uint8Array(bits);
}

async function deriveWrappingKey(
  secret: string,
  salt: Uint8Array,
  iterations: number,
  usages: KeyUsage[]
): Promise<CryptoKey> {
  const baseKey = await importPbkdf2BaseKey(secret);
  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: toArrayBuffer(salt),
      iterations,
      hash: 'SHA-256',
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    usages
  );
}

export async function generateDek(): Promise<CryptoKey> {
  return crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, [
    'encrypt',
    'decrypt',
  ]);
}

async function wrapDek(
  dek: CryptoKey,
  pin: string,
  dekSalt: Uint8Array,
  iterations: number
): Promise<{ wrappedDek: string; wrappedDekIv: string }> {
  const rawDek = new Uint8Array(await crypto.subtle.exportKey('raw', dek));
  const kek = await deriveWrappingKey(pin, dekSalt, iterations, ['encrypt']);
  const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES));
  const cipher = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: toArrayBuffer(iv) },
    kek,
    toArrayBuffer(rawDek)
  );
  // Zero exported raw key bytes
  rawDek.fill(0);
  return {
    wrappedDek: bytesToBase64(new Uint8Array(cipher)),
    wrappedDekIv: bytesToBase64(iv),
  };
}

async function unwrapDek(
  meta: SecurityMeta,
  pin: string
): Promise<CryptoKey> {
  const dekSalt = base64ToBytes(meta.dekSalt);
  const iv = base64ToBytes(meta.wrappedDekIv);
  const wrapped = base64ToBytes(meta.wrappedDek);
  const kek = await deriveWrappingKey(pin, dekSalt, meta.iterations, ['decrypt']);
  const rawDekBuf = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: toArrayBuffer(iv) },
    kek,
    toArrayBuffer(wrapped)
  );
  const rawDekBytes = new Uint8Array(rawDekBuf);
  const dek = await crypto.subtle.importKey(
    'raw',
    toArrayBuffer(rawDekBytes),
    { name: 'AES-GCM', length: 256 },
    true,
    ['encrypt', 'decrypt']
  );
  rawDekBytes.fill(0);
  return dek;
}

export async function createPinSecurity(
  pin: string
): Promise<{ meta: SecurityMeta; dek: CryptoKey }> {
  if (!/^\d{4}$|^\d{6}$/.test(pin)) {
    throw new Error('PIN must be 4 or 6 digits.');
  }
  const verifierSalt = crypto.getRandomValues(new Uint8Array(SALT_BYTES));
  const dekSalt = crypto.getRandomValues(new Uint8Array(SALT_BYTES));
  const verifierBytes = await deriveVerifierBytes(pin, verifierSalt, PBKDF2_ITERATIONS);
  const dek = await generateDek();
  const { wrappedDek, wrappedDekIv } = await wrapDek(dek, pin, dekSalt, PBKDF2_ITERATIONS);

  const meta: SecurityMeta = {
    pinLength: pin.length as 4 | 6,
    verifierSalt: bytesToBase64(verifierSalt),
    verifierHash: bytesToBase64(verifierBytes),
    dekSalt: bytesToBase64(dekSalt),
    wrappedDek,
    wrappedDekIv,
    iterations: PBKDF2_ITERATIONS,
    failedAttempts: 0,
    lockoutUntil: null,
    onboarded: true,
    updatedAt: new Date().toISOString(),
  };

  return { meta, dek };
}

export async function attachPasswordToSecurity(
  existingMeta: SecurityMeta,
  dek: CryptoKey,
  password: string
): Promise<SecurityMeta> {
  if (password.length < 8) {
    throw new Error('Password must be at least 8 characters.');
  }
  const pwVerifierSalt = crypto.getRandomValues(new Uint8Array(SALT_BYTES));
  const pwDekSalt = crypto.getRandomValues(new Uint8Array(SALT_BYTES));
  const pwVerifierBytes = await deriveVerifierBytes(password, pwVerifierSalt, PBKDF2_ITERATIONS);
  const { wrappedDek: pwWrappedDek, wrappedDekIv: pwWrappedDekIv } = await wrapDek(
    dek,
    password,
    pwDekSalt,
    PBKDF2_ITERATIONS
  );

  return {
    ...existingMeta,
    hasPassword: true,
    pwVerifierSalt: bytesToBase64(pwVerifierSalt),
    pwVerifierHash: bytesToBase64(pwVerifierBytes),
    pwDekSalt: bytesToBase64(pwDekSalt),
    pwWrappedDek,
    pwWrappedDekIv,
    pwIterations: PBKDF2_ITERATIONS,
    pwFailedAttempts: 0,
    pwLockoutUntil: null,
    signedOut: false,
    profileCreated: true,
    updatedAt: new Date().toISOString(),
  };
}

export async function createAccountSecurity(
  password: string,
  pin: string
): Promise<{ meta: SecurityMeta; dek: CryptoKey }> {
  if (password.length < 8) {
    throw new Error('Password must be at least 8 characters.');
  }
  const { meta: pinMeta, dek } = await createPinSecurity(pin);
  const fullMeta = await attachPasswordToSecurity(pinMeta, dek, password);
  return { meta: fullMeta, dek };
}

async function unwrapDekWithPassword(
  meta: SecurityMeta,
  password: string
): Promise<CryptoKey> {
  if (!meta.pwDekSalt || !meta.pwWrappedDekIv || !meta.pwWrappedDek) {
    throw new Error('Password key envelope is missing.');
  }
  const iterations = meta.pwIterations ?? meta.iterations ?? PBKDF2_ITERATIONS;
  const dekSalt = base64ToBytes(meta.pwDekSalt);
  const iv = base64ToBytes(meta.pwWrappedDekIv);
  const wrapped = base64ToBytes(meta.pwWrappedDek);
  const kek = await deriveWrappingKey(password, dekSalt, iterations, ['decrypt']);
  const rawDekBuf = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: toArrayBuffer(iv) },
    kek,
    toArrayBuffer(wrapped)
  );
  const rawDekBytes = new Uint8Array(rawDekBuf);
  const dek = await crypto.subtle.importKey(
    'raw',
    toArrayBuffer(rawDekBytes),
    { name: 'AES-GCM', length: 256 },
    true,
    ['encrypt', 'decrypt']
  );
  rawDekBytes.fill(0);
  return dek;
}

export async function verifyPasswordAndUnlock(
  meta: SecurityMeta,
  password: string
): Promise<CryptoKey | null> {
  if (!meta.hasPassword || !meta.pwVerifierSalt || !meta.pwVerifierHash) {
    return null;
  }
  const iterations = meta.pwIterations ?? meta.iterations ?? PBKDF2_ITERATIONS;
  const salt = base64ToBytes(meta.pwVerifierSalt);
  const expected = base64ToBytes(meta.pwVerifierHash);
  const actual = await deriveVerifierBytes(password, salt, iterations);

  if (!constantTimeEqual(actual, expected)) {
    return null;
  }

  try {
    return await unwrapDekWithPassword(meta, password);
  } catch {
    return null;
  }
}

export async function rotatePassword(
  existingMeta: SecurityMeta,
  dek: CryptoKey,
  newPassword: string
): Promise<SecurityMeta> {
  return attachPasswordToSecurity(existingMeta, dek, newPassword);
}

export async function verifyPinAndUnlock(
  meta: SecurityMeta,
  pin: string
): Promise<CryptoKey | null> {
  const salt = base64ToBytes(meta.verifierSalt);
  const expected = base64ToBytes(meta.verifierHash);
  const actual = await deriveVerifierBytes(pin, salt, meta.iterations);

  if (!constantTimeEqual(actual, expected)) {
    return null;
  }

  try {
    return await unwrapDek(meta, pin);
  } catch {
    return null;
  }
}

export async function rotatePin(
  existingMeta: SecurityMeta,
  dek: CryptoKey,
  newPin: string
): Promise<SecurityMeta> {
  if (!/^\d{4}$|^\d{6}$/.test(newPin)) {
    throw new Error('New PIN must be 4 or 6 digits.');
  }
  const verifierSalt = crypto.getRandomValues(new Uint8Array(SALT_BYTES));
  const dekSalt = crypto.getRandomValues(new Uint8Array(SALT_BYTES));
  const verifierBytes = await deriveVerifierBytes(newPin, verifierSalt, PBKDF2_ITERATIONS);
  const { wrappedDek, wrappedDekIv } = await wrapDek(dek, newPin, dekSalt, PBKDF2_ITERATIONS);

  return {
    ...existingMeta,
    pinLength: newPin.length as 4 | 6,
    verifierSalt: bytesToBase64(verifierSalt),
    verifierHash: bytesToBase64(verifierBytes),
    dekSalt: bytesToBase64(dekSalt),
    wrappedDek,
    wrappedDekIv,
    iterations: PBKDF2_ITERATIONS,
    failedAttempts: 0,
    lockoutUntil: null,
    updatedAt: new Date().toISOString(),
  };
}

export function getLockoutDurationMs(failedAttempts: number): number {
  if (failedAttempts < 5) return 0;
  if (failedAttempts === 5) return 30_000;
  if (failedAttempts === 6) return 60_000;
  if (failedAttempts === 7) return 120_000;
  return 300_000;
}

export interface EncryptedBlobRecord {
  id: string;
  iv: string;
  ciphertext: string;
  updatedAt: string;
}

export async function encryptJsonRecord<T>(
  id: string,
  payload: T,
  dek: CryptoKey
): Promise<EncryptedBlobRecord> {
  const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES));
  const enc = new TextEncoder();
  const plaintext = enc.encode(JSON.stringify(payload));
  const cipherBuf = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: toArrayBuffer(iv) },
    dek,
    plaintext
  );
  return {
    id,
    iv: bytesToBase64(iv),
    ciphertext: bytesToBase64(new Uint8Array(cipherBuf)),
    updatedAt: new Date().toISOString(),
  };
}

export async function decryptJsonRecord<T>(
  record: EncryptedBlobRecord,
  dek: CryptoKey
): Promise<T> {
  const iv = base64ToBytes(record.iv);
  const cipher = base64ToBytes(record.ciphertext);
  const plainBuf = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: toArrayBuffer(iv) },
    dek,
    toArrayBuffer(cipher)
  );
  const dec = new TextDecoder();
  return JSON.parse(dec.decode(plainBuf)) as T;
}

export async function encryptBackupPayload(
  payload: BackupPayload,
  passphrase: string
): Promise<EncryptedBackupEnvelope> {
  if (passphrase.length < 6) {
    throw new Error('Passphrase must be at least 6 characters.');
  }
  const salt = crypto.getRandomValues(new Uint8Array(SALT_BYTES));
  const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES));
  const key = await deriveWrappingKey(passphrase, salt, PBKDF2_ITERATIONS, ['encrypt']);
  const enc = new TextEncoder();
  const cipherBuf = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: toArrayBuffer(iv) },
    key,
    enc.encode(JSON.stringify(payload))
  );
  return {
    schemaVersion: 1,
    app: 'Expensio',
    encrypted: true,
    algorithm: 'AES-GCM-256',
    kdf: 'PBKDF2-SHA256',
    iterations: PBKDF2_ITERATIONS,
    salt: bytesToBase64(salt),
    iv: bytesToBase64(iv),
    ciphertext: bytesToBase64(new Uint8Array(cipherBuf)),
  };
}

export async function decryptBackupEnvelope(
  envelope: EncryptedBackupEnvelope,
  passphrase: string
): Promise<unknown> {
  const salt = base64ToBytes(envelope.salt);
  const iv = base64ToBytes(envelope.iv);
  const cipher = base64ToBytes(envelope.ciphertext);
  const key = await deriveWrappingKey(passphrase, salt, envelope.iterations, ['decrypt']);
  const plainBuf = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: toArrayBuffer(iv) },
    key,
    toArrayBuffer(cipher)
  );
  const dec = new TextDecoder();
  return JSON.parse(dec.decode(plainBuf));
}
