import {
  BiometricAuthResult,
  BiometricAvailability,
  InfoStackBiometric,
} from '../../native/modules';

export async function checkBiometricAvailability(): Promise<BiometricAvailability> {
  try {
    return await InfoStackBiometric.isAvailable();
  } catch {
    return { available: false, status: 'ERROR' };
  }
}

export async function promptBiometricAuth(
  title = 'Unlock Info Stack',
  subtitle = 'Verify your identity to access your vault',
  cancelText = 'Use PIN',
): Promise<BiometricAuthResult> {
  try {
    return await InfoStackBiometric.authenticate(title, subtitle, cancelText);
  } catch {
    return {
      success: false,
      cancelled: false,
      error: 'Biometric authentication is currently unavailable',
    };
  }
}
