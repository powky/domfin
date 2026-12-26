package expo.modules.domfinengine

import android.os.Build
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.File
import java.util.TimeZone

// Runs Domfin's engine (api/mobile, built with gomobile) inside the app:
// the same API as domfin-api, on a port of 127.0.0.1.
class DomfinEngineModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("DomfinEngine")

    // Starts the engine, with its database in the app's files/Domfin, and
    // returns its port and the token its requests need. Again, the same.
    AsyncFunction("start") {
      val context = appContext.reactContext ?: throw Exceptions.ReactContextLost()
      mobile.Mobile.setDevice("", TimeZone.getDefault().getOffset(System.currentTimeMillis()) / 1000L)
      mobile.Mobile.setVault(KeystoreVault(context))
      val port = mobile.Mobile.start(File(context.filesDir, "Domfin").path)
      mapOf("port" to port, "token" to mobile.Mobile.token())
    }

    // The recent apps show a blank card instead of the user's amounts, and
    // they can still take screenshots. Android 12 and earlier can't tell the
    // two apart.
    OnActivityEntersForeground {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
        appContext.currentActivity?.setRecentsScreenshotEnabled(false)
      }
    }
  }
}
