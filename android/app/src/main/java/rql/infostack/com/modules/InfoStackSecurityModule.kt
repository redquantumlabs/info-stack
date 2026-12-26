package rql.infostack.com.modules

import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import android.view.WindowManager
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import org.json.JSONObject
import java.security.KeyStore
import java.security.MessageDigest
import java.security.SecureRandom
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.SecretKeyFactory
import javax.crypto.spec.GCMParameterSpec
import javax.crypto.spec.PBEKeySpec
import javax.crypto.spec.SecretKeySpec

class InfoStackSecurityModule(reactContext: ReactApplicationContext) :
  ReactContextBaseJavaModule(reactContext) {

  companion object {
    private const val ANDROID_KEYSTORE = "AndroidKeyStore"
    private const val KEY_ALIAS = "infostack_master_key_v1"
    private const val AES_GCM = "AES/GCM/NoPadding"
    private const val GCM_TAG_BITS = 128
    private const val GCM_IV_BYTES = 12
    private const val PBKDF2_ALGO = "PBKDF2WithHmacSHA256"
    private const val PBKDF2_ITERATIONS = 120_000
    private const val KEY_BITS = 256
    private const val SALT_BYTES = 16
    private const val ENC_PREFIX = "v1:"
  }

  private val secureRandom = SecureRandom()

  override fun getName(): String = "InfoStackSecurity"

  private fun getOrCreateKeystoreKey(): SecretKey {
    val keyStore = KeyStore.getInstance(ANDROID_KEYSTORE).apply { load(null) }
    val existing = keyStore.getKey(KEY_ALIAS, null)
    if (existing is SecretKey) {
      return existing
    }

    val keyGenerator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, ANDROID_KEYSTORE)
    val spec = KeyGenParameterSpec.Builder(
      KEY_ALIAS,
      KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT
    )
      .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
      .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
      .setKeySize(KEY_BITS)
      .setRandomizedEncryptionRequired(true)
      .build()
    keyGenerator.init(spec)
    return keyGenerator.generateKey()
  }

  @ReactMethod
  fun encrypt(plaintext: String, promise: Promise) {
    try {
      val key = getOrCreateKeystoreKey()
      val cipher = Cipher.getInstance(AES_GCM)
      cipher.init(Cipher.ENCRYPT_MODE, key)
      val iv = cipher.iv
      val ciphertext = cipher.doFinal(plaintext.toByteArray(Charsets.UTF_8))
      val ivB64 = Base64.encodeToString(iv, Base64.NO_WRAP)
      val ctB64 = Base64.encodeToString(ciphertext, Base64.NO_WRAP)
      promise.resolve("$ENC_PREFIX$ivB64:$ctB64")
    } catch (e: Exception) {
      promise.reject("ENCRYPT_ERROR", "Failed to encrypt value using Android Keystore", e)
    }
  }

  @ReactMethod
  fun decrypt(payload: String, promise: Promise) {
    try {
      if (!payload.startsWith(ENC_PREFIX)) {
        promise.reject("DECRYPT_INVALID", "Unsupported encrypted payload format")
        return
      }
      val parts = payload.removePrefix(ENC_PREFIX).split(":")
      if (parts.size != 2) {
        promise.reject("DECRYPT_INVALID", "Malformed encrypted payload")
        return
      }
      val iv = Base64.decode(parts[0], Base64.NO_WRAP)
      val ciphertext = Base64.decode(parts[1], Base64.NO_WRAP)
      val key = getOrCreateKeystoreKey()
      val cipher = Cipher.getInstance(AES_GCM)
      val spec = GCMParameterSpec(GCM_TAG_BITS, iv)
      cipher.init(Cipher.DECRYPT_MODE, key, spec)
      val plainBytes = cipher.doFinal(ciphertext)
      promise.resolve(String(plainBytes, Charsets.UTF_8))
    } catch (e: Exception) {
      promise.reject("DECRYPT_ERROR", "Failed to decrypt value using Android Keystore", e)
    }
  }

  @ReactMethod
  fun hashPin(pin: String, promise: Promise) {
    try {
      val salt = ByteArray(SALT_BYTES)
      secureRandom.nextBytes(salt)
      val hash = deriveKey(pin, salt, PBKDF2_ITERATIONS)
      val saltB64 = Base64.encodeToString(salt, Base64.NO_WRAP)
      val hashB64 = Base64.encodeToString(hash, Base64.NO_WRAP)
      promise.resolve("pbkdf2:$PBKDF2_ITERATIONS:$saltB64:$hashB64")
    } catch (e: Exception) {
      promise.reject("PIN_HASH_ERROR", "Failed to hash PIN", e)
    }
  }

  @ReactMethod
  fun verifyPin(pin: String, storedHash: String, promise: Promise) {
    try {
      val parts = storedHash.split(":")
      if (parts.size != 4 || parts[0] != "pbkdf2") {
        promise.resolve(false)
        return
      }
      val iterations = parts[1].toInt()
      val salt = Base64.decode(parts[2], Base64.NO_WRAP)
      val expected = Base64.decode(parts[3], Base64.NO_WRAP)
      val actual = deriveKey(pin, salt, iterations)
      promise.resolve(MessageDigest.isEqual(expected, actual))
    } catch (e: Exception) {
      promise.resolve(false)
    }
  }

  @ReactMethod
  fun encryptWithPassword(plaintext: String, password: String, promise: Promise) {
    try {
      if (password.length < 4) {
        promise.reject("WEAK_PASSWORD", "Backup password must be at least 4 characters")
        return
      }
      val salt = ByteArray(SALT_BYTES)
      val iv = ByteArray(GCM_IV_BYTES)
      secureRandom.nextBytes(salt)
      secureRandom.nextBytes(iv)

      val keyBytes = deriveKey(password, salt, PBKDF2_ITERATIONS)
      val key = SecretKeySpec(keyBytes, "AES")
      val cipher = Cipher.getInstance(AES_GCM)
      cipher.init(Cipher.ENCRYPT_MODE, key, GCMParameterSpec(GCM_TAG_BITS, iv))
      val ciphertext = cipher.doFinal(plaintext.toByteArray(Charsets.UTF_8))

      val envelope = JSONObject().apply {
        put("format", "infostack-encrypted-backup")
        put("version", 1)
        put("kdf", PBKDF2_ALGO)
        put("iterations", PBKDF2_ITERATIONS)
        put("salt", Base64.encodeToString(salt, Base64.NO_WRAP))
        put("iv", Base64.encodeToString(iv, Base64.NO_WRAP))
        put("ciphertext", Base64.encodeToString(ciphertext, Base64.NO_WRAP))
      }
      promise.resolve(envelope.toString())
    } catch (e: Exception) {
      promise.reject("BACKUP_ENCRYPT_ERROR", "Failed to encrypt backup", e)
    }
  }

  @ReactMethod
  fun decryptWithPassword(envelopeJson: String, password: String, promise: Promise) {
    try {
      val envelope = JSONObject(envelopeJson)
      if (envelope.optString("format") != "infostack-encrypted-backup") {
        promise.reject("INVALID_BACKUP", "Not an Info Stack encrypted backup")
        return
      }
      val iterations = envelope.getInt("iterations")
      val salt = Base64.decode(envelope.getString("salt"), Base64.NO_WRAP)
      val iv = Base64.decode(envelope.getString("iv"), Base64.NO_WRAP)
      val ciphertext = Base64.decode(envelope.getString("ciphertext"), Base64.NO_WRAP)

      val keyBytes = deriveKey(password, salt, iterations)
      val key = SecretKeySpec(keyBytes, "AES")
      val cipher = Cipher.getInstance(AES_GCM)
      cipher.init(Cipher.DECRYPT_MODE, key, GCMParameterSpec(GCM_TAG_BITS, iv))
      val plainBytes = cipher.doFinal(ciphertext)
      promise.resolve(String(plainBytes, Charsets.UTF_8))
    } catch (e: Exception) {
      promise.reject("BACKUP_DECRYPT_ERROR", "Wrong backup password or corrupted file", e)
    }
  }

  @ReactMethod
  fun randomBytesHex(byteLength: Int, promise: Promise) {
    try {
      val len = byteLength.coerceIn(4, 64)
      val bytes = ByteArray(len)
      secureRandom.nextBytes(bytes)
      val sb = StringBuilder(len * 2)
      for (b in bytes) {
        sb.append(String.format("%02x", b))
      }
      promise.resolve(sb.toString())
    } catch (e: Exception) {
      promise.reject("RANDOM_ERROR", e.message, e)
    }
  }

  @ReactMethod
  fun setFlagSecure(enabled: Boolean, promise: Promise) {
    val activity = reactApplicationContext.currentActivity
    if (activity == null) {
      promise.resolve(false)
      return
    }
    activity.runOnUiThread {
      try {
        if (enabled) {
          activity.window.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
        } else {
          activity.window.clearFlags(WindowManager.LayoutParams.FLAG_SECURE)
        }
        promise.resolve(true)
      } catch (e: Exception) {
        promise.resolve(false)
      }
    }
  }

  private fun deriveKey(secret: String, salt: ByteArray, iterations: Int): ByteArray {
    val spec = PBEKeySpec(secret.toCharArray(), salt, iterations, KEY_BITS)
    val factory = SecretKeyFactory.getInstance(PBKDF2_ALGO)
    return factory.generateSecret(spec).encoded
  }
}
