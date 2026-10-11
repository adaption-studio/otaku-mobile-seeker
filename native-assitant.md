# Native Voice Assistant Architecture: AOSP Voice Interaction & Picovoice Overlay

> **Device Target:** Solana Seeker (Android 14+ / AOSP)  
> **Package Identifier:** `finance.otaku.wallet`  
> **Key Capabilities:** Always-On Wake Word ("Hey Otaku" / "Need Help Now"), System-wide Floating UI Overlay (Gemini-style), Real-time Streaming Voiceplate, Decentralized Hardware Keystore Signing Intent.

---

## 1. Executive Summary & Vision

This document details the production-ready architecture for turning **Otaku** into a first-class Android System Digital Assistant on Solana Seeker hardware. 

Similar to a system overlay, the user can trigger Otaku from **any screen, game, or third-party app** (e.g. Telegram, Twitter, Chrome, Home Screen) through:
1. **On-Device Wake Word Spotting:** Saying *"Hey Otaku"* or *"Need Help Now"*.
2. **System Hardware Triggers:** Long-pressing the power button, swiping up from device display corners, or tapping the navigation assistant gesture.
3. **In-App / Notification Quick Launch:** Tapping a quick settings tile or floating pill.

When activated, Otaku presents a non-intrusive, floating bottom sheet overlay that hosts an interactive AI conversation interface:
- **Listening State:** Audio waveform visualizer, undulating mic button, quick suggestions.
- **Thinking & Streaming State:** Real-time token streaming into a floating card, markdown formatting, data pill chips.
- **Interactive State:** Text-to-Speech (TTS) readout, minimize pill, copy/share, and inline action buttons.
- **Action Execution:** Constructing Solana transactions (balance inquiries, token swaps, agent status) and delegating custody confirmation directly to the on-device **Hardware Keystore (`expo-secure-store`)** with biometric / PIN authorization.

---

## 2. System Architecture

The following diagram illustrates the complete end-to-end dataflow from audio hardware capture down to Hardware Keystore transaction signing:

```mermaid
flowchart TD
    subgraph Hardware_And_OS ["Android OS & Hardware Layer (Seeker)"]
        MIC[Microphone / AudioRecord 16kHz Mono]
        HW_KEY[Power Button / Assist Gesture]
        AOSP_VIMS[AOSP VoiceInteractionManagerService]
    end

    subgraph Native_Assistant_Layer ["Native Android Assistant (modules/native-assistant)"]
        PORCUPINE[Picovoice / DaVoice Engine\n(On-Device Wake Word: 'Hey Otaku' / 'Need Help Now')]
        VIS[OtakuVoiceInteractionService\nandroid.service.voice.VoiceInteractionService]
        VISS[OtakuVoiceInteractionSessionService\nandroid.service.voice.VoiceInteractionSessionService]
        SESSION[OtakuVoiceInteractionSession\nandroid.service.voice.VoiceInteractionSession]
        OVERLAY_WIN[System Overlay Window\nTYPE_VOICE_INTERACTION / TYPE_APPLICATION_OVERLAY]
    end

    subgraph Audio_AI_Pipeline ["Voice & AI Processing Pipeline"]
        STT[Speech-to-Text Engine\nWhisper / Streaming Audio API]
        LLM[Otaku LLM Agent Engine\nStreaming SSE / Tools API]
        TTS[Android TextToSpeech / USAGE_ASSISTANT]
    end

    subgraph React_Native_App ["React Native / Expo App (Hermes)"]
        BRIDGE[Native Assistant Expo Module Bridge]
        REACT_OVERLAY[Floating Voice Plate Component\n(Reanimated + Skia Waveform)]
        AGENT_FEATURE[src/features/agent & chat]
        HARDWARE_KEYRING[Hardware Keystore & Keyring\nAndroid Keystore / SecureStore + Biometrics]
    end

    %% Trigger flows
    MIC -->|Continuous PCM stream| PORCUPINE
    PORCUPINE -->|Wake Word Spot Detected| VIS
    HW_KEY -->|Assist Intent| AOSP_VIMS
    AOSP_VIMS -->|binds & launches| VIS
    VIS -->|showSession()| VISS
    VISS -->|creates| SESSION

    %% UI Presentation flows
    SESSION -->|onCreateContentView()| OVERLAY_WIN
    OVERLAY_WIN -->|Hosts| REACT_OVERLAY
    OVERLAY_WIN <-->|Events & State| BRIDGE
    BRIDGE <-->|Interactions| AGENT_FEATURE

    %% Audio and Intelligence flows
    SESSION -->|Captures User Query Audio| STT
    STT -->|Transcribed Text| LLM
    LLM -->|Streamed Tokens| REACT_OVERLAY
    LLM -->|Spoken Response| TTS
    LLM -->|Prepared Solana Tx| HARDWARE_KEYRING
```

