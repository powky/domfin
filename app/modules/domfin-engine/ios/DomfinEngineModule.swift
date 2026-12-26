import DomfinEngine
import ExpoModulesCore
import UIKit
import os

// Runs Domfin's engine (api/mobile, built with gomobile) inside the app:
// the same API as domfin-api, on a port of 127.0.0.1.
public class DomfinEngineModule: Module {
  /// When the app last left the screen, by `uptime`. Written on the main
  /// thread and read on JavaScript's.
  private let leftAt = OSAllocatedUnfairLock<Double?>(initialState: nil)

  public func definition() -> ModuleDefinition {
    Name("DomfinEngine")

    // From the start, whether or not the app has a lock.
    OnCreate {
      DispatchQueue.main.async { PrivacyCover.shared.start() }
    }

    // Whether the system's prompt for Face ID is over the app.
    Function("setPrompting") { (prompting: Bool) in
      DispatchQueue.main.async { PrivacyCover.shared.prompting = prompting }
    }

    // For the lock, which counts how long the app was away.
    Function("clock") { () -> [String: Any] in
      ["now": uptime, "left": self.leftAt.withLock { $0 } as Any]
    }

    // Starts the engine, with its database in Application Support/Domfin,
    // and returns its port and the token its requests need. Again, the same.
    AsyncFunction("start") { () -> [String: Any] in
      let support = try FileManager.default.url(
        for: .applicationSupportDirectory, in: .userDomainMask, appropriateFor: nil, create: true)
      let dataDir = support.appendingPathComponent("Domfin", isDirectory: true)
      MobileSetDevice(deviceName, TimeZone.current.secondsFromGMT())
      MobileSetVault(KeychainVault())
      var port = 0
      var error: NSError?
      guard MobileStart(dataDir.path, &port, &error) else {
        throw error ?? EngineDidNotStart()
      }
      // Aside, since the first time takes a moment: the engine's automatic
      // backups need the folder before their first minute.
      DispatchQueue.global(qos: .utility).async { _ = tellCloud() }
      return ["port": port, "token": MobileToken()]
    }

    // Tells the engine where Domfin's folder in iCloud Drive is now, and
    // answers whether there's one.
    AsyncFunction("refreshCloud") { () -> Bool in
      tellCloud()
    }

    // Brings the backups in iCloud Drive to this device, and answers how
    // many there are.
    AsyncFunction("findBackups") { () async -> Int in
      await Task.detached { _ = tellCloud() }.value
      return await CloudBackups.download(timeout: 45)
    }

    AsyncFunction("readBackupKeys") { () throws -> [String] in
      try BackupKey.all()
    }

    AsyncFunction("saveBackupKey") { (key: String) throws in
      try BackupKey.save(key)
    }

    // iOS may stop the app seconds after it leaves the screen: the backup
    // that's due happens now, in the time iOS gives to finish something.
    OnAppEntersBackground {
      self.leftAt.withLock { $0 = uptime }
      let application = UIApplication.shared
      var task = UIBackgroundTaskIdentifier.invalid
      let end = {
        guard task != .invalid else { return }
        application.endBackgroundTask(task)
        task = .invalid
      }
      task = application.beginBackgroundTask(withName: "Domfin backup", expirationHandler: end)
      DispatchQueue.global(qos: .userInitiated).async {
        _ = tellCloud()
        MobileLeave()
        DispatchQueue.main.async(execute: end)
      }
    }
  }
}

/// Milliseconds on a clock that nobody can set, unlike the phone's, and that
/// goes on while it sleeps.
private var uptime: Double {
  Double(clock_gettime_nsec_np(CLOCK_MONOTONIC_RAW)) / 1_000_000
}

/// Tells the engine where the folder in iCloud is, and whether there's one.
private func tellCloud() -> Bool {
  let folder = CloudBackups.folder()
  MobileSetCloud(folder?.path)
  return folder != nil
}

/// What this is, for its backups' names. Not UIDevice, which wants the main
/// thread: "iPad14,1", or the simulated one's in a simulator.
private var deviceName: String {
  var system = utsname()
  uname(&system)
  let machine = withUnsafeBytes(of: &system.machine) { String(decoding: $0.prefix { $0 != 0 }, as: UTF8.self) }
  let model = ProcessInfo.processInfo.environment["SIMULATOR_MODEL_IDENTIFIER"] ?? machine
  return model.hasPrefix("iPad") ? "ipad" : "iphone"
}

struct EngineDidNotStart: Error {}
