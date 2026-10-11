# Custom Wake Word Models

Place your Picovoice Porcupine `.ppn` wake word model files in this directory.

## File Naming:
- `hey_otaku_android.ppn`

## How to generate:
1. Go to [Picovoice Console](https://console.picovoice.ai/).
2. Select **Porcupine** → **Custom Wake Word**.
3. Type `"Hey Otaku"`.
4. Choose target platform: **Android**.
5. Click **Train** and download `hey_otaku_android.ppn`.
6. Copy the `.ppn` file into this directory: `assets/wakewords/hey_otaku_android.ppn`.

The app's native wake-word engine (`WakeWordManager.kt`) automatically detects and prioritizes this custom model over the default built-in keywords.