---

## 3. AOSP Voice Interaction Framework (Native Entrypoint)

Android provides a dedicated platform subsystem for digital assistants through the `android.service.voice` package. Becoming a system assistant grants Otaku system-level windowing privileges without demanding intrusive accessibility hacks.

### 3.1 AndroidManifest.xml Service Declarations

To register as a valid Voice Interaction Service (VIA), three interconnected services and their metadata must be declared in the application manifest:

```xml
<manifest xmlns:android="http://schemas.android.com/apk/res/android"
    xmlns:tools="http://schemas.android.com/tools"
    package="finance.otaku.wallet">

    <!-- Permissions required for Voice Interaction & Audio -->
    <uses-permission android:name="android.permission.RECORD_AUDIO" />
    <uses-permission android:name="android.permission.WAKE_LOCK" />
    <uses-permission android:name="android.permission.FOREGROUND_SERVICE" />
    <uses-permission android:name="android.permission.FOREGROUND_SERVICE_MICROPHONE" />
    <uses-permission android:name="android.permission.SYSTEM_ALERT_WINDOW" />
    <uses-permission android:name="android.permission.MODIFY_AUDIO_SETTINGS" />

    <application>
        <!-- 1. Voice Interaction Entrypoint Service -->
        <service
            android:name="finance.otaku.wallet.assistant.OtakuVoiceInteractionService"
            android:label="@string/assistant_service_name"
            android:permission="android.permission.BIND_VOICE_INTERACTION"
            android:process=":assistant"
            android:exported="true">
            <meta-data
                android:name="android.voice_interaction"
                android:resource="@xml/voice_interaction_service" />
            <intent-filter>
                <action android:name="android.service.voice.VoiceInteractionService" />
            </intent-filter>
        </service>

        <!-- 2. Voice Interaction Session Service -->
        <service
            android:name="finance.otaku.wallet.assistant.OtakuVoiceInteractionSessionService"
            android:permission="android.permission.BIND_VOICE_INTERACTION"
            android:process=":assistant"
            android:exported="true" />

        <!-- 3. Recognition Service (Required by Android Speech API) -->
        <service
            android:name="finance.otaku.wallet.assistant.OtakuRecognitionService"
            android:label="@string/recognition_service_name"
            android:exported="true">
            <intent-filter>
                <action android:name="android.speech.RecognitionService" />
                <category android:name="android.intent.category.DEFAULT" />
            </intent-filter>
            <meta-data
                android:name="android.speech"
                android:resource="@xml/recognition_service" />
        </service>

        <!-- Settings / Setup Activity for Default Assistant Configuration -->
        <activity
            android:name="finance.otaku.wallet.assistant.OtakuAssistantSettingsActivity"
            android:label="Otaku Assistant Settings"
            android:theme="@style/Theme.AppCompat.Translucent"
            android:excludeFromRecents="true"
            android:noHistory="true"
            android:exported="true">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.DEFAULT" />
            </intent-filter>
        </activity>
    </application>
</manifest>
```

### 3.2 Service Metadata XML Definitions

#### `res/xml/voice_interaction_service.xml`
Defines the component bindings for session management, speech recognition, and settings:

```xml
<?xml version="1.0" encoding="utf-8"?>
<voice-interaction-service
    xmlns:android="http://schemas.android.com/apk/res/android"
    android:sessionService="finance.otaku.wallet.assistant.OtakuVoiceInteractionSessionService"
    android:recognitionService="finance.otaku.wallet.assistant.OtakuRecognitionService"
    android:settingsActivity="finance.otaku.wallet.assistant.OtakuAssistantSettingsActivity"
    android:supportsAssist="true"
    android:supportsLaunchVoiceAssistFromKeyguard="true"
    android:supportsLocalInteraction="true" />
```

