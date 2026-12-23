# AutoSense Hardware Integration Guide (OBD-II + ESP32 + WiFi)

This guide provides a step-by-step procedure to connect your car's **OBD-II port** to an **ESP32 microcontroller**, retrieve real-time engine telemetry, and serve it to the **React Native mobile app** via a WiFi hotspot REST API.

---

## Architecture

```
                 ┌──────────────────────┐
                 │   Vehicle ECU        │
                 └──────────┬───────────┘
                            │
                      CAN Bus / OBD-II
                            │
                    ELM327 Bluetooth
                            │
                    Bluetooth Classic
                            │
                            ▼
                  ┌─────────────────────┐
                  │       ESP32         │
                  │                     │
                  │ Bluetooth Client    │
                  │ OBD Parser          │
                  │ WiFi Hotspot        │
                  │ REST API            │
                  └──────────┬──────────┘
                             │
                    WiFi (Offline Only)
                             │
                http://192.168.4.1/data
                             │
                             ▼
              ┌──────────────────────────┐
              │ React Native Application │
              │                          │
              │ On-Device ML Classifier  │
              │ Dashboard                │
              │ Alerts                   │
              │ Analytics                │
              └──────────────────────────┘
```

---

## 🔌 Part 1: Hardware Requirements

To build the hardware bridge, you need:
1. **ESP32 Development Board** (NodeMCU ESP32, ESP32-WROOM-32, etc.)
2. **ELM327 OBD-II Bluetooth Adapter** (Classic Bluetooth SPP version) **OR** an **SN65HVD230 CAN Transceiver** (for a direct wired connection to OBD-II pins 6 & 14).
3. **OBD-II to DB9 Cable** (if using wired CAN transceiver).
4. **Micro-USB Cable** (to flash the ESP32).
5. **Computer with Arduino IDE** installed.

---

## 📡 Part 2: ESP32 JSON API Format

The ESP32 WiFi hotspot serves a REST API at `http://192.168.4.1/data` that returns OBD-II telemetry as JSON:

```json
{
  "rpm": 2450,
  "speed": 63,
  "coolant_temp": 91,
  "engine_load": 42,
  "throttle_position": 18,
  "intake_temp": 35,
  "fuel_level": 65,
  "maf": 12.5,
  "voltage": 13.8,
  "dtc_count": 0,
  "dtc_codes": [],
  "sensor_status": {
    "rpm": true,
    "speed": true,
    "coolant_temp": true,
    "engine_load": true,
    "throttle_position": true,
    "intake_temp": true,
    "fuel_level": true,
    "maf": true,
    "voltage": true
  },
  "timestamp": 123456789
}
```

### Field Descriptions

| Field | Unit | OBD-II PID | Description |
|-------|------|-----------|-------------|
| `rpm` | rev/min | `010C` | Engine revolutions per minute |
| `speed` | km/h | `010D` | Vehicle speed |
| `coolant_temp` | °C | `0105` | Engine coolant temperature |
| `engine_load` | % | `0104` | Calculated engine load |
| `throttle_position` | % | `0111` | Throttle position |
| `intake_temp` | °C | `010F` | Intake air temperature |
| `fuel_level` | % | `012F` | Fuel tank level input |
| `maf` | g/s | `0110` | Mass air flow rate |
| `voltage` | V | `0142` | Control module voltage |
| `dtc_count` | count | — | Number of active trouble codes |
| `dtc_codes` | array | `03` | Active diagnostic trouble codes |
| `sensor_status` | object | — | Per-sensor availability flags |
| `timestamp` | epoch ms | — | ESP32 system time |

---

## 💻 Part 3: ESP32 Firmware (C++)

This firmware connects the ESP32 to the ELM327 Bluetooth adapter, polls OBD-II PIDs, creates a WiFi Access Point, and serves the data as a REST API.

### Step 1: Open Arduino IDE
1. Open Arduino IDE. Go to **Tools ➔ Board ➔ Board Manager** and install the **esp32** board library by Espressif.
2. Under **Tools ➔ Board**, select **ESP32 Dev Module**.

### Step 2: Flash this Firmware Code

Create a new sketch, paste the following code, and upload it to your ESP32:

