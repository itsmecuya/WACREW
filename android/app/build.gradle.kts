import java.io.File
import java.util.Properties

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

val localProps = Properties().apply {
    val f = rootProject.file("local.properties")
    if (f.exists()) f.inputStream().use(::load)
}

fun prop(key: String, envKey: String? = null, default: String = ""): String {
    project.findProperty(key)?.toString()?.takeIf { it.isNotBlank() }?.let { return it }
    if (envKey != null) {
        System.getenv(envKey)?.takeIf { it.isNotBlank() }?.let { return it }
    }
    localProps.getProperty(key)?.takeIf { it.isNotBlank() }?.let { return it }
    return default
}

val repoRoot: File = rootProject.projectDir.parentFile
val bundleServer: Boolean = prop("bundleServer", "WACREW_BUNDLE_SERVER")
    .ifBlank { prop("wacrew.bundleServer", default = "true") }
    .toBoolean()
val skipBundleBuild: Boolean = prop("skipBundleBuild", "WACREW_SKIP_BUNDLE_BUILD", "false").toBoolean()
val panelPort: Int = prop("wacrew.panelPort", "PORT", "3000").toIntOrNull() ?: 3000
val collectorPort: Int = prop("wacrew.collectorPort", "WAC_CONTROL_PORT", "4310").toIntOrNull() ?: 4310
val defaultServerUrl: String = prop("wacrew.defaultServerUrl", "WACREW_DEFAULT_SERVER_URL", "http://127.0.0.1:$panelPort")
val nodeBin: String = prop("nodeBin", "NODE_BIN", "node")

val generatedBundleOut = layout.buildDirectory.dir("generated/wacrew-assets")
val generatedAssetsDir = layout.buildDirectory.dir("generated/wacrew-assets/assets")

val releaseKeystorePath = prop("wacrew.keystorePath", "WACREW_KEYSTORE_PATH")
val releaseKeystorePass = prop("wacrew.keystorePass", "WACREW_KEYSTORE_PASS")
val releaseKeyAlias = prop("wacrew.keyAlias", "WACREW_KEY_ALIAS")
val releaseKeyPass = prop("wacrew.keyPass", "WACREW_KEY_PASS")
val hasReleaseSigning = releaseKeystorePath.isNotBlank() &&
    File(releaseKeystorePath).exists() &&
    releaseKeystorePass.isNotBlank() &&
    releaseKeyAlias.isNotBlank() &&
    releaseKeyPass.isNotBlank()

val appVersionCode: Int = prop("wacrew.versionCode", "WACREW_VERSION_CODE", "1").toIntOrNull()?.coerceAtLeast(1) ?: 1
val appVersionName: String = prop("wacrew.versionName", "WACREW_VERSION_NAME", "1.0.0")

fun String.escapeForBuildConfig(): String =
    replace("\\", "\\\\").replace("\"", "\\\"")