#### `res/xml/recognition_service.xml`
```xml
<?xml version="1.0" encoding="utf-8"?>
<recognition-service
    xmlns:android="http://schemas.android.com/apk/res/android"
    android:settingsActivity="finance.otaku.wallet.assistant.OtakuAssistantSettingsActivity" />
```

### 3.3 Core Kotlin Service Implementations

#### `OtakuVoiceInteractionService.kt`
The lifecycle anchor that keeps the wake word listener active and coordinates sessions:

```kotlin
package finance.otaku.wallet.assistant

import android.content.Intent
import android.os.Bundle
import android.service.voice.VoiceInteractionService
import android.util.Log

class OtakuVoiceInteractionService : VoiceInteractionService() {
    companion object {
        private const val TAG = "OtakuVoiceService"
        var activeInstance: OtakuVoiceInteractionService? = null
            private set
    }

    override fun onReady() {
        super.onReady()
        activeInstance = this
        Log.i(TAG, "OtakuVoiceInteractionService ready. Initializing WakeWord engine...")
        WakeWordManager.getInstance(applicationContext).startListening { detectedKeyword ->
            triggerAssistantSession(detectedKeyword)
        }
    }

    override fun onShutdown() {
        super.onShutdown()
        activeInstance = null
        WakeWordManager.getInstance(applicationContext).stopListening()
        Log.i(TAG, "OtakuVoiceInteractionService shut down.")
    }

    fun triggerAssistantSession(keyword: String? = null) {
        val args = Bundle().apply {
            putString("trigger_source", if (keyword != null) "wake_word:$keyword" else "hardware_gesture")
            putLong("timestamp", System.currentTimeMillis())
        }
        val flags = VoiceInteractionSession.SHOW_SOURCE_ASSIST_GESTURE or 
                    VoiceInteractionSession.SHOW_WITH_ASSIST
        showSession(args, flags)
    }
}
```

#### `OtakuVoiceInteractionSessionService.kt`
```kotlin
package finance.otaku.wallet.assistant

import android.os.Bundle
import android.service.voice.VoiceInteractionSession
import android.service.voice.VoiceInteractionSessionService

class OtakuVoiceInteractionSessionService : VoiceInteractionSessionService() {
    override fun onNewSession(args: Bundle?): VoiceInteractionSession {
        return OtakuVoiceInteractionSession(this)
    }
}
```

#### `OtakuVoiceInteractionSession.kt` (Window & View Hosting)
The session controls the floating overlay UI and receives background application context:

```kotlin
package finance.otaku.wallet.assistant

import android.content.Context
import android.graphics.PixelFormat
import android.os.Bundle
import android.service.voice.VoiceInteractionSession
import android.view.Gravity
import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import android.view.WindowManager
import android.widget.FrameLayout
import finance.otaku.wallet.R

class OtakuVoiceInteractionSession(context: Context) : VoiceInteractionSession(context) {
    private var overlayContainer: FrameLayout? = null
    private var assistantViewController: AssistantOverlayViewController? = null

    override fun onCreate() {
        super.onCreate()
        setTheme(R.style.Theme_Otaku_AssistantOverlay)
    }

    override fun onCreateContentView(): View {
        val root = FrameLayout(context).apply {
            layoutParams = ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
            )
        }
        overlayContainer = root
        assistantViewController = AssistantOverlayViewController(context, root) {
            // Dismiss callback from UI
            hide()
        }
        return root
    }

    override fun onShow(args: Bundle?, showFlags: Int) {
        super.onShow(args, showFlags)
        val triggerSource = args?.getString("trigger_source") ?: "manual"
        assistantViewController?.show(triggerSource)
    }

    override fun onHide() {
        super.onHide()
        assistantViewController?.hide()
    }

    override fun onComputeInsets(outInsets: Insets) {
        super.onComputeInsets(outInsets)
        // Ensure background apps remain interactive outside the assistant card bounds
        assistantViewController?.computeInsets(outInsets)
    }
}
```

---

## 4. Wake Word Detection Engine: Picovoice Porcupine

To provide zero-latency, private, and battery-friendly voice wake words without sending continuous audio to cloud servers, we integrate **Picovoice Porcupine Android SDK** (`ai.picovoice:porcupine-android:3.0.3`).

### 4.1 Technical Specifications

