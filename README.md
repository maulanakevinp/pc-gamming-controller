# PC Gaming Controller

Aplikasi Android untuk mengubah HP menjadi **kontroler game PC** sekaligus **touchpad & keyboard nirkabel** (gamepad, setir balap, yoke penerbangan, layout shooter, dan touchpad + keyboard).
Dibangun dengan **React Native 0.88**.

## Fitur

- 🎮 **5 template layout**
  - **Gamepad** — dual analog stick, D-Pad, tombol A/B/X/Y, LB/RB, pedal analog **LT/RT**, **Back/Start**, dan **L3/R3**.
  - **Racing** — setir multi-putaran (**270° / 900° ETS2 / 1800°**) dengan auto-center halus & indikator putaran, pedal gas & rem, gigi + handbrake.
  - **Flight** — throttle, rudder, yoke, dan tombol fungsi.
  - **Shooter/FPS** — stick gerak + touchpad untuk melihat (look), tombol fire/aim.
  - **Touchpad & Keyboard** *(mode vertikal / portrait)* — touchpad di bagian atas (geser kursor, ketuk klik kiri, 2 jari untuk scroll & klik kanan, serta tombol klik kiri/tengah/kanan) dan keyboard PC di bagian bawah lengkap dengan tombol **Windows**, **Tab**, **Ctrl**, **Alt**, **Esc**, **Del**, **Home/End**, mode simbol `?123`, dan **Panah (`◀ ▲ ▼ ▶`)**.
- ⚙️ **Kalibrasi per sumbu** — atur deadzone, linearitas, dan batas min/max untuk tiap sumbu (`LX`, `LY`, `RX`, `RY`, `LT`, `RT`, `STEER`) lengkap dengan pratinjau kurva respons yang langsung diterapkan ke input yang dikirim ke PC. Bisa dibuka dari layar utama maupun langsung dari header kontroler.
- 🖐️ **Multi-touch** — beberapa kontrol (mis. stick, pedal, dan tombol aksi) bisa ditekan bersamaan.
- 📡 **Komunikasi WebSocket** ke PC (input kontroler hingga 60 kali/detik, serta event mouse & keyboard real-time).
- 🌙 **Layar penuh (Immersive Fullscreen)** bertema gelap — menyembunyikan status bar notifikasi & tombol navigasi Android, serta berganti orientasi otomatis (**landscape** untuk kontroler game, **portrait** untuk Touchpad & Keyboard).

## Struktur Proyek

```
├── App.tsx                                 # Navigasi layar, sinkronisasi kalibrasi & orientasi
├── android/app/src/main/java/com/pcgamingcontroller/
│   ├── MainActivity.kt                     # Mode fullscreen (immersive sticky system bars)
│   ├── OrientationModule.kt                # Native module ganti orientasi portrait/landscape
│   └── OrientationPackage.kt               # Registrasi OrientationModule
├── src/
│   ├── theme.js                            # Warna, radius, spacing, ukuran font
│   ├── utils/
│   │   ├── calibration.js                  # Kurva kalibrasi per sumbu (deadzone, linearitas, min/max)
│   │   └── orientation.js                  # Wrapper JS untuk kunci orientasi layar
│   ├── components/
│   │   ├── TouchSurface.js                 # Wadah multi-touch penuh layar
│   │   ├── useTouchGesture.js              # Hook sentuh multi-touch & fallback single-touch
│   │   ├── Joystick.js                     # Analog stick (gerak penuh -1..1)
│   │   ├── Dpad.js                         # Tombol arah
│   │   ├── SteeringWheel.js                # Setir yang bisa diputar
│   │   ├── VerticalSlider.js               # Pedal / trigger (LT, RT, gas, rem, throttle)
│   │   ├── HorizontalSlider.js             # Slider untuk kalibrasi
│   │   ├── Touchpad.js                     # Touchpad kamera (FPS)
│   │   ├── ActionButton.js                 # Tombol aksi multi-touch
│   │   └── LayoutHeader.js                 # Header layar kontroler + pintasan Kalibrasi
│   ├── screens/
│   │   ├── HomeScreen.js                   # Pemilihan template, pintasan Kalibrasi & Koneksi
│   │   ├── ConnectScreen.js                # Input IP & port server
│   │   ├── CalibrationScreen.js            # Kalibrasi deadzone, linearitas & batas min/max per sumbu
│   │   ├── GamepadScreen.js                # Gamepad lengkap (ABXY, LB/RB, LT/RT, Back/Start, L3/R3)
│   │   ├── RacingScreen.js                 # Kontroler balap
│   │   ├── FlightScreen.js                 # Kontroler pesawat
│   │   ├── ShooterScreen.js                # Kontroler FPS
│   │   └── TouchpadKeyboardScreen.js       # Touchpad + keyboard PC vertikal (portrait)
│   └── net/
│       └── ControllerClient.js             # Klien WebSocket (gamepad, mouse, keyboard) + hook
├── __tests__/                              # Unit test Jest (App, kalibrasi, mouse & keyboard)
└── pc-server/                              # Aplikasi penerima di PC
    ├── server.js                           # Server Node.js (logging input, mouse & keyboard)
    └── vgamepad_server.py                  # Server Python: virtual Xbox 360 + mouse & keyboard Windows
```

