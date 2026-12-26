package rql.infostack.com.modules

import android.content.Context
import android.database.Cursor
import android.database.sqlite.SQLiteDatabase
import android.database.sqlite.SQLiteOpenHelper
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.ReadableArray
import com.facebook.react.bridge.ReadableType
import com.facebook.react.bridge.WritableArray
import com.facebook.react.bridge.WritableMap
import java.util.concurrent.Executors

private class InfoStackSQLiteHelper(context: Context) :
  SQLiteOpenHelper(context, DB_NAME, null, DB_VERSION) {

  companion object {
    const val DB_NAME = "infostack.db"
    const val DB_VERSION = 1
  }

  override fun onConfigure(db: SQLiteDatabase) {
    super.onConfigure(db)
    db.setForeignKeyConstraintsEnabled(true)
    db.enableWriteAheadLogging()
  }

  override fun onCreate(db: SQLiteDatabase) {
    db.execSQL(
      """
      CREATE TABLE IF NOT EXISTS categories (
        id TEXT PRIMARY KEY NOT NULL,
        name TEXT NOT NULL,
        description TEXT,
        icon TEXT NOT NULL DEFAULT 'folder',
        color TEXT NOT NULL DEFAULT '#5267E8',
        is_favorite INTEGER NOT NULL DEFAULT 0,
        display_order INTEGER NOT NULL DEFAULT 0,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      )
      """.trimIndent()
    )

    db.execSQL(
      """
      CREATE TABLE IF NOT EXISTS items (
        id TEXT PRIMARY KEY NOT NULL,
        category_id TEXT NOT NULL,
        name TEXT NOT NULL,
        description TEXT,
        icon TEXT NOT NULL DEFAULT 'file-text',
        is_favorite INTEGER NOT NULL DEFAULT 0,
        display_order INTEGER NOT NULL DEFAULT 0,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL,
        FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE CASCADE
      )
      """.trimIndent()
    )

    db.execSQL(
      """
      CREATE TABLE IF NOT EXISTS fields (
        id TEXT PRIMARY KEY NOT NULL,
        item_id TEXT NOT NULL,
        label TEXT NOT NULL,
        value TEXT NOT NULL,
        field_type TEXT NOT NULL DEFAULT 'text',
        is_sensitive INTEGER NOT NULL DEFAULT 0,
        display_order INTEGER NOT NULL DEFAULT 0,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL,
        FOREIGN KEY (item_id) REFERENCES items(id) ON DELETE CASCADE
      )
      """.trimIndent()
    )

    db.execSQL(
      """
      CREATE TABLE IF NOT EXISTS settings (
        id TEXT PRIMARY KEY NOT NULL,
        key TEXT UNIQUE NOT NULL,
        value TEXT NOT NULL
      )
      """.trimIndent()
    )

    db.execSQL(
      """
      CREATE TABLE IF NOT EXISTS schema_migrations (
        version INTEGER PRIMARY KEY NOT NULL,
        applied_at INTEGER NOT NULL
      )
      """.trimIndent()
    )

    db.execSQL("CREATE INDEX IF NOT EXISTS idx_categories_order ON categories(display_order)")
    db.execSQL("CREATE INDEX IF NOT EXISTS idx_categories_favorite ON categories(is_favorite)")
    db.execSQL("CREATE INDEX IF NOT EXISTS idx_items_category ON items(category_id)")
    db.execSQL("CREATE INDEX IF NOT EXISTS idx_items_favorite ON items(is_favorite)")
    db.execSQL("CREATE INDEX IF NOT EXISTS idx_items_order ON items(display_order)")
    db.execSQL("CREATE INDEX IF NOT EXISTS idx_fields_item ON fields(item_id)")
    db.execSQL("CREATE INDEX IF NOT EXISTS idx_fields_order ON fields(display_order)")
    db.execSQL("CREATE INDEX IF NOT EXISTS idx_fields_sensitive ON fields(is_sensitive)")
    db.execSQL("CREATE INDEX IF NOT EXISTS idx_settings_key ON settings(key)")

    db.execSQL(
      "INSERT OR IGNORE INTO schema_migrations (version, applied_at) VALUES (?, ?)",
      arrayOf(1, System.currentTimeMillis())
    )
  }

  override fun onUpgrade(db: SQLiteDatabase, oldVersion: Int, newVersion: Int) {
    // Future schema migrations apply sequentially here by version number.
    if (oldVersion < 1) {
      onCreate(db)
    }
  }
}

