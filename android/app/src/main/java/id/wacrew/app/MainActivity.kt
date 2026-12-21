package id.wacrew.app

import android.Manifest
import android.annotation.SuppressLint
import android.content.BroadcastReceiver
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.PackageManager
import android.net.Uri
import android.provider.Settings
import android.os.Build
import android.os.Bundle
import android.view.Gravity
import android.view.View
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.EditText
import android.widget.FrameLayout
import android.widget.TextView
import android.widget.Toast
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AlertDialog
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import androidx.swiperefreshlayout.widget.SwipeRefreshLayout
import com.google.android.material.floatingactionbutton.SmallFloatingActionButton

/**
 * Aktivitas utama WACrew Android:
 * - Memuat panel web lokal (default BuildConfig.DEFAULT_SERVER_URL) di dalam WebView.
 * - Mendengarkan status LocalServerService dan memuat ulang otomatis saat daemon siap.
 * - Menyediakan menu pengaturan untuk alamat server, mulai ulang daemon, dan auto-start boot.
 * - Memvalidasi skema URL eksternal (http/https) sebelum membuka aplikasi lain.
 */
class MainActivity : AppCompatActivity() {

    private lateinit var webView: WebView
    private lateinit var swipeRefresh: SwipeRefreshLayout
    private lateinit var statusBanner: TextView
    private var fileCallback: ValueCallback<Array<Uri>>? = null
    private var receiverRegistered = false
    private var lastLoadedReady = false

    private val daemonReceiver = object : BroadcastReceiver() {
        override fun onReceive(context: Context?, intent: Intent?) {
            if (intent?.action != LocalServerService.ACTION_STATUS_CHANGED) return
            val status = intent.getStringExtra(LocalServerService.EXTRA_STATUS).orEmpty()
            val message = intent.getStringExtra(LocalServerService.EXTRA_MESSAGE).orEmpty()
            val ready = intent.getBooleanExtra(LocalServerService.EXTRA_SERVER_READY, false)

            updateStatusBanner(status, message, ready)
            if (ready && !lastLoadedReady) {
                lastLoadedReady = true
                webView.loadUrl(getServerUrl())
            } else if (!ready && status != LocalServerService.STATUS_EXTERNAL) {
                lastLoadedReady = false
            }
        }
    }

    private val filePicker = registerForActivityResult(
        ActivityResultContracts.StartActivityForResult()
    ) { result ->
        val uris = WebChromeClient.FileChooserParams.parseResult(result.resultCode, result.data)
        fileCallback?.onReceiveValue(uris)
        fileCallback = null
    }

