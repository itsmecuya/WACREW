package id.wacrew.app

import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import java.security.KeyStore
import java.security.SecureRandom
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

/**
 * Penyimpanan kunci utama berbasis Android Keystore (AES-256-GCM).
 *
 * Kunci utama `wacrew_daemon_master_key_v1` disimpan di Keystore perangkat keras (bila tersedia)
 * dan membungkus kunci acak 256-bit (`WAC_SECRET_KEY`) yang disuntikkan ke runtime Node.js
 * hanya di memori saat daemon dijalankan.
 */
object SecureConfigStore {
    private const val KEYSTORE_PROVIDER = "AndroidKeyStore"
    private const val KEY_ALIAS = "wacrew_daemon_master_key_v1"
    private const val PREFS_NAME = "wacrew_secure_prefs"
    private const val PREF_WRAPPED_KEY = "daemon_secret_wrapped"
    private const val PREF_WRAPPED_IV = "daemon_secret_iv"
    private const val GCM_TAG_BITS = 128
    private const val SECRET_BYTES = 32

    private fun getOrCreateKeystoreKey(): SecretKey {
        val ks = KeyStore.getInstance(KEYSTORE_PROVIDER).apply { load(null) }
        val existing = ks.getKey(KEY_ALIAS, null)
        if (existing is SecretKey) return existing

        val spec = KeyGenParameterSpec.Builder(
            KEY_ALIAS,
            KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT,
        )
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
            .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
            .setKeySize(256)
            .setRandomizedEncryptionRequired(true)
            .build()

        return KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, KEYSTORE_PROVIDER).run {
            init(spec)
            generateKey()
        }
    }

    @Synchronized
    fun getOrCreateDaemonSecretKey(context: Context): String {
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val wrappedB64 = prefs.getString(PREF_WRAPPED_KEY, null)
        val ivB64 = prefs.getString(PREF_WRAPPED_IV, null)
        val hasExisting = !wrappedB64.isNullOrBlank() && !ivB64.isNullOrBlank()

        val masterKey = getOrCreateKeystoreKey()
        if (hasExisting) {
            return try {
                val cipher = Cipher.getInstance("AES/GCM/NoPadding")
                val iv = Base64.decode(ivB64, Base64.NO_WRAP)
                cipher.init(Cipher.DECRYPT_MODE, masterKey, GCMParameterSpec(GCM_TAG_BITS, iv))
                val decrypted = cipher.doFinal(Base64.decode(wrappedB64, Base64.NO_WRAP))
                decrypted.toHex()
            } catch (e: Exception) {
                // Fail-closed: jangan pernah membuat kunci acak baru bila kunci lama sudah ada,
                // karena itu akan membuat kredensial sesi WhatsApp tidak bisa didekripsi.
                throw IllegalStateException(
                    "Gagal membuka kunci enkripsi dari Android Keystore. Sesi tidak dihapus.",
                    e,
                )
            }
        }

        val rawSecret = ByteArray(SECRET_BYTES).also { SecureRandom().nextBytes(it) }
        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
        cipher.init(Cipher.ENCRYPT_MODE, masterKey)
        val encrypted = cipher.doFinal(rawSecret)
        val saved = prefs.edit()
            .putString(PREF_WRAPPED_KEY, Base64.encodeToString(encrypted, Base64.NO_WRAP))
            .putString(PREF_WRAPPED_IV, Base64.encodeToString(cipher.iv, Base64.NO_WRAP))
            .commit()
        if (!saved) {
            throw IllegalStateException("Gagal menyimpan kunci terenkripsi ke penyimpanan privat aplikasi.")
        }
        return rawSecret.toHex()
    }

    fun isKeystoreBacked(context: Context): Boolean {
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        return !prefs.getString(PREF_WRAPPED_KEY, null).isNullOrBlank() &&
            !prefs.getString(PREF_WRAPPED_IV, null).isNullOrBlank()
    }

    private fun ByteArray.toHex(): String = joinToString("") { "%02x".format(it) }
}
