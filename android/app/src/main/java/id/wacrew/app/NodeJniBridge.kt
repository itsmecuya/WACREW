package id.wacrew.app

/**
 * Jembatan JNI opsional untuk menjalankan shared library `libnode.so` (nodejs-mobile)
 * langsung di dalam proses aplikasi Android.
 *
 * Catatan arsitektur:
 * `libnode.so` adalah *shared library* (.so), bukan binary CLI yang bisa dijalankan
 * lewat `ProcessBuilder`. Untuk mengaktifkannya di build Android final, diperlukan:
 * 1) `libnode.so` per-ABI (`arm64-v8a`, dst.) di `android/third_party/libnode/<abi>/`.
 * 2) Header `node.h` serta library jembatan native `libwacrew_node_bridge.so` yang
 *    dikompilasi via NDK/CMake (`src/main/cpp/CMakeLists.txt`).
 */
object NodeJniBridge {
    private const val BRIDGE_LIB = "wacrew_node_bridge"

    @Volatile
    private var loaded: Boolean? = null

    @Volatile
    private var lastLoadError: String? = null

    @Synchronized
    fun isBridgeAvailable(): Boolean {
        loaded?.let { return it }
        return try {
            System.loadLibrary("node")
            System.loadLibrary(BRIDGE_LIB)
            loaded = true
            lastLoadError = null
            true
        } catch (t: UnsatisfiedLinkError) {
            loaded = false
            lastLoadError = t.message ?: "library JNI tidak tersedia"
            false
        }
    }

    fun getLastLoadError(): String? = lastLoadError

    /**
     * Memanggil `node::Start(argc, argv)` melalui jembatan native C++.
     * Hanya boleh dipanggil dari thread latar belakang khusus (blocking hingga Node berhenti).
     */
    @JvmStatic
    external fun startNodeWithArguments(args: Array<String>): Int
}
