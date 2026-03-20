
// A simple client-side encryption service using the Web Crypto API.

const SALT_LENGTH = 16;
const IV_LENGTH = 12;
const KEY_DERIVATION_ITERATIONS = 100000;

// TextEncoder and TextDecoder are globally available in modern browsers.
const encoder = new TextEncoder();
const decoder = new TextDecoder();

/**
 * Derives a cryptographic key from a password and salt using PBKDF2.
 * @param password The user-provided password.
 * @param salt A random salt.
 * @returns A CryptoKey suitable for AES-GCM.
 */
async function deriveKey(password: string, salt: Uint8Array): Promise<CryptoKey> {
  const passwordBuffer = encoder.encode(password);
  const baseKey = await window.crypto.subtle.importKey(
    'raw',
    passwordBuffer,
    { name: 'PBKDF2' },
    false,
    ['deriveKey']
  );
  
  return window.crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: salt,
      iterations: KEY_DERIVATION_ITERATIONS,
      hash: 'SHA-256',
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    true,
    ['encrypt', 'decrypt']
  );
}

/**
 * Encrypts a JSON object using a password.
 * @param data The JSON object to encrypt.
 * @param password The password to use for encryption.
 * @returns A base64-encoded string representing the encrypted data.
 */
export async function encryptData(data: object, password: string): Promise<string> {
  const salt = window.crypto.getRandomValues(new Uint8Array(SALT_LENGTH));
  const iv = window.crypto.getRandomValues(new Uint8Array(IV_LENGTH));
  
  const key = await deriveKey(password, salt);
  
  const dataString = JSON.stringify(data);
  const dataBuffer = encoder.encode(dataString);

  const encryptedBuffer = await window.crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: iv },
    key,
    dataBuffer
  );

  // Combine salt, iv, and encrypted data into one buffer
  const combinedBuffer = new Uint8Array(salt.length + iv.length + encryptedBuffer.byteLength);
  combinedBuffer.set(salt, 0);
  combinedBuffer.set(iv, salt.length);
  combinedBuffer.set(new Uint8Array(encryptedBuffer), salt.length + iv.length);

  // Convert to base64 to make it easily transportable
  return btoa(String.fromCharCode(...combinedBuffer));
}

/**
 * Decrypts a base64-encoded string into a JSON object using a password.
 * @param encryptedBase64 The base64-encoded encrypted data.
 * @param password The password to use for decryption.
 * @returns The decrypted JSON object.
 */
export async function decryptData<T>(encryptedBase64: string, password: string): Promise<T> {
  const combinedBuffer = Uint8Array.from(atob(encryptedBase64), c => c.charCodeAt(0));
  
  const salt = combinedBuffer.slice(0, SALT_LENGTH);
  const iv = combinedBuffer.slice(SALT_LENGTH, SALT_LENGTH + IV_LENGTH);
  const encryptedData = combinedBuffer.slice(SALT_LENGTH + IV_LENGTH);

  const key = await deriveKey(password, salt);
  
  try {
    const decryptedBuffer = await window.crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: iv },
      key,
      encryptedData
    );

    const decryptedString = decoder.decode(decryptedBuffer);
    return JSON.parse(decryptedString) as T;
  } catch (error) {
    // This often fails if the password is wrong
    console.error("Decryption failed:", error);
    throw new Error("Decryption failed. Please check your password.");
  }
}
