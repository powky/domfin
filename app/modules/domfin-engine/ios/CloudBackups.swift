import Foundation

/// Domfin's own folder in the user's iCloud Drive, where the engine leaves
/// its encrypted backups (api/internal/backup). iOS uploads what's there on
/// its own, also with the app closed.
enum CloudBackups {
  /// Where the folder is, or nil without an iCloud session (or with iCloud
  /// Drive off for Domfin). Never on the main thread: the first time, iOS
  /// takes a moment to set it up.
  static func folder() -> URL? {
    guard FileManager.default.ubiquityIdentityToken != nil,
      let container = FileManager.default.url(forUbiquityContainerIdentifier: nil)
    else { return nil }
    let documents = container.appendingPathComponent("Documents", isDirectory: true)
    try? FileManager.default.createDirectory(at: documents, withIntermediateDirectories: true)
    return documents
  }

  /// Brings the backups in iCloud to this device, and answers how many there
  /// are. On a new iPhone the folder starts empty, and even once iOS knows
  /// what's in it, the files are only names until something asks for them.
  static func download(timeout: TimeInterval) async -> Int {
    await withCheckedContinuation { continuation in
      DispatchQueue.main.async {
        CloudSearch(timeout: timeout) { continuation.resume(returning: $0) }.start()
      }
    }
  }
}

/// One look for backups in iCloud. It lives on the main thread, which
/// NSMetadataQuery needs, and keeps itself until it's done.
private final class CloudSearch {
  private let query = NSMetadataQuery()
  private let timeout: TimeInterval
  private let done: (Int) -> Void
  private var observers: [NSObjectProtocol] = []
  private var asked: Set<URL> = []
  private var itself: CloudSearch?

  /// With nothing in the first answer, how long iOS gets to hear from iCloud
  /// that there's something after all: a new iPhone knows it a bit later.
  private static let patience: TimeInterval = 6

  init(timeout: TimeInterval, done: @escaping (Int) -> Void) {
    self.timeout = timeout
    self.done = done
  }

  func start() {
    itself = self
    query.searchScopes = [NSMetadataQueryUbiquitousDocumentsScope]
    query.predicate = NSPredicate(format: "%K LIKE 'domfin-*.age'", NSMetadataItemFSNameKey)
    for name in [Notification.Name.NSMetadataQueryDidFinishGathering, .NSMetadataQueryDidUpdate] {
      observers.append(
        NotificationCenter.default.addObserver(forName: name, object: query, queue: .main) { [weak self] _ in
          self?.look()
        })
    }
    DispatchQueue.main.asyncAfter(deadline: .now() + timeout) { [weak self] in self?.finish() }
    DispatchQueue.main.asyncAfter(deadline: .now() + min(timeout, Self.patience)) { [weak self] in
      guard let self, self.query.resultCount == 0 else { return }
      self.finish()
    }
    if !query.start() { finish() }
  }

  private func look() {
    query.disableUpdates()
    var waiting = 0
    for case let item as NSMetadataItem in query.results {
      guard let url = item.value(forAttribute: NSMetadataItemURLKey) as? URL else { continue }
      let status = item.value(forAttribute: NSMetadataUbiquitousItemDownloadingStatusKey) as? String
      if status == NSMetadataUbiquitousItemDownloadingStatusCurrent { continue }
      waiting += 1
      if asked.insert(url).inserted {
        try? FileManager.default.startDownloadingUbiquitousItem(at: url)
      }
    }
    query.enableUpdates()
    if waiting == 0 && query.resultCount > 0 { finish() }
  }

  private func finish() {
    guard itself != nil else { return }
    query.stop()
    observers.forEach(NotificationCenter.default.removeObserver)
    done(query.resultCount)
    itself = nil
  }
}
