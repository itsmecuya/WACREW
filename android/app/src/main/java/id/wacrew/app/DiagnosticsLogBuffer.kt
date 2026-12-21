package id.wacrew.app

import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

/**
 * Ring buffer log runtime dalam memori dengan penyamaran otomatis kredensial/rahasia.
 */
object DiagnosticsLogBuffer {
    private const val MAX_LINES = 200
    private val buffer = ArrayDeque<String>(MAX_LINES)
    private val timeFormat = SimpleDateFormat("HH:mm:ss", Locale.US)

    private val secretPatterns = listOf(
        Regex("""(?i)(bearer\s+)[A-Za-z0-9._\-+/=]{8,}"""),
        Regex("""(?i)((?:wac_secret_key|api[_-]?key|token|secret|password|pass|authorization|cookie)\s*[:=]\s*['"]?)[^'"\s&;,]{4,}"""),
        Regex("""\b(?:sk-[A-Za-z0-9_\-]{12,}|AIza[0-9A-Za-z_\-]{20,}|ghp_[A-Za-z0-9]{20,}|gho_[A-Za-z0-9]{20,}|[0-9a-fA-F]{64})\b"""),
    )

    fun redact(raw: String): String {
        var out = raw
        out = secretPatterns[0].replace(out) { "${it.groupValues[1]}[disembunyikan]" }
        out = secretPatterns[1].replace(out) { "${it.groupValues[1]}[disembunyikan]" }
        out = secretPatterns[2].replace(out, "[rahasia-disembunyikan]")
        return out
    }

    @Synchronized
    fun append(source: String, line: String) {
        val clean = redact(line).take(400)
        val ts = synchronized(timeFormat) { timeFormat.format(Date()) }
        if (buffer.size >= MAX_LINES) buffer.removeFirst()
        buffer.addLast("[$ts] [$source] $clean")
    }

    @Synchronized
    fun dumpText(): String =
        if (buffer.isEmpty()) "Belum ada log runtime pada sesi ini." else buffer.joinToString("\n")

    @Synchronized
    fun clear() {
        buffer.clear()
    }
}
