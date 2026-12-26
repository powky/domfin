package expo.modules.domfinengine

import android.os.Build
import android.os.SystemClock
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.File
import java.util.TimeZone

// Runs Domfin's engine (api/mobile, built with gomobile) inside the app:
// the same API as domfin-api, on a port of 127.0.0.1.
class DomfinEngineModule : Module() {
  // When the app last left the screen, by a clock that nobody can set, unlike
  // the phone's, and that goes on while it sleeps.
  @Volatile private var leftAt: Long? = null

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

    // For the lock, which counts how long the app was away.
    Function("clock") { mapOf("now" to SystemClock.elapsedRealtime(), "left" to leftAt) }
    OnActivityEntersBackground { leftAt = SystemClock.elapsedRealtime() }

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
