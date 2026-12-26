import { InfoStackSecurity } from '../native/modules';

export async function generateId(prefix: string): Promise<string> {
  try {
    const hex = await InfoStackSecurity.randomBytesHex(12);
    return `${prefix}_${hex}`;
  } catch {
    const rand = Math.random().toString(36).slice(2, 14);
    return `${prefix}_${Date.now().toString(36)}_${rand}`;
  }
}
