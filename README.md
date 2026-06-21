# 🛠️ ScanForge (v1.7.0)

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](https://opensource.org/licenses/MIT)
[![Platform: Web & Desktop](https://img.shields.io/badge/Platform-Web%20%7C%20Desktop-purple.svg)](#)
[![Built with Electron](https://img.shields.io/badge/Built%20with-Electron%20%7C%20Vanilla%20JS-green.svg)](#)

**ScanForge** is a premium, free, and fully customizable custom barcode and QR code designer. It features modern design elements, batch printing capabilities, offline-first local rendering, Google sync integration for cloud-based configurations, and is available both as a web application and a native desktop application.

---

## ✨ Key Features

### 1. Modular Workspaces
*   **Single Label Designer:** Design and print individual labels instantly with a live interactive canvas.
*   **Batch Spreadsheet Matrix:** Manage and design multiple labels simultaneously using spreadsheet rows or imported data.

### 2. Extensive Symbology Support
*   **Linear Barcodes:**
    *   Code 128 (Alphanumeric - Recommended)
    *   Code 39 (Alphanumeric)
    *   EAN-13 & EAN-8 (Retail barcode standards)
    *   UPC-A (Standard Retail)
    *   ITF-14 (Interleaved 2 of 5 shipping cartons)
    *   MSI / Modified Plessey
    *   Pharmacode (Pharmaceutical)
    *   Codabar
*   **2D QR Codes:**
    *   **Simple QR:** Standard text, URLs, or static data.
    *   **Dynamic QR Code:** Editable and trackable shortlinks (requires free ScanForge cloud login). Perfect for dynamic routing.
    *   **Wi-Fi QR:** Auto-connect to networks with SSID, password, and security type parameters.
    *   **SMS & Email QR:** Generate SMS shortcodes or drafts with prefilled fields.

### 3. Pixel-Perfect Customization
*   **Dynamic Headers & Footers:** Add multiple custom text elements above or below your barcode, styled individually.
*   **Images & Logos:** Upload custom brand logos or icons and place them anywhere on the label.
*   **Flexible Layouts:** Adjust corner radius, internal padding, bar width/height, QR size, offsets, font sizes, colors, and inner background fills.
*   **Physical Presets:** Standard presets like `70x30 mm`, `50x25 mm`, `100x50 mm`, `100x150 mm (4"x6")`, `1.5"x1.0"`, and `3.0"x2.0"` in millimeters, inches, or pixels.

### 4. Advanced Printing & Offline Output
*   **Multiple Layout Modes:**
    *   *Single Label Roll:* For label printers (Dymo, Zebra, etc.).
    *   *Multi-Label Grid Sheet:* For printing multiple labels on a single A4 or Letter page.
*   **Silent Printing:** Native Electron support for headless silent printing directly to specialized thermal printers.

### 5. Import/Export & Cloud Integration
*   **Design Packages (`.sfd`):** Export complete designs, layouts, settings, and datasets as a ScanForge Design File. Open them instantly to resume work.
*   **CSV Import/Export:** Import bulk database rows or export your matrix design directly as a spreadsheet.
*   **Sequence Generator:** Automatically generate serial numbers, ranges, or random batches of barcodes.
*   **Google Auth & Cloud Sync:** Log in with Google to synchronize dynamic redirect targets and access past designs seamlessly.

---

## 🛠️ Technology Stack

*   **Core:** HTML5, CSS3 (Responsive glassmorphism design, custom CSS themes), ES6+ JavaScript.
*   **Local Rendering (Offline-ready):**
    *   [JsBarcode](https://github.com/lindell/JsBarcode) for linear barcodes.
    *   [QRCode.js](https://github.com/davidshimjs/qrcodejs) for 2D matrix rendering.
*   **Desktop Shell:** Electron (v31.0.0) with Context Bridge, preload isolation, and native print integrations.
*   **Packaging:** `electron-builder` for offline desktop binary compilation.
*   **Database & Syncing:** Firebase Authentication & Firestore (online database integration).

---

## 🚀 Getting Started

### Development
To run ScanForge locally in development mode:

1. Clone this repository:
   ```bash
   git clone https://github.com/numanmalik999/barcode-designer.git
   cd barcode-designer
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Start the Electron application:
   ```bash
   npm start
   ```

### Building & Packaging
To build installers and ship binaries:

*   **Auto-update version & Package native build:**
    ```bash
    npm run ship
    ```
*   **Build the Windows Setup installer (`.exe`):**
    ```bash
    npm run dist
    ```
    This generates an installer named `ScanForge-Setup.exe` inside the `dist` directory with automatic `.sfd` file association support.

---

## 📂 File Structure

*   `index.html` — The main designer dashboard.
*   `app.js` — All renderer processes, label rendering engine, CSV parser, and layout manager.
*   `styles.css` — High-quality dark/light modern UI design.
*   `main.js` — Electron main process setup (handles desktop native behaviors, silent printing, and chrome app auth bridge).
*   `preload.js` — Safe IPC interface connecting frontend UI and main processes.
*   `auth.html` — Google Authentication handler.
*   `package.json` — Dependency management and builder configuration.

---

## 📄 License

This project is licensed under the MIT License. See [LICENSE](LICENSE) or package details for info.