## 1. Menjalankan Aplikasi Android

```powershell
# Set environment (sekali saja)
$env:ANDROID_HOME="D:\Android\Sdk"
$env:JAVA_HOME="D:\Program Files\Android\Android Studio\jbr"

# Jalankan Metro bundler (terminal 1)
npm start

# Build & install ke emulator/HP (terminal 2)
npm run android
```

## 2. Menjalankan Server di PC

### Opsi A — Node.js (mode debug/logging)

Cocok untuk menguji koneksi; input kontroler, mouse, dan keyboard hanya ditampilkan di terminal.

```powershell
cd pc-server
npm install
npm start
```

Terminal akan menampilkan alamat, mis. `ws://192.168.1.10:9001`.

### Opsi B — Python + Virtual Xbox 360 Controller & Mouse/Keyboard Windows

Cocok untuk langsung mengendalikan game maupun desktop Windows.

1. Install driver **ViGEmBus** (dibutuhkan untuk virtual gamepad): <https://github.com/nefarius/ViGEmBus/releases>
2. `pip install websockets vgamepad`
3. Jalankan server:
   ```powershell
   cd pc-server
   python vgamepad_server.py
   ```

- Game akan mendeteksi **"Xbox 360 Controller"** baru (termasuk trigger analog `LT`/`RT` pada *Z Axis*, `Back`/`Start`, dan `L3`/`R3`).
- Fitur **Touchpad & Keyboard** langsung menggerakkan kursor mouse, klik, scroll, dan mengetik di Windows menggunakan Win32 `SendInput` bawaan Python (`ctypes`, tanpa paket tambahan).

## 3. Menghubungkan

1. Pastikan HP dan PC berada di **jaringan Wi-Fi yang sama**.
2. Buka aplikasi → ikon ⚙ → masukkan IP PC dan port `9001`.
3. Ketuk **Hubungkan** sampai indikator menjadi **ONLINE** / **Terhubung**.
4. Pilih template (atau buka **Kalibrasi** untuk menyesuaikan sensitivitas sumbu) dan mulai gunakan.

## Format Data

Aplikasi mengirim pesan JSON melalui WebSocket dengan 3 tipe:

### 1. Input Kontroler (`type: "input"`)
```json
{
  "type": "input",
  "seq": 128,
  "ts": 1730000000000,
  "axes": { "lx": 0.5, "ly": -0.2, "rx": 0, "ry": 0, "lt": 1, "rt": 0, "steer": -0.3 },
  "buttons": { "A": true, "RB": false, "L3": false, "R3": false, "back": false, "start": false },
  "dpad": { "up": true, "down": false, "left": false, "right": false }
}
```

### 2. Mouse (`type: "mouse"`)
```json
{ "type": "mouse", "action": "move", "dx": 12, "dy": -8, "seq": 129, "ts": 1730000000010 }
{ "type": "mouse", "action": "click", "button": "left", "seq": 130, "ts": 1730000000020 }
{ "type": "mouse", "action": "scroll", "dy": -2, "seq": 131, "ts": 1730000000030 }
```

### 3. Keyboard (`type: "keyboard"`)
```json
{ "type": "keyboard", "action": "tap", "key": "win", "modifiers": [], "seq": 132, "ts": 1730000000040 }
{ "type": "keyboard", "action": "tap", "key": "c", "modifiers": ["ctrl"], "seq": 133, "ts": 1730000000050 }
```

## Pengujian & Lint

```powershell
npm test
npm run lint
```

## Catatan Pengembangan

- Emulator default (x86_64): build pertama akan mengompilasi native code untuk 4 ABI
  sehingga lama. Untuk mempercepat, set hanya ABI emulator di
  `android/gradle.properties`:

  ```properties
  reactNativeArchitectures=x86_64
  ```

  Hapus batasan itu saat membangun untuk HP fisik (arm64-v8a).