```cpp
#include <BluetoothSerial.h>
#include <WiFi.h>
#include <WebServer.h>
#include <ArduinoJson.h>

#if !defined(CONFIG_BT_ENABLED) || !defined(CONFIG_BLUEDROID_ENABLED)
#error Bluetooth is not enabled! Please run make menuconfig to enable it
#endif

// ── WiFi AP Configuration ──
const char* AP_SSID = "ESP32_OBD";
const char* AP_PASS = "";  // Open network (no password) for easy connection

// ── Web Server on port 80 ──
WebServer server(80);
BluetoothSerial SerialBT;

// ── OBD-II Telemetry Data ──
struct TelemetryData {
  int rpm = 0;
  int speed = 0;
  int coolant_temp = 0;
  int engine_load = 0;
  int throttle_position = 0;
  int intake_temp = 0;
  int fuel_level = 0;
  float maf = 0.0;
  float voltage = 0.0;
  int dtc_count = 0;
  String dtc_codes = "[]";
  
  // Sensor status flags
  bool rpm_ok = false;
  bool speed_ok = false;
  bool coolant_ok = false;
  bool load_ok = false;
  bool throttle_ok = false;
  bool intake_ok = false;
  bool fuel_ok = false;
  bool maf_ok = false;
  bool voltage_ok = false;
} telemetry;

String ELM327_MAC = "00:1D:A5:68:98:8A"; // REPLACE WITH YOUR ELM327 MAC ADDRESS

void setup() {
  Serial.begin(115200);

  // 1. Start WiFi Access Point
  Serial.println("Starting WiFi AP...");
  WiFi.softAP(AP_SSID, AP_PASS);
  Serial.print("AP IP: ");
  Serial.println(WiFi.softAPIP()); // Should be 192.168.4.1

  // 2. Setup REST API endpoints
  server.on("/data", HTTP_GET, handleDataRequest);
  server.on("/", HTTP_GET, []() {
    server.send(200, "text/plain", "AutoSense ESP32 OBD-II Gateway");
  });
  server.begin();
  Serial.println("HTTP Server started on port 80");

  // 3. Connect to ELM327 via Classic Bluetooth
  Serial.println("Connecting to OBD2 ELM327...");
  SerialBT.begin("ESP32_OBD_Host", true); // Master mode
  
  uint8_t address[6] = {0x00, 0x1D, 0xA5, 0x68, 0x98, 0x8A}; // MAC in hex
  if (SerialBT.connect(address)) {
    Serial.println("Connected to ELM327!");
  } else {
    Serial.println("ELM327 connection failed! Will retry...");
    while(!SerialBT.connect(address)) { delay(1000); }
  }

  // Initialize ELM327 protocol
  sendATCommand("ATZ");     // Reset
  sendATCommand("ATE0");    // Echo off
  sendATCommand("ATSP0");   // Auto protocol
}

void loop() {
  server.handleClient(); // Handle incoming HTTP requests

  // Poll OBD-II PIDs
  pollOBDData();
  
  delay(50); // ~20Hz internal refresh
}

void pollOBDData() {
  // RPM (PID: 010C)
  String rpmHex = queryOBD("010C");
  if (rpmHex.indexOf("41 0C") != -1) {
    telemetry.rpm = parseRPM(rpmHex);
    telemetry.rpm_ok = true;
  }

  // Speed (PID: 010D)
  String speedHex = queryOBD("010D");
  if (speedHex.indexOf("41 0D") != -1) {
    telemetry.speed = parseSingleByte(speedHex, "41 0D");
    telemetry.speed_ok = true;
  }

  // Coolant Temp (PID: 0105)
  String coolantHex = queryOBD("0105");
  if (coolantHex.indexOf("41 05") != -1) {
    telemetry.coolant_temp = parseSingleByte(coolantHex, "41 05") - 40;
    telemetry.coolant_ok = true;
  }

  // Engine Load (PID: 0104)
  String loadHex = queryOBD("0104");
  if (loadHex.indexOf("41 04") != -1) {
    telemetry.engine_load = (parseSingleByte(loadHex, "41 04") * 100) / 255;
    telemetry.load_ok = true;
  }

  // Throttle Position (PID: 0111)
  String throttleHex = queryOBD("0111");
  if (throttleHex.indexOf("41 11") != -1) {
    telemetry.throttle_position = (parseSingleByte(throttleHex, "41 11") * 100) / 255;
    telemetry.throttle_ok = true;
  }

  // Intake Air Temp (PID: 010F)
  String intakeHex = queryOBD("010F");
  if (intakeHex.indexOf("41 0F") != -1) {
    telemetry.intake_temp = parseSingleByte(intakeHex, "41 0F") - 40;
    telemetry.intake_ok = true;
  }

  // Fuel Level (PID: 012F)
  String fuelHex = queryOBD("012F");
  if (fuelHex.indexOf("41 2F") != -1) {
    telemetry.fuel_level = (parseSingleByte(fuelHex, "41 2F") * 100) / 255;
    telemetry.fuel_ok = true;
  }

  // MAF (PID: 0110)
  String mafHex = queryOBD("0110");
  if (mafHex.indexOf("41 10") != -1) {
    telemetry.maf = parseMAF(mafHex);
    telemetry.maf_ok = true;
  }

  // Voltage (PID: 0142)
  String voltHex = queryOBD("0142");
  if (voltHex.indexOf("41 42") != -1) {
    telemetry.voltage = parseVoltage(voltHex);
    telemetry.voltage_ok = true;
  }
}

// ── REST API Handler ──
void handleDataRequest() {
  // Set CORS headers for React Native fetch
  server.sendHeader("Access-Control-Allow-Origin", "*");
  server.sendHeader("Access-Control-Allow-Methods", "GET");
  server.sendHeader("Cache-Control", "no-cache");

  // Build JSON response using ArduinoJson
  StaticJsonDocument<1024> doc;
  
  doc["rpm"] = telemetry.rpm;
  doc["speed"] = telemetry.speed;
  doc["coolant_temp"] = telemetry.coolant_temp;
  doc["engine_load"] = telemetry.engine_load;
  doc["throttle_position"] = telemetry.throttle_position;
  doc["intake_temp"] = telemetry.intake_temp;
  doc["fuel_level"] = telemetry.fuel_level;
  doc["maf"] = telemetry.maf;
  doc["voltage"] = telemetry.voltage;
  doc["dtc_count"] = telemetry.dtc_count;
  
  JsonArray dtcArr = doc.createNestedArray("dtc_codes");
  // Add DTC codes here if any
  
  JsonObject status = doc.createNestedObject("sensor_status");
  status["rpm"] = telemetry.rpm_ok;
  status["speed"] = telemetry.speed_ok;
  status["coolant_temp"] = telemetry.coolant_ok;
  status["engine_load"] = telemetry.load_ok;
  status["throttle_position"] = telemetry.throttle_ok;
  status["intake_temp"] = telemetry.intake_ok;
  status["fuel_level"] = telemetry.fuel_ok;
  status["maf"] = telemetry.maf_ok;
  status["voltage"] = telemetry.voltage_ok;
  
  doc["timestamp"] = millis();

  String response;
  serializeJson(doc, response);
  server.send(200, "application/json", response);
}

// ── OBD Communication Helpers ──
void sendATCommand(String cmd) {
  SerialBT.println(cmd);
  delay(500);
  while(SerialBT.available()) {
    Serial.write(SerialBT.read());
  }
}

String queryOBD(String pid) {
  SerialBT.println(pid);
  unsigned long timeout = millis() + 1000;
  String response = "";
  while(millis() < timeout) {
    if (SerialBT.available()) {
      char c = SerialBT.read();
      if (c == '>') break;
      if (c != '\r' && c != '\n') response += c;
    }
  }
  return response;
}

// ── Hex Parsing Functions ──
int parseRPM(String hexStr) {
  int idx = hexStr.indexOf("41 0C");
  if (idx == -1) return 0;
  String bytes = hexStr.substring(idx + 6);
  bytes.replace(" ", "");
  if (bytes.length() < 4) return 0;
  int a = strtol(bytes.substring(0, 2).c_str(), NULL, 16);
  int b = strtol(bytes.substring(2, 4).c_str(), NULL, 16);
  return ((a * 256) + b) / 4;
}

int parseSingleByte(String hexStr, String prefix) {
  int idx = hexStr.indexOf(prefix);
  if (idx == -1) return 0;
  String bytes = hexStr.substring(idx + prefix.length() + 1);
  bytes.replace(" ", "");
  if (bytes.length() < 2) return 0;
  return strtol(bytes.substring(0, 2).c_str(), NULL, 16);
}

float parseMAF(String hexStr) {
  int idx = hexStr.indexOf("41 10");
  if (idx == -1) return 0;
  String bytes = hexStr.substring(idx + 6);
  bytes.replace(" ", "");
  if (bytes.length() < 4) return 0;
  int a = strtol(bytes.substring(0, 2).c_str(), NULL, 16);
  int b = strtol(bytes.substring(2, 4).c_str(), NULL, 16);
  return ((a * 256) + b) / 100.0;
}

float parseVoltage(String hexStr) {
  int idx = hexStr.indexOf("41 42");
  if (idx == -1) return 0;
  String bytes = hexStr.substring(idx + 6);
  bytes.replace(" ", "");
  if (bytes.length() < 4) return 0;
  int a = strtol(bytes.substring(0, 2).c_str(), NULL, 16);
  int b = strtol(bytes.substring(2, 4).c_str(), NULL, 16);
  return ((a * 256) + b) / 1000.0;
}
```