    private val notifPermission = registerForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) {
        startKeepAliveService()
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        val root = FrameLayout(this)
        swipeRefresh = SwipeRefreshLayout(this)
        webView = WebView(this)
        swipeRefresh.addView(webView)
        root.addView(swipeRefresh)

        val density = resources.displayMetrics.density
        statusBanner = TextView(this).apply {
            visibility = View.GONE
            setBackgroundColor(0xE6141418.toInt())
            setTextColor(0xFFFFFFFF.toInt())
            textSize = 13f
            setPadding(
                (16 * density).toInt(),
                (10 * density).toInt(),
                (56 * density).toInt(),
                (10 * density).toInt(),
            )
            text = getString(R.string.daemon_starting)
        }
        val bannerParams = FrameLayout.LayoutParams(
            FrameLayout.LayoutParams.MATCH_PARENT,
            FrameLayout.LayoutParams.WRAP_CONTENT,
        ).apply {
            gravity = Gravity.TOP
        }
        root.addView(statusBanner, bannerParams)

        val settingsButton = SmallFloatingActionButton(this).apply {
            contentDescription = getString(R.string.server_url_button)
            setImageResource(android.R.drawable.ic_menu_preferences)
            alpha = 0.78f
            setOnClickListener { showSettingsMenu() }
        }
        val fabParams = FrameLayout.LayoutParams(
            FrameLayout.LayoutParams.WRAP_CONTENT,
            FrameLayout.LayoutParams.WRAP_CONTENT
        ).apply {
            gravity = Gravity.TOP or Gravity.END
            topMargin = (12 * density).toInt()
            marginEnd = (12 * density).toInt()
        }
        root.addView(settingsButton, fabParams)
        setContentView(root)

        webView.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            databaseEnabled = true
            allowFileAccess = false
            allowContentAccess = true
            mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
            userAgentString = "$userAgentString WACrewAndroid/${BuildConfig.VERSION_NAME}"
        }

        webView.webViewClient = object : WebViewClient() {
            override fun onPageFinished(view: WebView?, url: String?) {
                swipeRefresh.isRefreshing = false
            }

            override fun shouldOverrideUrlLoading(view: WebView?, request: WebResourceRequest?): Boolean {
                val uri = request?.url ?: return false
                val scheme = uri.scheme?.lowercase() ?: return true
                val targetHost = uri.host ?: return true
                val serverHost = Uri.parse(getServerUrl()).host
                if ((scheme == "http" || scheme == "https") &&
                    (targetHost == serverHost || targetHost == "accounts.google.com")
                ) {
                    return false
                }
                if (scheme == "http" || scheme == "https") {
                    try {
                        startActivity(Intent(Intent.ACTION_VIEW, uri))
                    } catch (_: Exception) {
                        Toast.makeText(this@MainActivity, R.string.invalid_url, Toast.LENGTH_SHORT).show()
                    }
                }
                return true
            }

            override fun onReceivedError(
                view: WebView?,
                request: WebResourceRequest?,
                error: WebResourceError?
            ) {
                if (request?.isForMainFrame == true) {
                    swipeRefresh.isRefreshing = false
                    lastLoadedReady = false
                    statusBanner.text = getString(R.string.server_unreachable)
                    statusBanner.visibility = View.VISIBLE
                }
            }
        }

        webView.webChromeClient = object : WebChromeClient() {
            override fun onShowFileChooser(
                webView: WebView?,
                filePathCallback: ValueCallback<Array<Uri>>?,
                fileChooserParams: FileChooserParams?
            ): Boolean {
                fileCallback?.onReceiveValue(null)
                fileCallback = filePathCallback
                return try {
                    val intent = fileChooserParams?.createIntent() ?: return false
                    filePicker.launch(intent)
                    true
                } catch (_: Exception) {
                    fileCallback = null
                    false
                }
            }
        }

        swipeRefresh.setOnRefreshListener { webView.reload() }

        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                if (webView.canGoBack()) webView.goBack() else finish()
            }
        })

        requestNotificationAndStartService()
        webView.loadUrl(getServerUrl())
    }

    override fun onStart() {
        super.onStart()
        if (!receiverRegistered) {
            ContextCompat.registerReceiver(
                this,
                daemonReceiver,
                IntentFilter(LocalServerService.ACTION_STATUS_CHANGED),
                ContextCompat.RECEIVER_NOT_EXPORTED,
            )
            receiverRegistered = true
        }
    }

    override fun onStop() {
        if (receiverRegistered) {
            unregisterReceiver(daemonReceiver)
            receiverRegistered = false
        }
        super.onStop()
    }

    private fun updateStatusBanner(status: String, message: String, ready: Boolean) {
        if (ready && status == LocalServerService.STATUS_RUNNING) {
            statusBanner.visibility = View.GONE
            return
        }
        if (status == LocalServerService.STATUS_EXTERNAL && ready) {
            statusBanner.visibility = View.GONE
            return
        }
        if (message.isNotBlank()) {
            statusBanner.text = message
            statusBanner.visibility = View.VISIBLE
        }
    }

    private fun requestNotificationAndStartService() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            val granted = ContextCompat.checkSelfPermission(
                this,
                Manifest.permission.POST_NOTIFICATIONS
            ) == PackageManager.PERMISSION_GRANTED
            if (granted) {
                startKeepAliveService()
            } else {
                notifPermission.launch(Manifest.permission.POST_NOTIFICATIONS)
            }
        } else {
            startKeepAliveService()
        }
    }

    private fun startKeepAliveService(action: String = LocalServerService.ACTION_START) {
        val intent = Intent(this, LocalServerService::class.java).apply {
            this.action = action
        }
        ContextCompat.startForegroundService(this, intent)
    }

    private fun getServerUrl(): String {
        val prefs = getSharedPreferences(PREFS_NAME, MODE_PRIVATE)
        return prefs.getString(KEY_SERVER_URL, BuildConfig.DEFAULT_SERVER_URL)
            ?: BuildConfig.DEFAULT_SERVER_URL
    }

    private fun isAutoStartEnabled(): Boolean {
        val prefs = getSharedPreferences(PREFS_NAME, MODE_PRIVATE)
        return prefs.getBoolean(KEY_AUTO_START_BOOT, false)
    }

    private fun showSettingsMenu() {
        val bootLabel = if (isAutoStartEnabled()) {
            getString(R.string.auto_start_on)
        } else {
            getString(R.string.auto_start_off)
        }
        val batteryLabel = if (RuntimeBridge.isIgnoringBatteryOptimizations(this)) {
            getString(R.string.battery_unrestricted)
        } else {
            getString(R.string.battery_restricted)
        }
        val items = arrayOf(
            getString(R.string.menu_whatsapp_pairing),
            getString(R.string.menu_change_url),
            getString(R.string.menu_restart_daemon),
            bootLabel,
            getString(R.string.menu_view_logs),
            getString(R.string.menu_lan_info),
            batteryLabel,
        )
        AlertDialog.Builder(this)
            .setTitle(R.string.settings_title)
            .setItems(items) { _, which ->
                when (which) {
                    0 -> webView.loadUrl("${getServerUrl().trimEnd('/')}/config#conexao")
                    1 -> promptServerUrl()
                    2 -> {
                        lastLoadedReady = false
                        statusBanner.text = getString(R.string.daemon_restarting)
                        statusBanner.visibility = View.VISIBLE
                        startKeepAliveService(LocalServerService.ACTION_RESTART)
                    }
                    3 -> {
                        val next = !isAutoStartEnabled()
                        getSharedPreferences(PREFS_NAME, MODE_PRIVATE)
                            .edit()
                            .putBoolean(KEY_AUTO_START_BOOT, next)
                            .apply()
                        Toast.makeText(
                            this,
                            if (next) R.string.auto_start_enabled_toast else R.string.auto_start_disabled_toast,
                            Toast.LENGTH_SHORT,
                        ).show()
                    }
                    4 -> showRuntimeLogsDialog()
                    5 -> showLanInfoDialog()
                    6 -> openBatteryOptimizationSettings()
                }
            }
            .show()
    }

    private fun showRuntimeLogsDialog() {
        val text = DiagnosticsLogBuffer.dumpText()
        AlertDialog.Builder(this)
            .setTitle(R.string.logs_title)
            .setMessage(text)
            .setPositiveButton(R.string.copy) { _, _ ->
                val cm = getSystemService(CLIPBOARD_SERVICE) as ClipboardManager
                cm.setPrimaryClip(ClipData.newPlainText("WACrew Logs", text))
                Toast.makeText(this, R.string.copied, Toast.LENGTH_SHORT).show()
            }
            .setNeutralButton(R.string.clear_logs) { _, _ ->
                DiagnosticsLogBuffer.clear()
                Toast.makeText(this, R.string.logs_cleared, Toast.LENGTH_SHORT).show()
            }
            .setNegativeButton(R.string.close, null)
            .show()
    }

    private fun showLanInfoDialog() {
        val runtime = RuntimeBridge.detectNodeRuntime(this)
        val lanUrls = RuntimeBridge.listLanIpv4Addresses(BuildConfig.PANEL_PORT)
        val keystoreState = if (SecureConfigStore.isKeystoreBacked(this)) "Aktif (AES-256-GCM)" else "Sesi memori"
        val body = buildString {
            appendLine("Runtime: ${runtime.source.label}")
            appendLine("Enkripsi Kunci: $keystoreState")
            appendLine(RuntimeBridge.describeDeviceRuntime())
            appendLine()
            if (lanUrls.isEmpty()) {
                append("Belum ada IP WiFi/LAN terdeteksi.")
            } else {
                appendLine("Alamat akses dari perangkat lain (WiFi/LAN sama):")
                lanUrls.forEach { appendLine("• $it") }
            }
        }
        AlertDialog.Builder(this)
            .setTitle(R.string.lan_info_title)
            .setMessage(body)
            .setPositiveButton(R.string.close, null)
            .show()
    }

    private fun openBatteryOptimizationSettings() {
        try {
            val intent = Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS)
            startActivity(intent)
        } catch (_: Exception) {
            Toast.makeText(this, R.string.battery_settings_unavailable, Toast.LENGTH_SHORT).show()
        }
    }

    private fun promptServerUrl() {
        val input = EditText(this).apply {
            setText(getServerUrl())
            hint = BuildConfig.DEFAULT_SERVER_URL
            setSingleLine()
        }
        AlertDialog.Builder(this)
            .setTitle(R.string.server_url_title)
            .setMessage(R.string.server_url_message)
            .setView(input)
            .setPositiveButton(R.string.save) { _, _ ->
                val raw = input.text.toString().trim().trimEnd('/')
                val parsed = Uri.parse(raw)
                val scheme = parsed.scheme?.lowercase()
                if (scheme != "http" && scheme != "https") {
                    Toast.makeText(this, R.string.invalid_url, Toast.LENGTH_SHORT).show()
                    return@setPositiveButton
                }
                getSharedPreferences(PREFS_NAME, MODE_PRIVATE)
                    .edit()
                    .putString(KEY_SERVER_URL, raw)
                    .apply()
                lastLoadedReady = false
                webView.loadUrl(raw)
            }
            .setNegativeButton(R.string.cancel, null)
            .show()
    }

    companion object {
        const val PREFS_NAME = "wacrew_prefs"
        const val KEY_SERVER_URL = "server_url"
        const val KEY_AUTO_START_BOOT = "auto_start_boot"
    }
}
