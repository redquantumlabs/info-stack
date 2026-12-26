package rql.infostack.com.modules

import android.app.Activity
import android.content.ClipData
import android.content.ClipDescription
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.os.PersistableBundle
import android.provider.OpenableColumns
import androidx.core.view.WindowInsetsControllerCompat
import com.facebook.react.bridge.ActivityEventListener
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.BaseActivityEventListener
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import java.io.BufferedReader
import java.io.InputStreamReader
import java.io.OutputStreamWriter

class InfoStackSystemModule(reactContext: ReactApplicationContext) :
  ReactContextBaseJavaModule(reactContext) {

  companion object {
    private const val REQ_SAVE_DOC = 41001
    private const val REQ_OPEN_DOC = 41002
    private const val MAX_BACKUP_BYTES = 20 * 1024 * 1024
  }

  private var pendingSavePromise: Promise? = null
  private var pendingSaveContent: String? = null
  private var pendingOpenPromise: Promise? = null
  private val mainHandler = Handler(Looper.getMainLooper())
  private var pendingClearRunnable: Runnable? = null
  private var lastCopiedSensitiveText: String? = null

  private val activityEventListener: ActivityEventListener = object : BaseActivityEventListener() {
    override fun onActivityResult(
      activity: Activity,
      requestCode: Int,
      resultCode: Int,
      data: Intent?
    ) {
      when (requestCode) {
        REQ_SAVE_DOC -> handleSaveResult(resultCode, data)
        REQ_OPEN_DOC -> handleOpenResult(resultCode, data)
      }
    }
  }

  init {
    reactContext.addActivityEventListener(activityEventListener)
  }

  override fun getName(): String = "InfoStackSystem"

  override fun invalidate() {
    pendingClearRunnable?.let { mainHandler.removeCallbacks(it) }
    reactApplicationContext.removeActivityEventListener(activityEventListener)
    super.invalidate()
  }

  @ReactMethod
  fun copyToClipboard(text: String, sensitive: Boolean, clearAfterSeconds: Int, promise: Promise) {
    try {
      val clipboard =
        reactApplicationContext.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
      val clip = ClipData.newPlainText(if (sensitive) "Info Stack Secret" else "Info Stack", text)
      if (sensitive && Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
        clip.description.extras = PersistableBundle().apply {
          putBoolean(ClipDescription.EXTRA_IS_SENSITIVE, true)
        }
      }
      clipboard.setPrimaryClip(clip)

      // Cancel any previous auto-clear schedule
      pendingClearRunnable?.let { mainHandler.removeCallbacks(it) }
      lastCopiedSensitiveText = if (sensitive) text else null

      if (sensitive && clearAfterSeconds > 0) {
        val targetText = text
        val runnable = Runnable {
          try {
            val currentClip = clipboard.primaryClip
            val currentText =
              if (currentClip != null && currentClip.itemCount > 0) {
                currentClip.getItemAt(0).coerceToText(reactApplicationContext)?.toString()
              } else {
                null
              }
            if (currentText == targetText) {
              clearPrimaryClipInternal(clipboard)
            }
          } catch (_: Exception) {
          }
        }
        pendingClearRunnable = runnable
        mainHandler.postDelayed(runnable, clearAfterSeconds * 1000L)
      }

      promise.resolve(true)
    } catch (e: Exception) {
      promise.reject("CLIPBOARD_ERROR", e.message, e)
    }
  }

  @ReactMethod
  fun clearClipboard(promise: Promise) {
    try {
      pendingClearRunnable?.let { mainHandler.removeCallbacks(it) }
      lastCopiedSensitiveText = null
      val clipboard =
        reactApplicationContext.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
      clearPrimaryClipInternal(clipboard)
      promise.resolve(true)
    } catch (e: Exception) {
      promise.reject("CLIPBOARD_CLEAR_ERROR", e.message, e)
    }
  }

  private fun clearPrimaryClipInternal(clipboard: ClipboardManager) {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
      clipboard.clearPrimaryClip()
    } else {
      clipboard.setPrimaryClip(ClipData.newPlainText("", ""))
    }
  }

  @ReactMethod
  fun saveDocument(suggestedFileName: String, content: String, mimeType: String, promise: Promise) {
    val activity = reactApplicationContext.currentActivity
    if (activity == null) {
      promise.reject("NO_ACTIVITY", "Unable to open document saver right now")
      return
    }
    if (pendingSavePromise != null) {
      promise.reject("BUSY", "Another save dialog is already open")
      return
    }
    pendingSavePromise = promise
    pendingSaveContent = content
    try {
      val intent = Intent(Intent.ACTION_CREATE_DOCUMENT).apply {
        addCategory(Intent.CATEGORY_OPENABLE)
        type = mimeType
        putExtra(Intent.EXTRA_TITLE, suggestedFileName)
      }
      activity.startActivityForResult(intent, REQ_SAVE_DOC)
    } catch (e: Exception) {
      pendingSavePromise = null
      pendingSaveContent = null
      promise.reject("SAVE_DIALOG_ERROR", e.message, e)
    }
  }

  private fun handleSaveResult(resultCode: Int, data: Intent?) {
    val promise = pendingSavePromise ?: return
    val content = pendingSaveContent ?: ""
    pendingSavePromise = null
    pendingSaveContent = null

    if (resultCode != Activity.RESULT_OK || data?.data == null) {
      promise.resolve(
        Arguments.createMap().apply {
          putBoolean("saved", false)
          putBoolean("cancelled", true)
        }
      )
      return
    }

    val uri: Uri = data.data!!
    try {
      reactApplicationContext.contentResolver.openOutputStream(uri, "wt")?.use { out ->
        OutputStreamWriter(out, Charsets.UTF_8).use { writer ->
          writer.write(content)
          writer.flush()
        }
      } ?: throw IllegalStateException("Could not open selected file for writing")

      val name = queryDisplayName(uri) ?: "backup.json"
      promise.resolve(
        Arguments.createMap().apply {
          putBoolean("saved", true)
          putBoolean("cancelled", false)
          putString("name", name)
          putString("uri", uri.toString())
        }
      )
    } catch (e: Exception) {
      promise.reject("SAVE_WRITE_ERROR", e.message ?: "Failed to save backup file", e)
    }
  }

  @ReactMethod
  fun openDocument(promise: Promise) {
    val activity = reactApplicationContext.currentActivity
    if (activity == null) {
      promise.reject("NO_ACTIVITY", "Unable to open document picker right now")
      return
    }
    if (pendingOpenPromise != null) {
      promise.reject("BUSY", "Another file picker is already open")
      return
    }
    pendingOpenPromise = promise
    try {
      val intent = Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
        addCategory(Intent.CATEGORY_OPENABLE)
        type = "*/*"
        putExtra(Intent.EXTRA_MIME_TYPES, arrayOf("application/json", "text/plain", "*/*"))
      }
      activity.startActivityForResult(intent, REQ_OPEN_DOC)
    } catch (e: Exception) {
      pendingOpenPromise = null
      promise.reject("OPEN_DIALOG_ERROR", e.message, e)
    }
  }

  private fun handleOpenResult(resultCode: Int, data: Intent?) {
    val promise = pendingOpenPromise ?: return
    pendingOpenPromise = null

    if (resultCode != Activity.RESULT_OK || data?.data == null) {
      promise.resolve(
        Arguments.createMap().apply {
          putBoolean("opened", false)
          putBoolean("cancelled", true)
        }
      )
      return
    }

    val uri: Uri = data.data!!
    try {
      val sb = StringBuilder()
      var totalChars = 0
      reactApplicationContext.contentResolver.openInputStream(uri)?.use { input ->
        BufferedReader(InputStreamReader(input, Charsets.UTF_8)).use { reader ->
          val buffer = CharArray(8192)
          while (true) {
            val read = reader.read(buffer)
            if (read <= 0) break
            totalChars += read
            if (totalChars > MAX_BACKUP_BYTES) {
              throw IllegalStateException("Selected file exceeds 20 MB limit")
            }
            sb.append(buffer, 0, read)
          }
        }
      } ?: throw IllegalStateException("Could not open selected file")

      val name = queryDisplayName(uri) ?: "backup.json"
      promise.resolve(
        Arguments.createMap().apply {
          putBoolean("opened", true)
          putBoolean("cancelled", false)
          putString("name", name)
          putString("content", sb.toString())
        }
      )
    } catch (e: Exception) {
      promise.reject("OPEN_READ_ERROR", e.message ?: "Failed to read selected file", e)
    }
  }

  private fun queryDisplayName(uri: Uri): String? {
    return try {
      reactApplicationContext.contentResolver.query(
        uri,
        arrayOf(OpenableColumns.DISPLAY_NAME),
        null,
        null,
        null
      )?.use { cursor ->
        if (cursor.moveToFirst()) {
          val idx = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME)
          if (idx >= 0) cursor.getString(idx) else null
        } else {
          null
        }
      }
    } catch (_: Exception) {
      null
    }
  }

  @ReactMethod
  fun shareText(title: String, text: String, promise: Promise) {
    try {
      val intent = Intent(Intent.ACTION_SEND).apply {
        type = "text/plain"
        putExtra(Intent.EXTRA_SUBJECT, title)
        putExtra(Intent.EXTRA_TEXT, text)
      }
      val chooser = Intent.createChooser(intent, title).apply {
        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      }
      reactApplicationContext.startActivity(chooser)
      promise.resolve(true)
    } catch (e: Exception) {
      promise.reject("SHARE_ERROR", e.message, e)
    }
  }

  @ReactMethod
  fun setSystemBarAppearance(isDark: Boolean, promise: Promise) {
    val activity = reactApplicationContext.currentActivity
    if (activity == null) {
      promise.resolve(false)
      return
    }
    activity.runOnUiThread {
      try {
        val window = activity.window
        val controller = WindowInsetsControllerCompat(window, window.decorView)
        controller.isAppearanceLightStatusBars = !isDark
        controller.isAppearanceLightNavigationBars = !isDark
        promise.resolve(true)
      } catch (_: Exception) {
        promise.resolve(false)
      }
    }
  }

  @ReactMethod
  fun getAppInfo(promise: Promise) {
    try {
      val ctx = reactApplicationContext
      val pm = ctx.packageManager
      val pkgName = ctx.packageName
      val pkgInfo = pm.getPackageInfo(pkgName, 0)
      val versionCode = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
        pkgInfo.longVersionCode.toDouble()
      } else {
        @Suppress("DEPRECATION")
        pkgInfo.versionCode.toDouble()
      }
      val appName = ctx.applicationInfo.loadLabel(pm).toString()
      promise.resolve(
        Arguments.createMap().apply {
          putString("appName", appName)
          putString("packageName", pkgName)
          putString("versionName", pkgInfo.versionName ?: "1.0.0")
          putDouble("versionCode", versionCode)
          putInt("sdkInt", Build.VERSION.SDK_INT)
        }
      )
    } catch (e: Exception) {
      promise.reject("APP_INFO_ERROR", e.message, e)
    }
  }
}