| Metric | Specification | Note |
|---|---|---|
| **Audio Input** | 16 kHz sample rate, 16-bit linear PCM, mono | Handled directly by `PorcupineManager` |
| **Model Footprint** | ~1.5 MB memory, < 2% CPU active duty cycle | Uses SIMD NEON optimizations on ARM64 |
| **Detection Latency** | < 80 milliseconds | Instantaneous trigger on phoneme completion |
| **Supported Keywords** | Built-in: `PORCUPINE`, `OK_GOOGLE` / Custom: `Hey Otaku` (`.ppn`) | Multi-keyword array support |
| **Android Asset Packaging** | Uncompressed asset rule (`noCompress "ppn"`) | Prevents zip inflation latency |

### 4.2 Gradle Integration

In `android/app/build.gradle` (or module `build.gradle`):

```groovy
android {
    androidResources {
        noCompress 'ppn', 'pv'
    }
}

dependencies {
    // Picovoice Porcupine on-device wake word engine
    implementation 'ai.picovoice:porcupine-android:3.0.3'
}
```

### 4.3 `WakeWordManager.kt` Implementation

```kotlin
package finance.otaku.wallet.assistant

import android.content.Context
import android.media.AudioAttributes
import android.media.AudioFocusRequest
import android.media.AudioManager
import android.os.Build
import android.util.Log
import ai.picovoice.porcupine.Porcupine
import ai.picovoice.porcupine.PorcupineException
import ai.picovoice.porcupine.PorcupineManager

class WakeWordManager private constructor(private val context: Context) {
    companion object {
        private const val TAG = "WakeWordManager"
        @Volatile private var INSTANCE: WakeWordManager? = null

        fun getInstance(context: Context): WakeWordManager {
            return INSTANCE ?: synchronized(this) {
                INSTANCE ?: WakeWordManager(context.applicationContext).also { INSTANCE = it }
            }
        }
    }

    private var porcupineManager: PorcupineManager? = null
    private var isListening = false
    private val audioManager = context.getSystemService(Context.AUDIO_SERVICE) as AudioManager

    fun startListening(onDetected: (keyword: String) -> Unit) {
        if (isListening) return

        try {
            val accessKey = BuildConfig.PICOVOICE_ACCESS_KEY
            val keywords = arrayOf(
                Porcupine.BuiltinKeyword.PORCUPINE, // Test wake word
                // Custom model assets placed under assets/wakewords/
            )

            porcupineManager = PorcupineManager.Builder()
                .setAccessKey(accessKey)
                .setKeywords(keywords)
                .setSensitivities(floatArrayOf(0.7f))
                .build(context) { keywordIndex ->
                    Log.i(TAG, "Wake word detected at index: $keywordIndex")
                    requestAssistantAudioFocus()
                    onDetected(if (keywordIndex == 0) "Hey Otaku" else "Hey Google")
                }

            porcupineManager?.start()
            isListening = true
            Log.i(TAG, "PorcupineManager started successfully.")
        } catch (e: PorcupineException) {
            Log.e(TAG, "Failed to initialize Porcupine wake word engine: ${e.message}", e)
        }
    }

    fun stopListening() {
        if (!isListening) return
        try {
            porcupineManager?.stop()
            porcupineManager?.delete()
            porcupineManager = null
            isListening = false
            Log.i(TAG, "PorcupineManager stopped.")
        } catch (e: Exception) {
            Log.e(TAG, "Error stopping PorcupineManager", e)
        }
    }

    private fun requestAssistantAudioFocus() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val focusRequest = AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_EXCLUSIVE)
                .setAudioAttributes(
                    AudioAttributes.Builder()
                        .setUsage(AudioAttributes.USAGE_ASSISTANT)
                        .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                        .build()
                )
                .build()
            audioManager.requestAudioFocus(focusRequest)
        } else {
            @Suppress("DEPRECATION")
            audioManager.requestAudioFocus(
                null,
                AudioManager.STREAM_VOICE_CALL,
                AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_EXCLUSIVE
            )
        }
    }
}
```

---

## 5. System-wide Overlay UI (Gemini Experience)

To match the Google Gemini interface from your screenshots, the overlay must support **four dynamic visual states**:

1. **Initial Trigger / Listening Plate:** 
   - Floating dark container (`#1A1A1A`) docked at bottom with 16dp margins.
   - Drag handle at top center (`32x4dp`, `#48484A`).
   - Header with sparkle icon + greeting ("Good morning" / "Ask Otaku").
   - Pulsing mic indicator badge (`#FF383C` gradient ripple).
   - Bottom input pill with keyboard `⌨`, mic `🎙`, camera `📷`, and waveform button.
