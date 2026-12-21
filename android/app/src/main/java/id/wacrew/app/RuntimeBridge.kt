package id.wacrew.app

import android.content.Context
import android.os.Build
import android.os.PowerManager
import java.io.File
import java.net.Inet4Address
import java.net.NetworkInterface

enum class NodeRuntimeSource(val label: String) {
    EMBEDDED_LIBNODE_JNI("Node.js tertanam (libnode.so via JNI)"),
    EMBEDDED_LIBNODE_UNLINKED("libnode.so terdeteksi (jembatan JNI belum tertaut)"),
    NATIVE_DIR_EXECUTABLE("Node.js executable native (nativeLibraryDir)"),
    TERMUX_FALLBACK("Termux fallback (opsional)"),
    NONE("Tidak terdeteksi (mode client LAN)"),
}

data class NodeRuntimeInfo(
    val source: NodeRuntimeSource,
    val binary: File?,
    val detail: String? = null,
)

object RuntimeBridge {
    fun detectNodeRuntime(context: Context): NodeRuntimeInfo {
        val nativeDir = File(context.applicationInfo.nativeLibraryDir)

        // 1) Executable standalone terpisah (PIE binary bernama libnode_bin.so atau node).
        //    PENTING: jangan pernah mengeksekusi shared library libnode.so lewat ProcessBuilder.
        val nativePieBin = File(nativeDir, "libnode_bin.so")
        if (nativePieBin.exists() && nativePieBin.canExecute()) {
            return NodeRuntimeInfo(NodeRuntimeSource.NATIVE_DIR_EXECUTABLE, nativePieBin)
        }
        val nativeNode = File(nativeDir, "node")
        if (nativeNode.exists() && nativeNode.canExecute()) {
            return NodeRuntimeInfo(NodeRuntimeSource.NATIVE_DIR_EXECUTABLE, nativeNode)
        }

        // 2) Shared library libnode.so (nodejs-mobile): wajib dimuat lewat jembatan JNI.
        val embeddedLibnode = File(nativeDir, "libnode.so")
        if (embeddedLibnode.exists()) {
            return if (NodeJniBridge.isBridgeAvailable()) {
                NodeRuntimeInfo(NodeRuntimeSource.EMBEDDED_LIBNODE_JNI, embeddedLibnode)
            } else {
                NodeRuntimeInfo(
                    NodeRuntimeSource.EMBEDDED_LIBNODE_UNLINKED,
                    embeddedLibnode,
                    detail = NodeJniBridge.getLastLoadError(),
                )
            }
        }

        // 3) Opsional: Node.js dari Termux (hanya untuk pengguna lanjutan).
        val termux = File("/data/data/com.termux/files/usr/bin/node")
        if (termux.exists() && termux.canExecute()) {
            return NodeRuntimeInfo(NodeRuntimeSource.TERMUX_FALLBACK, termux)
        }

        return NodeRuntimeInfo(NodeRuntimeSource.NONE, null)
    }

    fun isIgnoringBatteryOptimizations(context: Context): Boolean {
        val pm = context.getSystemService(Context.POWER_SERVICE) as PowerManager
        return pm.isIgnoringBatteryOptimizations(context.packageName)
    }

    fun listLanIpv4Addresses(port: Int): List<String> {
        val result = mutableListOf<String>()
        try {
            val interfaces = NetworkInterface.getNetworkInterfaces() ?: return emptyList()
            while (interfaces.hasMoreElements()) {
                val iface = interfaces.nextElement()
                if (!iface.isUp || iface.isLoopback) continue
                val addrs = iface.inetAddresses
                while (addrs.hasMoreElements()) {
                    val addr = addrs.nextElement()
                    if (!addr.isLoopbackAddress && addr is Inet4Address) {
                        val ip = addr.hostAddress ?: continue
                        if (ip.startsWith("192.168.") || ip.startsWith("10.") || ip.startsWith("172.")) {
                            result.add("http://$ip:$port")
                        }
                    }
                }
            }
        } catch (_: Exception) {
            return emptyList()
        }
        return result.distinct().sortedBy {
            when {
                it.contains("192.168.") -> 0
                it.contains("10.") -> 1
                else -> 2
            }
        }
    }

    fun describeDeviceRuntime(): String {
        val abis = Build.SUPPORTED_ABIS.joinToString(", ")
        return "Android ${Build.VERSION.RELEASE} (API ${Build.VERSION.SDK_INT}) · ABI: $abis"
    }
}
