package com.pcgamingcontroller

import android.content.Context
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod

/**
 * Penyimpanan key-value ringan berbasis SharedPreferences untuk menyimpan
 * layout kustom kontroler secara permanen di perangkat Android.
 */
class LayoutStorageModule(reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {

  override fun getName(): String = "LayoutStorage"

  private fun prefs() =
      reactApplicationContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)

  @ReactMethod
  fun getItem(key: String, promise: Promise) {
    try {
      promise.resolve(prefs().getString(key, null))
    } catch (e: Exception) {
      promise.reject("LAYOUT_STORAGE_READ_ERROR", e)
    }
  }

  @ReactMethod
  fun setItem(key: String, value: String, promise: Promise) {
    try {
      prefs().edit().putString(key, value).apply()
      promise.resolve(null)
    } catch (e: Exception) {
      promise.reject("LAYOUT_STORAGE_WRITE_ERROR", e)
    }
  }

  @ReactMethod
  fun removeItem(key: String, promise: Promise) {
    try {
      prefs().edit().remove(key).apply()
      promise.resolve(null)
    } catch (e: Exception) {
      promise.reject("LAYOUT_STORAGE_REMOVE_ERROR", e)
    }
  }

  companion object {
    private const val PREFS_NAME = "pc_gaming_controller_layouts"
  }
}