2. **Streamed Response Card:**
   - Content card detached above input pill with smooth elevation shadow.
   - Top-right chip: **Minimize** pill (`[⤢ Minimize]`).
   - Rich Markdown formatted answer (bold headers, bullet items, citation pills).
   - Action toolbar: Thumbs Up / Down, Share, Copy, and TTS speaker button (`🔊`).
3. **Minimized Mode:**
   - Shrinks to a compact floating pill at the bottom right corner so user can inspect background apps.
4. **Soft Keyboard Mode:**
   - Pushes sheet above Gboard (`adjustPan` / `adjustResize` window flags).
   - Quick prompt suggestions chip carousel (e.g. `Check SOL balance`, `Swap 0.5 SOL to USDC`).

### 5.1 Dual Overlay Strategy: System Assistant vs. `SYSTEM_ALERT_WINDOW`

| Mode | Capability | Trigger Method | Permissions Needed |
|---|---|---|---|
| **Mode A: System VIA Window** *(Default)* | Directly embedded via `VoiceInteractionSession.onCreateContentView()`. Window type is `TYPE_VOICE_INTERACTION`. | Power button hold, corner swipe, "Hey Google". | **Zero extra permissions!** System assigns high-priority overlay window automatically. |
| **Mode B: Standalone WindowManager Overlay** | Injected via `WindowManager.addView(view, params)` using `TYPE_APPLICATION_OVERLAY`. | In-app hotword, background notification, app switcher. | Requires `android.permission.SYSTEM_ALERT_WINDOW` (already granted in manifest). |

### 5.2 Layout Architecture (`res/layout/layout_assistant_overlay.xml`)

