import { Linking } from 'react-native';
import { normalizeUrl } from './format';

export async function openUrlSafely(raw: string): Promise<boolean> {
  const url = normalizeUrl(raw);
  if (!url) {
    return false;
  }
  try {
    await Linking.openURL(url);
    return true;
  } catch {
    return false;
  }
}

export async function openEmailSafely(email: string): Promise<boolean> {
  const trimmed = email.trim();
  if (!trimmed) {
    return false;
  }
  try {
    await Linking.openURL(`mailto:${encodeURIComponent(trimmed)}`);
    return true;
  } catch {
    return false;
  }
}

export async function openDialerSafely(phone: string): Promise<boolean> {
  const cleaned = phone.replace(/[^\d+*#]/g, '');
  if (!cleaned) {
    return false;
  }
  try {
    await Linking.openURL(`tel:${cleaned}`);
    return true;
  } catch {
    return false;
  }
}
