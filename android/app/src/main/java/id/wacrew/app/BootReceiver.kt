package id.wacrew.app

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.SystemClock
import androidx.core.content.ContextCompat

/**
 * Menjalankan ulang `LocalServerService` saat perangkat selesai boot
 * apabila pengguna mengaktifkan opsi "Mulai Otomatis Saat Boot".
 *
 * Dilengkapi pengaman jeda agar siaran boot berulang tidak memicu loop startup.
 */
class BootReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent?) {
        if (intent?.action != Intent.ACTION_BOOT_COMPLETED) return

        val prefs = context.getSharedPreferences(MainActivity.PREFS_NAME, Context.MODE_PRIVATE)
        val autoStart = prefs.getBoolean(MainActivity.KEY_AUTO_START_BOOT, false)
        if (!autoStart) return

        val now = SystemClock.elapsedRealtime()
        val lastStart = prefs.getLong(KEY_LAST_BOOT_START_MS, -1L)
        if (lastStart in 0L..now && now - lastStart < MIN_RESTART_GAP_MS) {
            return
        }
        prefs.edit().putLong(KEY_LAST_BOOT_START_MS, now).apply()

        val serviceIntent = Intent(context, LocalServerService::class.java).apply {
            action = LocalServerService.ACTION_START
        }
        ContextCompat.startForegroundService(context, serviceIntent)
    }

    companion object {
        private const val KEY_LAST_BOOT_START_MS = "last_boot_start_elapsed_ms"
        private const val MIN_RESTART_GAP_MS = 30_000L
    }
}