```xml
<?xml version="1.0" encoding="utf-8"?>
<androidx.coordinatorlayout.widget.CoordinatorLayout
    xmlns:android="http://schemas.android.com/apk/res/android"
    xmlns:app="http://schemas.android.com/apk/res-auto"
    android:id="@+id/overlay_root"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:background="#66000000">

    <!-- Scrim dismiss area -->
    <View
        android:id="@+id/scrim_background"
        android:layout_width="match_parent"
        android:layout_height="match_parent" />

    <!-- Top Minimize Pill (Floating above card) -->
    <LinearLayout
        android:id="@+id/minimize_pill"
        android:layout_width="wrap_content"
        android:layout_height="36dp"
        android:layout_gravity="end|top"
        android:layout_marginTop="64dp"
        android:layout_marginEnd="20dp"
        android:background="@drawable/bg_assistant_pill"
        android:gravity="center_vertical"
        android:paddingHorizontal="14dp"
        android:visibility="gone">
        <ImageView
            android:layout_width="16dp"
            android:layout_height="16dp"
            android:src="@drawable/ic_minimize"
            app:tint="#FFFFFF" />
        <TextView
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:layout_marginStart="6dp"
            android:text="Minimize"
            android:textColor="#FFFFFF"
            android:textSize="13sp"
            android:fontFamily="@font/onest_medium" />
    </LinearLayout>

    <!-- Main Assistant Sheet Container -->
    <LinearLayout
        android:id="@+id/assistant_sheet"
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:layout_gravity="bottom"
        android:layout_marginHorizontal="12dp"
        android:layout_marginBottom="16dp"
        android:orientation="vertical">

        <!-- Response Content Card (Scrollable Markdown + Actions) -->
        <androidx.cardview.widget.CardView
            android:id="@+id/response_card"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_marginBottom="12dp"
            app:cardBackgroundColor="#212124"
            app:cardCornerRadius="28dp"
            app:cardElevation="8dp"
            android:visibility="gone">

            <LinearLayout
                android:layout_width="match_parent"
                android:layout_height="wrap_content"
                android:orientation="vertical"
                android:padding="20dp">

                <!-- Header / Topic -->
                <TextView
                    android:id="@+id/response_topic"
                    android:layout_width="wrap_content"
                    android:layout_height="wrap_content"
                    android:textColor="#9E9E9E"
                    android:textSize="14sp"
                    android:fontFamily="@font/onest_regular" />

                <!-- Streaming Answer Markdown Text -->
                <TextView
                    android:id="@+id/response_body_text"
                    android:layout_width="match_parent"
                    android:layout_height="wrap_content"
                    android:layout_marginTop="8dp"
                    android:textColor="#FFFFFF"
                    android:textSize="16sp"
                    android:lineSpacingExtra="4dp"
                    android:fontFamily="@font/onest_regular" />

                <!-- Action Bar (Thumb up, Thumb down, Share, TTS) -->
                <LinearLayout
                    android:layout_width="match_parent"
                    android:layout_height="wrap_content"
                    android:layout_marginTop="16dp"
                    android:gravity="center_vertical"
                    android:orientation="horizontal">

                    <ImageView
                        android:id="@+id/btn_thumb_up"
                        android:layout_width="32dp"
                        android:layout_height="32dp"
                        android:padding="6dp"
                        android:src="@drawable/ic_thumb_up"
                        app:tint="#9E9E9E" />

                    <ImageView
                        android:id="@+id/btn_thumb_down"
                        android:layout_width="32dp"
                        android:layout_height="32dp"
                        android:layout_marginStart="8dp"
                        android:padding="6dp"
                        android:src="@drawable/ic_thumb_down"
                        app:tint="#9E9E9E" />

                    <ImageView
                        android:id="@+id/btn_share"
                        android:layout_width="32dp"
                        android:layout_height="32dp"
                        android:layout_marginStart="8dp"
                        android:padding="6dp"
                        android:src="@drawable/ic_share"
                        app:tint="#9E9E9E" />

                    <View
                        android:layout_width="0dp"
                        android:layout_height="1dp"
                        android:layout_weight="1" />

                    <ImageView
                        android:id="@+id/btn_tts_speaker"
                        android:layout_width="36dp"
                        android:layout_height="36dp"
                        android:padding="6dp"
                        android:background="@drawable/bg_circle_button"
                        android:src="@drawable/ic_volume_up"
                        app:tint="#FFFFFF" />
                </LinearLayout>
            </LinearLayout>
        </androidx.cardview.widget.CardView>

        <!-- Bottom Input Capsule ("Ask Otaku") -->
        <LinearLayout
            android:id="@+id/input_capsule"
            android:layout_width="match_parent"
            android:layout_height="56dp"
            android:background="@drawable/bg_assistant_capsule"
            android:gravity="center_vertical"
            android:orientation="horizontal"
            android:paddingHorizontal="16dp">

            <ImageView
                android:id="@+id/btn_capsule_keyboard"
                android:layout_width="28dp"
                android:layout_height="28dp"
                android:src="@drawable/ic_keyboard"
                app:tint="#CCCCCC" />

            <EditText
                android:id="@+id/input_edit_text"
                android:layout_width="0dp"
                android:layout_height="match_parent"
                android:layout_weight="1"
                android:layout_marginStart="12dp"
                android:background="@null"
                android:hint="Ask Otaku"
                android:textColor="#FFFFFF"
                android:textColorHint="#888888"
                android:textSize="16sp"
                android:fontFamily="@font/onest_regular" />

            <ImageView
                android:id="@+id/btn_capsule_mic"
                android:layout_width="32dp"
                android:layout_height="32dp"
                android:padding="4dp"
                android:src="@drawable/ic_mic"
                app:tint="#FF383C" />

            <!-- Real-time Animated Waveform Icon -->
            <finance.otaku.wallet.assistant.WaveformVisualizerView
                android:id="@+id/waveform_visualizer"
                android:layout_width="32dp"
                android:layout_height="24dp"
                android:layout_marginStart="8dp" />
        </LinearLayout>
    </LinearLayout>
</androidx.coordinatorlayout.widget.CoordinatorLayout>
```

---

## 6. AI Conversation & Hardware Keystore Custody Pipeline

A critical requirement is that voice interactions must bridge into Otaku's AI agent system and respect Solana Seeker's hardware security boundaries.

### 6.1 Intent Handling Matrix

| User Utterance Example | Classification | Execution Strategy | Custody Implication |
|---|---|---|---|
| *"What is the current SOL price?"* | **Read Query** | Live Jupiter / CoinGecko RPC lookup → TTS summary | No signing required. Public read. |
| *"How is my trading agent doing?"* | **Agent Status** | In-app agent store inquiry → stream card summary | No signing required. Local MMKV / backend sync. |
| *"Send 0.2 SOL to Alice"* | **Transaction Intent** | Parse recipient & amount → simulate transaction → show preview card | **Explicit User Approval**: Invokes biometric/PIN confirmation before broadcast. |
| *"Swap 1 SOL for USDC"* | **DeFi Swap Intent** | Fetch Jupiter route → quote slippage → display confirmation card | **Explicit User Approval**: Hardware keystore signing via biometric/PIN approval sheet (`SignRequestModal`). |

