import CryptoKit
import Foundation
import Security

/// The keys that open the user's backups, in their iCloud Keychain: their
/// other devices have them too, so a new iPhone opens the backups without
/// typing anything. Apple can't read them, and neither can Domfin's
/// developers.
///
/// There's usually one. A new iPhone can make another before the keychain
/// brings the old one, and replacing it would leave the backups made with it
/// closed for good: each key has its own item, and none is ever replaced.
enum BackupKey {
  private static var items: [CFString: Any] {
    [
      kSecClass: kSecClassGenericPassword,
      kSecAttrService: "com.powky.domfin.backup",
      kSecAttrSynchronizable: kCFBooleanTrue as Any,
    ]
  }

  /// The keys, the newest first.
  static func all() throws -> [String] {
    var query = items
    query[kSecReturnData] = true
    query[kSecReturnAttributes] = true
    query[kSecMatchLimit] = kSecMatchLimitAll
    var found: CFTypeRef?
    let status = SecItemCopyMatching(query as CFDictionary, &found)
    if status == errSecItemNotFound { return [] }
    guard status == errSecSuccess, let list = found as? [[CFString: Any]] else { throw KeychainError(status: status) }
    let made = { (item: [CFString: Any]) in item[kSecAttrCreationDate] as? Date ?? .distantPast }
    return list.sorted { made($0) > made($1) }
      .compactMap { ($0[kSecValueData] as? Data).flatMap { String(data: $0, encoding: .utf8) } }
  }

  /// Keeps a key, next to the ones there are.
  static func save(_ key: String) throws {
    let value = Data(key.utf8)
    var item = items
    // The same key is the same item, on whichever device it's saved.
    item[kSecAttrAccount] = SHA256.hash(data: value).prefix(8).map { String(format: "%02x", $0) }.joined()
    item[kSecAttrLabel] = "Domfin"
    item[kSecValueData] = value
    // Readable once the phone was unlocked after turning it on. Keys that
    // sync can't be tied to one device.
    item[kSecAttrAccessible] = kSecAttrAccessibleAfterFirstUnlock
    let status = SecItemAdd(item as CFDictionary, nil)
    guard status == errSecSuccess || status == errSecDuplicateItem else { throw KeychainError(status: status) }
  }
}

struct KeychainError: LocalizedError {
  let status: OSStatus

  var errorDescription: String? {
    "Keychain: \(SecCopyErrorMessageString(status, nil) as String? ?? String(status))"
  }
}
