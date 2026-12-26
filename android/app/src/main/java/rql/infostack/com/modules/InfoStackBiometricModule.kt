package rql.infostack.com.modules

import androidx.biometric.BiometricManager
import androidx.biometric.BiometricPrompt
import androidx.core.content.ContextCompat
import androidx.fragment.app.FragmentActivity
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod

class InfoStackBiometricModule(reactContext: ReactApplicationContext) :
  ReactContextBaseJavaModule(reactContext) {

  override fun getName(): String = "InfoStackBiometric"

  @ReactMethod
  fun isAvailable(promise: Promise) {
    try {
      val manager = BiometricManager.from(reactApplicationContext)
      val authenticators =
        BiometricManager.Authenticators.BIOMETRIC_STRONG or
          BiometricManager.Authenticators.BIOMETRIC_WEAK
      val result = manager.canAuthenticate(authenticators)
      val available = result == BiometricManager.BIOMETRIC_SUCCESS
      val status = when (result) {
        BiometricManager.BIOMETRIC_SUCCESS -> "READY"
        BiometricManager.BIOMETRIC_ERROR_NO_HARDWARE -> "NO_HARDWARE"
        BiometricManager.BIOMETRIC_ERROR_HW_UNAVAILABLE -> "UNAVAILABLE"
        BiometricManager.BIOMETRIC_ERROR_NONE_ENROLLED -> "NONE_ENROLLED"
        BiometricManager.BIOMETRIC_ERROR_SECURITY_UPDATE_REQUIRED -> "UPDATE_REQUIRED"
        else -> "UNSUPPORTED"
      }
      val map = Arguments.createMap().apply {
        putBoolean("available", available)
        putString("status", status)
      }
      promise.resolve(map)
    } catch (e: Exception) {
      val map = Arguments.createMap().apply {
        putBoolean("available", false)
        putString("status", "ERROR")
      }
      promise.resolve(map)
    }
  }

  @ReactMethod
  fun authenticate(title: String, subtitle: String, cancelText: String, promise: Promise) {
    val activity = reactApplicationContext.currentActivity
    if (activity !is FragmentActivity) {
      promise.resolve(
        Arguments.createMap().apply {
          putBoolean("success", false)
          putBoolean("cancelled", false)
          putString("error", "Biometric prompt unavailable in current screen state")
        }
      )
      return
    }

    var settled = false
    val executor = ContextCompat.getMainExecutor(activity)

    activity.runOnUiThread {
      try {
        val callback = object : BiometricPrompt.AuthenticationCallback() {
          override fun onAuthenticationSucceeded(result: BiometricPrompt.AuthenticationResult) {
            if (settled) return
            settled = true
            promise.resolve(
              Arguments.createMap().apply {
                putBoolean("success", true)
                putBoolean("cancelled", false)
              }
            )
          }

          override fun onAuthenticationError(errorCode: Int, errString: CharSequence) {
            if (settled) return
            settled = true
            val isCancelled =
              errorCode == BiometricPrompt.ERROR_NEGATIVE_BUTTON ||
                errorCode == BiometricPrompt.ERROR_USER_CANCELED ||
                errorCode == BiometricPrompt.ERROR_CANCELED
            promise.resolve(
              Arguments.createMap().apply {
                putBoolean("success", false)
                putBoolean("cancelled", isCancelled)
                putString("error", errString.toString())
              }
            )
          }

          override fun onAuthenticationFailed() {
            // Prompt remains open for retries until error or success.
          }
        }

        val promptInfo = BiometricPrompt.PromptInfo.Builder()
          .setTitle(title)
          .setSubtitle(subtitle)
          .setNegativeButtonText(cancelText)
          .setAllowedAuthenticators(
            BiometricManager.Authenticators.BIOMETRIC_STRONG or
              BiometricManager.Authenticators.BIOMETRIC_WEAK
          )
          .build()

        BiometricPrompt(activity, executor, callback).authenticate(promptInfo)
      } catch (e: Exception) {
        if (!settled) {
          settled = true
          promise.resolve(
            Arguments.createMap().apply {
              putBoolean("success", false)
              putBoolean("cancelled", false)
              putString("error", e.message ?: "Biometric authentication failed")
            }
          )
        }
      }
    }
  }
}