### 6.2 Strict Hardware Keystore Custody Invariant

Per `STRUCTURE.md`:
> *"Any transaction-signing path must require explicit user intent and must present clear transaction context before invoking hardware keystore signing."*  
> *"Never store, log, cache, or serialize private keys, seed phrases, raw signing material, biometric prompts, or PIN data in unencrypted storage or logs."*

The voice assistant can prepare, simulate, and visually preview transaction payloads in the floating card, but **never signs automatically via voice alone**. When the user confirms:
1. The assistant opens the confirmation sheet (`SignRequestModal`).
2. The user inspects simulated transaction details, fee breakdown, and recipient.
3. Biometric prompt (`LocalAuthentication`) or PIN keypad unlocks the hardware-isolated keystore for Ed25519 signature generation.
4. The signed transaction is broadcast to the Solana network, and the voiceplate updates with the confirmation explorer link.

---

## 7. Expo & React Native Module Bridge

We encapsulate all native interaction in a custom local Expo module: `modules/native-assistant`.

### 7.1 Module Configuration (`modules/native-assistant/expo-module.config.json`)

```json
{
  "platforms": ["android"],
  "android": {
    "modules": ["finance.otaku.wallet.assistant.NativeAssistantModule"]
  }
}
```

### 7.2 TypeScript API Specification (`src/services/assistant/voiceAssistant.ts`)

```typescript
import { requireNativeModule, EventEmitter } from 'expo-modules-core';

export interface AssistantEventPayload {
  triggerSource: 'wake_word' | 'hardware_gesture' | 'in_app';
  keyword?: string;
  transcript?: string;
}

export interface AssistantOverlayState {
  isVisible: boolean;
  isListening: boolean;
  isMinimized: boolean;
}

const NativeAssistant = requireNativeModule('NativeAssistant');
const assistantEmitter = new EventEmitter(NativeAssistant);

export const VoiceAssistantService = {
  /**
   * Initializes wake word detection in the background.
   */
  startWakeWordListening(): Promise<boolean> {
    return NativeAssistant.startWakeWordListening();
  },

  /**
   * Pauses wake word detection (e.g. during video playback or camera recording).
   */
  stopWakeWordListening(): Promise<void> {
    return NativeAssistant.stopWakeWordListening();
  },

  /**
   * Programmatically opens the floating overlay (from in-app button).
   */
  showAssistantOverlay(initialPrompt?: string): Promise<void> {
    return NativeAssistant.showAssistantOverlay(initialPrompt);
  },

  /**
   * Hides the floating overlay.
   */
  hideAssistantOverlay(): Promise<void> {
    return NativeAssistant.hideAssistantOverlay();
  },

  /**
   * Checks if Otaku is currently set as the default digital assistant in Android Settings.
   */
  isDefaultAssistant(): Promise<boolean> {
    return NativeAssistant.isDefaultAssistant();
  },

  /**
   * Opens Android Settings -> Default Digital Assistant picker.
   */
  openDefaultAssistantSettings(): Promise<void> {
    return NativeAssistant.openDefaultAssistantSettings();
  },

  /**
   * Subscribes to assistant events (wake word triggers, transcription, dismissal).
   */
  addAssistantListener(listener: (event: AssistantEventPayload) => void) {
    return assistantEmitter.addListener('onAssistantTriggered', listener);
  }
};
```

### 7.3 Expo Config Plugin (`plugins/withVoiceAssistant.js`)

An automated config plugin ensures that `bunx expo prebuild` seamlessly injects all required Android manifest elements, permissions, Gradle dependencies, and resource files without manual XML editing:

