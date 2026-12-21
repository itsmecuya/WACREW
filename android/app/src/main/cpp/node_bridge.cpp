#include <jni.h>
#include <android/log.h>
#include <atomic>
#include <cstdlib>
#include <cstring>
#include <vector>

#ifdef WACREW_HAS_LIBNODE
#include "node/node.h"
#endif

#define LOG_TAG "WACrewNodeBridge"
#define LOGE(...) __android_log_print(ANDROID_LOG_ERROR, LOG_TAG, __VA_ARGS__)
#define LOGI(...) __android_log_print(ANDROID_LOG_INFO, LOG_TAG, __VA_ARGS__)

namespace {
std::atomic<bool> g_node_started{false};
}

extern "C" JNIEXPORT jint JNICALL
Java_id_wacrew_app_NodeJniBridge_startNodeWithArguments(
        JNIEnv *env,
        jclass /* clazz */,
        jobjectArray arguments) {
#ifdef WACREW_HAS_LIBNODE
    if (env == nullptr || arguments == nullptr) {
        LOGE("startNodeWithArguments menerima pointer null.");
        return 1;
    }

    bool expected = false;
    if (!g_node_started.compare_exchange_strong(expected, true)) {
        LOGE("node::Start() sudah pernah dijalankan pada proses ini; mencegah re-entry ganda.");
        return 75;
    }

    const jsize count = env->GetArrayLength(arguments);
    if (count <= 0) {
        LOGE("startNodeWithArguments dipanggil tanpa argumen.");
        g_node_started.store(false);
        return 1;
    }

    std::vector<char *> temp_strings;
    temp_strings.reserve(static_cast<size_t>(count));
    size_t total_bytes = 0;

    auto cleanup_temp = [&]() {
        for (char *s : temp_strings) {
            std::free(s);
        }
        temp_strings.clear();
    };

    for (jsize i = 0; i < count; ++i) {
        auto jstr = reinterpret_cast<jstring>(env->GetObjectArrayElement(arguments, i));
        if (jstr == nullptr) {
            LOGE("Argumen indeks %d bernilai null.", i);
            cleanup_temp();
            g_node_started.store(false);
            return 1;
        }
        const char *utf = env->GetStringUTFChars(jstr, nullptr);
        if (utf == nullptr) {
            env->DeleteLocalRef(jstr);
            LOGE("Gagal membaca UTF-8 untuk argumen indeks %d.", i);
            cleanup_temp();
            g_node_started.store(false);
            return 1;
        }
        const size_t len = std::strlen(utf) + 1;
        char *copy = static_cast<char *>(std::malloc(len));
        if (copy == nullptr) {
            env->ReleaseStringUTFChars(jstr, utf);
            env->DeleteLocalRef(jstr);
            cleanup_temp();
            g_node_started.store(false);
            return 1;
        }
        std::memcpy(copy, utf, len);
        temp_strings.push_back(copy);
        total_bytes += len;
        env->ReleaseStringUTFChars(jstr, utf);
        env->DeleteLocalRef(jstr);
    }

    char *args_buffer = static_cast<char *>(std::calloc(total_bytes, sizeof(char)));
    if (args_buffer == nullptr) {
        cleanup_temp();
        g_node_started.store(false);
        return 1;
    }

    std::vector<char *> argv(static_cast<size_t>(count));
    char *cursor = args_buffer;
    for (jsize i = 0; i < count; ++i) {
        const size_t len = std::strlen(temp_strings[static_cast<size_t>(i)]) + 1;
        std::memcpy(cursor, temp_strings[static_cast<size_t>(i)], len);
        argv[static_cast<size_t>(i)] = cursor;
        cursor += len;
    }
    cleanup_temp();

    LOGI("Memulai nodejs-mobile embedded dengan %d argumen.", count);
    const int exit_code = node::Start(count, argv.data());
    std::free(args_buffer);
    return exit_code;
#else
    (void) env;
    (void) arguments;
    LOGE("WACrew dibangun tanpa libnode.so/headers; JNI bridge tidak aktif.");
    return 127;
#endif
}
