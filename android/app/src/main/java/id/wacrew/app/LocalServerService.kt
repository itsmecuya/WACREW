package id.wacrew.app

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Intent
import android.os.Build
import android.os.IBinder
import android.os.PowerManager
import android.system.Os
import android.util.Log
import androidx.core.app.NotificationCompat
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.Executors
import java.util.concurrent.ScheduledExecutorService
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicBoolean
import java.util.concurrent.atomic.AtomicInteger

/**
 * Foreground Service daemon untuk WACrew Android:
 * - Mengekstrak paket `wacrew-bundle.zip` (jika APK dibundel dengan `-PbundleServer=true`).
 * - Mencari runtime Node.js (`jniLibs/<abi>/libnode.so`, `nativeLibraryDir/node`,
 *   atau Termux `/data/data/com.termux/files/usr/bin/node`).
 * - Menjalankan `runtime/bootstrap.mjs` dengan variabel lingkungan privat aplikasi
 *   dan mengawasi proses dengan restart backoff otomatis.
 * - Memantau status panel (PORT) dan kolektor (COLLECTOR_PORT) lalu menyiarkan
 *   `ACTION_STATUS_CHANGED` ke `MainActivity`.
 */
class LocalServerService : Service() {

    private var wakeLock: PowerManager.WakeLock? = null
    private val worker: ScheduledExecutorService = Executors.newSingleThreadScheduledExecutor()
    private val monitor = Executors.newSingleThreadScheduledExecutor()
    private val stopping = AtomicBoolean(false)
    private val restartAttempts = AtomicInteger(0)

    @Volatile
    private var daemonProcess: Process? = null

    @Volatile
    private var jniThread: Thread? = null

    @Volatile
    private var currentStatus: String = STATUS_STARTING

    @Volatile
    private var currentMessage: String = "Menyiapkan layanan latar belakang…"

    @Volatile
    private var serverReady: Boolean = false

