import DomfinEngine
import Foundation
import Security

/// Keeps the password of the user's PDFs for the engine (SetVault in
/// api/mobile), in their iCloud Keychain: like the keys of their backups
/// (BackupKey), their other devices have it too, and Apple can't read it.
final class KeychainVault: NSObject, MobileVaultProtocol {
  private func item(_ name: String?) -> [CFString: Any] {
    [
      kSecClass: kSecClassGenericPassword,
      kSecAttrService: "com.powky.domfin.secrets",
      kSecAttrAccount: name ?? "",
      kSecAttrSynchronizable: kCFBooleanTrue as Any,
    ]
  }

  /// What's kept under a name, "" without anything. Go's string is never nil,
  /// so Swift can't tell a failure by it and leaves the error as a pointer.
  func read(_ name: String?, error: NSErrorPointer) -> String {
    var query = item(name)
    query[kSecReturnData] = true
    var found: CFTypeRef?
    let status = SecItemCopyMatching(query as CFDictionary, &found)
    if status == errSecItemNotFound { return "" }
    guard status == errSecSuccess, let value = found as? Data else {
      error?.pointee = KeychainError(status: status) as NSError
      return ""
    }
    return String(decoding: value, as: UTF8.self)
  }

  /// Keeps a value under a name, in place of what was there; "" forgets it.
  func save(_ name: String?, value: String?) throws {
    guard let value, !value.isEmpty else {
      let status = SecItemDelete(item(name) as CFDictionary)
      guard status == errSecSuccess || status == errSecItemNotFound else { throw KeychainError(status: status) }
      return
    }
    let data = Data(value.utf8)
    var status = SecItemUpdate(item(name) as CFDictionary, [kSecValueData: data] as CFDictionary)
    if status == errSecItemNotFound {
      var new = item(name)
      new[kSecAttrLabel] = "Domfin"
      new[kSecValueData] = data
      // PDFs are only read with the app open, and so the phone unlocked.
      new[kSecAttrAccessible] = kSecAttrAccessibleWhenUnlocked
      status = SecItemAdd(new as CFDictionary, nil)
    }
    guard status == errSecSuccess else { throw KeychainError(status: status) }
  }
}
