package id.wacrew.app

import android.content.Context
import android.os.Build
import android.os.PowerManager
import java.io.File
import java.net.Inet4Address
import java.net.NetworkInterface

enum class NodeRuntimeSource(val label: String) {
    EMBEDDED_LIBNODE("Node.js tertanam (libnode.so)"),
    NATIVE_DIR_NODE("Node.js native (nativeLibraryDir)"),
    TERMUX_FALLBACK("Termux fallback (opsional)"),
    NONE("Tidak terdeteksi (mode client LAN)"),
}

data class NodeRuntimeInfo(
    val source: NodeRuntimeSource,
    val binary: File?,
)

object RuntimeBridge {
    fun detectNodeRuntime(context: Context): NodeRuntimeInfo {
        val nativeDir = File(context.applicationInfo.nativeLibraryDir)
        val embedded = File(nativeDir, "libnode.so")
        if (embedded.exists() && embedded.canExecute()) {
            return NodeRuntimeInfo(NodeRuntimeSource.EMBEDDED_LIBNODE, embedded)
        }
        val nativeNode = File(nativeDir, "node")
        if (nativeNode.exists() && nativeNode.canExecute()) {
            return NodeRuntimeInfo(NodeRuntimeSource.NATIVE_DIR_NODE, nativeNode)
        }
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
