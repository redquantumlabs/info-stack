import { InfoStackSecurity } from '../../native/modules';

const ENC_PREFIX = 'v1:';

export async function encryptFieldValue(value: string): Promise<string> {
  if (!value) {
    return '';
  }
  return InfoStackSecurity.encrypt(value);
}

export async function decryptFieldValue(storedValue: string): Promise<string> {
  if (!storedValue) {
    return '';
  }
  if (!storedValue.startsWith(ENC_PREFIX)) {
    return storedValue;
  }
  return InfoStackSecurity.decrypt(storedValue);
}

export function isEncryptedValue(value: string): boolean {
  return value.startsWith(ENC_PREFIX);
}

export async function hashPin(pin: string): Promise<string> {
  return InfoStackSecurity.hashPin(pin);
}

export async function verifyPin(
  pin: string,
  storedHash: string,
): Promise<boolean> {
  return InfoStackSecurity.verifyPin(pin, storedHash);
}

export async function encryptBackupPayload(
  plaintextJson: string,
  password: string,
): Promise<string> {
  return InfoStackSecurity.encryptWithPassword(plaintextJson, password);
}

export async function decryptBackupPayload(
  envelopeJson: string,
  password: string,
): Promise<string> {
  return InfoStackSecurity.decryptWithPassword(envelopeJson, password);
}

export async function setScreenSecurity(enabled: boolean): Promise<void> {
  try {
    await InfoStackSecurity.setFlagSecure(enabled);
  } catch {
    // Non-fatal if activity is transitioning
  }
}