    override fun onCreate() {
        super.onCreate()
        createNotificationChannel()
        val pm = getSystemService(POWER_SERVICE) as PowerManager
        wakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "WACrew::LocalBridge")
        renewWakeLock()
    }

    private fun renewWakeLock() {
        wakeLock?.let { wl ->
            if (!wl.isHeld) {
                wl.acquire(WAKE_LOCK_TIMEOUT_MS)
            }
        }
    }

    private fun releaseWakeLock() {
        wakeLock?.let {
            if (it.isHeld) it.release()
        }
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        when (intent?.action) {
            ACTION_STOP -> {
                stopping.set(true)
                stopDaemonProcess()
                releaseWakeLock()
                emitStatus(STATUS_STOPPED, "Layanan WACrew dihentikan.", ready = false)
                stopForeground(STOP_FOREGROUND_REMOVE)
                stopSelf()
                return START_NOT_STICKY
            }

            ACTION_RESTART -> {
                stopping.set(false)
                restartAttempts.set(0)
                startForeground(NOTIFICATION_ID, buildNotification("Memulai ulang server lokal…"))
                worker.execute {
                    stopDaemonProcess()
                    bootDaemon()
                }
                return START_STICKY
            }

            else -> {
                stopping.set(false)
                startForeground(NOTIFICATION_ID, buildNotification(currentMessage))
                val isDaemonAlive = daemonProcess?.isAlive == true || jniThread?.isAlive == true
                if (!isDaemonAlive) {
                    worker.execute { bootDaemon() }
                } else {
                    emitStatus(currentStatus, currentMessage, serverReady)
                }
                ensureHealthLoop()
                return START_STICKY
            }
        }
    }

    override fun onDestroy() {
        stopping.set(true)
        stopDaemonProcess()
        worker.shutdownNow()
        monitor.shutdownNow()
        wakeLock?.let {
            if (it.isHeld) it.release()
        }
        wakeLock = null
        super.onDestroy()
    }

    override fun onBind(intent: Intent?): IBinder? = null

    private fun bootDaemon() {
        if (stopping.get()) return

        try {
            val extracted = if (BuildConfig.BUNDLE_ENABLED && ServerBundleExtractor.hasBundledAssets(this)) {
                emitStatus(STATUS_EXTRACTING, "Memeriksa paket server lokal…", ready = false)
                ServerBundleExtractor.ensureExtracted(this) { progressMsg ->
                    emitStatus(STATUS_EXTRACTING, progressMsg, ready = false)
                }
            } else {
                null
            }

            val runtime = RuntimeBridge.detectNodeRuntime(this)
            val nodeBinary = runtime.binary
            val bundleDir = extracted?.bundleDir ?: ServerBundleExtractor.getServerDir(this)
            val bootstrapScript = File(bundleDir, "runtime/bootstrap.mjs")
            DiagnosticsLogBuffer.append("service", "Runtime terdeteksi: ${runtime.source.label}")

            if (runtime.source == NodeRuntimeSource.EMBEDDED_LIBNODE_UNLINKED) {
                val reason = runtime.detail ?: "jembatan JNI libwacrew_node_bridge.so belum ditautkan"
                Log.w(TAG, "libnode.so adalah shared library dan belum memiliki jembatan JNI: $reason")
                DiagnosticsLogBuffer.append("service", "libnode.so tidak dijalankan via ProcessBuilder: $reason")
                emitStatus(
                    STATUS_ERROR,
                    "libnode.so ditemukan tetapi jembatan JNI belum aktif. Build APK standalone memerlukan NDK/CMake bridge.",
                    ready = isHttpUp("http://127.0.0.1:${BuildConfig.PANEL_PORT}/"),
                )
                return
            }

            if (runtime.source == NodeRuntimeSource.NONE || nodeBinary == null) {
                Log.i(TAG, "Runtime Node.js tidak ditemukan; berjalan dalam mode bridge/keep-alive.")
                DiagnosticsLogBuffer.append("service", "Tidak ada runtime Node.js lokal; masuk mode client LAN / keep-alive.")
                emitStatus(
                    STATUS_EXTERNAL,
                    "Runtime Node.js belum tertanam. Hubungkan ke alamat WiFi/LAN atau gunakan APK standalone penuh.",
                    ready = isHttpUp("http://127.0.0.1:${BuildConfig.PANEL_PORT}/"),
                )
                return
            }

            if (!bootstrapScript.exists()) {
                emitStatus(
                    STATUS_EXTERNAL,
                    "Paket aplikasi lokal belum tersedia. Menunggu koneksi WiFi/LAN atau perangkat utama.",
                    ready = isHttpUp("http://127.0.0.1:${BuildConfig.PANEL_PORT}/"),
                )
                return
            }

            if (runtime.source == NodeRuntimeSource.EMBEDDED_LIBNODE_JNI) {
                startEmbeddedNodeJni(bundleDir, bootstrapScript)
                return
            }

            spawnDaemon(nodeBinary, bundleDir, bootstrapScript)
        } catch (e: Exception) {
            Log.e(TAG, "Gagal memulai daemon WACrew", e)
            emitStatus(STATUS_ERROR, "Gagal memulai layanan: ${e.message ?: "kesalahan internal"}", ready = false)
        }
    }

    private fun startEmbeddedNodeJni(bundleDir: File, bootstrapScript: File) {
        if (stopping.get()) return
        if (jniThread?.isAlive == true) {
            DiagnosticsLogBuffer.append("service", "Thread JNI Node.js masih aktif; melewati start ganda.")
            return
        }

        val dataDir = File(filesDir, "data").apply { mkdirs() }
        val authDir = File(filesDir, "auth").apply { mkdirs() }
        val groupsConfig = File(dataDir, "groups.config.json")
        val backendNodeModules = File(bundleDir, "backend/node_modules").absolutePath

        val daemonSecretKey = try {
            SecureConfigStore.getOrCreateDaemonSecretKey(this)
        } catch (e: Exception) {
            Log.e(TAG, "Gagal mengakses Android Keystore", e)
            DiagnosticsLogBuffer.append("service", "Android Keystore gagal: ${e.message ?: "kesalahan kunci"}")
            emitStatus(
                STATUS_ERROR,
                "Gagal membuka kunci enkripsi perangkat (Android Keystore). Sesi WhatsApp tetap aman.",
                ready = false,
            )
            return
        }

        // Di mode JNI in-process, Node.js membaca environment milik proses Android ini.
        val envVars = mapOf(
            "NODE_ENV" to "production",
            "NODE_PATH" to backendNodeModules,
            "WAC_SECRET_KEY" to daemonSecretKey,
            "WAC_BUNDLE_ROOT" to bundleDir.absolutePath,
            "WAC_DATA_DIR" to dataDir.absolutePath,
            "WAC_AUTH_DIR" to authDir.absolutePath,
            "WAC_GROUPS_CONFIG" to groupsConfig.absolutePath,
            "PORT" to BuildConfig.PANEL_PORT.toString(),
            "HOST" to "0.0.0.0",
            "HOSTNAME" to "0.0.0.0",
            "WAC_CONTROL_PORT" to BuildConfig.COLLECTOR_PORT.toString(),
            "TRANSCRIBE_BACKEND" to "openrouter",
            "WAC_WHISPER_LANG" to "id",
            "HOME" to filesDir.absolutePath,
        )
        for ((k, v) in envVars) {
            Os.setenv(k, v, true)
        }

        DiagnosticsLogBuffer.append("service", "Memulai Node.js tertanam via JNI (${bundleDir.absolutePath})")
        emitStatus(STATUS_STARTING, "Menyalakan layanan lokal tertanam…", ready = false)
        val thread = Thread({
            try {
                val args = arrayOf(
                    "node",
                    bootstrapScript.absolutePath,
                    "--in-process",
                    "--bundle-root=${bundleDir.absolutePath}",
                )
                val code = NodeJniBridge.startNodeWithArguments(args)
                DiagnosticsLogBuffer.append("service", "Runtime JNI selesai dengan kode $code")
                if (!stopping.get()) {
                    val msg = if (code == 78) {
                        "Mode JNI terdeteksi tetapi bootstrap multi-proses belum diadaptasi ke in-process (kode 78)."
                    } else {
                        "Layanan lokal tertanam berhenti (kode $code). Ketuk Mulai Ulang di pengaturan."
                    }
                    emitStatus(STATUS_ERROR, msg, ready = false)
                }
            } catch (t: Throwable) {
                Log.e(TAG, "Kesalahan JNI libnode.so", t)
                DiagnosticsLogBuffer.append("service", "Kesalahan JNI: ${t.message ?: "tidak diketahui"}")
                if (!stopping.get()) {
                    emitStatus(
                        STATUS_ERROR,
                        "Gagal menjalankan layanan lokal tertanam. Periksa log diagnostik.",
                        ready = false,
                    )
                }
            } finally {
                if (jniThread === Thread.currentThread()) {
                    jniThread = null
                }
            }
        }, "wacrew-libnode-jni").apply { isDaemon = true }
        jniThread = thread
        thread.start()
    }

    private fun spawnDaemon(nodeBinary: File, bundleDir: File, bootstrapScript: File) {
        if (stopping.get()) return

        val dataDir = File(filesDir, "data").apply { mkdirs() }
        val authDir = File(filesDir, "auth").apply { mkdirs() }
        val groupsConfig = File(dataDir, "groups.config.json")

        val pb = ProcessBuilder(nodeBinary.absolutePath, bootstrapScript.absolutePath)
            .directory(bundleDir)
            .redirectErrorStream(true)

        val nativeDirPath = applicationInfo.nativeLibraryDir
        val existingLdPath = System.getenv("LD_LIBRARY_PATH")
        val ldLibraryPath = if (existingLdPath.isNullOrBlank()) nativeDirPath else "$nativeDirPath:$existingLdPath"
        val backendNodeModules = File(bundleDir, "backend/node_modules").absolutePath
        val daemonSecretKey = try {
            SecureConfigStore.getOrCreateDaemonSecretKey(this)
        } catch (e: Exception) {
            Log.e(TAG, "Gagal mengakses Android Keystore", e)
            DiagnosticsLogBuffer.append("service", "Android Keystore gagal: ${e.message ?: "kesalahan kunci"}")
            emitStatus(
                STATUS_ERROR,
                "Gagal membuka kunci enkripsi perangkat (Android Keystore). Sesi WhatsApp tetap aman dan tidak dihapus.",
                ready = false,
            )
            return
        }

        pb.environment().apply {
            put("NODE_ENV", "production")
            put("LD_LIBRARY_PATH", ldLibraryPath)
            put("NODE_PATH", backendNodeModules)
            put("WAC_SECRET_KEY", daemonSecretKey)
            put("WAC_BUNDLE_ROOT", bundleDir.absolutePath)
            put("WAC_DATA_DIR", dataDir.absolutePath)
            put("WAC_AUTH_DIR", authDir.absolutePath)
            put("WAC_GROUPS_CONFIG", groupsConfig.absolutePath)
            put("PORT", BuildConfig.PANEL_PORT.toString())
            put("HOST", "0.0.0.0")
            put("HOSTNAME", "0.0.0.0")
            put("WAC_CONTROL_PORT", BuildConfig.COLLECTOR_PORT.toString())
            put("TRANSCRIBE_BACKEND", "openrouter")
            put("WAC_WHISPER_LANG", "id")
            put("HOME", filesDir.absolutePath)
        }

        DiagnosticsLogBuffer.append("service", "Menyalakan daemon (${RuntimeBridge.describeDeviceRuntime()})")
        emitStatus(STATUS_STARTING, "Menyalakan backend Node.js & panel Next.js…", ready = false)
        val process = pb.start()
        daemonProcess = process

        // Teruskan log stdout/stderr daemon ke Logcat dan buffer log tersamar.
        Thread({
            try {
                process.inputStream.bufferedReader().useLines { lines ->
                    lines.forEach { line ->
                        Log.d(TAG, DiagnosticsLogBuffer.redact(line))
                        DiagnosticsLogBuffer.append("daemon", line)
                    }
                }
            } catch (_: Exception) {
                // Stream ditutup saat proses berhenti.
            }
        }, "wacrew-daemon-log").apply { isDaemon = true; start() }

        Thread({
            val exitCode = try {
                process.waitFor()
            } catch (_: InterruptedException) {
                return@Thread
            }
            if (daemonProcess === process) {
                daemonProcess = null
            }
            Log.w(TAG, "Proses daemon berhenti dengan kode $exitCode")
            if (stopping.get()) return@Thread

            val attempt = restartAttempts.incrementAndGet()
            if (attempt <= MAX_RESTARTS) {
                val delaySec = minOf(30L, (1L shl (attempt - 1)) * 2L)
                emitStatus(
                    STATUS_RESTARTING,
                    "Server berhenti (kode $exitCode). Mencoba ulang dalam ${delaySec}d ($attempt/$MAX_RESTARTS)…",
                    ready = false,
                )
                worker.schedule({ bootDaemon() }, delaySec, TimeUnit.SECONDS)
            } else {
                emitStatus(
                    STATUS_ERROR,
                    "Server berhenti berulang kali (kode $exitCode). Ketuk Mulai Ulang di pengaturan.",
                    ready = false,
                )
            }
        }, "wacrew-daemon-watch").apply { isDaemon = true; start() }
    }

    private fun stopDaemonProcess() {
        val proc = daemonProcess ?: return
        daemonProcess = null
        try {
            proc.destroy()
            if (!proc.waitFor(3, TimeUnit.SECONDS)) {
                proc.destroyForcibly()
            }
        } catch (_: Exception) {
            try {
                proc.destroyForcibly()
            } catch (_: Exception) {
                // Abaikan jika proses sudah berakhir.
            }
        }
    }

    private val healthStarted = AtomicBoolean(false)

    private fun ensureHealthLoop() {
        if (!healthStarted.compareAndSet(false, true)) return
        monitor.scheduleWithFixedDelay({
            if (stopping.get()) return@scheduleWithFixedDelay
            renewWakeLock()
            val panelUp = isHttpUp("http://127.0.0.1:${BuildConfig.PANEL_PORT}/")
            val collectorUp = isHttpUp("http://127.0.0.1:${BuildConfig.COLLECTOR_PORT}/health")

            if (panelUp) {
                restartAttempts.set(0)
                val detail = if (collectorUp) {
                    "Layanan WACrew aktif (:${BuildConfig.PANEL_PORT} & :${BuildConfig.COLLECTOR_PORT})."
                } else {
                    "Panel aktif di :${BuildConfig.PANEL_PORT} (koneksi WhatsApp sedang bersiap)."
                }
                if (!serverReady || currentStatus != STATUS_RUNNING || currentMessage != detail) {
                    emitStatus(STATUS_RUNNING, detail, ready = true)
                }
            } else if (currentStatus == STATUS_RUNNING) {
                emitStatus(STATUS_STARTING, "Menunggu layanan merespons…", ready = false)
            }
        }, 1L, 3L, TimeUnit.SECONDS)
    }

    private fun isHttpUp(urlString: String): Boolean {
        return try {
            val conn = (URL(urlString).openConnection() as HttpURLConnection).apply {
                connectTimeout = 1500
                readTimeout = 1500
                requestMethod = "GET"
                instanceFollowRedirects = true
            }
            try {
                conn.responseCode in 200..499
            } finally {
                conn.disconnect()
            }
        } catch (_: Exception) {
            false
        }
    }

    private fun emitStatus(status: String, message: String, ready: Boolean) {
        currentStatus = status
        currentMessage = message
        serverReady = ready

        val nm = getSystemService(NotificationManager::class.java)
        nm.notify(NOTIFICATION_ID, buildNotification(message))

        val broadcast = Intent(ACTION_STATUS_CHANGED).apply {
            setPackage(packageName)
            putExtra(EXTRA_STATUS, status)
            putExtra(EXTRA_MESSAGE, message)
            putExtra(EXTRA_SERVER_READY, ready)
        }
        sendBroadcast(broadcast)
    }

    private fun createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(
                CHANNEL_ID,
                "Layanan WACrew",
                NotificationManager.IMPORTANCE_LOW
            ).apply {
                description = "Menjaga daemon lokal dan koneksi WACrew tetap aktif."
            }
            val nm = getSystemService(NotificationManager::class.java)
            nm.createNotificationChannel(channel)
        }
    }

    private fun buildNotification(statusText: String): Notification {
        val openIntent = Intent(this, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP
        }
        val openPending = PendingIntent.getActivity(
            this,
            0,
            openIntent,
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
        )

        val restartIntent = Intent(this, LocalServerService::class.java).apply {
            action = ACTION_RESTART
        }
        val restartPending = PendingIntent.getService(
            this,
            2,
            restartIntent,
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
        )

        val stopIntent = Intent(this, LocalServerService::class.java).apply {
            action = ACTION_STOP
        }
        val stopPending = PendingIntent.getService(
            this,
            1,
            stopIntent,
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
        )

        return NotificationCompat.Builder(this, CHANNEL_ID)
            .setContentTitle(getString(R.string.notification_title))
            .setContentText(statusText)
            .setSmallIcon(android.R.drawable.stat_notify_sync)
            .setContentIntent(openPending)
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .addAction(0, getString(R.string.action_restart), restartPending)
            .addAction(0, getString(R.string.action_stop), stopPending)
            .build()
    }

    companion object {
        private const val TAG = "WACrewDaemon"
        const val CHANNEL_ID = "wacrew_local_service"
        const val NOTIFICATION_ID = 4310
        private const val MAX_RESTARTS = 5
        private const val WAKE_LOCK_TIMEOUT_MS = 6 * 60 * 60 * 1000L

        const val ACTION_START = "id.wacrew.app.START_SERVICE"
        const val ACTION_RESTART = "id.wacrew.app.RESTART_SERVICE"
        const val ACTION_STOP = "id.wacrew.app.STOP_SERVICE"
        const val ACTION_STATUS_CHANGED = "id.wacrew.app.STATUS_CHANGED"

        const val EXTRA_STATUS = "status"
        const val EXTRA_MESSAGE = "message"
        const val EXTRA_SERVER_READY = "server_ready"

        const val STATUS_EXTRACTING = "extracting"
        const val STATUS_STARTING = "starting"
        const val STATUS_RUNNING = "running"
        const val STATUS_RESTARTING = "restarting"
        const val STATUS_EXTERNAL = "external"
        const val STATUS_ERROR = "error"
        const val STATUS_STOPPED = "stopped"
    }
}
