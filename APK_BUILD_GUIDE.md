# AutoSense Android APK Build Guide

This guide describes how to build a shareable Android Package (`.apk`) file for the AutoSense app. 

We have already pre-configured the build profiles in [eas.json](file:///d:/autosense-main/autosense-main/eas.json). You can build either using **EAS Cloud Build** (recommended, does not require local Android SDK setup) or **Local Build** (completely offline, requires Android Studio setup).

---

## ☁️ Method A: EAS Cloud Build (Easiest & Recommended)

This builds the APK on Expo's cloud servers. You don't need Android Studio, Java, or Gradle installed on your machine.

### Step 1: Install EAS CLI
If you haven't already, install the Expo Application Services (EAS) CLI globally:
```bash
npm install -g eas-cli
```

### Step 2: Log in to your Expo Account
Log in to your Expo account (or create a new free account at [expo.dev](https://expo.dev)):
```bash
eas login
```

### Step 3: Configure the Project
Run this command to link the project to your Expo account (you only need to do this once):
```bash
eas project:setup
```

### Step 4: Run the Build Command
We have configured a `preview` profile in your `eas.json` that outputs a standalone APK file. Start the build:
```bash
eas build --platform android --profile preview
```

### Step 5: Download and Share the APK
1. The CLI will upload the code and start the queue.
2. Once the build finishes (usually 5–10 minutes), the CLI will output a **downloadable URL** to the `.apk` file.
3. Share this link or download the file and distribute it to other developers/testers!

---

## 💻 Method B: Local Offline Build (No Account Required)

If you prefer to build offline on your local machine, you must have the **Android SDK**, **Java Development Kit (JDK)**, and **Android Studio** installed and configured in your environment variables (`ANDROID_HOME`).

### Step 1: Generate Native Android Directories
This creates a standard native Android Gradle project from the Expo configuration:
```bash
npx expo prebuild --platform android
```

### Step 2: Compile the Release APK
Navigate into the generated `android` folder and use the Gradle Wrapper to compile the release build:

#### On Windows (PowerShell):
```powershell
cd android
.\gradlew.bat assembleRelease
```

#### On macOS / Linux:
```bash
cd android
chmod +x gradlew
./gradlew assembleRelease
```

### Step 3: Locate the APK
Once compilation finishes successfully, you can find the shareable APK at:
`android/app/build/outputs/apk/release/app-release.apk`

---

## 🛠️ Customizing the App Identity (Optional)

Before generating the final APK, you can edit the application metadata (name, bundle identifier, version, icons) in your [app.json](file:///d:/autosense-main/autosense-main/app.json) file:

```json
{
  "expo": {
    "name": "AutoSense",
    "slug": "AutoSense",
    "version": "1.0.0",
    "android": {
      "package": "com.yourname.autosense",
      "versionCode": 1
    }
  }
}
```
*(Make sure to change the `"package"` name to a unique identifier if you plan to upload it to the Play Store later).*