### Required Arduino Libraries
- **ArduinoJson** (by Benoît Blanchon) — Install via Library Manager
- **ESP32 Board Support** — Install via Board Manager

---

## 🚗 Part 4: Step-by-Step Live Testing Procedure

Follow these steps to run the entire project in a real car:

1. **Plug in the OBD-II Adapter**:
   Plug your ELM327 Bluetooth adapter into your car's OBD-II port (typically located under the dashboard on the driver's side). Turn the car's key to **ON** or start the engine to power the port.

2. **Find ELM327 MAC Address**:
   Turn on Bluetooth on your computer/phone and search for nearby devices. Note down the MAC address of the adapter (e.g., `00:1D:A5:68:98:8A`).

3. **Flash the ESP32**:
   Open the Arduino sketch, paste the MAC address of your ELM327 into the `ELM327_MAC` variable, connect your ESP32 to your PC, and click **Upload**.

4. **Power the ESP32 in the Car**:
   Once flashed, take the ESP32 to the car and power it using a micro-USB cable connected to a USB car charger adapter.

5. **Connect Phone to ESP32 WiFi**:
   Open your phone's WiFi settings and connect to the **ESP32_OBD** network. The ESP32 creates an open access point (no password).

6. **Open the Mobile App**:
   Run the AutoSense React Native app on your smartphone.

