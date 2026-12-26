package rql.infostack.com.modules

import com.facebook.react.ReactPackage
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.uimanager.ViewManager

class InfoStackPackage : ReactPackage {
  override fun createNativeModules(reactContext: ReactApplicationContext): List<NativeModule> =
    listOf(
      InfoStackDatabaseModule(reactContext),
      InfoStackSecurityModule(reactContext),
      InfoStackBiometricModule(reactContext),
      InfoStackSystemModule(reactContext),
    )

  override fun createViewManagers(
    reactContext: ReactApplicationContext
  ): List<ViewManager<*, *>> = emptyList()
}
