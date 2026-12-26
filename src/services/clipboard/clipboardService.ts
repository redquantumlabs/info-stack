import { InfoStackSystem } from '../../native/modules';

export async function copyValueToClipboard(
  text: string,
  sensitive: boolean,
  clearAfterSeconds: number,
): Promise<boolean> {
  try {
    return await InfoStackSystem.copyToClipboard(
      text,
      sensitive,
      sensitive ? clearAfterSeconds : 0,
    );
  } catch {
    return false;
  }
}

export async function clearClipboardNow(): Promise<void> {
  try {
    await InfoStackSystem.clearClipboard();
  } catch {
    // Ignore clipboard clear errors on restricted OS states
  }
}