android {
    namespace = "id.wacrew.app"
    compileSdk = 35

    defaultConfig {
        applicationId = "id.wacrew.app"
        minSdk = 26
        targetSdk = 35
        versionCode = appVersionCode
        versionName = appVersionName

        buildConfigField("boolean", "BUNDLE_ENABLED", bundleServer.toString())
        buildConfigField("String", "DEFAULT_SERVER_URL", "\"${defaultServerUrl.escapeForBuildConfig()}\"")
        buildConfigField("int", "PANEL_PORT", panelPort.toString())
        buildConfigField("int", "COLLECTOR_PORT", collectorPort.toString())

        ndk {
            abiFilters += listOf("arm64-v8a", "armeabi-v7a", "x86_64")
        }
    }

    buildFeatures {
        buildConfig = true
    }

    signingConfigs {
        if (hasReleaseSigning) {
            create("release") {
                storeFile = File(releaseKeystorePath)
                storePassword = releaseKeystorePass
                keyAlias = releaseKeyAlias
                keyPassword = releaseKeyPass
            }
        }
    }

    buildTypes {
        debug {
            applicationIdSuffix = ".debug"
            versionNameSuffix = "-debug"
        }
        release {
            isMinifyEnabled = false
            if (hasReleaseSigning) {
                signingConfig = signingConfigs.getByName("release")
            }
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
        }
    }

    sourceSets {
        getByName("main") {
            // Optional embedded ARM64 libnode.so / native libs live in src/main/jniLibs/<abi>/
            assets.srcDir(generatedAssetsDir)
        }
    }

    androidResources {
        // Avoid double-compressing the pre-zipped server bundle inside the APK.
        noCompress += listOf("zip", "version")
    }

    packaging {
        jniLibs {
            // Gunakan legacy packaging bila menyertakan shared library libnode.so (JNI)
            // atau executable PIE opsional libnode_bin.so di nativeLibraryDir.
            useLegacyPackaging = true
        }
    }

    val buildJniStub: Boolean = prop("buildJniStub", "WACREW_BUILD_JNI_STUB", "false").toBoolean()
    val hasThirdPartySharedNode = listOf("arm64-v8a", "armeabi-v7a", "x86_64").any {
        File(rootProject.projectDir, "third_party/libnode/$it/libnode.so").exists()
    }
    val hasThirdPartyNodeHeaders = File(rootProject.projectDir, "third_party/libnode/include/node/node.h").exists()
    if ((hasThirdPartySharedNode && hasThirdPartyNodeHeaders) || buildJniStub) {
        externalNativeBuild {
            cmake {
                path = file("src/main/cpp/CMakeLists.txt")
                version = "3.22.1"
            }
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }
}

val buildAndroidBundle by tasks.registering(Exec::class) {
    group = "wacrew"
    description = "Builds the Node.js collector backend and Next.js standalone frontend into wacrew-bundle.zip for APK assets."
    workingDir = repoRoot

    val args = mutableListOf(
        nodeBin,
        "scripts/package-android-bundle.mjs",
        "--out",
        generatedBundleOut.get().asFile.absolutePath,
    )
    if (skipBundleBuild) {
        args += "--skip-build"
    }
    commandLine(args)

    listOf("src", "web/app", "web/components", "web/lib")
        .map { File(repoRoot, it) }
        .filter { it.exists() }
        .forEach { inputs.dir(it) }
    listOf(
        "package.json",
        "web/package.json",
        "web/next.config.ts",
        "scripts/android-bootstrap.mjs",
        "scripts/package-android-bundle.mjs",
    )
        .map { File(repoRoot, it) }
        .filter { it.exists() }
        .forEach { inputs.file(it) }
    outputs.dir(generatedAssetsDir)
}

val requireEmbeddedNode: Boolean = prop("requireEmbeddedNode", "WACREW_REQUIRE_EMBEDDED_NODE", "false").toBoolean()
val externalLibnodeArm64Path: String = prop("wacrew.libnodeArm64", "WACREW_LIBNODE_ARM64_PATH")
val thirdPartyLibnodeDir = File(rootProject.projectDir, "third_party/libnode")
val stagedJniLibsDir = File(projectDir, "src/main/jniLibs")

val stageEmbeddedNode by tasks.registering {
    group = "wacrew"
    description = "Copies embedded libnode.so (JNI shared library) or optional PIE libnode_bin.so from android/third_party/libnode/<abi>/ into src/main/jniLibs/."

    doLast {
        val abis = listOf("arm64-v8a", "armeabi-v7a", "x86_64")
        var copiedAny = false

        for (abi in abis) {
            val sharedLib = File(thirdPartyLibnodeDir, "$abi/libnode.so")
            if (sharedLib.exists()) {
                val target = File(stagedJniLibsDir, "$abi/libnode.so")
                target.parentFile.mkdirs()
                sharedLib.copyTo(target, overwrite = true)
                logger.lifecycle("[wacrew] Staged embedded shared library (JNI): ${target.path}")
                copiedAny = true
            }
            val pieExecutable = File(thirdPartyLibnodeDir, "$abi/libnode_bin.so")
            if (pieExecutable.exists()) {
                val target = File(stagedJniLibsDir, "$abi/libnode_bin.so")
                target.parentFile.mkdirs()
                pieExecutable.copyTo(target, overwrite = true)
                target.setExecutable(true, false)
                logger.lifecycle("[wacrew] Staged standalone PIE executable: ${target.path}")
                copiedAny = true
            }
        }

        if (externalLibnodeArm64Path.isNotBlank()) {
            val src = File(externalLibnodeArm64Path)
            if (!src.exists()) {
                throw GradleException("WACREW_LIBNODE_ARM64_PATH tidak ditemukan: ${src.absolutePath}")
            }
            val target = File(stagedJniLibsDir, "arm64-v8a/libnode.so")
            target.parentFile.mkdirs()
            src.copyTo(target, overwrite = true)
            logger.lifecycle("[wacrew] Staged arm64-v8a libnode.so (JNI shared library) dari ${src.absolutePath}")
            copiedAny = true
        }

        val hasShared = abis.any { File(stagedJniLibsDir, "$it/libnode.so").exists() }
        val hasPie = abis.any { File(stagedJniLibsDir, "$it/libnode_bin.so").exists() }
        val hasNodeHeaders = File(thirdPartyLibnodeDir, "include/node/node.h").exists()

        if (requireEmbeddedNode) {
            if (!hasPie && !(hasShared && hasNodeHeaders)) {
                throw GradleException(
                    "Build standalone membutuhkan SALAH SATU: (a) PIE executable libnode_bin.so, ATAU " +
                        "(b) libnode.so + headers include/node/node.h untuk jembatan JNI (CMake)."
                )
            }
        }

        if (hasShared && !hasNodeHeaders) {
            logger.warn(
                "[wacrew] Peringatan: libnode.so ditemukan tetapi android/third_party/libnode/include/node/node.h belum ada. " +
                    "Jembatan JNI CMake belum dapat ditautkan."
            )
        }

        if (!copiedAny && !hasShared && !hasPie) {
            logger.lifecycle(
                "[wacrew] Info: runtime Node.js embedded belum diletakkan di android/third_party/libnode/<abi>/. " +
                    "APK tetap ter-build untuk mode WiFi/LAN & Termux opsional; tambahkan runtime lalu gunakan -PrequireEmbeddedNode=true untuk standalone penuh."
            )
        }
    }
}

if (bundleServer) {
    tasks.matching { it.name == "preBuild" }.configureEach {
        dependsOn(stageEmbeddedNode)
        dependsOn(buildAndroidBundle)
    }
} else {
    tasks.matching { it.name == "preBuild" }.configureEach {
        dependsOn(stageEmbeddedNode)
    }
}

tasks.matching { it.name == "clean" }.configureEach {
    doLast {
        generatedBundleOut.get().asFile.deleteRecursively()
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.15.0")
    implementation("androidx.appcompat:appcompat:1.7.0")
    implementation("com.google.android.material:material:1.12.0")
    implementation("androidx.swiperefreshlayout:swiperefreshlayout:1.1.0")
}