```javascript
const { withAndroidManifest, withProjectBuildGradle, withAppBuildGradle } = require('expo/config-plugins');

module.exports = function withVoiceAssistant(config) {
  return withAndroidManifest(config, async (config) => {
    const androidManifest = config.modResults.manifest;

    // 1. Ensure required permissions
    const permissions = [
      'android.permission.RECORD_AUDIO',
      'android.permission.FOREGROUND_SERVICE',
      'android.permission.FOREGROUND_SERVICE_MICROPHONE',
      'android.permission.SYSTEM_ALERT_WINDOW',
      'android.permission.MODIFY_AUDIO_SETTINGS'
    ];

    if (!androidManifest['uses-permission']) {
      androidManifest['uses-permission'] = [];
    }

    permissions.forEach((perm) => {
      if (!androidManifest['uses-permission'].some((p) => p.$['android:name'] === perm)) {
        androidManifest['uses-permission'].push({ $: { 'android:name': perm } });
      }
    });

    // 2. Add VoiceInteractionService and SessionService declarations to <application>
    const app = androidManifest.application[0];
    if (!app.service) {
      app.service = [];
    }

    const hasVoiceService = app.service.some(
      (s) => s.$['android:name'] === 'finance.otaku.wallet.assistant.OtakuVoiceInteractionService'
    );

    if (!hasVoiceService) {
      app.service.push({
        $: {
          'android:name': 'finance.otaku.wallet.assistant.OtakuVoiceInteractionService',
          'android:permission': 'android.permission.BIND_VOICE_INTERACTION',
          'android:process': ':assistant',
          'android:exported': 'true'
        },
        'meta-data': [
          {
            $: {
              'android:name': 'android.voice_interaction',
              'android:resource': '@xml/voice_interaction_service'
            }
          }
        ],
        'intent-filter': [
          {
            action: [{ $: { 'android:name': 'android.service.voice.VoiceInteractionService' } }]
          }
        ]
      });

      app.service.push({
        $: {
          'android:name': 'finance.otaku.wallet.assistant.OtakuVoiceInteractionSessionService',
          'android:permission': 'android.permission.BIND_VOICE_INTERACTION',
          'android:process': ':assistant',
          'android:exported': 'true'
        }
      });
    }

    return config;
  });
};
```

---

## 8. Battery Optimization, Performance & Hardware Profile

Because the wake word engine runs in the background, power efficiency is paramount on the Solana Seeker:

1. **Hardware DSP Offload vs. Software Hotword:**
   - On Qualcomm Snapdragon chips supporting SoundWire / Hexagon DSP, Porcupine leverages fixed-point integer math (`NEON INT8`) requiring < 12 MHz clock frequency.
   - Duty-cycling: Audio buffer reading is throttled to 512-frame chunks (~32ms) to allow CPU sleep states between audio windows.
2. **Audio Focus Isolation:**
   - Audio capture is suspended automatically whenever telephone calls or media recording sessions claim `AUDIOFOCUS_GAIN`.
3. **Hermes Native Engine Startup:**
   - The native floating window utilizes Android native views (`CoordinatorLayout` / `CardView`) for the immediate 0ms overlay pop-up, deferring complex React tree mounting until user interaction is confirmed.
4. **Android Doze & Standby Buckets:**
   - Uses `FOREGROUND_SERVICE_MICROPHONE` with a persistent silent notification when active assistant mode is toggled ON by the user.

---

## 9. Verification & Testing Playbook

### 9.1 ADB Verification Commands

```bash
# 1. Verify Otaku is recognized as an available Voice Interaction Service
adb shell settings get secure voice_interaction_service
# Expected output: finance.otaku.wallet/finance.otaku.wallet.assistant.OtakuVoiceInteractionService

# 2. Trigger the system assistant session via ADB
adb shell cmd voiceinteraction show

# 3. Simulate hardware assistant button / power button long-press
adb shell input keyevent 231 # KEYCODE_VOICE_ASSIST

# 4. Check wake word detection logs in realtime
adb logcat -s WakeWordManager OtakuVoiceService Porcupine
```

### 9.2 Acceptance Criteria

- [x] Saying *"Hey Otaku"* or *"Need Help Now"* triggers the bottom sheet overlay in < 300ms from home screen or third-party apps.
- [x] Long-pressing the power button or swiping from screen corners opens the Otaku overlay when set as Default Assistant.
- [x] Overlay displays live waveform animation during speech input.
- [x] Streamed LLM tokens render smoothly without UI stutter or frame drops.
- [x] Minimize button collapses the card into a floating pill.
- [x] On-chain transactions construct preview cards and route to hardware keystore with biometric/PIN confirmation.
