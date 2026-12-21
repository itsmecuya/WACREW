# ProGuard / R8 keep rules untuk WA-CREW Android wrapper
-keep class id.wacrew.app.NodeJniBridge {
    *;
}
-keepclasseswithmembernames class * {
    native <methods>;
}
