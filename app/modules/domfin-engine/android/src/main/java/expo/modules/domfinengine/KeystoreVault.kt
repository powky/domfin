package expo.modules.domfinengine

import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import java.io.IOException
import java.security.GeneralSecurityException
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

private const val KEYSTORE = "AndroidKeyStore"
private const val CIPHER = "AES/GCM/NoPadding"
private const val IV_BYTES = 12
private const val TAG_BITS = 128

// Keeps the password of the user's PDFs for the engine (SetVault in
// api/mobile): in preferences of its own, encrypted with a key that never
// leaves the Android Keystore.
class KeystoreVault(context: Context) : mobile.Vault {
  private val preferences = context.getSharedPreferences("domfin-secrets", Context.MODE_PRIVATE)

  // What's kept under a name, "" without anything. The preferences may come
  // from another phone, in Android's own backup, and the key never does: what
  // can't be decrypted isn't there.
  override fun read(name: String): String {
    val saved = preferences.getString(name, null) ?: return ""
    try {
      val key = KeyStore.getInstance(KEYSTORE).apply { load(null) }.getKey(alias(name), null) ?: return ""
      val bytes = Base64.decode(saved, Base64.NO_WRAP)
      val cipher = Cipher.getInstance(CIPHER)
      cipher.init(Cipher.DECRYPT_MODE, key, GCMParameterSpec(TAG_BITS, bytes, 0, IV_BYTES))
      return String(cipher.doFinal(bytes, IV_BYTES, bytes.size - IV_BYTES), Charsets.UTF_8)
    } catch (error: GeneralSecurityException) {
      return ""
    }
  }

  // Keeps a value under a name, in place of what was there; "" forgets it.
  override fun save(name: String, value: String?) {
    val edit = preferences.edit()
    if (value.isNullOrEmpty()) {
      edit.remove(name)
    } else {
      val cipher = Cipher.getInstance(CIPHER)
      cipher.init(Cipher.ENCRYPT_MODE, newKey(name))
      val iv = cipher.iv
      edit.putString(name, Base64.encodeToString(iv + cipher.doFinal(value.toByteArray()), Base64.NO_WRAP))
    }
    if (!edit.commit()) throw IOException("Keystore: the preferences weren't written")
  }

  // Each value has its key, new every time it's saved: one the phone can't
  // use anymore never gets in the way.
  private fun newKey(name: String): SecretKey {
    val purposes = KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT
    val spec = KeyGenParameterSpec.Builder(alias(name), purposes)
      .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
      .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
      .setKeySize(256)
      .build()
    val generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, KEYSTORE)
    generator.init(spec)
    return generator.generateKey()
  }

  private fun alias(name: String) = "com.powky.domfin.secrets.$name"
}