7. **Connect in the App**:
   Navigate to the **Connect** screen in the app. Tap **Connect**.
   - The app will attempt to reach `http://192.168.4.1/data`
   - On success, it begins continuous polling for live telemetry
   - The Dashboard, Sensors, and AI Analysis screens update in real-time
   - The on-device ML classifier runs on every data read and classifies vehicle health

8. **Verify Data Flow**:
   - Check the **Sensors** tab — all 9 sensor status indicators should show **ACTIVE**
   - Check the **Dashboard** — RPM, speed, coolant, voltage should update live
   - Check the **Analysis** tab — AI health classification should show Good/Maintenance/Critical

---

## 🧠 Part 5: ML Classification

The app runs an on-device rule-based classifier that analyzes sensor data and classifies vehicle health into:

| State | Label | Description |
|-------|-------|-------------|
| `good` | Good Condition | All sensors within normal ranges |
| `maintenance` | Requires Maintenance | Some parameters outside optimal range |
| `critical` | Requires Immediate Diagnosis | Critical thresholds exceeded or DTCs present |

### Classification Thresholds

| Parameter | Normal | Warning | Critical |
|-----------|--------|---------|----------|
| Coolant Temp | 75-100°C | 100-115°C | >115°C |
| RPM | 600-5500 | 5500-6500 | >6500 |
| Engine Load | 0-85% | 85-95% | >95% |
| Voltage | 13.0-14.8V | 12.0-13.0V or >15.5V | <11.5V |
| Fuel Level | >10% | 5-10% | <5% |

### Future: TFLite Model Integration

The app is structured to support a drop-in TFLite model:
1. Train a model with 10 input features (normalized sensor values)
2. Output: 3 probabilities [good, maintenance, critical]
3. Save as `assets/model/vehicle_health.tflite`
4. Install `react-native-fast-tflite` and uncomment the TFLite code in `src/ml/VehicleHealthClassifier.js`
