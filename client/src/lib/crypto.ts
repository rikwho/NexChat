// End-to-End Encryption using ECDH key exchange + AES-GCM encryption

// ── Key Generation ────────────────────────────────────────────────────────────
export const generateKeyPair = async (): Promise<{
  keyPair: CryptoKeyPair;
  publicKeyBase64: string;
}> => {
  const keyPair = await crypto.subtle.generateKey(
    { name: 'ECDH', namedCurve: 'P-256' },
    true,
    ['deriveKey']
  );

  const exported = await crypto.subtle.exportKey('spki', keyPair.publicKey);
  const publicKeyBase64 = btoa(String.fromCharCode(...new Uint8Array(exported)));

  return { keyPair, publicKeyBase64 };
};

// ── Derive shared secret ──────────────────────────────────────────────────────
export const deriveSharedKey = async (
  privateKey: CryptoKey,
  publicKeyBase64: string
): Promise<CryptoKey> => {
  const binaryStr = atob(publicKeyBase64);
  const bytes = new Uint8Array(binaryStr.length);
  for (let i = 0; i < binaryStr.length; i++) bytes[i] = binaryStr.charCodeAt(i);

  const publicKey = await crypto.subtle.importKey(
    'spki',
    bytes,
    { name: 'ECDH', namedCurve: 'P-256' },
    false,
    []
  );

  return crypto.subtle.deriveKey(
    { name: 'ECDH', public: publicKey },
    privateKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
};

// ── Encrypt message ───────────────────────────────────────────────────────────
export const encryptMessage = async (
  text: string,
  sharedKey: CryptoKey
): Promise<string> => {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encoded = new TextEncoder().encode(text);

  const ciphertext = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, sharedKey, encoded);

  // Pack iv + ciphertext → base64
  const combined = new Uint8Array(iv.length + ciphertext.byteLength);
  combined.set(iv);
  combined.set(new Uint8Array(ciphertext), iv.length);

  return btoa(String.fromCharCode(...combined));
};

// ── Decrypt message ───────────────────────────────────────────────────────────
export const decryptMessage = async (
  encryptedBase64: string,
  sharedKey: CryptoKey
): Promise<string> => {
  const binaryStr = atob(encryptedBase64);
  const combined = new Uint8Array(binaryStr.length);
  for (let i = 0; i < binaryStr.length; i++) combined[i] = binaryStr.charCodeAt(i);

  const iv = combined.slice(0, 12);
  const ciphertext = combined.slice(12);

  const decrypted = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, sharedKey, ciphertext);
  return new TextDecoder().decode(decrypted);
};

// ── Persist keys in IndexedDB ─────────────────────────────────────────────────
const DB_NAME = 'nexchat-keys';
const STORE_NAME = 'keypairs';

const openDB = (): Promise<IDBDatabase> =>
  new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE_NAME);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });

export const saveKeyPair = async (userId: string, keyPair: CryptoKeyPair) => {
  const db = await openDB();
  const tx = db.transaction(STORE_NAME, 'readwrite');
  tx.objectStore(STORE_NAME).put(keyPair, userId);
};

export const loadKeyPair = async (userId: string): Promise<CryptoKeyPair | null> => {
  const db = await openDB();
  return new Promise((resolve) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const req = tx.objectStore(STORE_NAME).get(userId);
    req.onsuccess = () => resolve(req.result || null);
    req.onerror = () => resolve(null);
  });
};