class InfoStackDatabaseModule(reactContext: ReactApplicationContext) :
  ReactContextBaseJavaModule(reactContext) {

  private val dbHelper = InfoStackSQLiteHelper(reactContext.applicationContext)
  private val executor = Executors.newSingleThreadExecutor()

  override fun getName(): String = "InfoStackDatabase"

  override fun invalidate() {
    executor.execute {
      try {
        dbHelper.close()
      } catch (_: Exception) {
      }
    }
    executor.shutdown()
    super.invalidate()
  }

  @ReactMethod
  fun execute(sql: String, params: ReadableArray?, promise: Promise) {
    executor.execute {
      try {
        val db = dbHelper.writableDatabase
        val bindArgs = toBindArgs(params)
        val statement = db.compileStatement(sql)
        try {
          bindStatement(statement, bindArgs)
          val normalized = sql.trimStart().uppercase()
          if (normalized.startsWith("INSERT")) {
            val insertId = statement.executeInsert()
            val result = Arguments.createMap().apply {
              putDouble("insertId", insertId.toDouble())
              putInt("rowsAffected", if (insertId >= 0) 1 else 0)
            }
            promise.resolve(result)
          } else if (normalized.startsWith("UPDATE") || normalized.startsWith("DELETE")) {
            val rows = statement.executeUpdateDelete()
            val result = Arguments.createMap().apply {
              putDouble("insertId", -1.0)
              putInt("rowsAffected", rows)
            }
            promise.resolve(result)
          } else {
            statement.execute()
            val result = Arguments.createMap().apply {
              putDouble("insertId", -1.0)
              putInt("rowsAffected", 0)
            }
            promise.resolve(result)
          }
        } finally {
          statement.close()
        }
      } catch (e: Exception) {
        promise.reject("DB_EXECUTE_ERROR", e.message, e)
      }
    }
  }

  @ReactMethod
  fun query(sql: String, params: ReadableArray?, promise: Promise) {
    executor.execute {
      try {
        val db = dbHelper.readableDatabase
        val args = toStringArgs(params)
        val cursor = db.rawQuery(sql, args)
        val rows = Arguments.createArray()
        cursor.use {
          val columnCount = it.columnCount
          val columnNames = it.columnNames
          while (it.moveToNext()) {
            rows.pushMap(cursorRowToMap(it, columnCount, columnNames))
          }
        }
        promise.resolve(rows)
      } catch (e: Exception) {
        promise.reject("DB_QUERY_ERROR", e.message, e)
      }
    }
  }

  @ReactMethod
  fun runTransaction(statements: ReadableArray, promise: Promise) {
    executor.execute {
      val db = dbHelper.writableDatabase
      db.beginTransaction()
      try {
        for (i in 0 until statements.size()) {
          val entry = statements.getMap(i) ?: continue
          val sql = entry.getString("sql") ?: continue
          val params = if (entry.hasKey("params") && !entry.isNull("params")) {
            entry.getArray("params")
          } else {
            null
          }
          val bindArgs = toBindArgs(params)
          val stmt = db.compileStatement(sql)
          try {
            bindStatement(stmt, bindArgs)
            stmt.execute()
          } finally {
            stmt.close()
          }
        }
        db.setTransactionSuccessful()
        promise.resolve(true)
      } catch (e: Exception) {
        promise.reject("DB_TRANSACTION_ERROR", e.message, e)
      } finally {
        db.endTransaction()
      }
    }
  }

  private fun toBindArgs(params: ReadableArray?): Array<Any?> {
    if (params == null) return emptyArray()
    return Array(params.size()) { idx ->
      when (params.getType(idx)) {
        ReadableType.Null -> null
        ReadableType.Boolean -> if (params.getBoolean(idx)) 1L else 0L
        ReadableType.Number -> {
          val d = params.getDouble(idx)
          if (d == d.toLong().toDouble()) d.toLong() else d
        }
        ReadableType.String -> params.getString(idx)
        else -> params.getDynamic(idx).toString()
      }
    }
  }

  private fun toStringArgs(params: ReadableArray?): Array<String?> {
    if (params == null) return emptyArray()
    return Array(params.size()) { idx ->
      when (params.getType(idx)) {
        ReadableType.Null -> null
        ReadableType.Boolean -> if (params.getBoolean(idx)) "1" else "0"
        ReadableType.Number -> {
          val d = params.getDouble(idx)
          if (d == d.toLong().toDouble()) d.toLong().toString() else d.toString()
        }
        ReadableType.String -> params.getString(idx)
        else -> params.getDynamic(idx).toString()
      }
    }
  }

  private fun bindStatement(stmt: android.database.sqlite.SQLiteStatement, args: Array<Any?>) {
    for (i in args.indices) {
      val index = i + 1
      when (val value = args[i]) {
        null -> stmt.bindNull(index)
        is Long -> stmt.bindLong(index, value)
        is Int -> stmt.bindLong(index, value.toLong())
        is Double -> stmt.bindDouble(index, value)
        is Float -> stmt.bindDouble(index, value.toDouble())
        is String -> stmt.bindString(index, value)
        is ByteArray -> stmt.bindBlob(index, value)
        else -> stmt.bindString(index, value.toString())
      }
    }
  }

  private fun cursorRowToMap(
    cursor: Cursor,
    columnCount: Int,
    columnNames: Array<String>
  ): WritableMap {
    val map = Arguments.createMap()
    for (i in 0 until columnCount) {
      val name = columnNames[i]
      when (cursor.getType(i)) {
        Cursor.FIELD_TYPE_NULL -> map.putNull(name)
        Cursor.FIELD_TYPE_INTEGER -> map.putDouble(name, cursor.getLong(i).toDouble())
        Cursor.FIELD_TYPE_FLOAT -> map.putDouble(name, cursor.getDouble(i))
        Cursor.FIELD_TYPE_STRING -> map.putString(name, cursor.getString(i))
        Cursor.FIELD_TYPE_BLOB -> map.putNull(name)
      }
    }
    return map
  }
}
