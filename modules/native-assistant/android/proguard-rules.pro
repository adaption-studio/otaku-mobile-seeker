# Keep ONNX Runtime (Silero VAD v6.3 JNI bindings) and NativeAssistant overlay classes in R8 release builds
-keep class ai.onnxruntime.** { *; }
-keep class finance.otaku.wallet.assistant.** { *; }
-dontwarn ai.onnxruntime.**
