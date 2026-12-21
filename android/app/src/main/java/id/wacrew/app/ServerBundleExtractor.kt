package id.wacrew.app

import android.content.Context
import java.io.BufferedInputStream
import java.io.File
import java.io.FileOutputStream
import java.io.IOException
import java.util.zip.ZipInputStream

/**
 * Mengekstrak `assets/wacrew-bundle.zip` (backend kolektor Node.js + frontend
 * Next.js standalone) ke direktori privat aplikasi `filesDir/wacrew-server`.
 *
 * - Hanya mengekstrak ulang bila bundle belum ada atau `wacrew-bundle.version` berubah.
 * - Tidak pernah menyentuh `filesDir/data/` maupun `filesDir/auth/`.
 * - Memvalidasi path kanonik setiap entri ZIP untuk mencegah kerentanan Zip-Slip.
 */
object ServerBundleExtractor {

    const val ASSET_BUNDLE_ZIP = "wacrew-bundle.zip"
    const val ASSET_BUNDLE_VERSION = "wacrew-bundle.version"
    private const val INSTALLED_VERSION_FILE = ".bundle-version"
    const val SERVER_DIR_NAME = "wacrew-server"

    data class Result(
        val bundleDir: File,
        val extracted: Boolean,
        val version: String,
    )

    fun hasBundledAssets(context: Context): Boolean {
        val assetList = try {
            context.assets.list("")?.toSet() ?: emptySet()
        } catch (_: IOException) {
            emptySet()
        }
        return ASSET_BUNDLE_ZIP in assetList && ASSET_BUNDLE_VERSION in assetList
    }

    fun getServerDir(context: Context): File = File(context.filesDir, SERVER_DIR_NAME)

    fun ensureExtracted(context: Context, onProgress: ((String) -> Unit)? = null): Result? {
        if (!hasBundledAssets(context)) return null

        val bundledVersion = context.assets.open(ASSET_BUNDLE_VERSION)
            .bufferedReader()
            .use { it.readText().trim() }
        if (bundledVersion.isBlank()) return null

        val targetDir = getServerDir(context)
        val versionFile = File(targetDir, INSTALLED_VERSION_FILE)
        val bootstrapFile = File(targetDir, "runtime/bootstrap.mjs")
        val installedVersion = if (versionFile.exists()) versionFile.readText().trim() else ""

        if (installedVersion == bundledVersion && bootstrapFile.exists()) {
            return Result(bundleDir = targetDir, extracted = false, version = bundledVersion)
        }

        onProgress?.invoke("Mengekstrak paket server v$bundledVersion…")

        // Ekstrak ke direktori sementara terlebih dahulu agar pembaruan tetap atomik.
        val tempDir = File(context.filesDir, "$SERVER_DIR_NAME.tmp")
        if (tempDir.exists()) tempDir.deleteRecursively()
        if (!tempDir.mkdirs()) {
            throw IOException("Tidak dapat membuat direktori sementara: ${tempDir.absolutePath}")
        }

        val canonicalTemp = tempDir.canonicalFile
        val canonicalPrefix = canonicalTemp.path + File.separator

        try {
            context.assets.open(ASSET_BUNDLE_ZIP).use { raw ->
                ZipInputStream(BufferedInputStream(raw)).use { zis ->
                    val buffer = ByteArray(16 * 1024)
                    while (true) {
                        val entry = zis.nextEntry ?: break
                        val destFile = File(canonicalTemp, entry.name)
                        val canonicalDest = destFile.canonicalFile
                        if (!canonicalDest.path.startsWith(canonicalPrefix) &&
                            canonicalDest.path != canonicalTemp.path
                        ) {
                            throw SecurityException("Entri ZIP tidak valid: ${entry.name}")
                        }

                        if (entry.isDirectory) {
                            canonicalDest.mkdirs()
                        } else {
                            canonicalDest.parentFile?.mkdirs()
                            FileOutputStream(canonicalDest).use { fos ->
                                while (true) {
                                    val count = zis.read(buffer)
                                    if (count <= 0) break
                                    fos.write(buffer, 0, count)
                                }
                            }
                        }
                        zis.closeEntry()
                    }
                }
            }

            File(tempDir, INSTALLED_VERSION_FILE).writeText("$bundledVersion\n")

            if (targetDir.exists()) targetDir.deleteRecursively()
            if (!tempDir.renameTo(targetDir)) {
                tempDir.copyRecursively(targetDir, overwrite = true)
                tempDir.deleteRecursively()
            }
        } catch (e: Exception) {
            tempDir.deleteRecursively()
            throw e
        }

        return Result(bundleDir = targetDir, extracted = true, version = bundledVersion)
    }
}
