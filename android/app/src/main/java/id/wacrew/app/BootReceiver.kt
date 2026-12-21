package id.wacrew.app

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import androidx.core.content.ContextCompat

/**
 * Menjalankan ulang `LocalServerService` saat perangkat selesai boot
 * apabila pengguna mengaktifkan opsi "Mulai Otomatis Saat Boot".
 */
class BootReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent?) {
        if (intent?.action != Intent.ACTION_BOOT_COMPLETED) return

        val prefs = context.getSharedPreferences(MainActivity.PREFS_NAME, Context.MODE_PRIVATE)
        val autoStart = prefs.getBoolean(MainActivity.KEY_AUTO_START_BOOT, false)
        if (!autoStart) return

        val serviceIntent = Intent(context, LocalServerService::class.java).apply {
            action = LocalServerService.ACTION_START
        }
        ContextCompat.startForegroundService(context, serviceIntent)
    }
}
