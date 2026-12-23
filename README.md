# AutoSense AI Vehicle Monitor 🚗💨

AutoSense is a premium, glassmorphic React Native application built with Expo. Designed with a **"Digital Cockpit"** philosophy, it targets high-end vehicle owners who value proactive maintenance and sophisticated telemetry data.

The UI blends high-contrast dark space colors with translucent glowing layers, providing real-time AI vehicle diagnostic simulations, live sensors (featuring an interactive gear-shifting speedometer), history timelines, and editable profile cards.

---

## 📱 Features

1. **Splash Screen**: Animated security-badge loading sequence.
2. **Obd Connect Screen**: Active Bluetooth pulsing radar to pair with `ESP32_OBD`.
3. **Vehicle Dashboard**: High-fidelity circular health gauge (96%), AI diagnostic recommendation panels, live telemetry grid, and a quick-scan OBD ECU simulator.
4. **AI Diagnostics Analysis**: Deep diagnostics score (3% fault probability, 98% confidence) and bento-style AI reasoning logs.
5. **Interactive Telemetry Screen**: Hybrid Speedometer/RPM arc gauge with a manual slide controller that updates RPM and engine load, dynamically shifting gears (1st ➔ D) as you accelerate!
6. **Maintenance History & Fault Logs**: Chronological timeline of scans and a detailed list of Diagnostic Trouble Codes (DTC) with severity tags.
7. **Vehicle Profile**: Specs details (VIN, plate, engine type, mileage) with an interactive Edit & Save mode.
8. **App Settings**: Metric/Imperial units toggle, dark mode, connection low energy preferences, and database cache controllers.

---

## 🛠️ Installation & Local Setup

To run this project on your local machine:

### 1. Prerequisites
- Install **Node.js** (v18 or higher recommended)
- Install **Git**

### 2. Clone & Install Dependencies
```bash
# Clone the repository
git clone https://github.com/YOUR_USERNAME/autosense.git
cd autosense

# Install package dependencies
npm install
```

### 3. Run the Development Server
```bash
npm run start
# or: npx expo start
```

---

## 🖥️ Running on Different Platforms

### 1. Test in Web Browser (Easiest)
Press **`w`** in your terminal after starting the dev server, or run directly:
```bash
npm run web
```
This opens the app at `http://localhost:8081` in your web browser.

### 2. Run on Smartphone (Expo Go)
1. Install **Expo Go** on your device ([Google Play Store](https://play.google.com/store/apps/details?id=host.exp.exponent) / [Apple App Store](https://apps.apple.com/app/expo-go/id984023705)).
2. Connect your computer and smartphone to the **same Wi-Fi network**.
3. Scan the QR code displayed in the terminal:
   - **Android**: Use the QR scanner in the Expo Go app.
   - **iOS**: Scan using the system Camera app.

---

## 📦 How to Generate standalone App / APK File (Android)

To compile the app into a standalone installable Android APK file without needing Android Studio installed locally, we use **EAS Build** (Expo Application Services).

### Step 1: Install EAS CLI
Install the EAS command-line interface globally:
```bash
npm install -g eas-cli
```

### Step 2: Create an Expo Account & Log In
Create an account at [expo.dev](https://expo.dev) if you don't have one, then log in:
```bash
eas login
```

### Step 3: Configure Build Settings
Initialize the build configuration in your project:
```bash
eas build:configure
```
This command creates an `eas.json` file in your root folder.

### Step 4: Configure for Direct APK Output
By default, EAS generates Android App Bundles (`.aab`) for the Google Play Store. To configure it to output an installable `.apk` file instead, open `eas.json` and edit the `preview` profile to include `buildType: "apk"`:

```json
{
  "cli": {
    "version": ">= 10.0.0"
  },
  "build": {
    "development": {
      "developmentClient": true,
      "distribution": "internal"
    },
    "preview": {
      "distribution": "internal",
      "android": {
        "buildType": "apk"
      }
    },
    "production": {}
  }
}
```

### Step 5: Start the Build
Run the build command targeting the preview profile:
```bash
eas build -p android --profile preview
```
- EAS will upload your code to the Expo cloud servers, bundle it, and compile the native APK.
- Once finished, the terminal will print a **download link** or a **QR code**. Scan it with your phone to download and install the standalone `.apk` directly!

---

## 🚀 How to Push to GitHub

To upload this project to your GitHub account:

1. Create a **new empty repository** on [GitHub](https://github.com/new) (do not initialize with README, license, or gitignore).
2. Run the following commands in your local project terminal:

```bash
# Initialize git if not done
git init

# Add all files to staging (skipping node_modules via .gitignore)
git add .

# Create initial commit
git commit -m "feat: initial commit of premium glassmorphic AutoSense app"

# Rename branch to main
git branch -M main

# Link your local repo to GitHub (replace with your repo URL)
git remote add origin https://github.com/YOUR_USERNAME/YOUR-REPO-NAME.git

# Push code to GitHub
git push -u origin main
```
