/* ==========================================================================
   BARCODEFORGE APPLICATION CONTROLLER - MODULAR & DYNAMIC UPGRADES
   ========================================================================== */

document.addEventListener("DOMContentLoaded", () => {
    
    // Automatically display version number from package.json/electron
    if (window.electronAPI && window.electronAPI.getVersion) {
        window.electronAPI.getVersion().then(version => {
            const versionBadge = document.querySelector('.badge');
            if (versionBadge) versionBadge.textContent = `v${version}`;
        }).catch(() => {
            fallbackFetchVersion();
        });
    } else {
        fallbackFetchVersion();
    }

    function fallbackFetchVersion() {
        fetch('package.json')
            .then(res => res.json())
            .then(pkg => {
                const versionBadge = document.querySelector('.badge');
                if (versionBadge) versionBadge.textContent = `v${pkg.version}`;
            })
            .catch(err => console.warn('Could not fetch version:', err));
    }
    
    /* ==========================================================================
       GOOGLE CLOUD FIRESTORE / FIREBASE PRODUCTION CONFIGURATION
       To connect ScanForge to a live database in production:
       1. Create a Firebase project in the Google Firebase Console (console.firebase.google.com)
       2. Enable Firestore Database and Google Authentication under "Build"
       3. Register a Web App, and copy-paste your Config credentials below!
       ========================================================================== */
    const firebaseConfig = {
        apiKey: "AIzaSyA1zRNOhhrhUlEJuvRgFWqitHVBVF4pMWA",
        authDomain: "scanforge-designe.firebaseapp.com",
        projectId: "scanforge-designe",
        storageBucket: "scanforge-designe.firebasestorage.app",
        messagingSenderId: "142304179221",
        appId: "1:142304179221:web:1086dbadc10ca7be244a1c",
        measurementId: "G-MV696BY2KW"
    };

    // Client-side dynamic redirection routing
    const path = window.location.pathname; // e.g. "/r/sf-1001"
    if (path.startsWith("/r/")) {
        const code = path.split("/r/")[1].toUpperCase(); // e.g. "SF-1001"
        handleIncomingRedirect(code);
        return; // Stop loading normal editing dashboard UI
    }

    function handleIncomingRedirect(code) {
        // 1. Render a beautiful full-screen loading state on the page
        document.body.innerHTML = `
            <div style="display: flex; flex-direction: column; align-items: center; justify-content: center; height: 100vh; background-color: #080c14; color: #f8fafc; font-family: 'Inter', sans-serif;">
                <div style="text-align: center;">
                    <div style="display: inline-block; width: 48px; height: 48px; border: 4px solid rgba(59, 130, 246, 0.1); border-top-color: #3b82f6; border-radius: 50%; animation: spin 1s linear infinite; margin-bottom: 24px;"></div>
                    <style>
                        @keyframes spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }
                    </style>
                    <h2 style="font-family: 'Outfit', sans-serif; font-size: 1.4rem; font-weight: 600; margin-bottom: 8px;">Connecting to Secure Link...</h2>
                    <p style="color: #94a3b8; font-size: 0.9rem; margin-bottom: 4px;">Dynamic Code: <span style="font-family: monospace; color: #3b82f6; font-weight: 600;">${code}</span></p>
                    <p style="color: #64748b; font-size: 0.8rem;">You are being redirected securely by ScanForge Labs</p>
                </div>
            </div>
        `;
        
        // 2. Fetch destination from Firestore
        let destinationUrl = "https://barcode-designer-ecru.vercel.app/"; // fallback
        
        // Try live database first
        if (firebaseConfig.apiKey && typeof firebase !== "undefined") {
            try {
                firebase.initializeApp(firebaseConfig);
                const db = firebase.firestore();
                
                db.collection("dynamic_links").doc(code).get()
                    .then((doc) => {
                        if (doc.exists) {
                            const data = doc.data();
                            destinationUrl = data.dest;
                            
                            // Increment scan count and history in Firestore
                            const currentScans = data.scans || 0;
                            const history = data.history || [0, 0, 0, 0, 0, 0, 0];
                            history[6]++; // Today's scan count
                            
                            db.collection("dynamic_links").doc(code).update({
                                scans: currentScans + 1,
                                history: history
                            }).then(() => {
                                console.log("ScanForge: Redirect scan count successfully recorded.");
                                window.location.replace(destinationUrl);
                            }).catch(() => {
                                // proceed regardless of logging success
                                window.location.replace(destinationUrl);
                            });
                        } else {
                            // Link not found, fallback to local storage
                            console.warn("ScanForge: Code not found in Firestore. Trying local storage fallback.");
                            const savedLinks = localStorage.getItem("scanforge_dynamic_links");
                            if (savedLinks) {
                                const parsed = JSON.parse(savedLinks);
                                const localLnk = parsed.find(l => l.code === code);
                                if (localLnk) {
                                    destinationUrl = localLnk.dest;
                                }
                            }
                            window.location.replace(destinationUrl);
                        }
                    })
                    .catch((err) => {
                        console.error("ScanForge: Firestore fetch error during redirection.", err);
                        window.location.replace(destinationUrl);
                    });
            } catch (err) {
                console.error("ScanForge: Firebase initialize exception.", err);
                window.location.replace(destinationUrl);
            }
        } else {
            // Local fallback if no Firebase config exists
            const savedLinks = localStorage.getItem("scanforge_dynamic_links");
            if (savedLinks) {
                const parsed = JSON.parse(savedLinks);
                const localLnk = parsed.find(l => l.code === code);
                if (localLnk) {
                    destinationUrl = localLnk.dest;
                }
            }
            window.location.replace(destinationUrl);
        }
    }

    // QRCode Offline Fallback
    if (typeof window.QRCode === "undefined") {
        console.warn("ScanForge: QRCode library not loaded. Setting up offline fallback.");
        window.QRCode = {
            toDataURL: function(text, options = {}) {
                return new Promise((resolve) => {
                    const canvas = document.createElement("canvas");
                    canvas.width = 250;
                    canvas.height = 250;
                    const ctx = canvas.getContext("2d");
                    const darkColor = (options.color && options.color.dark) ? options.color.dark : "#000000";
                    const lightColor = (options.color && options.color.light) ? options.color.light : "#ffffff";
                    
                    // Fill background
                    ctx.fillStyle = lightColor;
                    ctx.fillRect(0, 0, 250, 250);
                    
                    // Determine grid size (25x25)
                    const gridSize = 25;
                    const cellSize = Math.floor(220 / gridSize);
                    const offset = Math.floor((250 - (gridSize * cellSize)) / 2);
                    
                    ctx.fillStyle = darkColor;
                    
                    // Helper to draw a pixel block
                    function drawCell(r, c) {
                        ctx.fillRect(offset + c * cellSize, offset + r * cellSize, cellSize, cellSize);
                    }
                    
                    // Helper to draw a position finder pattern
                    function drawFinderPattern(row, col) {
                        for (let r = 0; r < 7; r++) {
                            for (let c = 0; c < 7; c++) {
                                const isBorder = (r === 0 || r === 6 || c === 0 || c === 6);
                                const isCenter = (r >= 2 && r <= 4 && c >= 2 && c <= 4);
                                if (isBorder || isCenter) {
                                    ctx.fillRect(offset + (col + c) * cellSize, offset + (row + r) * cellSize, cellSize, cellSize);
                                }
                            }
                        }
                    }
                    
                    // 1. Draw three position finder patterns
                    drawFinderPattern(0, 0); // Top-left
                    drawFinderPattern(0, gridSize - 7); // Top-right
                    drawFinderPattern(gridSize - 7, 0); // Bottom-left
                    
                    // 2. Draw alignment pattern
                    for (let r = 0; r < 5; r++) {
                        for (let c = 0; c < 5; c++) {
                            const isBorder = (r === 0 || r === 4 || c === 0 || c === 4);
                            const isCenter = (r === 2 && c === 2);
                            if (isBorder || isCenter) {
                                    ctx.fillRect(offset + (gridSize - 9 + c) * cellSize, offset + (gridSize - 9 + r) * cellSize, cellSize, cellSize);
                            }
                        }
                    }
                    
                    // 3. Generate deterministic pseudo-random modules based on text hash
                    let hash = 0;
                    for (let i = 0; i < text.length; i++) {
                        hash = ((hash << 5) - hash) + text.charCodeAt(i);
                        hash |= 0;
                    }
                    
                    let prngState = Math.abs(hash || 123456789);
                    function nextPseudoRandom() {
                        prngState = (1103515245 * prngState + 12345) % 2147483648;
                        return prngState / 2147483648;
                    }
                    
                    for (let r = 0; r < gridSize; r++) {
                        for (let c = 0; c < gridSize; c++) {
                            const isTopLeft = (r < 8 && c < 8);
                            const isTopRight = (r < 8 && c >= gridSize - 8);
                            const isBottomLeft = (r >= gridSize - 8 && c < 8);
                            const isAlignment = (r >= gridSize - 10 && r < gridSize - 4 && c >= gridSize - 10 && c < gridSize - 4);
                            
                            if (isTopLeft || isTopRight || isBottomLeft || isAlignment) {
                                continue;
                            }
                            
                            if (nextPseudoRandom() < 0.5) {
                                drawCell(r, c);
                            }
                        }
                    }
                    
                    // 4. Draw tiny offline text banner in center
                    ctx.fillStyle = lightColor;
                    ctx.fillRect(50, 110, 150, 30);
                    ctx.strokeStyle = darkColor;
                    ctx.lineWidth = 1;
                    ctx.strokeRect(50, 110, 150, 30);
                    
                    ctx.fillStyle = darkColor;
                    ctx.font = "bold 9px sans-serif";
                    ctx.textAlign = "center";
                    ctx.textBaseline = "middle";
                    ctx.fillText("QR OFFLINE (SIMULATED)", 125, 125);
                    
                    resolve(canvas.toDataURL());
                });
            }
        };
    }

    
    // Constants
    const PX_PER_MM = 3.779527559; // Scale factor (1mm at 96 DPI)
    const PX_PER_INCH = 96.0;

    // Core Application State
    const state = {
        theme: "light",
        workspaceMode: "single", // single, batch
        zoom: 100, // percentage
        selectedItemId: 1, // active item in designer
        selectedElementId: "barcode", // Currently focused visual card element
        
        // Label dimensions
        unit: "mm",
        preset: "70x30",
        width: 70.0,
        height: 30.0,
        padding: 12, // pixels
        radius: 4,  // pixels
        labelBg: "#ffffff",
        borderStyle: "solid", // solid, dashed, none
        singlePrintQty: 1,
        
        // Barcode Parameters
        barcodeValue: "BF-987654",
        symbology: "CODE128",
        codeCategory: "barcode",
        barWidth: 2,
        barHeight: 50,
        qrSize: 100,
        showText: true, // Display barcode number text under bars
        textBold: false, // Display barcode number text in bold font
        textSize: 14,
        barcodeColor: "#000000",
        barcodeBg: "#ffffff",
        
        // Barcode absolute coordinate positions (Percentages)
        barcodeX: 10, 
        barcodeY: 28,
        barcodeWidth: 80,
        
        // Dynamic Headers and Footers
        textFields: [
            {
                id: "header",
                name: "Header",
                content: "SCANFORGE LABS",
                position: "above", 
                size: 14,
                weight: "600",
                align: "center",
                spacing: 4,
                enabled: true,
                collapsed: false,
                x: 5,   // Percentage X (left)
                y: 8,   // Percentage Y (top)
                width: 90 // Percentage Width
            },
            {
                id: "footer",
                name: "Footer",
                content: "* PRE-RELEASE VERSION *",
                position: "below",
                size: 11,
                weight: "400",
                align: "center",
                spacing: 6,
                enabled: true,
                collapsed: false,
                x: 5,
                y: 78,
                width: 90
            }
        ],

        // Printing Config
        printMode: "roll", // roll, grid
        gridCols: 3,
        gridRows: 7,
        gridGapX: 2, // mm
        gridGapY: 0, // mm
        gridMarginTop: 10, // mm
        gridMarginLeft: 10, // mm
        gridShowCutLines: true,

        // Batch Database (Spreadsheet Matrix)
        batchItems: [],

        // Dynamic Links Registry & Analytics dataset
        dynamicLinks: [],

        // User authentication state
        isAuthenticated: false,
        userProfile: null,
        imageFields: [],
        currentFilePath: null
    };

    // DOM Elements
    const elements = {
        html: document.documentElement,
        appContainer: document.getElementById("app-container-el"),
        themeToggle: document.getElementById("theme-toggle"),
        btnModeSingle: document.getElementById("btn-mode-single"),
        btnModeBatch: document.getElementById("btn-mode-batch"),
        tabButtons: document.querySelectorAll(".tab-btn"),
        tabContents: document.querySelectorAll(".tab-content"),
        
        // Inputs: Barcode
        barcodeValueInput: document.getElementById("barcode-value"),
        barcodeSymbology: document.getElementById("barcode-symbology"),
        barcodeBarWidth: document.getElementById("barcode-bar-width"),
        barcodeBarHeight: document.getElementById("barcode-bar-height"),
        barcodeShowNumber: document.getElementById("barcode-show-number"),
        barcodeTextBold: document.getElementById("barcode-text-bold"),
        barcodeTextBoldSync: document.getElementById("barcode-text-bold-sync"),
        barcodeTextSize: document.getElementById("barcode-text-size"),
        barcodeColor: document.getElementById("barcode-color"),
        barcodeColorHex: document.getElementById("barcode-color-hex"),
        barcodeBg: document.getElementById("barcode-bg"),
        barcodeBgHex: document.getElementById("barcode-bg-hex"),
        barcodeOffsetX: document.getElementById("barcode-offset-x"),
        barcodeOffsetY: document.getElementById("barcode-offset-y"),
        
        // Adaptive parameter element DOMs
        barcodeParamsHeader: document.getElementById("barcode-params-header"),
        barcodeDimensionsRow: document.getElementById("barcode-dimensions-row"),
        barcodeTextSizeRow: document.getElementById("barcode-text-size-row"),
        barcodeTextSizeField: document.getElementById("barcode-text-size-field"),
        barcodeColorLabel: document.getElementById("barcode-color-label"),
        barcodeBgLabel: document.getElementById("barcode-bg-label"),
        qrcodeSize: document.getElementById("qrcode-size"),
        qrcodeDimensionsRow: document.getElementById("qrcode-dimensions-row"),
        
        // QR dynamic sub-form inputs
        codeCategoryControl: document.getElementById("code-category-control"),
        barcodeFormatGroup: document.getElementById("barcode-format-group"),
        qrcodeFormatGroup: document.getElementById("qrcode-format-group"),
        qrcodeSymbology: document.getElementById("qrcode-symbology"),
        barcodeValueGroup: document.getElementById("barcode-value-group"),
        barcodeValueLabel: document.getElementById("barcode-value-label"),
        qrDynamicInputs: document.getElementById("qr-dynamic-inputs"),
        qrSubformWifi: document.getElementById("qr-subform-wifi"),
        qrSubformSms: document.getElementById("qr-subform-sms"),
        qrSubformEmail: document.getElementById("qr-subform-email"),
        qrWifiSsid: document.getElementById("qr-wifi-ssid"),
        qrWifiPass: document.getElementById("qr-wifi-pass"),
        qrWifiSec: document.getElementById("qr-wifi-sec"),
        qrSmsPhone: document.getElementById("qr-sms-phone"),
        qrSmsMsg: document.getElementById("qr-sms-msg"),
        qrEmailTo: document.getElementById("qr-email-to"),
        qrEmailSub: document.getElementById("qr-email-sub"),
        qrEmailBody: document.getElementById("qr-email-body"),
        
        // Custom Fields inputs
        btnAddHeader: document.getElementById("btn-add-header"),
        btnAddFooter: document.getElementById("btn-add-footer"),
        btnAddImage: document.getElementById("btn-add-image"),
        imageFileInput: document.getElementById("image-file-input"),
        dynamicFieldsList: document.getElementById("dynamic-fields-list"),

        // Inputs: Layout Dimensions
        labelUnit: document.getElementById("label-unit"),
        labelPreset: document.getElementById("label-preset"),
        labelWidth: document.getElementById("label-width"),
        labelHeight: document.getElementById("label-height"),
        labelPadding: document.getElementById("label-padding"),
        labelRadius: document.getElementById("label-radius"),
        cardBg: document.getElementById("card-bg"),
        cardBgHex: document.getElementById("card-bg-hex"),
        cardBorderShow: document.getElementById("card-border-show"),

        // Inputs: Printing Layout
        printMode: document.getElementById("print-mode"),
        printRollSettings: document.getElementById("print-roll-settings"),
        printGridSettings: document.getElementById("print-grid-settings"),
        gridPreset: document.getElementById("grid-preset"),
        gridCols: document.getElementById("grid-cols"),
        gridRows: document.getElementById("grid-rows"),
        gridGapX: document.getElementById("grid-gap-x"),
        gridGapY: document.getElementById("grid-gap-y"),
        gridMarginTop: document.getElementById("grid-margin-top"),
        gridMarginLeft: document.getElementById("grid-margin-left"),
        gridShowCutLines: document.getElementById("grid-show-cut-lines"),

        // Canvas Designer elements
        viewport: document.getElementById("viewport"),
        rulerH: document.getElementById("ruler-h"),
        rulerV: document.getElementById("ruler-v"),
        labelWrapper: document.getElementById("label-wrapper"),
        labelCard: document.getElementById("label-card"),
        canvasFieldsAbove: document.getElementById("canvas-fields-above"),
        canvasFieldsBelow: document.getElementById("canvas-fields-below"),
        barcodeElement: document.getElementById("barcode-element"),
        qrcodeElement: document.getElementById("qrcode-element"),
        barcodeErrorMsg: document.getElementById("barcode-error-msg"),
        labelDimDisplay: document.getElementById("label-dimension-display"),
        dpiScaleDisplay: document.getElementById("dpi-scale-display"),
        zoomIndicator: document.getElementById("zoom-indicator"),
        btnZoomIn: document.getElementById("btn-zoom-in"),
        btnZoomOut: document.getElementById("btn-zoom-out"),
        btnZoomFit: document.getElementById("btn-zoom-fit"),
        btnPrintSingle: document.getElementById("btn-print-single"),
        singlePrintQty: document.getElementById("single-print-qty"),
        btnQtyMinus: document.getElementById("btn-qty-minus"),
        btnQtyPlus: document.getElementById("btn-qty-plus"),
        btnPrintSingleText: document.getElementById("btn-print-single-text"),
        headerBtnSave: document.getElementById("header-btn-save"),
        headerBtnSaveAs: document.getElementById("header-btn-save-as"),
        batchStickersCount: document.getElementById("batch-stickers-count"),
        btnPrintBatchText: document.getElementById("btn-print-batch-text"),
        printTabStickersCount: document.getElementById("print-tab-stickers-count"),
        printTabModeInfo: document.getElementById("print-tab-mode-info"),

        // Bottom Spreadsheet Panel elements
        bottomPanel: document.getElementById("bottom-panel"),
        panelToggleBtn: document.getElementById("panel-toggle-btn"),
        batchCount: document.getElementById("batch-count"),
        batchTableHead: document.getElementById("batch-table-head"),
        batchTableBody: document.getElementById("batch-table-body"),
        manualData: document.getElementById("manual-data"),
        manualDynamicFields: document.getElementById("manual-dynamic-fields-inputs"),
        btnAddManual: document.getElementById("btn-add-manual"),
        btnClearBatch: document.getElementById("btn-clear-batch"),
        btnCsvTrigger: document.getElementById("header-btn-import"),
        csvFileInput: document.getElementById("csv-file-input"),
        csvDropZone: document.getElementById("csv-drop-zone"),
        btnOpenSequence: document.getElementById("btn-open-sequence"),
        btnPrintBatch: document.getElementById("btn-print-batch"),
        
        // New Design Modal Elements
        newDesignModal: document.getElementById("new-design-modal"),
        btnCloseNewModal: document.getElementById("btn-close-new-modal"),
        btnCancelNewModal: document.getElementById("btn-cancel-new-modal"),
        btnConfirmNewDesign: document.getElementById("btn-confirm-new-design"),
        btnHeaderNew: document.getElementById("header-btn-new"),
        newPreset: document.getElementById("new-preset"),
        newUnit: document.getElementById("new-unit"),
        newWidth: document.getElementById("new-width"),
        newHeight: document.getElementById("new-height"),
        newRadius: document.getElementById("new-radius"),
        
        // Sequence Generator Modal Elements
        sequenceModal: document.getElementById("sequence-modal"),
        btnCloseModal: document.getElementById("btn-close-modal"),
        btnCancelModal: document.getElementById("btn-cancel-modal"),
        btnConfirmSequence: document.getElementById("btn-confirm-sequence"),
        seqPrefix: document.getElementById("seq-prefix"),
        seqSuffix: document.getElementById("seq-suffix"),
        seqStart: document.getElementById("seq-start"),
        seqDigits: document.getElementById("seq-digits"),
        seqCount: document.getElementById("seq-count"),
        seqStep: document.getElementById("seq-step"),
        seqDynamicFields: document.getElementById("sequence-dynamic-fields-inputs"),
        
        // Hidden printing output grid
        printOutputContainer: document.getElementById("print-output-container"),

        // Dynamic QR and Analytics Hub Elements
        tabBtnAnalytics: document.getElementById("tab-btn-analytics"),
        tabAnalytics: document.getElementById("tab-analytics"),
        qrSubformDynamic: document.getElementById("qr-subform-dynamic"),
        qrDynamicTarget: document.getElementById("qr-dynamic-target"),
        btnCreateDynamicQr: document.getElementById("btn-create-dynamic-qr"),
        btnTriggerSimulator: document.getElementById("btn-trigger-simulator"),
        simulatorModal: document.getElementById("simulator-modal"),
        btnCloseSimulator: document.getElementById("btn-close-simulator"),
        mockScanTrigger: document.getElementById("mock-scan-trigger"),
        phoneAppCamera: document.getElementById("phone-app-camera"),
        phoneAppBrowser: document.getElementById("phone-app-browser"),
        phoneBrowserUrl: document.getElementById("phone-browser-url"),
        browserLoader: document.getElementById("browser-loader"),
        browserPageBody: document.getElementById("browser-page-body"),
        browserDestTitle: document.getElementById("browser-dest-title"),
        browserDestDomain: document.getElementById("browser-dest-domain"),
        phoneDetailOrigin: document.getElementById("phone-detail-origin"),
        phoneDetailDest: document.getElementById("phone-detail-dest"),
        phoneDetailTime: document.getElementById("phone-detail-time"),
        browserVisitBtn: document.getElementById("browser-visit-btn"),
        phoneResetBtn: document.getElementById("phone-reset-btn"),
        metricTotalScans: document.getElementById("metric-total-scans"),
        metricActiveLinks: document.getElementById("metric-active-links"),
        dynamicLinksList: document.getElementById("dynamic-links-list"),
        chartBarToday: document.getElementById("chart-bar-today"),

        // Google Auth and Lock Overlay UI Elements
        btnHeaderLogin: document.getElementById("btn-header-login"),
        btnDownloadDesktop: document.getElementById("btn-download-desktop"),
        headerUserProfile: document.getElementById("header-user-profile"),
        headerUserAvatar: document.getElementById("header-user-avatar"),
        headerUserName: document.getElementById("header-user-name"),
        headerProfileDropdown: document.getElementById("header-profile-dropdown"),
        btnHeaderLogout: document.getElementById("btn-header-logout"),
        dropdownUserName: document.getElementById("dropdown-user-name"),
        dropdownUserEmail: document.getElementById("dropdown-user-email"),
        googleAuthModal: document.getElementById("google-auth-modal"),
        googleAuthLoader: document.getElementById("google-auth-loader"),
        googleAuthAccountsView: document.getElementById("google-auth-accounts-view"),
        btnCloseGoogleAuth: document.getElementById("btn-close-google-auth"),
        btnCustomGoogleAccount: document.getElementById("btn-custom-google-account"),
        googleAuthCustomFields: document.getElementById("google-auth-custom-fields"),
        inputCustomEmail: document.getElementById("input-custom-email"),
        inputCustomName: document.getElementById("input-custom-name"),
        btnBackAccounts: document.getElementById("btn-back-accounts"),
        btnCustomLoginConfirm: document.getElementById("btn-custom-login-confirm"),
        qrDynamicLockOverlay: document.getElementById("qr-dynamic-lock-overlay"),
        qrDynamicFieldsAuth: document.getElementById("qr-dynamic-fields-auth"),
        analyticsLockOverlay: document.getElementById("analytics-lock-overlay"),
        analyticsContentAuth: document.getElementById("analytics-content-auth"),
        dbStatusText: document.getElementById("db-status-text"),
        
        // Mobile Sidebar Drawer Elements
        mobileSidebarToggle: document.getElementById("mobile-sidebar-toggle"),
        sidebarOverlay: document.getElementById("sidebar-overlay-el"),
        sidebarPanel: document.querySelector(".sidebar-panel")
    };

    // ==========================================================================
    // INITIALIZATION & MODULAR WORKSPACE CONTROLLER
    // ==========================================================================

    function init() {
        // Load dynamic links from localStorage or set defaults
        const savedLinks = localStorage.getItem("scanforge_dynamic_links");
        if (savedLinks) {
            const parsed = JSON.parse(savedLinks);
            // Filter out default mock starter links to keep it completely real-time as requested!
            state.dynamicLinks = parsed.filter(lnk => lnk.code !== "SF-1001" && lnk.code !== "SF-1002" && lnk.code !== "SF-1003");
            localStorage.setItem("scanforge_dynamic_links", JSON.stringify(state.dynamicLinks));
        } else {
            localStorage.setItem("scanforge_dynamic_links", JSON.stringify(state.dynamicLinks));
        }

        // Load authenticated user session
        const savedProfile = localStorage.getItem("scanforge_user_session");
        if (savedProfile) {
            state.isAuthenticated = true;
            state.userProfile = JSON.parse(savedProfile);
        } else {
            state.isAuthenticated = false;
            state.userProfile = null;
        }

        // Initialize Firebase config variables
        const hasRealFirebase = firebaseConfig.apiKey && firebaseConfig.apiKey !== "";
        state.firebaseConfigured = hasRealFirebase;
        
        if (hasRealFirebase && typeof firebase !== "undefined") {
            try {
                firebase.initializeApp(firebaseConfig);
                // Connect to Firestore immediately if already authenticated
                if (state.isAuthenticated) {
                    connectFirestore();
                }
            } catch (err) {
                console.warn("ScanForge: Firebase initialization failed.", err);
                state.firebaseConfigured = false;
            }
        }

        // Light theme by default
        const initialTheme = "light";
        elements.html.setAttribute("data-theme", initialTheme);
        state.theme = initialTheme;

        console.log("ScanForge: Initializing application controller...");
        setupEventListeners();

        // Restore previously saved design and custom sizing from localStorage if available
        const savedDesign = localStorage.getItem("scanforge_active_design");
        if (savedDesign) {
            try {
                const parsed = JSON.parse(savedDesign);
                if (parsed && parsed.format === "ScanForgeDesign") {
                    importDesignPackage(parsed, false);
                }
            } catch (err) {
                console.warn("ScanForge: Could not restore saved active design:", err);
            }
        }

        syncInputsFromState();
        setupDragAndDrop();
        renderTextFieldsSidebar();
        renderActivePreview();
        updateBatchTable();
        updatePrintStickersCountDisplay();
        syncAuthUI();
        
        // Select first item
        if (state.batchItems.length > 0) {
            selectBatchItem(state.batchItems[0].id);
        }

        // Initialize printer list detection if running under Electron
        initPrinterDetection();

        // Bind desktop login listener and hide download button if running under Electron
        if (window.electronAPI) {
            if (elements.btnDownloadDesktop) {
                elements.btnDownloadDesktop.classList.add("hidden");
            }
            window.electronAPI.onDesktopLoginSuccess((userProfile) => {
                authenticateGoogleAccount(userProfile.name, userProfile.email, userProfile.initials);
            });
            window.electronAPI.onLoadSfdFile((data) => {
                try {
                    let fileContent = typeof data === "object" && data.content ? data.content : data;
                    let filePath = typeof data === "object" && data.filePath ? data.filePath : null;

                    const parsed = JSON.parse(fileContent);
                    if (parsed.format === "ScanForgeDesign") {
                        importDesignPackage(parsed, false);
                        if (filePath) {
                            setCurrentFilePath(filePath);
                            const name = filePath.split(/[/\\]/).pop();
                            showToast(`Opened: ${name}`, "info");
                        }
                    }
                } catch (e) {
                    console.error("Failed to parse loaded file content:", e);
                }
            });
        }

        setTimeout(fitCanvasToScreen, 150);
    }

    let firestoreListener = null;

    function connectFirestore() {
        if (!state.firebaseConfigured || typeof firebase === "undefined") return;
        if (firestoreListener) return; // Already connected

        try {
            const db = firebase.firestore();
            console.log("ScanForge: Subscribing to real-time Google Cloud Firestore dynamic links...");
            
            firestoreListener = db.collection("dynamic_links").onSnapshot((snapshot) => {
                const links = [];
                snapshot.forEach((doc) => {
                    links.push(doc.data());
                });
                if (links.length > 0) {
                    state.dynamicLinks = links;
                    renderAnalyticsTab();
                }
            }, (error) => {
                console.warn("ScanForge: Firestore listener error (possibly unauthenticated):", error);
                firestoreListener = null; // Reset on failure to allow retry on auth
            });
        } catch (e) {
            console.warn("ScanForge: Failed to initialize Firestore connection:", e);
        }
    }

    function setupEventListeners() {
        // Auto-close mobile drawer utility
        const closeMobileDrawer = () => {
            if (window.innerWidth <= 768 && elements.sidebarPanel && elements.sidebarOverlay) {
                elements.sidebarPanel.classList.remove("drawer-open");
                elements.sidebarOverlay.classList.remove("active");
                setTimeout(fitCanvasToScreen, 150);
            }
        };

        // Theme switcher
        elements.themeToggle.addEventListener("click", () => {
            const currentTheme = elements.html.getAttribute("data-theme");
            const newTheme = currentTheme === "dark" ? "light" : "dark";
            elements.html.setAttribute("data-theme", newTheme);
            state.theme = newTheme;
        });

        // Modular Mode Switchers
        elements.btnModeSingle.addEventListener("click", () => {
            state.workspaceMode = "single";
            elements.btnModeSingle.classList.add("active");
            elements.btnModeBatch.classList.remove("active");
            elements.appContainer.classList.add("single-mode-active");
            
            // Re-render canvas fit
            setTimeout(fitCanvasToScreen, 150);
        });

        elements.btnModeBatch.addEventListener("click", () => {
            state.workspaceMode = "batch";
            elements.btnModeBatch.classList.add("active");
            elements.btnModeSingle.classList.remove("active");
            elements.appContainer.classList.remove("single-mode-active");
            
            // Sync database spreadsheet table
            updateBatchTable();
            if (state.batchItems.length > 0) {
                selectBatchItem(state.selectedItemId || state.batchItems[0].id);
            }
            
            // Re-render canvas fit
            setTimeout(fitCanvasToScreen, 150);
        });

        // Left panels tabs controller
        elements.tabButtons.forEach(btn => {
            btn.addEventListener("click", () => {
                elements.tabButtons.forEach(b => b.classList.remove("active"));
                elements.tabContents.forEach(c => c.classList.add("hidden"));
                
                btn.classList.add("active");
                const tabId = `tab-${btn.getAttribute("data-tab")}`;
                document.getElementById(tabId).classList.remove("hidden");
                state.activeTab = btn.getAttribute("data-tab");
            });
        });

        // Bind Barcode Number hide/show checkbox
        elements.barcodeShowNumber.addEventListener("change", (e) => {
            state.showText = e.target.checked;
            renderActivePreview();
        });

        // Bind Barcode Number Bold checkbox
        function handleBarcodeBoldToggle(checked) {
            state.textBold = !!checked;
            if (elements.barcodeTextBold) elements.barcodeTextBold.checked = state.textBold;
            if (elements.barcodeTextBoldSync) elements.barcodeTextBoldSync.checked = state.textBold;
            renderActivePreview();
            autoSaveActiveDesign();
        }

        if (elements.barcodeTextBold) {
            elements.barcodeTextBold.addEventListener("change", (e) => {
                handleBarcodeBoldToggle(e.target.checked);
            });
        }

        if (elements.barcodeTextBoldSync) {
            elements.barcodeTextBoldSync.addEventListener("change", (e) => {
                handleBarcodeBoldToggle(e.target.checked);
            });
        }

        // Helper to add custom fields dynamically
        function addCustomField(position) {
            const newId = `field_${Date.now()}`;
            const isHeader = position === "above";
            const typeText = isHeader ? "Header" : "Footer";
            const fieldCount = state.textFields.length + 1;
            
            const newField = {
                id: newId,
                name: `Text ${typeText} ${fieldCount}`,
                content: `New ${typeText} Content`,
                position: position,
                size: 12,
                weight: "400",
                align: "center",
                spacing: 4,
                enabled: true,
                collapsed: false,
                x: 5,
                y: isHeader ? 12 : 78,
                width: 90
            };
            
            state.textFields.push(newField);
            
            renderTextFieldsSidebar();
            renderActivePreview();
            if (state.workspaceMode === "batch") {
                updateBatchTable();
            }
        }

        // Add Dynamic Header Button
        elements.btnAddHeader.addEventListener("click", () => {
            addCustomField("above");
        });

        // Add Dynamic Footer Button
        elements.btnAddFooter.addEventListener("click", () => {
            addCustomField("below");
        });

        // Add Image Button
        if (elements.btnAddImage) {
            elements.btnAddImage.addEventListener("click", () => {
                elements.imageFileInput.click();
            });
        }

        if (elements.imageFileInput) {
            elements.imageFileInput.addEventListener("change", (e) => {
                const file = e.target.value ? e.target.files[0] : null;
                if (file) {
                    const reader = new FileReader();
                    reader.onload = function(event) {
                        const newField = {
                            id: `image_${Date.now()}`,
                            name: `Image ${state.imageFields.length + 1}`,
                            src: event.target.result,
                            x: 25,
                            y: 25,
                            width: 30,
                            height: 30,
                            enabled: true,
                            collapsed: false
                        };
                        state.imageFields.push(newField);
                        renderTextFieldsSidebar();
                        renderActivePreview();
                    };
                    reader.readAsDataURL(file);
                    e.target.value = "";
                }
            });
        }

        // Code Category Segment Buttons
        if (elements.codeCategoryControl) {
            elements.codeCategoryControl.querySelectorAll(".segment-btn").forEach(btn => {
                btn.addEventListener("click", () => {
                    elements.codeCategoryControl.querySelectorAll(".segment-btn").forEach(b => {
                        b.classList.remove("active");
                        b.style.background = "transparent";
                        b.style.color = "var(--text-secondary)";
                        b.style.fontWeight = "500";
                    });
                    
                    btn.classList.add("active");
                    btn.style.background = "var(--accent-color)";
                    btn.style.color = "white";
                    btn.style.fontWeight = "600";
                    
                    const category = btn.getAttribute("data-category");
                    state.codeCategory = category;
                    
                    if (category === "qrcode") {
                        state.symbology = elements.qrcodeSymbology.value;
                        
                        // Disable headers/footers by default for QR Code
                        state.textFields.forEach(f => f.enabled = false);
                        renderTextFieldsSidebar();
                        
                        // Set QR Code center position by default (50%, 50%)
                        state.barcodeX = 50;
                        state.barcodeY = 50;
                        syncInputsFromState();
                        
                        updateSymbologyInputsVisibility(state.symbology);
                        if (state.symbology === "QR_WIFI" || state.symbology === "QR_SMS" || state.symbology === "QR_EMAIL") {
                            handleQrSubformChange();
                        } else {
                            renderActivePreview();
                        }
                    } else {
                        state.symbology = elements.barcodeSymbology.value;
                        
                        // Enable headers/footers by default for Barcode
                        state.textFields.forEach(f => f.enabled = true);
                        renderTextFieldsSidebar();
                        
                        // Restore Barcode default offset positions
                        state.barcodeX = 10;
                        state.barcodeY = 28;
                        syncInputsFromState();
                        
                        updateSymbologyInputsVisibility(state.symbology);
                        renderActivePreview();
                    }
                });
            });
        }

        // Bind all inputs in real-time
        bindInput(elements.barcodeValueInput, 'barcodeValue', 'string', (val) => {
            if (state.workspaceMode === "batch" && state.selectedItemId > 0) {
                updateActiveItemProperty('barcode', val);
            }
            renderActivePreview();
        });
        
        bindInput(elements.barcodeSymbology, 'symbology', 'string', (val) => {
            updateSymbologyInputsVisibility(val);
            if (val === "QR_WIFI" || val === "QR_SMS" || val === "QR_EMAIL" || val === "QR_DYNAMIC") {
                handleQrSubformChange();
            } else {
                renderActivePreview();
            }
        });

        if (elements.qrcodeSymbology) {
            bindInput(elements.qrcodeSymbology, 'symbology', 'string', (val) => {
                updateSymbologyInputsVisibility(val);
                if (val === "QR_WIFI" || val === "QR_SMS" || val === "QR_EMAIL" || val === "QR_DYNAMIC") {
                    handleQrSubformChange();
                } else {
                    renderActivePreview();
                }
            });
        }

        bindInput(elements.barcodeBarWidth, 'barWidth', 'number', renderActivePreview);
        bindInput(elements.barcodeBarHeight, 'barHeight', 'number', renderActivePreview);
        if (elements.qrcodeSize) {
            bindInput(elements.qrcodeSize, 'qrSize', 'number', renderActivePreview);
        }
        bindInput(elements.barcodeTextSize, 'textSize', 'number', renderActivePreview);
        
        bindInputHexColor(elements.barcodeColor, elements.barcodeColorHex, 'barcodeColor', renderActivePreview);
        bindInputHexColor(elements.barcodeBg, elements.barcodeBgHex, 'barcodeBg', renderActivePreview);
        if (elements.barcodeOffsetX) {
            bindInput(elements.barcodeOffsetX, 'barcodeX', 'number', renderActivePreview);
        }
        bindInput(elements.barcodeOffsetY, 'barcodeY', 'number', renderActivePreview);

        // Bind QR subforms custom fields for real-time assembly
        const handleQrSubformChange = () => {
            const symbology = state.symbology;
            let rawValue = state.barcodeValue;
            
            if (symbology === "QR_DYNAMIC") {
                const itemCodeId = 1000 + (state.selectedItemId || 1);
                const code = `SF-${itemCodeId}`;
                
                // Ensure dynamicLink exists in registry
                let linkItem = state.dynamicLinks.find(l => l.code === code);
                if (!linkItem) {
                    linkItem = {
                        code: code,
                        dest: "https://mybusiness.com/promo",
                        scans: 0,
                        history: [0, 0, 0, 0, 0, 0, 0]
                    };
                    state.dynamicLinks.push(linkItem);
                    saveDynamicLinkToDatabase(linkItem);
                }
                
                if (elements.qrDynamicTarget) {
                    elements.qrDynamicTarget.value = linkItem.dest;
                }
                rawValue = `https://barcode-designer-ecru.vercel.app/r/${code.toLowerCase()}`;
            } else if (symbology === "QR_WIFI") {
                const ssid = elements.qrWifiSsid.value.trim();
                const pass = elements.qrWifiPass.value;
                const sec = elements.qrWifiSec.value;
                rawValue = `WIFI:S:${ssid};`;
                if (sec !== "nopass") {
                    rawValue += `T:${sec};P:${pass};`;
                } else {
                    rawValue += `T:nopass;`;
                }
                rawValue += `;`;
            } else if (symbology === "QR_SMS") {
                const phone = elements.qrSmsPhone.value.trim();
                const msg = elements.qrSmsMsg.value;
                rawValue = `SMSTO:${phone}:${msg}`;
            } else if (symbology === "QR_EMAIL") {
                const to = elements.qrEmailTo.value.trim();
                const sub = elements.qrEmailSub.value;
                const body = elements.qrEmailBody.value;
                rawValue = `MATMSG:TO:${to};SUB:${sub};BODY:${body};;`;
            }
            
            state.barcodeValue = rawValue;
            elements.barcodeValueInput.value = rawValue;
            if (state.workspaceMode === "batch" && state.selectedItemId > 0) {
                updateActiveItemProperty('barcode', rawValue);
            }
            renderActivePreview();
        };

        elements.qrWifiSsid.addEventListener("input", handleQrSubformChange);
        elements.qrWifiPass.addEventListener("input", handleQrSubformChange);
        elements.qrWifiSec.addEventListener("change", handleQrSubformChange);
        elements.qrSmsPhone.addEventListener("input", handleQrSubformChange);
        elements.qrSmsMsg.addEventListener("input", handleQrSubformChange);
        elements.qrEmailTo.addEventListener("input", handleQrSubformChange);
        elements.qrEmailSub.addEventListener("input", handleQrSubformChange);
        elements.qrEmailBody.addEventListener("input", handleQrSubformChange);

        // Dimensions inputs
        bindInput(elements.labelUnit, 'unit', 'string', () => {
            adjustDimensionsForUnitChange();
            updatePresetUIFromDimensions();
            renderActivePreview();
            updatePrintStickersCountDisplay();
            autoSaveActiveDesign();
        });
        bindInput(elements.labelWidth, 'width', 'number', () => {
            updatePresetUIFromDimensions();
            renderActivePreview();
            updatePrintStickersCountDisplay();
            autoSaveActiveDesign();
        });
        bindInput(elements.labelHeight, 'height', 'number', () => {
            updatePresetUIFromDimensions();
            renderActivePreview();
            updatePrintStickersCountDisplay();
            autoSaveActiveDesign();
        });
        bindInput(elements.labelPadding, 'padding', 'number', () => {
            renderActivePreview();
            autoSaveActiveDesign();
        });
        bindInput(elements.labelRadius, 'radius', 'number', () => {
            renderActivePreview();
            autoSaveActiveDesign();
        });
        bindInput(elements.cardBorderShow, 'borderStyle', 'string', () => {
            renderActivePreview();
            autoSaveActiveDesign();
        });
        bindInputHexColor(elements.cardBg, elements.cardBgHex, 'labelBg', () => {
            renderActivePreview();
            autoSaveActiveDesign();
        });

        // Label Dimension presets handler
        elements.labelPreset.addEventListener("change", (e) => {
            const preset = e.target.value;
            state.preset = preset;
            if (preset === "custom") {
                autoSaveActiveDesign();
                return;
            }
            
            const [w, h, unit] = parsePreset(preset);
            state.unit = unit;
            state.width = w;
            state.height = h;
            
            elements.labelUnit.value = unit;
            elements.labelWidth.value = w;
            elements.labelHeight.value = h;
            
            renderActivePreview();
            updatePrintStickersCountDisplay();
            autoSaveActiveDesign();
        });

        // Single Print Quantity Stepper and Input
        if (elements.singlePrintQty) {
            elements.singlePrintQty.addEventListener("input", () => {
                const qty = Math.max(1, parseInt(elements.singlePrintQty.value) || 1);
                state.singlePrintQty = qty;
                updatePrintStickersCountDisplay();
                autoSaveActiveDesign();
            });
            elements.singlePrintQty.addEventListener("change", () => {
                const qty = Math.max(1, parseInt(elements.singlePrintQty.value) || 1);
                elements.singlePrintQty.value = qty;
                state.singlePrintQty = qty;
                updatePrintStickersCountDisplay();
                autoSaveActiveDesign();
            });
        }
        if (elements.btnQtyMinus) {
            elements.btnQtyMinus.addEventListener("click", () => {
                const curr = Math.max(1, parseInt(elements.singlePrintQty.value) || 1);
                const nextVal = Math.max(1, curr - 1);
                elements.singlePrintQty.value = nextVal;
                state.singlePrintQty = nextVal;
                updatePrintStickersCountDisplay();
                autoSaveActiveDesign();
            });
        }
        if (elements.btnQtyPlus) {
            elements.btnQtyPlus.addEventListener("click", () => {
                const curr = Math.max(1, parseInt(elements.singlePrintQty.value) || 1);
                const nextVal = curr + 1;
                elements.singlePrintQty.value = nextVal;
                state.singlePrintQty = nextVal;
                updatePrintStickersCountDisplay();
                autoSaveActiveDesign();
            });
        }

        // Header Save Button
        if (elements.headerBtnSave) {
            elements.headerBtnSave.addEventListener("click", () => {
                saveDesignWithFeedback();
            });
        }

        // Header Save As Button
        if (elements.headerBtnSaveAs) {
            elements.headerBtnSaveAs.addEventListener("click", () => {
                saveDesignAsWithFeedback();
            });
        }

        // Printer inputs
        elements.printMode.addEventListener("change", (e) => {
            state.printMode = e.target.value;
            elements.printRollSettings.classList.toggle("hidden", state.printMode !== "roll");
            elements.printGridSettings.classList.toggle("hidden", state.printMode !== "grid");
            updatePrintStickersCountDisplay();
            autoSaveActiveDesign();
        });

        bindInput(elements.gridCols, 'gridCols', 'number');
        bindInput(elements.gridRows, 'gridRows', 'number');
        bindInput(elements.gridGapX, 'gridGapX', 'number');
        bindInput(elements.gridGapY, 'gridGapY', 'number');
        bindInput(elements.gridMarginTop, 'gridMarginTop', 'number');
        bindInput(elements.gridMarginLeft, 'gridMarginLeft', 'number');
        
        elements.gridShowCutLines.addEventListener("change", (e) => {
            state.gridShowCutLines = e.target.checked;
        });

        elements.gridPreset.addEventListener("change", (e) => {
            const template = e.target.value;
            if (template === "custom") return;
            applyGridPreset(template);
        });

        // Zoom Operations
        elements.btnZoomIn.addEventListener("click", () => {
            state.zoom = Math.min(300, state.zoom + 10);
            updateZoom();
        });
        elements.btnZoomOut.addEventListener("click", () => {
            state.zoom = Math.max(25, state.zoom - 10);
            updateZoom();
        });
        elements.btnZoomFit.addEventListener("click", fitCanvasToScreen);

        // Bottom collapsible spreadsheet panel toggle
        elements.panelToggleBtn.addEventListener("click", () => {
            elements.bottomPanel.classList.toggle("collapsed");
        });

        // Add manual single item to spreadsheet
        elements.btnAddManual.addEventListener("click", () => {
            const barVal = elements.manualData.value.trim();
            if (!barVal) return;
            
            const overrides = {};
            state.textFields.forEach(field => {
                const inputEl = document.getElementById(`manual-field-${field.id}`);
                const val = inputEl ? inputEl.value.trim() : "";
                overrides[field.id] = val || field.content;
            });
            
            const newItem = {
                id: state.batchItems.length > 0 ? Math.max(...state.batchItems.map(i => i.id)) + 1 : 1,
                barcode: barVal,
                overrides: overrides,
                checked: true
            };
            
            state.batchItems.push(newItem);
            
            // Clean inputs
            elements.manualData.value = "";
            state.textFields.forEach(field => {
                const inputEl = document.getElementById(`manual-field-${field.id}`);
                if (inputEl) inputEl.value = "";
            });
            
            updateBatchTable();
            selectBatchItem(newItem.id);
            elements.bottomPanel.classList.remove("collapsed");
        });

        elements.btnClearBatch.addEventListener("click", () => {
            if (confirm("Are you sure you want to clear all batch items from database?")) {
                state.batchItems = [];
                updateBatchTable();
                state.selectedItemId = 0;
                renderActivePreview();
            }
        });

        // Sequence Modal Trigger
        elements.btnOpenSequence.addEventListener("click", () => {
            renderSequenceModalFields();
            elements.sequenceModal.classList.add("active");
        });

        const closeModal = () => elements.sequenceModal.classList.remove("active");
        elements.btnCloseModal.addEventListener("click", closeModal);
        elements.btnCancelModal.addEventListener("click", closeModal);
        
        elements.btnConfirmSequence.addEventListener("click", () => {
            generateSequenceData();
            closeModal();
            elements.bottomPanel.classList.remove("collapsed");
        });

        // New Design Modal Triggers
        if (elements.btnHeaderNew) {
            elements.btnHeaderNew.addEventListener("click", () => {
                elements.newPreset.value = "custom";
                elements.newUnit.value = state.unit;
                elements.newWidth.value = state.width;
                elements.newHeight.value = state.height;
                elements.newRadius.value = state.radius;
                
                elements.newDesignModal.classList.add("active");
            });
        }

        if (elements.btnCloseNewModal) {
            elements.btnCloseNewModal.addEventListener("click", () => {
                elements.newDesignModal.classList.remove("active");
            });
        }

        if (elements.btnCancelNewModal) {
            elements.btnCancelNewModal.addEventListener("click", () => {
                elements.newDesignModal.classList.remove("active");
            });
        }

        if (elements.newPreset) {
            elements.newPreset.addEventListener("change", (e) => {
                const preset = e.target.value;
                if (preset === "custom") return;
                const [w, h, unit] = parsePreset(preset);
                elements.newUnit.value = unit;
                elements.newWidth.value = w;
                elements.newHeight.value = h;
            });
        }

        if (elements.btnConfirmNewDesign) {
            elements.btnConfirmNewDesign.addEventListener("click", () => {
                if (confirm("Are you sure you want to create a new design? All current layout parameters, custom headers/footers, and spreadsheet data will be cleared!")) {
                    createNewDesignLayout();
                    elements.newDesignModal.classList.remove("active");
                }
            });
        }

        // Unified Importer triggers
        if (elements.btnCsvTrigger) {
            elements.btnCsvTrigger.addEventListener("click", () => {
                openDesignOrData();
            });
        }

        elements.csvFileInput.addEventListener("change", (e) => {
            const file = e.target.files[0];
            if (file) handleImportFile(file);
        });

        // Sidebar Data Operations
        const sidebarSeqBtn = document.getElementById("sidebar-btn-open-sequence");
        if (sidebarSeqBtn) {
            sidebarSeqBtn.addEventListener("click", () => {
                closeMobileDrawer();
                renderSequenceModalFields();
                elements.sequenceModal.classList.add("active");
            });
        }

        // Header Export Dropdown trigger
        const headerBtnExport = document.getElementById("header-btn-export");
        const headerExportDropdown = document.getElementById("header-export-dropdown");
        if (headerBtnExport && headerExportDropdown) {
            headerBtnExport.addEventListener("click", (e) => {
                e.stopPropagation();
                headerExportDropdown.classList.toggle("hidden");
            });
            
            window.addEventListener("click", () => {
                headerExportDropdown.classList.add("hidden");
            });
        }

        const btnExportDesign = document.getElementById("btn-export-design");
        if (btnExportDesign) {
            btnExportDesign.addEventListener("click", () => {
                exportDesignPackage();
                if (headerExportDropdown) headerExportDropdown.classList.add("hidden");
            });
        }

        const btnExportCsv = document.getElementById("btn-export-csv");
        if (btnExportCsv) {
            btnExportCsv.addEventListener("click", () => {
                exportToCSV();
                if (headerExportDropdown) headerExportDropdown.classList.add("hidden");
            });
        }

        // Drag and drop handlers
        window.addEventListener("dragenter", (e) => {
            if (state.workspaceMode === "batch" && elements.bottomPanel.contains(e.target) && !elements.bottomPanel.classList.contains("collapsed")) {
                elements.csvDropZone.classList.add("active");
            }
        });

        elements.csvDropZone.addEventListener("dragover", (e) => {
            e.preventDefault();
        });

        elements.csvDropZone.addEventListener("dragleave", (e) => {
            const rect = elements.csvDropZone.getBoundingClientRect();
            if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom) {
                elements.csvDropZone.classList.remove("active");
            }
        });

        elements.csvDropZone.addEventListener("drop", (e) => {
            e.preventDefault();
            elements.csvDropZone.classList.remove("active");
            
            const file = e.dataTransfer.files[0];
            if (file) handleImportFile(file);
        });

        // Print Buttons
        elements.btnPrintSingle.addEventListener("click", () => {
            printSingleBarcode();
        });

        elements.btnPrintBatch.addEventListener("click", () => {
            prepareAndPrintBatch(); // prints checked spreadsheet labels
        });

        // Dynamic QR Target Input listener
        if (elements.qrDynamicTarget) {
            elements.qrDynamicTarget.addEventListener("input", () => {
                const itemCodeId = 1000 + (state.selectedItemId || 1);
                const code = `SF-${itemCodeId}`;
                let linkItem = state.dynamicLinks.find(l => l.code === code);
                if (linkItem) {
                    linkItem.dest = elements.qrDynamicTarget.value.trim();
                    saveDynamicLinkToDatabase(linkItem);
                    renderAnalyticsTab();
                }
            });
        }

        // Create Dynamic QR button listener
        if (elements.btnCreateDynamicQr) {
            elements.btnCreateDynamicQr.addEventListener("click", () => {
                const targetVal = elements.qrDynamicTarget ? elements.qrDynamicTarget.value.trim() : "https://mybusiness.com/promo";
                if (!targetVal) {
                    alert("Please enter a valid Destination Target URL.");
                    return;
                }

                // Generate next sequential unique link code using maximum current code
                let maxId = 1000;
                state.dynamicLinks.forEach(lnk => {
                    const numPart = parseInt(lnk.code.replace("SF-", ""), 10);
                    if (!isNaN(numPart) && numPart > maxId) {
                        maxId = numPart;
                    }
                });
                const nextCodeId = maxId + 1;
                const code = `SF-${nextCodeId}`;

                const newLinkItem = {
                    code: code,
                    dest: targetVal,
                    scans: 0,
                    history: [0, 0, 0, 0, 0, 0, 0]
                };

                state.dynamicLinks.push(newLinkItem);
                saveDynamicLinkToDatabase(newLinkItem);

                // Update state and active QR to point to this new code
                state.barcodeValue = `https://barcode-designer-ecru.vercel.app/r/${code.toLowerCase()}`;
                if (elements.barcodeValueInput) {
                    elements.barcodeValueInput.value = state.barcodeValue;
                }

                // Sync spreadsheet matrix item barcode value if in Batch Mode
                if (state.workspaceMode === "batch" && state.selectedItemId > 0) {
                    updateActiveItemProperty('barcode', state.barcodeValue);
                }

                // Render active preview on canvas
                renderActivePreview();

                // Re-render Analytics Hub UI registry list
                renderAnalyticsTab();

                // Auto-navigate to Analytics Hub tab to show the new item
                if (elements.tabBtnAnalytics) {
                    elements.tabBtnAnalytics.click();
                }

                alert(`Dynamic QR Code Created Successfully!\nRedirect URL: barcode-designer-ecru.vercel.app/r/${code.toLowerCase()}\nDestination: ${targetVal}`);
            });
        }

        // Simulator UI triggers
        if (elements.btnTriggerSimulator) {
            elements.btnTriggerSimulator.addEventListener("click", () => {
                elements.simulatorModal.style.display = "flex";
                resetSimulatorPhone();
                
                // Automatically run visual camera scan mockup
                setTimeout(runSimulatedScanSequence, 1500);
            });
        }

        if (elements.btnCloseSimulator) {
            elements.btnCloseSimulator.addEventListener("click", () => {
                elements.simulatorModal.style.display = "none";
            });
        }

        if (elements.mockScanTrigger) {
            elements.mockScanTrigger.addEventListener("click", () => {
                runSimulatedScanSequence();
            });
        }

        if (elements.phoneResetBtn) {
            elements.phoneResetBtn.addEventListener("click", () => {
                resetSimulatorPhone();
                setTimeout(runSimulatedScanSequence, 1500);
            });
        }

        // --- Google Authentication Listeners ---
        
        // Header Sign-In trigger
        if (elements.btnHeaderLogin) {
            elements.btnHeaderLogin.addEventListener("click", triggerGoogleLogin);
        }

        // Clicks inside Lock overlay panels
        document.querySelectorAll(".btn-google-login-action").forEach(btn => {
            btn.addEventListener("click", triggerGoogleLogin);
        });

        // Close auth popup modal
        if (elements.btnCloseGoogleAuth) {
            elements.btnCloseGoogleAuth.addEventListener("click", () => {
                elements.googleAuthModal.classList.remove("active");
                setTimeout(() => {
                    elements.googleAuthModal.style.display = "none";
                }, 250);
            });
        }

        // Toggle user initials profile dropdown
        if (elements.headerUserProfile) {
            elements.headerUserProfile.addEventListener("click", (e) => {
                e.stopPropagation();
                elements.headerProfileDropdown.classList.toggle("hidden");
            });
        }

        // Hide profile dropdown on window click
        window.addEventListener("click", () => {
            if (elements.headerProfileDropdown) {
                elements.headerProfileDropdown.classList.add("hidden");
            }
        });

        // Dropdown logout button
        if (elements.btnHeaderLogout) {
            elements.btnHeaderLogout.addEventListener("click", logout);
        }

        // Account selectors clicks in choose account view
        document.querySelectorAll(".google-account-item").forEach(item => {
            // Ignore custom/another account item
            if (item.id === "btn-custom-google-account") return;

            item.addEventListener("click", () => {
                const name = item.getAttribute("data-name");
                const email = item.getAttribute("data-email");
                const initials = item.getAttribute("data-initials");
                
                authenticateGoogleAccount(name, email, initials);
            });
        });

        // Toggle custom login inputs trigger
        if (elements.btnCustomGoogleAccount) {
            elements.btnCustomGoogleAccount.addEventListener("click", () => {
                elements.googleAuthAccountsView.style.display = "none";
                elements.googleAuthCustomFields.classList.remove("hidden");
            });
        }

        // Custom login back button
        if (elements.btnBackAccounts) {
            elements.btnBackAccounts.addEventListener("click", () => {
                elements.googleAuthCustomFields.classList.add("hidden");
                elements.googleAuthAccountsView.style.display = "flex";
            });
        }

        // Confirm manual custom account click
        if (elements.btnCustomLoginConfirm) {
            elements.btnCustomLoginConfirm.addEventListener("click", () => {
                const email = elements.inputCustomEmail.value.trim();
                const name = elements.inputCustomName.value.trim();
                
                if (!email || !name) {
                    alert("Please enter both a Google Email Address and your Display Name.");
                    return;
                }
                if (!email.includes("@")) {
                    alert("Please enter a valid Google email address.");
                    return;
                }

                // Parse initials
                const initials = name.split(" ").map(n => n[0]).join("").substring(0, 2).toUpperCase() || "US";
                
                authenticateGoogleAccount(name, email, initials);
            });
        }

        // Mobile Sidebar Drawer toggles
        if (elements.mobileSidebarToggle) {
            elements.mobileSidebarToggle.addEventListener("click", () => {
                const isOpen = elements.sidebarPanel.classList.toggle("drawer-open");
                elements.sidebarOverlay.classList.toggle("active", isOpen);
                
                // Re-run auto-fit to resize the preview card perfectly if toggled
                setTimeout(fitCanvasToScreen, 150);
            });
        }

        if (elements.sidebarOverlay) {
            elements.sidebarOverlay.addEventListener("click", () => {
                elements.sidebarPanel.classList.remove("drawer-open");
                elements.sidebarOverlay.classList.remove("active");
                
                // Re-run auto-fit to scale up the canvas perfectly
                setTimeout(fitCanvasToScreen, 150);
            });
        }



        // Window Resize listener for canvas auto-scaling and responsive safety cleanup
        window.addEventListener("resize", () => {
            fitCanvasToScreen();
            
            // Clean up mobile drawer classes if window is resized to desktop width (> 768px)
            if (window.innerWidth > 768) {
                if (elements.sidebarPanel) elements.sidebarPanel.classList.remove("drawer-open");
                if (elements.sidebarOverlay) elements.sidebarOverlay.classList.remove("active");
            }
        });
    }

    // ==========================================================================
    // VISUAL DYNAMIC DRAG, RESIZE, KEYBOARD & SIDEBAR SYNC ENGINE
    // ==========================================================================

    let activeDragElement = null;
    let activeResizeElement = null;
    let dragStartMouseX = 0;
    let dragStartMouseY = 0;
    let dragStartPercentX = 0;
    let dragStartPercentY = 0;
    let dragStartWidth = 0;
    let dragStartHeight = 0;

    function setupDragAndDrop() {
        // Event delegation on label card to listen to mousedown on fields/barcode/resize-handles
        elements.labelCard.addEventListener("mousedown", (e) => {
            // Check if user clicked a resize handle
            const resizeHandle = e.target.closest(".resize-handle");
            
            if (resizeHandle) {
                const parentEl = resizeHandle.parentElement;
                const isBarcode = parentEl.classList.contains("barcode-container");
                const fieldId = isBarcode ? "barcode" : parentEl.getAttribute("data-id");
                const direction = resizeHandle.getAttribute("data-direction");

                state.selectedElementId = fieldId;
                renderActivePreview();
                syncSidebarSelection(fieldId);

                // Find the newly rendered DOM element to avoid operating on orphaned elements
                const activeEl = isBarcode ? document.getElementById("barcode-container-el") : elements.labelCard.querySelector(`.label-field[data-id="${fieldId}"]`);

                activeResizeElement = {
                    el: activeEl || parentEl,
                    dir: direction,
                    isBarcode: isBarcode,
                    fieldId: fieldId
                };
                dragStartMouseX = e.clientX;
                dragStartMouseY = e.clientY;

                if (isBarcode) {
                    dragStartPercentX = state.barcodeX;
                    dragStartPercentY = state.barcodeY;
                    dragStartWidth = state.barcodeWidth;
                    dragStartHeight = state.symbology.startsWith("QR_") ? state.qrSize : state.barHeight;
                } else {
                    const field = state.textFields.find(f => f.id === fieldId);
                    if (field) {
                        dragStartPercentX = field.x;
                        dragStartPercentY = field.y;
                        dragStartWidth = field.width;
                        dragStartHeight = field.size;
                    } else {
                        const imgField = state.imageFields.find(f => f.id === fieldId);
                        if (imgField) {
                            dragStartPercentX = imgField.x;
                            dragStartPercentY = imgField.y;
                            dragStartWidth = imgField.width;
                            dragStartHeight = imgField.height;
                        }
                    }
                }
                
                e.preventDefault();
                e.stopPropagation();
                return;
            }

            // Otherwise check if dragging the main element
            const dragTarget = e.target.closest(".label-field, .barcode-container");
            if (!dragTarget) {
                state.selectedElementId = null;
                renderActivePreview();
                return;
            }

            // If user is actively typing in text editor cursor, let them type
            if (document.activeElement === dragTarget && dragTarget.getAttribute("contenteditable") === "true") {
                return;
            }

            const isBarcode = dragTarget.classList.contains("barcode-container");
            const fieldId = isBarcode ? "barcode" : dragTarget.getAttribute("data-id");

            // Sync visual focus state
            state.selectedElementId = fieldId;
            renderActivePreview();
            syncSidebarSelection(fieldId);

            // Re-find the active DOM element to avoid operating on orphaned elements
            const activeEl = isBarcode ? document.getElementById("barcode-container-el") : elements.labelCard.querySelector(`.label-field[data-id="${fieldId}"]`);

            activeDragElement = activeEl || dragTarget;
            dragStartMouseX = e.clientX;
            dragStartMouseY = e.clientY;

            if (isBarcode) {
                dragStartPercentX = state.barcodeX;
                dragStartPercentY = state.barcodeY;
            } else {
                const field = state.textFields.find(f => f.id === fieldId);
                if (field) {
                    dragStartPercentX = field.x;
                    dragStartPercentY = field.y;
                } else {
                    const imgField = state.imageFields.find(f => f.id === fieldId);
                    if (imgField) {
                        dragStartPercentX = imgField.x;
                        dragStartPercentY = imgField.y;
                    }
                }
            }

            e.preventDefault();
        });

        // Mouse Move Listener handles both Dragging and Resizing
        window.addEventListener("mousemove", (e) => {
            const cardRect = elements.labelCard.getBoundingClientRect();
            const zoomScale = state.zoom / 100;
            const unscaledCardWidth = cardRect.width / zoomScale;
            const unscaledCardHeight = cardRect.height / zoomScale;

            // 1. Resizing Action
            if (activeResizeElement) {
                const { el, dir, isBarcode, fieldId } = activeResizeElement;
                const dx = e.clientX - dragStartMouseX;
                const dy = e.clientY - dragStartMouseY;

                const dxUnscaled = dx / zoomScale;
                const dyUnscaled = dy / zoomScale;
                
                const dPctX = (dxUnscaled / unscaledCardWidth) * 100;
                const dPctY = (dyUnscaled / unscaledCardHeight) * 100;
                
                if (isBarcode) {
                    const isQR = state.symbology.startsWith("QR_");
                    
                    if (isQR) {
                        let delta = 0;
                        if (dir.includes('e')) delta += dxUnscaled;
                        if (dir.includes('w')) delta -= dxUnscaled;
                        if (dir.includes('s')) delta += dyUnscaled;
                        if (dir.includes('n')) delta -= dyUnscaled;
                        
                        let newSize = Math.max(20, Math.min(500, dragStartHeight + delta));
                        state.qrSize = newSize;
                        
                        const sizeDiffPct = ((newSize - dragStartHeight) / unscaledCardWidth) * 100;
                        const sizeDiffPctY = ((newSize - dragStartHeight) / unscaledCardHeight) * 100;
                        
                        if (dir.includes('w')) {
                            state.barcodeX = Math.max(0, Math.min(100, dragStartPercentX + sizeDiffPct / 2));
                        }
                        if (dir.includes('e')) {
                            state.barcodeX = Math.max(0, Math.min(100, dragStartPercentX + sizeDiffPct / 2));
                        }
                        if (dir.includes('n')) {
                            state.barcodeY = Math.max(0, Math.min(100, dragStartPercentY + sizeDiffPctY / 2));
                        }
                        if (dir.includes('s')) {
                            state.barcodeY = Math.max(0, Math.min(100, dragStartPercentY + sizeDiffPctY / 2));
                        }
                    } else {
                        // Linear barcode
                        if (dir.includes('w')) {
                            const newX = Math.max(0, Math.min(dragStartPercentX + dragStartWidth - 10, dragStartPercentX + dPctX));
                            state.barcodeWidth = Math.max(10, dragStartWidth - (newX - dragStartPercentX));
                            state.barcodeX = newX;
                        } else if (dir.includes('e')) {
                            state.barcodeWidth = Math.max(10, Math.min(100 - state.barcodeX, dragStartWidth + dPctX));
                        }
                        
                        if (dir.includes('n')) {
                            const newY = Math.max(0, Math.min(dragStartPercentY + (dragStartHeight / unscaledCardHeight * 100) - 5, dragStartPercentY + dPctY));
                            const deltaH = (newY - dragStartPercentY) / 100 * unscaledCardHeight;
                            state.barHeight = Math.max(10, dragStartHeight - deltaH);
                            state.barcodeY = newY;
                        } else if (dir.includes('s')) {
                            state.barHeight = Math.max(10, Math.min(300, dragStartHeight + dyUnscaled));
                        }
                    }
                } else {
                    const field = state.textFields.find(f => f.id === fieldId);
                    if (field) {
                        if (dir.includes('w')) {
                            const newX = Math.max(0, Math.min(dragStartPercentX + dragStartWidth - 10, dragStartPercentX + dPctX));
                            field.width = Math.max(10, dragStartWidth - (newX - dragStartPercentX));
                            field.x = newX;
                        } else if (dir.includes('e')) {
                            field.width = Math.max(10, Math.min(100 - field.x, dragStartWidth + dPctX));
                        }
                        
                        if (dir.includes('n')) {
                            const newY = Math.max(0, Math.min(dragStartPercentY + 5, dragStartPercentY + dPctY));
                            field.y = newY;
                            field.size = Math.max(8, Math.min(100, dragStartHeight - dyUnscaled));
                        } else if (dir.includes('s')) {
                            field.size = Math.max(8, Math.min(100, dragStartHeight + dyUnscaled));
                        }
                    } else {
                        const imgField = state.imageFields.find(f => f.id === fieldId);
                        if (imgField) {
                            if (dir.includes('w')) {
                                const newX = Math.max(0, Math.min(dragStartPercentX + dragStartWidth - 5, dragStartPercentX + dPctX));
                                imgField.width = Math.max(5, dragStartWidth - (newX - dragStartPercentX));
                                imgField.x = newX;
                            } else if (dir.includes('e')) {
                                imgField.width = Math.max(5, Math.min(100 - imgField.x, dragStartWidth + dPctX));
                            }
                            
                            if (dir.includes('n')) {
                                const newY = Math.max(0, Math.min(dragStartPercentY + dragStartHeight - 5, dragStartPercentY + dPctY));
                                imgField.height = Math.max(5, dragStartHeight - (newY - dragStartPercentY));
                                imgField.y = newY;
                            } else if (dir.includes('s')) {
                                imgField.height = Math.max(5, Math.min(100 - imgField.y, dragStartHeight + dPctY));
                            }
                        }
                    }
                }
                
                renderActivePreview();
                if (isBarcode) {
                    if (elements.barcodeOffsetX) elements.barcodeOffsetX.value = Math.round(state.barcodeX);
                    if (elements.barcodeOffsetY) elements.barcodeOffsetY.value = Math.round(state.barcodeY);
                    if (elements.barcodeBarHeight) elements.barcodeBarHeight.value = Math.round(state.barHeight);
                    if (elements.qrcodeSize) elements.qrcodeSize.value = Math.round(state.qrSize);
                } else {
                    const field = state.textFields.find(f => f.id === fieldId);
                    if (field) {
                        const sizeInput = elements.dynamicFieldsList.querySelector(`.field-input-size[data-id="${fieldId}"]`);
                        if (sizeInput) sizeInput.value = Math.round(field.size);
                    } else {
                        const imgField = state.imageFields.find(f => f.id === fieldId);
                        if (imgField) {
                            const wInput = elements.dynamicFieldsList.querySelector(`.field-input-width[data-id="${fieldId}"]`);
                            const hInput = elements.dynamicFieldsList.querySelector(`.field-input-height[data-id="${fieldId}"]`);
                            const xInput = elements.dynamicFieldsList.querySelector(`.field-input-x[data-id="${fieldId}"]`);
                            const yInput = elements.dynamicFieldsList.querySelector(`.field-input-y[data-id="${fieldId}"]`);
                            if (wInput) wInput.value = Math.round(imgField.width);
                            if (hInput) hInput.value = Math.round(imgField.height);
                            if (xInput) xInput.value = Math.round(imgField.x);
                            if (yInput) yInput.value = Math.round(imgField.y);
                        }
                    }
                }
                return;
            }

            // 2. Dragging Action
            if (activeDragElement) {
                const dx = e.clientX - dragStartMouseX;
                const dy = e.clientY - dragStartMouseY;

                const dPctX = (dx / zoomScale) / unscaledCardWidth * 100;
                const dPctY = (dy / zoomScale) / unscaledCardHeight * 100;

                const isBarcode = activeDragElement.classList.contains("barcode-container");

                if (isBarcode) {
                    const isQR = state.symbology.startsWith("QR_");
                    const widthLimit = isQR ? (state.qrSize / unscaledCardWidth * 100) : state.barcodeWidth;
                    const heightLimit = isQR ? (state.qrSize / unscaledCardHeight * 100) : 15;
                    
                    state.barcodeX = Math.max(0, Math.min(100 - widthLimit, dragStartPercentX + dPctX));
                    state.barcodeY = Math.max(0, Math.min(100 - heightLimit, dragStartPercentY + dPctY));
                    
                    activeDragElement.style.left = `${state.barcodeX}%`;
                    activeDragElement.style.top = `${state.barcodeY}%`;
                    
                    if (elements.barcodeOffsetX) {
                        elements.barcodeOffsetX.value = Math.round(state.barcodeX);
                    }
                    if (elements.barcodeOffsetY) {
                        elements.barcodeOffsetY.value = Math.round(state.barcodeY);
                    }
                } else {
                    const fieldId = activeDragElement.getAttribute("data-id");
                    const field = state.textFields.find(f => f.id === fieldId);
                    if (field) {
                        field.x = Math.max(0, Math.min(100 - field.width, dragStartPercentX + dPctX));
                        field.y = Math.max(0, Math.min(100 - 5, dragStartPercentY + dPctY));
                        
                        activeDragElement.style.left = `${field.x}%`;
                        activeDragElement.style.top = `${field.y}%`;
                    } else {
                        const imgField = state.imageFields.find(f => f.id === fieldId);
                        if (imgField) {
                            imgField.x = Math.max(0, Math.min(100 - imgField.width, dragStartPercentX + dPctX));
                            imgField.y = Math.max(0, Math.min(100 - imgField.height, dragStartPercentY + dPctY));
                            
                            activeDragElement.style.left = `${imgField.x}%`;
                            activeDragElement.style.top = `${imgField.y}%`;
                            
                            const xInput = elements.dynamicFieldsList.querySelector(`.field-input-x[data-id="${fieldId}"]`);
                            const yInput = elements.dynamicFieldsList.querySelector(`.field-input-y[data-id="${fieldId}"]`);
                            if (xInput) xInput.value = Math.round(imgField.x);
                            if (yInput) yInput.value = Math.round(imgField.y);
                        }
                    }
                }
            }
        });

        // Mouse Up Ends Actions
        window.addEventListener("mouseup", () => {
            if (activeDragElement || activeResizeElement) {
                activeDragElement = null;
                activeResizeElement = null;
                renderActivePreview();
            }
        });

        // Keyboard Shortcuts & Arrow Keys Shifting nudge
        window.addEventListener("keydown", (e) => {
            // Save Design Shortcut (Ctrl+S / Cmd+S) and Save As (Ctrl+Shift+S / Cmd+Shift+S)
            if ((e.ctrlKey || e.metaKey) && (e.key === "s" || e.key === "S")) {
                e.preventDefault();
                if (e.shiftKey) {
                    saveDesignAsWithFeedback();
                } else {
                    saveDesignWithFeedback();
                }
                return;
            }

            // Open Design Shortcut (Ctrl+O / Cmd+O)
            if ((e.ctrlKey || e.metaKey) && (e.key === "o" || e.key === "O")) {
                e.preventDefault();
                openDesignOrData();
                return;
            }

            if (!state.selectedElementId) return;

            const focused = document.activeElement;
            if (focused && (focused.tagName === "INPUT" || focused.tagName === "SELECT" || (focused.hasAttribute("contenteditable") && focused.getAttribute("contenteditable") === "true"))) {
                return;
            }

            if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.key)) {
                e.preventDefault();

                const step = e.shiftKey ? 5 : 1;

                if (state.selectedElementId === "barcode") {
                    const isQR = state.symbology.startsWith("QR_");
                    const widthLimit = isQR ? (state.qrSize / (elements.labelCard.getBoundingClientRect().width / (state.zoom / 100)) * 100) : state.barcodeWidth;
                    const heightLimit = isQR ? (state.qrSize / (elements.labelCard.getBoundingClientRect().height / (state.zoom / 100)) * 100) : 15;

                    if (e.key === "ArrowLeft") state.barcodeX = Math.max(0, state.barcodeX - step);
                    if (e.key === "ArrowRight") state.barcodeX = Math.min(100 - widthLimit, state.barcodeX + step);
                    if (e.key === "ArrowUp") state.barcodeY = Math.max(0, state.barcodeY - step);
                    if (e.key === "ArrowDown") state.barcodeY = Math.min(100 - heightLimit, state.barcodeY + step);

                    if (elements.barcodeOffsetX) {
                        elements.barcodeOffsetX.value = Math.round(state.barcodeX);
                    }
                    if (elements.barcodeOffsetY) {
                        elements.barcodeOffsetY.value = Math.round(state.barcodeY);
                    }
                } else {
                    const field = state.textFields.find(f => f.id === state.selectedElementId);
                    if (field) {
                        if (e.key === "ArrowLeft") field.x = Math.max(0, field.x - step);
                        if (e.key === "ArrowRight") field.x = Math.min(100 - field.width, field.x + step);
                        if (e.key === "ArrowUp") field.y = Math.max(0, field.y - step);
                        if (e.key === "ArrowDown") field.y = Math.min(100 - 5, field.y + step);
                    } else {
                        const imgField = state.imageFields.find(f => f.id === state.selectedElementId);
                        if (imgField) {
                            if (e.key === "ArrowLeft") imgField.x = Math.max(0, imgField.x - step);
                            if (e.key === "ArrowRight") imgField.x = Math.min(100 - imgField.width, imgField.x + step);
                            if (e.key === "ArrowUp") imgField.y = Math.max(0, imgField.y - step);
                            if (e.key === "ArrowDown") imgField.y = Math.min(100 - imgField.height, imgField.y + step);
                        }
                    }
                }

                renderActivePreview();
            }
        });

        // Viewport click clears selection
        elements.viewport.addEventListener("mousedown", (e) => {
            if (e.target === elements.viewport) {
                state.selectedElementId = null;
                renderActivePreview();
            }
        });

        // Click focuses corresponding sidebar inputs
        elements.labelCard.addEventListener("click", (e) => {
            if (e.target.closest(".resize-handle")) return;
            const dragTarget = e.target.closest(".label-field, .barcode-container");
            if (dragTarget) {
                const isBarcode = dragTarget.classList.contains("barcode-container");
                const fieldId = isBarcode ? "barcode" : dragTarget.getAttribute("data-id");
                if (fieldId) {
                    syncSidebarSelection(fieldId);
                }
            }
        });

        // Double click also focuses corresponding sidebar inputs
        elements.labelCard.addEventListener("dblclick", (e) => {
            const dragTarget = e.target.closest(".label-field, .barcode-container");
            if (dragTarget) {
                const isBarcode = dragTarget.classList.contains("barcode-container");
                const fieldId = isBarcode ? "barcode" : dragTarget.getAttribute("data-id");
                if (fieldId) {
                    syncSidebarSelection(fieldId);
                }
            }
        });
    }

    // Contextual Sidebar Focus Sync
    function syncSidebarSelection(id) {
        // 1. Force Design Tab active
        const designTabBtn = document.querySelector(".tab-btn[data-tab='design']");
        if (designTabBtn && !designTabBtn.classList.contains("active")) {
            designTabBtn.click();
        }

        if (id === "barcode") {
            // Collapse text fields and image fields in sidebar
            state.textFields.forEach(f => f.collapsed = true);
            state.imageFields.forEach(f => f.collapsed = true);
            renderTextFieldsSidebar();

            // Locate Barcode Group in sidebar
            const barcodeGroup = document.querySelector(".control-group:first-child");
            if (barcodeGroup) {
                barcodeGroup.scrollIntoView({ behavior: "smooth", block: "nearest" });
                
                // Add glowing highlight effect
                barcodeGroup.style.borderColor = "var(--accent-color)";
                barcodeGroup.style.boxShadow = "0 0 10px rgba(var(--accent-rgb), 0.2)";
                setTimeout(() => {
                    barcodeGroup.style.borderColor = "";
                    barcodeGroup.style.boxShadow = "";
                }, 800);
            }

            // Focus barcode value input in sidebar
            setTimeout(() => {
                const isQR = state.symbology.startsWith("QR_");
                if (isQR && state.symbology === "QR_DYNAMIC") {
                    if (elements.qrDynamicTarget) {
                        elements.qrDynamicTarget.focus();
                        elements.qrDynamicTarget.select();
                    }
                } else if (elements.barcodeValueInput) {
                    elements.barcodeValueInput.focus();
                    elements.barcodeValueInput.select();
                }
            }, 100);
        } else {
            // Expand ONLY the clicked dynamic field, collapse others
            state.textFields.forEach(f => {
                f.collapsed = (f.id !== id);
            });
            state.imageFields.forEach(f => {
                f.collapsed = (f.id !== id);
            });
            
            renderTextFieldsSidebar();

            // Find sidebar element matching data-id
            setTimeout(() => {
                const sidebarCard = elements.dynamicFieldsList.querySelector(`.dynamic-field-card .field-card-header[data-id="${id}"]`);
                if (sidebarCard) {
                    const fullCard = sidebarCard.parentElement;
                    fullCard.scrollIntoView({ behavior: "smooth", block: "nearest" });
                    
                    fullCard.style.borderColor = "var(--accent-color)";
                    fullCard.style.boxShadow = "0 0 10px rgba(var(--accent-rgb), 0.2)";
                    setTimeout(() => {
                        fullCard.style.borderColor = "";
                        fullCard.style.boxShadow = "";
                    }, 800);
                }

                // Focus the text area (input) of this specific field in sidebar!
                const textInput = elements.dynamicFieldsList.querySelector(`.field-input-content[data-id="${id}"]`);
                if (textInput) {
                    textInput.focus();
                    textInput.select();
                } else {
                    const nameInput = elements.dynamicFieldsList.querySelector(`.field-input-name[data-id="${id}"]`);
                    if (nameInput) {
                        nameInput.focus();
                        nameInput.select();
                    }
                }
            }, 100);
        }
    }

    // ==========================================================================
    // SIDEBAR DYNAMIC TEXT FIELDS SYSTEM
    // ==========================================================================

    function renderTextFieldsSidebar() {
        elements.dynamicFieldsList.innerHTML = "";

        state.textFields.forEach((field, index) => {
            const card = document.createElement("div");
            card.className = "dynamic-field-card";
            
            card.innerHTML = `
                <div class="field-card-header" data-id="${field.id}">
                    <div style="display: flex; align-items: center; gap: 8px;">
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" style="transform: ${field.collapsed ? 'rotate(-90deg)' : 'rotate(0deg)'}; transition: transform 0.15s ease;"><polyline points="6 9 12 15 18 9"/></svg>
                        <span>${field.name} (${field.position === 'above' ? 'Header' : 'Footer'})</span>
                    </div>
                    <div class="field-card-header-actions">
                        <label class="switch" title="Show/Hide this field">
                            <input type="checkbox" class="field-toggle-enable" data-id="${field.id}" ${field.enabled ? 'checked' : ''}>
                            <span class="slider"></span>
                        </label>
                        <!-- Only allow deleting custom fields -->
                        ${field.id !== 'header' && field.id !== 'footer' ? `
                            <button class="btn-delete-field" data-id="${field.id}" title="Delete Field">
                                &times;
                            </button>
                        ` : ''}
                    </div>
                </div>
                
                <div class="field-card-body ${field.collapsed ? 'collapsed' : ''}">
                    <div class="form-field">
                        <label>Default Content Text</label>
                        <input type="text" class="field-input-content" data-id="${field.id}" value="${field.content}">
                    </div>
                    
                    <div class="form-row">
                        <div class="form-field">
                            <label>Label Name</label>
                            <input type="text" class="field-input-name" data-id="${field.id}" value="${field.name}">
                        </div>
                        <div class="form-field">
                            <label>Placement Position</label>
                            <select class="field-select-position" data-id="${field.id}">
                                <option value="above" ${field.position === 'above' ? 'selected' : ''}>Above Barcode (Header)</option>
                                <option value="below" ${field.position === 'below' ? 'selected' : ''}>Below Barcode (Footer)</option>
                            </select>
                        </div>
                    </div>

                    <div class="form-row">
                        <div class="form-field">
                            <label>Font Size (px)</label>
                            <input type="number" class="field-input-size" data-id="${field.id}" min="6" max="48" value="${field.size}">
                        </div>
                        <div class="form-field">
                            <label>Weight</label>
                            <select class="field-select-weight" data-id="${field.id}">
                                <option value="300" ${field.weight === '300' ? 'selected' : ''}>Light</option>
                                <option value="400" ${field.weight === '400' ? 'selected' : ''}>Regular</option>
                                <option value="600" ${field.weight === '600' ? 'selected' : ''}>Semibold</option>
                                <option value="800" ${field.weight === '800' ? 'selected' : ''}>Bold</option>
                            </select>
                        </div>
                    </div>

                    <div class="form-row">
                        <div class="form-field">
                            <label>Align</label>
                            <select class="field-select-align" data-id="${field.id}">
                                <option value="left" ${field.align === 'left' ? 'selected' : ''}>Left</option>
                                <option value="center" ${field.align === 'center' ? 'selected' : ''}>Center</option>
                                <option value="right" ${field.align === 'right' ? 'selected' : ''}>Right</option>
                            </select>
                        </div>
                        <div class="form-field">
                            <label>Outer Margin (px)</label>
                            <input type="number" class="field-input-spacing" data-id="${field.id}" min="0" max="40" value="${field.spacing}">
                        </div>
                    </div>

                    <div class="form-row">
                        <div class="form-field" style="grid-column: span 2;">
                            <label>Vertical Offset (Shift px) (Up/Down)</label>
                            <input type="number" class="field-input-offset" data-id="${field.id}" value="${field.offsetY || 0}" placeholder="e.g. -5 or 10">
                        </div>
                    </div>
                </div>
            `;

            // Accordion Toggle
            card.querySelector(".field-card-header").addEventListener("click", (e) => {
                // Ignore if clicked switch or delete button
                if (e.target.closest(".switch") || e.target.closest(".btn-delete-field")) return;
                
                field.collapsed = !field.collapsed;
                renderTextFieldsSidebar();
            });

            // Delete Event
            const deleteBtn = card.querySelector(".btn-delete-field");
            if (deleteBtn) {
                deleteBtn.addEventListener("click", () => {
                    deleteTextField(field.id);
                });
            }

            // Bind Field events
            card.querySelector(".field-toggle-enable").addEventListener("change", (e) => {
                field.enabled = e.target.checked;
                renderActivePreview();
                updateBatchTable();
            });

            card.querySelector(".field-input-content").addEventListener("input", (e) => {
                const val = e.target.value;
                field.content = val;
                if (state.workspaceMode === "batch" && state.selectedItemId > 0) {
                    updateActiveItemProperty(field.id, val);
                }
                renderActivePreview();
            });

            card.querySelector(".field-input-name").addEventListener("input", (e) => {
                field.name = e.target.value;
                // debounce naming headers
                clearTimeout(this.nameTimeout);
                this.nameTimeout = setTimeout(() => {
                    renderTextFieldsSidebar();
                    updateBatchTable();
                }, 750);
            });

            card.querySelector(".field-select-position").addEventListener("change", (e) => {
                field.position = e.target.value;
                renderTextFieldsSidebar();
                renderActivePreview();
            });

            card.querySelector(".field-input-size").addEventListener("input", (e) => {
                field.size = parseInt(e.target.value) || 12;
                renderActivePreview();
            });

            card.querySelector(".field-select-weight").addEventListener("change", (e) => {
                field.weight = e.target.value;
                renderActivePreview();
            });

            card.querySelector(".field-select-align").addEventListener("change", (e) => {
                field.align = e.target.value;
                renderActivePreview();
            });

            card.querySelector(".field-input-spacing").addEventListener("input", (e) => {
                field.spacing = parseInt(e.target.value) || 0;
                renderActivePreview();
            });

            card.querySelector(".field-input-offset").addEventListener("input", (e) => {
                field.offsetY = parseInt(e.target.value) || 0;
                renderActivePreview();
            });

            elements.dynamicFieldsList.appendChild(card);
        });

        // Loop and render Image Fields
        state.imageFields.forEach((field, index) => {
            const card = document.createElement("div");
            card.className = "dynamic-field-card";
            
            card.innerHTML = `
                <div class="field-card-header" data-id="${field.id}">
                    <div style="display: flex; align-items: center; gap: 8px;">
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" style="transform: ${field.collapsed ? 'rotate(-90deg)' : 'rotate(0deg)'}; transition: transform 0.15s ease;"><polyline points="6 9 12 15 18 9"/></svg>
                        <span>${field.name}</span>
                    </div>
                    <div class="field-card-header-actions">
                        <label class="switch" title="Show/Hide this image">
                            <input type="checkbox" class="field-toggle-enable" data-id="${field.id}" ${field.enabled ? 'checked' : ''}>
                            <span class="slider"></span>
                        </label>
                        <button class="btn-delete-field" data-id="${field.id}" title="Delete Image">
                            &times;
                        </button>
                    </div>
                </div>
                
                <div class="field-card-body ${field.collapsed ? 'collapsed' : ''}">
                    <div class="form-field">
                        <label>Image Label Name</label>
                        <input type="text" class="field-input-name" data-id="${field.id}" value="${field.name}">
                    </div>

                    <div class="field-thumbnail-container">
                        <img src="${field.src}" class="field-thumbnail-preview" alt="Preview">
                        <div class="field-thumbnail-info">
                            <button type="button" class="btn btn-secondary btn-full btn-replace-image" data-id="${field.id}" style="font-size: 0.75rem; padding: 4px 8px; height: auto;">
                                Replace Image
                            </button>
                            <input type="file" class="hidden-replace-file-input" data-id="${field.id}" accept="image/*" style="display: none;">
                        </div>
                    </div>
                    
                    <div class="form-row" style="margin-top: 10px;">
                        <div class="form-field">
                            <label>Width (%)</label>
                            <input type="number" class="field-input-width" data-id="${field.id}" min="5" max="100" value="${Math.round(field.width)}">
                        </div>
                        <div class="form-field">
                            <label>Height (%)</label>
                            <input type="number" class="field-input-height" data-id="${field.id}" min="5" max="100" value="${Math.round(field.height)}">
                        </div>
                    </div>

                    <div class="form-row">
                        <div class="form-field">
                            <label>Offset X (%)</label>
                            <input type="number" class="field-input-x" data-id="${field.id}" min="0" max="100" value="${Math.round(field.x)}">
                        </div>
                        <div class="form-field">
                            <label>Offset Y (%)</label>
                            <input type="number" class="field-input-y" data-id="${field.id}" min="0" max="100" value="${Math.round(field.y)}">
                        </div>
                    </div>
                </div>
            `;

            // Accordion Toggle
            card.querySelector(".field-card-header").addEventListener("click", (e) => {
                if (e.target.closest(".switch") || e.target.closest(".btn-delete-field")) return;
                field.collapsed = !field.collapsed;
                renderTextFieldsSidebar();
            });

            // Delete Event
            card.querySelector(".btn-delete-field").addEventListener("click", () => {
                state.imageFields = state.imageFields.filter(f => f.id !== field.id);
                renderTextFieldsSidebar();
                renderActivePreview();
            });

            // Toggle Enable Event
            card.querySelector(".field-toggle-enable").addEventListener("change", (e) => {
                field.enabled = e.target.checked;
                renderActivePreview();
            });

            // Name Change Event
            card.querySelector(".field-input-name").addEventListener("input", (e) => {
                field.name = e.target.value;
                clearTimeout(this.nameTimeout);
                this.nameTimeout = setTimeout(() => {
                    renderTextFieldsSidebar();
                }, 750);
            });

            // Replace Image Button & File Input events
            const replaceBtn = card.querySelector(".btn-replace-image");
            const fileInput = card.querySelector(".hidden-replace-file-input");
            if (replaceBtn && fileInput) {
                replaceBtn.addEventListener("click", () => {
                    fileInput.click();
                });
                fileInput.addEventListener("change", (evt) => {
                    const file = evt.target.files[0];
                    if (file) {
                        const reader = new FileReader();
                        reader.onload = function(event) {
                            field.src = event.target.result;
                            renderActivePreview();
                            renderTextFieldsSidebar();
                        };
                        reader.readAsDataURL(file);
                    }
                });
            }

            // Sizing / Offsets Events
            card.querySelector(".field-input-width").addEventListener("input", (e) => {
                field.width = parseFloat(e.target.value) || 10;
                renderActivePreview();
            });

            card.querySelector(".field-input-height").addEventListener("input", (e) => {
                field.height = parseFloat(e.target.value) || 10;
                renderActivePreview();
            });

            card.querySelector(".field-input-x").addEventListener("input", (e) => {
                field.x = parseFloat(e.target.value) || 0;
                renderActivePreview();
            });

            card.querySelector(".field-input-y").addEventListener("input", (e) => {
                field.y = parseFloat(e.target.value) || 0;
                renderActivePreview();
            });

            elements.dynamicFieldsList.appendChild(card);
        });

        // Sync batch spreadsheet manual sidebar fields
        renderManualEntryFields();
    }

    function deleteTextField(id) {
        state.textFields = state.textFields.filter(f => f.id !== id);
        
        // Remove from overrides database in batch items
        state.batchItems.forEach(item => {
            if (item.overrides && item.overrides[id] !== undefined) {
                delete item.overrides[id];
            }
        });
        
        renderTextFieldsSidebar();
        renderActivePreview();
        updateBatchTable();
    }

    function renderManualEntryFields() {
        elements.manualDynamicFields.innerHTML = "";
        
        state.textFields.forEach(field => {
            if (!field.enabled) return;
            
            const fieldDiv = document.createElement("div");
            fieldDiv.className = "form-field";
            fieldDiv.innerHTML = `
                <label for="manual-field-${field.id}">${field.name}</label>
                <input type="text" id="manual-field-${field.id}" placeholder="e.g. ${field.content}">
            `;
            elements.manualDynamicFields.appendChild(fieldDiv);
        });
    }

    function renderSequenceModalFields() {
        elements.seqDynamicFields.innerHTML = "";
        
        state.textFields.forEach(field => {
            if (!field.enabled) return;
            
            const row = document.createElement("div");
            row.className = "form-row";
            row.innerHTML = `
                <div class="form-field" style="grid-column: span 2;">
                    <label for="seq-field-${field.id}">Value for "${field.name}"</label>
                    <input type="text" id="seq-field-${field.id}" value="${field.content}">
                </div>
            `;
            elements.seqDynamicFields.appendChild(row);
        });
    }

    // ==========================================================================
    // RENDER CONTROLLER (LIVE VISUAL CANVAS & RULERS)
    // ==========================================================================

    function renderActivePreview() {
        // Calculate physical screen sizes in pixels
        let scaleFactor = PX_PER_MM;
        if (state.unit === "in") scaleFactor = PX_PER_INCH;
        if (state.unit === "px") scaleFactor = 1.0;

        const wPx = state.width * scaleFactor;
        const hPx = state.height * scaleFactor;

        // Apply physical card styles
        elements.labelCard.style.width = `${wPx}px`;
        elements.labelCard.style.height = `${hPx}px`;
        elements.labelCard.style.padding = `${state.padding}px`;
        elements.labelCard.style.borderRadius = `${state.radius}px`;
        elements.labelCard.style.backgroundColor = state.labelBg;
        
        // Label border
        if (state.borderStyle === "none") {
            elements.labelCard.style.border = "none";
        } else {
            elements.labelCard.style.border = `1px ${state.borderStyle} #cccccc`;
        }

        // Position the Barcode Container absolutely
        const bContainer = document.getElementById("barcode-container-el");
        if (bContainer) {
            bContainer.style.left = `${state.barcodeX}%`;
            bContainer.style.top = `${state.barcodeY}%`;
            
            const isQR = state.symbology.startsWith("QR_");
            if (isQR) {
                bContainer.style.width = `${state.qrSize}px`;
                bContainer.style.height = `${state.qrSize}px`;
                bContainer.style.transform = "translate(-50%, -50%)";
            } else {
                bContainer.style.width = `${state.barcodeWidth}%`;
                bContainer.style.height = `${state.barHeight}px`;
                bContainer.style.transform = "none";
            }

            // Clear any old resize handles
            bContainer.querySelectorAll(".resize-handle").forEach(h => h.remove());

            if (state.selectedElementId === "barcode") {
                bContainer.classList.add("selected");
                const directions = ['n', 's', 'e', 'w', 'nw', 'ne', 'sw', 'se'];
                directions.forEach(dir => {
                    const handle = document.createElement("div");
                    handle.className = `resize-handle handle-${dir}`;
                    handle.setAttribute("data-direction", dir);
                    handle.setAttribute("contenteditable", "false");
                    bContainer.appendChild(handle);
                });
            } else {
                bContainer.classList.remove("selected");
            }
        }

        // Clean previous absolute text divs in designer card
        elements.labelCard.querySelectorAll(".label-field").forEach(el => el.remove());

        // Gather text values (from batch override if in Batch mode, else global)
        let activeItem = null;
        if (state.workspaceMode === "batch" && state.selectedItemId > 0) {
            activeItem = state.batchItems.find(i => i.id === state.selectedItemId);
        }

        state.textFields.forEach(field => {
            if (!field.enabled) return;

            const div = document.createElement("div");
            div.className = "label-field";
            div.setAttribute("contenteditable", "false");
            div.setAttribute("spellcheck", "false");
            div.setAttribute("data-id", field.id);
            
            // Value override
            const valueContent = (activeItem && activeItem.overrides && activeItem.overrides[field.id] !== undefined)
                ? activeItem.overrides[field.id]
                : field.content;
                
            div.innerText = valueContent;
            
            // Apply absolute percentage style
            div.style.left = `${field.x}%`;
            div.style.top = `${field.y}%`;
            div.style.width = `${field.width}%`;
            
            // Apply inline custom styles
            div.style.fontSize = `${field.size}px`;
            div.style.fontWeight = field.weight;
            div.style.textAlign = field.align;

            // Highlight and append 8 resize handles if selected
            if (state.selectedElementId === field.id) {
                div.classList.add("selected");
                const directions = ['n', 's', 'e', 'w', 'nw', 'ne', 'sw', 'se'];
                directions.forEach(dir => {
                    const handle = document.createElement("div");
                    handle.className = `resize-handle handle-${dir}`;
                    handle.setAttribute("data-direction", dir);
                    handle.setAttribute("contenteditable", "false");
                    div.appendChild(handle);
                });
            }
            
            // Append directly inside card
            elements.labelCard.appendChild(div);
        });

        // Render Image Fields absolutely on card
        state.imageFields.forEach(imgField => {
            if (!imgField.enabled) return;

            const div = document.createElement("div");
            div.className = "label-field image-field-container";
            div.setAttribute("data-id", imgField.id);
            
            const img = document.createElement("img");
            img.src = imgField.src;
            img.style.width = "100%";
            img.style.height = "100%";
            img.style.objectFit = "contain";
            img.style.display = "block";
            img.setAttribute("contenteditable", "false");
            
            div.appendChild(img);
            
            // Apply absolute percentage style
            div.style.left = `${imgField.x}%`;
            div.style.top = `${imgField.y}%`;
            div.style.width = `${imgField.width}%`;
            div.style.height = `${imgField.height}%`;
            
            // Highlight and append 8 resize handles if selected
            if (state.selectedElementId === imgField.id) {
                div.classList.add("selected");
                
                const directions = ['n', 's', 'e', 'w', 'nw', 'ne', 'sw', 'se'];
                directions.forEach(dir => {
                    const handle = document.createElement("div");
                    handle.className = `resize-handle handle-${dir}`;
                    handle.setAttribute("data-direction", dir);
                    handle.setAttribute("contenteditable", "false");
                    div.appendChild(handle);
                });
            }
            
            elements.labelCard.appendChild(div);
        });

        // Draw Barcode / QR Code inside card
        try {
            const activeVal = (activeItem) ? activeItem.barcode : state.barcodeValue;
            
            if (!activeVal) {
                showBarcodeError("No Code Data entered");
            } else {
                elements.barcodeErrorMsg.classList.add("hidden");
                
                const isQR = state.symbology.startsWith("QR_");
                
                if (isQR) {
                    elements.barcodeElement.style.display = "none";
                    elements.qrcodeElement.classList.remove("hidden");
                    
                    // Render QR Code using the CDN library
                    QRCode.toDataURL(activeVal, {
                        width: state.qrSize * 2,
                        margin: 0,
                        color: {
                            dark: state.barcodeColor,
                            light: state.barcodeBg
                        }
                    })
                    .then(url => {
                        elements.qrcodeElement.src = url;
                    })
                    .catch(err => {
                        console.error("QR Code Generation Error", err);
                        showBarcodeError("QR Error: " + err.message);
                    });
                } else {
                    elements.qrcodeElement.classList.add("hidden");
                    elements.barcodeElement.style.display = "block";
                    
                    JsBarcode("#barcode-element", activeVal, {
                        format: state.symbology,
                        width: state.barWidth,
                        height: state.barHeight,
                        displayValue: state.showText,
                        fontOptions: state.textBold ? "bold" : "",
                        fontSize: state.textSize,
                        font: "monospace",
                        lineColor: state.barcodeColor,
                        background: state.barcodeBg,
                        margin: 0
                    });
                }
            }
        } catch (error) {
            console.error("Code drawing exception", error);
            showBarcodeError(error.message || "Invalid syntax format");
        }

        elements.labelDimDisplay.textContent = `Physical Dimensions: ${state.width}${state.unit} x ${state.height}${state.unit}`;
        
        updateRulers(wPx, hPx);
        updateZoom();
    }

    function showBarcodeError(msg) {
        elements.barcodeElement.style.display = "none";
        elements.qrcodeElement.classList.add("hidden");
        elements.barcodeErrorMsg.classList.remove("hidden");
        elements.barcodeErrorMsg.textContent = msg;
    }

    function updateZoom() {
        elements.labelWrapper.style.transform = `scale(${state.zoom / 100})`;
        elements.zoomIndicator.textContent = `${state.zoom}%`;
        elements.dpiScaleDisplay.textContent = `Viewport DPI Scale: ${state.zoom}%`;
    }

    function fitCanvasToScreen() {
        const viewWidth = elements.viewport.clientWidth - 80;
        const viewHeight = elements.viewport.clientHeight - 80;

        let scaleFactor = PX_PER_MM;
        if (state.unit === "in") scaleFactor = PX_PER_INCH;
        if (state.unit === "px") scaleFactor = 1.0;

        const wPx = state.width * scaleFactor;
        const hPx = state.height * scaleFactor;

        const scaleX = viewWidth / wPx;
        const scaleY = viewHeight / hPx;
        const bestScale = Math.floor(Math.min(scaleX, scaleY) * 100);

        state.zoom = Math.max(25, Math.min(300, bestScale));
        updateZoom();
    }

    // CAD engineering ruler builder
    function updateRulers(wPx, hPx) {
        elements.rulerH.innerHTML = "";
        elements.rulerV.innerHTML = "";

        let scaleFactor = PX_PER_MM;
        if (state.unit === "in") scaleFactor = PX_PER_INCH;
        if (state.unit === "px") scaleFactor = 1.0;

        const cardRect = elements.labelCard.getBoundingClientRect();
        const viewportRect = elements.viewport.getBoundingClientRect();

        const offsetLeft = cardRect.left - viewportRect.left + elements.viewport.scrollLeft;
        const offsetTop = cardRect.top - viewportRect.top + elements.viewport.scrollTop;

        const unitStep = state.unit === "in" ? 0.5 : 5;
        const unitLabelStep = state.unit === "in" ? 1.0 : 10;
        
        elements.rulerH.style.left = `${offsetLeft}px`;
        elements.rulerH.style.width = `${wPx}px`;

        for (let u = 0; u <= state.width; u += unitStep) {
            const pos = u * scaleFactor;
            if (pos > wPx) break;

            const isLabeled = u % unitLabelStep === 0;
            const tick = document.createElement("div");
            tick.style.position = "absolute";
            tick.style.left = `${pos}px`;
            tick.style.bottom = "0";
            tick.style.width = "1px";
            tick.style.height = isLabeled ? "10px" : "5px";
            tick.style.borderLeft = "1px solid var(--text-secondary)";
            
            if (isLabeled) {
                const label = document.createElement("span");
                label.style.position = "absolute";
                label.style.left = `${pos + 3}px`;
                label.style.top = "0";
                label.style.fontSize = "8px";
                label.textContent = `${u}${state.unit}`;
                elements.rulerH.appendChild(label);
            }
            elements.rulerH.appendChild(tick);
        }

        elements.rulerV.style.top = `${offsetTop}px`;
        elements.rulerV.style.height = `${hPx}px`;

        for (let u = 0; u <= state.height; u += unitStep) {
            const pos = u * scaleFactor;
            if (pos > hPx) break;

            const isLabeled = u % unitLabelStep === 0;
            const tick = document.createElement("div");
            tick.style.position = "absolute";
            tick.style.top = `${pos}px`;
            tick.style.right = "0";
            tick.style.height = "1px";
            tick.style.width = isLabeled ? "10px" : "5px";
            tick.style.borderTop = "1px solid var(--text-secondary)";
            
            if (isLabeled) {
                const label = document.createElement("span");
                label.style.position = "absolute";
                label.style.top = `${pos + 1}px`;
                label.style.left = "2px";
                label.style.fontSize = "8px";
                label.textContent = `${u}`;
                elements.rulerV.appendChild(label);
            }
            elements.rulerV.appendChild(tick);
        }
    }

    // ==========================================================================
    // SPREADSHEET MATRIX DATA CONTROLLER
    // ==========================================================================

    function updateBatchTable() {
        if (state.workspaceMode !== "batch") return;

        elements.batchCount.textContent = state.batchItems.length;
        
        // 1. Render dynamic Table Headers
        elements.batchTableHead.innerHTML = "";
        const headerRow = document.createElement("tr");
        
        let headersHTML = `
            <th width="40"><input type="checkbox" id="check-all-rows" checked></th>
            <th width="45">ID</th>
            <th>Barcode Data</th>
            <th width="80">Copies</th>
        `;

        // Add headers dynamically for each enabled custom field
        state.textFields.forEach(field => {
            if (field.enabled) {
                headersHTML += `<th>${field.name} (Value)</th>`;
            }
        });

        headersHTML += `<th width="60">Delete</th>`;
        headerRow.innerHTML = headersHTML;
        elements.batchTableHead.appendChild(headerRow);

        // Check All listener re-bind
        const chkAll = document.getElementById("check-all-rows");
        if (chkAll) {
            chkAll.checked = state.batchItems.length > 0 && state.batchItems.every(i => i.checked);
            chkAll.addEventListener("change", (e) => {
                const isChecked = e.target.checked;
                state.batchItems.forEach(item => item.checked = isChecked);
                updateBatchTable();
                updatePrintStickersCountDisplay();
                autoSaveActiveDesign();
            });
        }

        // 2. Render Table Body Rows
        elements.batchTableBody.innerHTML = "";

        if (state.batchItems.length === 0) {
            const row = document.createElement("tr");
            const colspanCount = 5 + state.textFields.filter(f => f.enabled).length;
            row.innerHTML = `<td colspan="${colspanCount}" style="text-align: center; color: var(--text-secondary); padding: 24px;">No items loaded. Use quick inserter or Import a CSV file.</td>`;
            elements.batchTableBody.appendChild(row);
            updatePrintStickersCountDisplay();
            return;
        }

        state.batchItems.forEach((item) => {
            const row = document.createElement("tr");
            row.id = `row-item-${item.id}`;
            if (item.id === state.selectedItemId) {
                row.classList.add("selected");
            }

            const qty = item.qty !== undefined ? item.qty : 1;
            item.qty = qty;

            let rowHTML = `
                <td><input type="checkbox" class="row-checkbox" data-id="${item.id}" ${item.checked ? 'checked' : ''}></td>
                <td>${item.id}</td>
                <td><input type="text" class="row-edit-input" data-field="barcode" data-id="${item.id}" value="${item.barcode}"></td>
                <td><input type="number" class="row-edit-input row-qty-input" data-field="qty" data-id="${item.id}" min="1" max="999" value="${qty}"></td>
            `;

            // Dynamic field cells
            state.textFields.forEach(field => {
                if (field.enabled) {
                    const value = (item.overrides && item.overrides[field.id] !== undefined)
                        ? item.overrides[field.id]
                        : field.content;
                    rowHTML += `<td><input type="text" class="row-edit-input" data-field="${field.id}" data-id="${item.id}" value="${value}"></td>`;
                }
            });

            rowHTML += `
                <td>
                    <button class="btn-action-delete" data-id="${item.id}" title="Delete Row">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><line x1="10" y1="11" x2="10" y2="17"/><line x1="14" y1="11" x2="14" y2="17"/></svg>
                    </button>
                </td>
            `;

            row.innerHTML = rowHTML;

            // Row click triggers visual editor focus
            row.addEventListener("click", (e) => {
                if (e.target.tagName !== "INPUT" && e.target.tagName !== "BUTTON" && !e.target.closest("button") && !e.target.closest(".row-checkbox")) {
                    selectBatchItem(item.id);
                }
            });

            elements.batchTableBody.appendChild(row);
        });

        // Wire checkbox states
        elements.batchTableBody.querySelectorAll(".row-checkbox").forEach(chk => {
            chk.addEventListener("change", (e) => {
                const id = parseInt(e.target.getAttribute("data-id"));
                const item = state.batchItems.find(i => i.id === id);
                if (item) item.checked = e.target.checked;
                
                const allChecked = state.batchItems.every(i => i.checked);
                const mainChk = document.getElementById("check-all-rows");
                if (mainChk) mainChk.checked = allChecked;
                updatePrintStickersCountDisplay();
                autoSaveActiveDesign();
            });
        });

        // Wire real-time spreadsheet typing
        elements.batchTableBody.querySelectorAll(".row-edit-input").forEach(inp => {
            inp.addEventListener("input", (e) => {
                const id = parseInt(e.target.getAttribute("data-id"));
                const fieldId = e.target.getAttribute("data-field");
                const val = e.target.value;
                const item = state.batchItems.find(i => i.id === id);
                
                if (item) {
                    if (fieldId === 'barcode') {
                        item.barcode = val;
                        if (id === state.selectedItemId) {
                            state.barcodeValue = val;
                            elements.barcodeValueInput.value = val;
                            debouncedRender();
                        }
                    } else if (fieldId === 'qty') {
                        item.qty = Math.max(1, parseInt(val) || 1);
                        updatePrintStickersCountDisplay();
                    } else {
                        if (!item.overrides) item.overrides = {};
                        item.overrides[fieldId] = val;
                        
                        if (id === state.selectedItemId) {
                            const field = state.textFields.find(f => f.id === fieldId);
                            if (field) {
                                // Sync back to sidebar panel
                                const sidebarInput = elements.dynamicFieldsList.querySelector(`.field-input-content[data-id="${fieldId}"]`);
                                if (sidebarInput) sidebarInput.value = val;
                            }
                            debouncedRender();
                        }
                    }
                    autoSaveActiveDesign();
                }
            });
        });

        // Wire delete row buttons
        elements.batchTableBody.querySelectorAll(".btn-action-delete").forEach(btn => {
            btn.addEventListener("click", (e) => {
                const id = parseInt(btn.getAttribute("data-id"));
                deleteBatchItem(id);
                updatePrintStickersCountDisplay();
                autoSaveActiveDesign();
            });
        });

        updatePrintStickersCountDisplay();
    }

    function selectBatchItem(id) {
        state.selectedItemId = id;
        
        elements.batchTableBody.querySelectorAll("tr").forEach(tr => tr.classList.remove("selected"));
        const row = document.getElementById(`row-item-${id}`);
        if (row) row.classList.add("selected");
        
        const item = state.batchItems.find(i => i.id === id);
        if (item) {
            state.barcodeValue = item.barcode;
            syncInputsFromState();
            
            // Sync all dynamic fields sidebar inputs with the row values
            state.textFields.forEach(field => {
                const value = (item.overrides && item.overrides[field.id] !== undefined)
                    ? item.overrides[field.id]
                    : field.content;
                
                const sidebarInput = elements.dynamicFieldsList.querySelector(`.field-input-content[data-id="${field.id}"]`);
                if (sidebarInput) sidebarInput.value = value;
            });
            
            renderActivePreview();
        }
    }

    function updateActiveItemProperty(prop, value) {
        if (state.selectedItemId > 0) {
            const item = state.batchItems.find(i => i.id === state.selectedItemId);
            if (item) {
                if (prop === 'barcode') {
                    item.barcode = value;
                } else {
                    if (!item.overrides) item.overrides = {};
                    item.overrides[prop] = value;
                }
                
                // Live update cells
                const row = document.getElementById(`row-item-${state.selectedItemId}`);
                if (row) {
                    const input = row.querySelector(`input[data-field="${prop}"]`);
                    if (input) input.value = value;
                }
            }
        }
    }

    function deleteBatchItem(id) {
        state.batchItems = state.batchItems.filter(i => i.id !== id);
        updateBatchTable();
        
        if (state.selectedItemId === id) {
            if (state.batchItems.length > 0) {
                selectBatchItem(state.batchItems[0].id);
            } else {
                state.selectedItemId = 0;
                renderActivePreview();
            }
        }
    }

    // Debounce rendering
    let renderTimeout;
    function debouncedRender() {
        clearTimeout(renderTimeout);
        renderTimeout = setTimeout(renderActivePreview, 10);
    }

    // ==========================================================================
    // CSV & INCREMENTAL DATA GENERATORS
    // ==========================================================================

    function generateSequenceData() {
        const prefix = elements.seqPrefix.value;
        const suffix = elements.seqSuffix.value;
        const start = parseInt(elements.seqStart.value) || 0;
        const digits = parseInt(elements.seqDigits.value) || 4;
        const count = parseInt(elements.seqCount.value) || 1;
        const step = parseInt(elements.seqStep.value) || 1;
        
        // Grab values for dynamic fields
        const overrides = {};
        state.textFields.forEach(field => {
            if (field.enabled) {
                const inputEl = document.getElementById(`seq-field-${field.id}`);
                overrides[field.id] = inputEl ? inputEl.value : field.content;
            }
        });
        
        const startingId = state.batchItems.length > 0 ? Math.max(...state.batchItems.map(i => i.id)) + 1 : 1;
        
        const newItems = [];
        for (let i = 0; i < count; i++) {
            const num = start + (i * step);
            const paddedNum = num.toString().padStart(digits, "0");
            const barCodeVal = `${prefix}${paddedNum}${suffix}`;
            
            // copy overrides object
            const itemOverrides = Object.assign({}, overrides);
            
            newItems.push({
                id: startingId + i,
                barcode: barCodeVal,
                overrides: itemOverrides,
                checked: true
            });
        }
        
        state.batchItems.push(...newItems);
        updateBatchTable();
        
        if (newItems.length > 0) {
            selectBatchItem(newItems[0].id);
            
            // Auto switch to batch mode if in single mode
            if (state.workspaceMode === "single") {
                elements.btnModeBatch.click();
            }
        }
    }

    function createNewDesignLayout() {
        // Clear all batch data
        state.batchItems = [];
        state.selectedItemId = 0;
        state.workspaceMode = "single";
        
        // Reset tabs to Design
        const designTabBtn = document.querySelector(".tab-btn[data-tab='design']");
        if (designTabBtn) designTabBtn.click();
        
        // Reset mode tabs in header
        elements.btnModeSingle.classList.add("active");
        elements.btnModeBatch.classList.remove("active");
        elements.appContainer.classList.add("single-mode-active");

        // Apply visual inputs from modal
        state.unit = elements.newUnit.value;
        state.width = parseFloat(elements.newWidth.value) || 70.0;
        state.height = parseFloat(elements.newHeight.value) || 30.0;
        state.preset = elements.newPreset ? elements.newPreset.value : "custom";
        if (state.preset === "custom") {
            state.preset = detectMatchingPreset(state.width, state.height, state.unit);
        }
        state.radius = parseFloat(elements.newRadius.value) || 4;
        state.padding = 12; // Reset standard padding
        state.labelBg = "#ffffff"; // Reset standard bg
        state.borderStyle = "solid"; // Reset standard border

        // Reset barcode parameters to standard CODE128
        state.symbology = "CODE128";
        state.codeCategory = "barcode";
        state.barcodeValue = "BF-987654";
        state.barWidth = 2;
        state.barHeight = 50;
        state.qrSize = 100;
        state.showText = true;
        state.textBold = false;
        state.textSize = 14;
        setCurrentFilePath(null);
        state.barcodeColor = "#000000";
        state.barcodeBg = "#ffffff";
        state.barcodeX = 10;
        state.barcodeY = 28;
        state.barcodeWidth = 80;

        // Reset text fields to default header and footer
        state.textFields = [
            {
                id: "header",
                name: "Header",
                content: "SCANFORGE LABS",
                position: "above", 
                size: 14,
                weight: "600",
                align: "center",
                spacing: 4,
                enabled: true,
                collapsed: false,
                x: 5,
                y: 8,
                width: 90
            },
            {
                id: "footer",
                name: "Footer",
                content: "* PRE-RELEASE VERSION *",
                position: "below",
                size: 11,
                weight: "400",
                align: "center",
                spacing: 6,
                enabled: true,
                collapsed: false,
                x: 5,
                y: 78,
                width: 90
            }
        ];

        state.imageFields = [];

        // Synchronize and re-render everything
        syncInputsFromState();
        renderTextFieldsSidebar();
        renderActivePreview();
        updateBatchTable();
        updatePresetUIFromDimensions();
        updatePrintStickersCountDisplay();
        autoSaveActiveDesign();
        
        setTimeout(fitCanvasToScreen, 150);
    }

    function handleImportFile(file) {
        const name = file.name.toLowerCase();
        let filePath = null;
        if (window.electronAPI && window.electronAPI.getPathForFile) {
            filePath = window.electronAPI.getPathForFile(file);
        } else if (file.path) {
            filePath = file.path;
        }

        const reader = new FileReader();
        
        if (name.endsWith(".json") || name.endsWith(".sf") || name.endsWith(".sfd")) {
            reader.onload = function (e) {
                const text = e.target.result;
                try {
                    const parsed = JSON.parse(text);
                    if (parsed.format === "ScanForgeDesign") {
                        importDesignPackage(parsed, true);
                        if (filePath) {
                            setCurrentFilePath(filePath);
                            const displayName = filePath.split(/[/\\]/).pop();
                            showToast(`Opened: ${displayName}`, "info");
                        }
                    } else {
                        alert("Invalid design package format.");
                    }
                } catch (err) {
                    alert("Error parsing design package: " + err.message);
                }
            };
            reader.readAsText(file);
        } else {
            // Treat as CSV
            reader.onload = function (e) {
                const text = e.target.result;
                parseCSVText(text);
            };
            reader.readAsText(file);
        }
    }

    function importDesignPackage(pkg, showAlert = true) {
        if (!pkg.layout || !pkg.barcode || !pkg.textFields) {
            if (showAlert) alert("Incomplete design package data.");
            return;
        }

        // Apply layout
        state.unit = pkg.layout.unit || "mm";
        state.width = pkg.layout.width || 70.0;
        state.height = pkg.layout.height || 30.0;
        state.preset = pkg.layout.preset || detectMatchingPreset(state.width, state.height, state.unit);
        state.padding = pkg.layout.padding !== undefined ? pkg.layout.padding : 12;
        state.radius = pkg.layout.radius !== undefined ? pkg.layout.radius : 4;
        state.labelBg = pkg.layout.labelBg || "#ffffff";
        state.borderStyle = pkg.layout.borderStyle || "solid";

        // Apply barcode parameters
        state.symbology = pkg.barcode.symbology || "CODE128";
        state.codeCategory = pkg.barcode.codeCategory || "barcode";
        state.barWidth = pkg.barcode.barWidth !== undefined ? pkg.barcode.barWidth : 2;
        state.barHeight = pkg.barcode.barHeight !== undefined ? pkg.barcode.barHeight : 50;
        state.qrSize = pkg.barcode.qrSize !== undefined ? pkg.barcode.qrSize : 100;
        state.showText = pkg.barcode.showText !== undefined ? pkg.barcode.showText : true;
        state.textBold = pkg.barcode.textBold !== undefined ? !!pkg.barcode.textBold : false;
        state.textSize = pkg.barcode.textSize !== undefined ? pkg.barcode.textSize : 14;
        state.barcodeColor = pkg.barcode.barcodeColor || "#000000";
        state.barcodeBg = pkg.barcode.barcodeBg || "#ffffff";
        state.barcodeX = pkg.barcode.barcodeX !== undefined ? pkg.barcode.barcodeX : 10;
        state.barcodeY = pkg.barcode.barcodeY !== undefined ? pkg.barcode.barcodeY : 28;
        state.barcodeWidth = pkg.barcode.barcodeWidth !== undefined ? pkg.barcode.barcodeWidth : 80;
        state.barcodeValue = pkg.barcode.barcodeValue || "";

        // Apply text fields
        state.textFields = pkg.textFields || [];

        // Apply image fields
        state.imageFields = pkg.imageFields || [];

        // Apply printing settings
        if (pkg.printing) {
            state.printMode = pkg.printing.printMode || "roll";
            if (pkg.printing.singlePrintQty !== undefined) {
                state.singlePrintQty = Math.max(1, parseInt(pkg.printing.singlePrintQty) || 1);
                if (elements.singlePrintQty) elements.singlePrintQty.value = state.singlePrintQty;
            }
            state.gridCols = pkg.printing.gridCols !== undefined ? pkg.printing.gridCols : 3;
            state.gridRows = pkg.printing.gridRows !== undefined ? pkg.printing.gridRows : 7;
            state.gridGapX = pkg.printing.gridGapX !== undefined ? pkg.printing.gridGapX : 2;
            state.gridGapY = pkg.printing.gridGapY !== undefined ? pkg.printing.gridGapY : 0;
            state.gridMarginTop = pkg.printing.gridMarginTop !== undefined ? pkg.printing.gridMarginTop : 10;
            state.gridMarginLeft = pkg.printing.gridMarginLeft !== undefined ? pkg.printing.gridMarginLeft : 10;
            state.gridShowCutLines = pkg.printing.gridShowCutLines !== undefined ? pkg.printing.gridShowCutLines : true;
        }

        // Apply batch items
        state.batchItems = pkg.batchItems || [];
        
        // Synchronize all inputs, preview and spreadsheet table
        syncInputsFromState();
        renderTextFieldsSidebar();
        renderActivePreview();
        updatePresetUIFromDimensions();
        updatePrintStickersCountDisplay();
        
        if (state.batchItems.length > 0) {
            state.workspaceMode = "batch";
            elements.btnModeBatch.classList.add("active");
            elements.btnModeSingle.classList.remove("active");
            elements.appContainer.classList.remove("single-mode-active");
            
            updateBatchTable();
            selectBatchItem(state.batchItems[0].id);
        } else {
            state.workspaceMode = "single";
            elements.btnModeSingle.classList.add("active");
            elements.btnModeBatch.classList.remove("active");
            elements.appContainer.classList.add("single-mode-active");
            state.selectedItemId = 0;
            renderActivePreview();
        }

        autoSaveActiveDesign();
        if (showAlert) {
            showToast("Design package loaded successfully!", "success");
        }

        setTimeout(fitCanvasToScreen, 150);
    }

    function exportDesignPackage() {
        const designPackage = serializeCurrentDesign();
        const jsonContent = JSON.stringify(designPackage, null, 2);
        const blob = new Blob([jsonContent], { type: "application/json;charset=utf-8;" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.setAttribute("href", url);
        
        const fileName = `scanforge-design-${Date.now()}.sfd`;
        link.setAttribute("download", fileName);
        link.style.visibility = "hidden";
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    }

    function parseCSVText(text) {
        const lines = text.split(/\r\n|\n/);
        if (lines.length === 0) return;

        const importedRows = [];
        const startId = state.batchItems.length > 0 ? Math.max(...state.batchItems.map(i => i.id)) + 1 : 1;
        
        // Map active fields in order
        const activeFields = state.textFields.filter(f => f.enabled);
        
        let counter = 0;
        for (let i = 0; i < lines.length; i++) {
            const line = lines[i].trim();
            if (!line) continue;
            
            const cols = line.split(/,(?=(?:(?:[^"]*"){2})*[^"]*$)/);
            if (cols.length === 0) continue;
            
            let barcodeVal = cleanCSVCell(cols[0]);
            if (!barcodeVal) continue;

            // Skip CSV Header row (e.g. "Barcode Data" or "Barcode")
            if (i === 0 && (barcodeVal.toLowerCase() === "barcode data" || barcodeVal.toLowerCase() === "barcode")) {
                continue;
            }
            
            const overrides = {};
            // Map subsequent CSV columns to active custom fields in order
            activeFields.forEach((field, fIdx) => {
                const colValue = cols.length > (fIdx + 1) ? cleanCSVCell(cols[fIdx + 1]) : "";
                overrides[field.id] = colValue || field.content;
            });
            
            importedRows.push({
                id: startId + counter,
                barcode: barcodeVal,
                overrides: overrides,
                checked: true
            });
            counter++;
        }
        
        if (importedRows.length > 0) {
            state.batchItems.push(...importedRows);
            updateBatchTable();
            selectBatchItem(importedRows[0].id);
            alert(`Successfully loaded ${importedRows.length} items from CSV.`);
            
            // Auto switch to batch mode if in single mode
            if (state.workspaceMode === "single") {
                elements.btnModeBatch.click();
            }
        } else {
            alert("No valid barcode data found. Make sure the first CSV column contains barcode values.");
        }
    }

    function cleanCSVCell(val) {
        if (!val) return "";
        let clean = val.trim();
        if (clean.startsWith('"') && clean.endsWith('"')) {
            clean = clean.slice(1, -1);
        }
        return clean.replace(/""/g, '"');
    }

    function exportToCSV() {
        let csvContent = "";
        
        // 1. Get headers
        const headers = ["Barcode Data"];
        const activeFields = state.textFields.filter(f => f.enabled);
        activeFields.forEach(f => {
            headers.push(f.name);
        });
        csvContent += headers.map(h => `"${h.replace(/"/g, '""')}"`).join(",") + "\r\n";
        
        // 2. Get rows
        if (state.workspaceMode === "batch") {
            if (state.batchItems.length === 0) {
                alert("No items in batch to export.");
                return;
            }
            state.batchItems.forEach(item => {
                const row = [item.barcode];
                activeFields.forEach(field => {
                    const value = (item.overrides && item.overrides[field.id] !== undefined)
                        ? item.overrides[field.id]
                        : field.content;
                    row.push(value);
                });
                csvContent += row.map(v => `"${(v || "").toString().replace(/"/g, '""')}"`).join(",") + "\r\n";
            });
        } else {
            // Single Mode: export current active barcode
            const row = [state.barcodeValue];
            activeFields.forEach(field => {
                row.push(field.content);
            });
            csvContent += row.map(v => `"${(v || "").toString().replace(/"/g, '""')}"`).join(",") + "\r\n";
        }
        
        // 3. Trigger download
        const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.setAttribute("href", url);
        
        const fileName = state.workspaceMode === "batch" 
            ? `scanforge-batch-${Date.now()}.csv` 
            : `scanforge-single-${state.barcodeValue || "label"}.csv`;
            
        link.setAttribute("download", fileName);
        link.style.visibility = "hidden";
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    }

    // ==========================================================================
    // ELECTRON PRINTER SETUP & SILENT PRINTING INTEGRATION
    // ==========================================================================

    function initPrinterDetection() {
        if (window.electronAPI) {
            window.electronAPI.getPrinters().then(printers => {
                const select = document.getElementById('system-printers');
                if (select) {
                    select.innerHTML = '<option value="">Default System Printer</option>';
                    printers.forEach(p => {
                        const opt = document.createElement('option');
                        opt.value = p.name;
                        opt.textContent = p.name + (p.isDefault ? ' (Default)' : '');
                        
                        // Auto-select if printer name has barcode/label/zebra/dymo keywords
                        const nameLower = p.name.toLowerCase();
                        if (nameLower.includes('barcode') || nameLower.includes('label') || nameLower.includes('zebra') || nameLower.includes('dymo') || nameLower.includes('tsc') || nameLower.includes('bpt')) {
                            opt.selected = true;
                        }
                        select.appendChild(opt);
                    });
                }
            }).catch(err => {
                console.error('Failed to retrieve system printers:', err);
            });
        }
    }

    async function executePrint() {
        const select = document.getElementById('system-printers');
        const selectedPrinter = select ? select.value : '';
        
        if (window.electronAPI) {
            // Convert dimensions to microns for Electron page size matching
            // 1mm = 1000 microns, 1 inch = 25400 microns
            let widthMicrons;
            let heightMicrons;

            if (state.printMode === "grid") {
                // Multi-label Grid Sheet format (A4 template bounds: 210mm x 297mm)
                widthMicrons = 210000;
                heightMicrons = 297000;
            } else {
                let wMM = state.unit === "in" ? state.width * 25.4 : (state.unit === "px" ? state.width / PX_PER_MM : state.width);
                let hMM = state.unit === "in" ? state.height * 25.4 : (state.unit === "px" ? state.height / PX_PER_MM : state.height);
                widthMicrons = Math.round(wMM * 1000);
                heightMicrons = Math.round(hMM * 1000);
            }

            try {
                const result = await window.electronAPI.printSilent({
                    printerName: selectedPrinter || '',
                    widthMicrons: widthMicrons,
                    heightMicrons: heightMicrons,
                    silent: true
                });

                if (result && result.success === false) {
                    showToast("Print failed: " + (result.errorType || "Printer error"), "error");
                } else {
                    const widthMM = (widthMicrons / 1000).toFixed(1);
                    const heightMM = (heightMicrons / 1000).toFixed(1);
                    showToast(`Print sent (${widthMM}mm x ${heightMM}mm)`, "success");
                }
            } catch (err) {
                console.error("Print error:", err);
                showToast("Print error: " + err.message, "error");
            }
        } else {
            window.print();
        }
    }

    // ==========================================================================
    // DIRECT PRINT SINGLE BARCODE
    // ==========================================================================

    function printSingleBarcode() {
        // Bypasses batch matrix table entirely, prints exactly what is on the canvas viewport
        elements.printOutputContainer.innerHTML = "";
        
        const oldStyle = document.getElementById("dynamic-print-styles");
        if (oldStyle) oldStyle.remove();

        const labelWidthMM = state.unit === "in" ? state.width * 25.4 : (state.unit === "px" ? state.width / PX_PER_MM : state.width);
        const labelHeightMM = state.unit === "in" ? state.height * 25.4 : (state.unit === "px" ? state.height / PX_PER_MM : state.height);

        const qty = Math.max(1, parseInt(state.singlePrintQty || (elements.singlePrintQty ? elements.singlePrintQty.value : 1)) || 1);

        const printStyleEl = document.createElement("style");
        printStyleEl.id = "dynamic-print-styles";
        
        let dynamicStyles = "";

        // Build array of copies for the requested quantity
        const dummyItems = [];
        for (let i = 0; i < qty; i++) {
            const it = {
                id: 9900 + i,
                printUid: `single-${i}`,
                barcode: state.barcodeValue,
                overrides: {}
            };
            state.textFields.forEach(field => {
                it.overrides[field.id] = field.content;
            });
            dummyItems.push(it);
        }

        if (state.printMode === "roll") {
            // Single roll format for the requested number of stickers
            dynamicStyles = `
                @media print {
                    @page {
                        size: ${labelWidthMM}mm ${labelHeightMM}mm;
                        margin: 0;
                    }
                    html, body {
                        margin: 0 !important;
                        padding: 0 !important;
                        width: ${labelWidthMM}mm !important;
                    }
                    #print-output-container {
                        width: ${labelWidthMM}mm !important;
                        margin: 0 !important;
                        padding: 0 !important;
                        height: auto;
                        display: block !important;
                    }
                    .print-label {
                        width: ${labelWidthMM}mm !important;
                        height: ${labelHeightMM}mm !important;
                        padding: ${state.padding}px;
                        border: none !important;
                        box-sizing: border-box !important;
                        page-break-after: always;
                        break-after: page;
                        margin: 0 !important;
                    }
                    .print-label:last-child {
                        page-break-after: auto;
                        break-after: auto;
                    }
                }
            `;
            dummyItems.forEach(item => {
                const labelDiv = createPrintLabelMarkup(item, item.printUid);
                elements.printOutputContainer.appendChild(labelDiv);
            });
        } else {
            // Multi-label Grid Sheet format for single barcode repeated qty times
            const sheetWidthMM = 210;
            const sheetHeightMM = 297;
            const labelsPerPage = state.gridCols * state.gridRows;
            const totalPages = Math.ceil(dummyItems.length / labelsPerPage);

            dynamicStyles = `
                @media print {
                    @page {
                        size: A4 portrait;
                        margin: 0;
                    }
                    #print-output-container {
                        width: ${sheetWidthMM}mm;
                        height: auto;
                        display: block !important;
                        padding: 0 !important;
                        margin: 0 !important;
                    }
                    .print-sheet {
                        width: ${sheetWidthMM}mm;
                        height: ${sheetHeightMM}mm;
                        padding-top: ${state.gridMarginTop}mm;
                        padding-left: ${state.gridMarginLeft}mm;
                        display: grid !important;
                        grid-template-columns: repeat(${state.gridCols}, ${labelWidthMM}mm);
                        grid-template-rows: repeat(${state.gridRows}, ${labelHeightMM}mm);
                        column-gap: ${state.gridGapX}mm;
                        row-gap: ${state.gridGapY}mm;
                        box-sizing: border-box;
                        page-break-after: always;
                    }
                    .print-label-cell {
                        width: ${labelWidthMM}mm;
                        height: ${labelHeightMM}mm;
                        padding: ${state.padding}px;
                        box-sizing: border-box;
                    }
                }
            `;

            let itemIndex = 0;
            for (let page = 0; page < totalPages; page++) {
                const sheetDiv = document.createElement("div");
                sheetDiv.className = "print-sheet";
                
                for (let cell = 0; cell < labelsPerPage; cell++) {
                    const cellDiv = document.createElement("div");
                    cellDiv.className = "print-label-cell";
                    
                    if (state.gridShowCutLines) {
                        cellDiv.classList.add("grid-cut-borders");
                    }
                    
                    if (itemIndex < dummyItems.length) {
                        const item = dummyItems[itemIndex];
                        populateLabelCell(cellDiv, item, item.printUid);
                        itemIndex++;
                    } else {
                        cellDiv.style.opacity = "0";
                    }
                    sheetDiv.appendChild(cellDiv);
                }
                elements.printOutputContainer.appendChild(sheetDiv);
            }
        }

        printStyleEl.textContent = dynamicStyles;
        document.head.appendChild(printStyleEl);

        setTimeout(() => {
            const isQR = state.symbology.startsWith("QR_");
            if (isQR) {
                const qrPromises = dummyItems.map(item => {
                    return QRCode.toDataURL(state.barcodeValue, {
                        width: state.qrSize * 2,
                        margin: 0,
                        color: {
                            dark: state.barcodeColor,
                            light: "#ffffff"
                        }
                    }).then(url => {
                        const printImg = document.getElementById(`print-barcode-${item.printUid}`);
                        if (printImg) printImg.src = url;
                    });
                });
                Promise.all(qrPromises).then(() => {
                    setTimeout(executePrint, 50);
                }).catch(e => {
                    console.error("Single QR print generation failure", e);
                    executePrint();
                });
            } else {
                dummyItems.forEach(item => {
                    try {
                        JsBarcode(`#print-barcode-${item.printUid}`, state.barcodeValue, {
                            format: state.symbology,
                            width: state.barWidth,
                            height: state.barHeight,
                            displayValue: state.showText,
                            fontOptions: state.textBold ? "bold" : "",
                            fontSize: state.textSize,
                            font: "monospace",
                            lineColor: state.barcodeColor,
                            background: "#ffffff",
                            margin: 0
                        });
                    } catch (e) {
                        console.error("Single barcode print generation failure", e);
                    }
                });
                executePrint();
            }
        }, 150);
    }

    // ==========================================================================
    // ADVANCED BATCH PRINT ENGINE
    // ==========================================================================

    function prepareAndPrintBatch() {
        const printItems = state.batchItems.filter(i => i.checked);

        if (printItems.length === 0) {
            alert("No labels selected for printing. Check rows in the spreadsheet matrix.");
            return;
        }

        elements.printOutputContainer.innerHTML = "";
        
        const oldStyle = document.getElementById("dynamic-print-styles");
        if (oldStyle) oldStyle.remove();

        const labelWidthMM = state.unit === "in" ? state.width * 25.4 : (state.unit === "px" ? state.width / PX_PER_MM : state.width);
        const labelHeightMM = state.unit === "in" ? state.height * 25.4 : (state.unit === "px" ? state.height / PX_PER_MM : state.height);

        const printStyleEl = document.createElement("style");
        printStyleEl.id = "dynamic-print-styles";
        
        let dynamicStyles = "";

        // Expand print items based on their individual copies (qty)
        const expandedItems = [];
        printItems.forEach(item => {
            const count = Math.max(1, parseInt(item.qty) || 1);
            for (let c = 0; c < count; c++) {
                expandedItems.push({
                    ...item,
                    printUid: `batch-${item.id}-${c}`
                });
            }
        });

        if (state.printMode === "roll") {
            // SINGLE ROLL PRINTING STYLE SETUP
            dynamicStyles = `
                @media print {
                    @page {
                        size: ${labelWidthMM}mm ${labelHeightMM}mm;
                        margin: 0;
                    }
                    html, body {
                        margin: 0 !important;
                        padding: 0 !important;
                        width: ${labelWidthMM}mm !important;
                    }
                    #print-output-container {
                        width: ${labelWidthMM}mm !important;
                        margin: 0 !important;
                        padding: 0 !important;
                        height: auto;
                        display: block !important;
                    }
                    .print-label {
                        width: ${labelWidthMM}mm !important;
                        height: ${labelHeightMM}mm !important;
                        padding: ${state.padding}px;
                        border: none !important;
                        box-sizing: border-box !important;
                        page-break-after: always;
                        break-after: page;
                        margin: 0 !important;
                    }
                    .print-label:last-child {
                        page-break-after: auto;
                        break-after: auto;
                    }
                }
            `;
            
            expandedItems.forEach(item => {
                const labelDiv = createPrintLabelMarkup(item, item.printUid);
                elements.printOutputContainer.appendChild(labelDiv);
            });
            
        } else {
            // MULTI-LABEL GRID SHEET STYLE SETUP (A4 template bounds)
            const sheetWidthMM = 210;
            const sheetHeightMM = 297;
            
            const labelsPerPage = state.gridCols * state.gridRows;
            const totalPages = Math.ceil(expandedItems.length / labelsPerPage);

            dynamicStyles = `
                @media print {
                    @page {
                        size: A4 portrait;
                        margin: 0;
                    }
                    #print-output-container {
                        width: ${sheetWidthMM}mm;
                        height: auto;
                        display: block !important;
                        padding: 0 !important;
                        margin: 0 !important;
                    }
                    .print-sheet {
                        width: ${sheetWidthMM}mm;
                        height: ${sheetHeightMM}mm;
                        padding-top: ${state.gridMarginTop}mm;
                        padding-left: ${state.gridMarginLeft}mm;
                        display: grid !important;
                        grid-template-columns: repeat(${state.gridCols}, ${labelWidthMM}mm);
                        grid-template-rows: repeat(${state.gridRows}, ${labelHeightMM}mm);
                        column-gap: ${state.gridGapX}mm;
                        row-gap: ${state.gridGapY}mm;
                        box-sizing: border-box;
                        page-break-after: always;
                    }
                    .print-label-cell {
                        width: ${labelWidthMM}mm;
                        height: ${labelHeightMM}mm;
                        padding: ${state.padding}px;
                        box-sizing: border-box;
                    }
                }
            `;

            let itemIndex = 0;
            for (let page = 0; page < totalPages; page++) {
                const sheetDiv = document.createElement("div");
                sheetDiv.className = "print-sheet";
                
                for (let cell = 0; cell < labelsPerPage; cell++) {
                    const cellDiv = document.createElement("div");
                    cellDiv.className = "print-label-cell";
                    
                    if (state.gridShowCutLines) {
                        cellDiv.classList.add("grid-cut-borders");
                    }
                    
                    if (itemIndex < expandedItems.length) {
                        const item = expandedItems[itemIndex];
                        populateLabelCell(cellDiv, item, item.printUid);
                        itemIndex++;
                    } else {
                        cellDiv.style.opacity = "0";
                    }
                    sheetDiv.appendChild(cellDiv);
                }
                elements.printOutputContainer.appendChild(sheetDiv);
            }
        }

        printStyleEl.textContent = dynamicStyles;
        document.head.appendChild(printStyleEl);

        setTimeout(() => {
            const isQR = state.symbology.startsWith("QR_");
            
            if (isQR) {
                const qrPromises = expandedItems.map(item => {
                    const imgId = `#print-barcode-${item.printUid}`;
                    return QRCode.toDataURL(item.barcode, {
                        width: state.qrSize * 2,
                        margin: 0,
                        color: {
                            dark: state.barcodeColor,
                            light: "#ffffff"
                        }
                    })
                    .then(url => {
                        const printImg = document.querySelector(imgId);
                        if (printImg) printImg.src = url;
                    })
                    .catch(e => {
                        console.error(`Batch QR print generation failure for item ${item.id}`, e);
                    });
                });
                
                Promise.all(qrPromises).then(() => {
                    setTimeout(() => {
                        executePrint();
                    }, 50);
                });
            } else {
                expandedItems.forEach(item => {
                    const svgId = `#print-barcode-${item.printUid}`;
                    try {
                        JsBarcode(svgId, item.barcode, {
                            format: state.symbology,
                            width: state.barWidth,
                            height: state.barHeight,
                            displayValue: state.showText,
                            fontOptions: state.textBold ? "bold" : "",
                            fontSize: state.textSize,
                            font: "monospace",
                            lineColor: state.barcodeColor,
                            background: "#ffffff",
                            margin: 0
                        });
                    } catch (e) {
                        console.error("Barcode print batch generation failure", e);
                    }
                });
                executePrint();
            }
        }, 150);
    }

    function createPrintLabelMarkup(item, uid = null) {
        const div = document.createElement("div");
        div.className = "print-label";
        div.style.backgroundColor = "#ffffff";
        div.style.color = "#000000";
        
        populateLabelCell(div, item, uid);
        return div;
    }

    function populateLabelCell(el, item, uid = null) {
        el.style.position = "relative";
        const barcodeId = uid || item.printUid || item.id;

        // Position the Barcode Container absolutely
        const bWrap = document.createElement("div");
        bWrap.className = "print-barcode-wrapper";
        bWrap.style.position = "absolute";
        bWrap.style.left = `${state.barcodeX}%`;
        bWrap.style.top = `${state.barcodeY}%`;
        const isQR = state.symbology.startsWith("QR_");
        
        if (isQR) {
            bWrap.style.width = `${state.qrSize}px`;
            bWrap.style.height = `${state.qrSize}px`;
            bWrap.style.transform = "translate(-50%, -50%)";
        } else {
            bWrap.style.width = `${state.barcodeWidth}%`;
            bWrap.style.height = `${state.barHeight}px`;
            bWrap.style.transform = "none";
        }
        
        if (isQR) {
            const img = document.createElement("img");
            img.id = `print-barcode-${barcodeId}`;
            img.style.width = "100%";
            img.style.height = "100%";
            img.style.objectFit = "contain";
            bWrap.appendChild(img);
        } else {
            const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
            svg.id = `print-barcode-${barcodeId}`;
            bWrap.appendChild(svg);
        }
        
        el.appendChild(bWrap);

        // Position each enabled text field absolutely
        state.textFields.forEach(field => {
            if (!field.enabled) return;

            const f = document.createElement("div");
            f.className = "print-label-field";
            f.style.position = "absolute";
            
            const value = (item.overrides && item.overrides[field.id] !== undefined)
                ? item.overrides[field.id]
                : field.content;
            
            f.innerText = value;
            f.style.fontSize = `${field.size}px`;
            f.style.fontWeight = field.weight;
            f.style.textAlign = field.align;
            
            // Apply coordinates matching visual canvas
            f.style.left = `${field.x}%`;
            f.style.top = `${field.y}%`;
            f.style.width = `${field.width}%`;
            
            el.appendChild(f);
        });

        // Position each enabled image field absolutely
        state.imageFields.forEach(imgField => {
            if (!imgField.enabled) return;

            const img = document.createElement("img");
            img.src = imgField.src;
            img.style.position = "absolute";
            img.style.left = `${imgField.x}%`;
            img.style.top = `${imgField.y}%`;
            img.style.width = `${imgField.width}%`;
            img.style.height = `${imgField.height}%`;
            img.style.objectFit = "contain";
            
            el.appendChild(img);
        });
    }

    // ==========================================================================
    // UTILITIES & DATA BINDING HELPERS
    // ==========================================================================

    function updateSymbologyInputsVisibility(symbology) {
        if (!elements.qrDynamicInputs) return;
        
        const isQR = state.symbology.startsWith("QR_");
        state.codeCategory = isQR ? "qrcode" : "barcode";
        
        // Toggle format groups visibility based on category
        elements.barcodeFormatGroup.classList.toggle("hidden", isQR);
        elements.qrcodeFormatGroup.classList.toggle("hidden", !isQR);
        
        // Hide all QR subforms initially
        elements.qrDynamicInputs.classList.add("hidden");
        elements.qrSubformWifi.classList.add("hidden");
        elements.qrSubformSms.classList.add("hidden");
        elements.qrSubformEmail.classList.add("hidden");
        if (elements.qrSubformDynamic) elements.qrSubformDynamic.classList.add("hidden");
        
        // Toggle drawing style inputs based on category
        elements.barcodeDimensionsRow.classList.toggle("hidden", isQR);
        if (elements.qrcodeDimensionsRow) {
            elements.qrcodeDimensionsRow.classList.toggle("hidden", !isQR);
        }
        if (elements.barcodeTextSizeRow) {
            elements.barcodeTextSizeRow.classList.toggle("hidden", isQR);
        } else {
            elements.barcodeTextSizeField.classList.toggle("hidden", isQR);
        }
        
        if (isQR) {
            // Update labels for QR Code mode
            elements.barcodeParamsHeader.textContent = "3. QR Code Parameters";
            elements.barcodeColorLabel.textContent = "QR Code Color";
            elements.barcodeBgLabel.textContent = "QR Background Fill";
            
            elements.qrDynamicInputs.classList.remove("hidden");
            
            if (symbology === "QR_TEXT") {
                // Dynamically move the value input group inside #qrcode-format-group
                elements.barcodeValueGroup.classList.remove("hidden");
                elements.barcodeValueLabel.textContent = "Text or URL Content";
                elements.qrcodeFormatGroup.appendChild(elements.barcodeValueGroup);
            } else {
                elements.barcodeValueGroup.classList.add("hidden");
                
                if (symbology === "QR_DYNAMIC") {
                    if (elements.qrSubformDynamic) elements.qrSubformDynamic.classList.remove("hidden");
                } else if (symbology === "QR_WIFI") {
                    elements.qrSubformWifi.classList.remove("hidden");
                } else if (symbology === "QR_SMS") {
                    elements.qrSubformSms.classList.remove("hidden");
                } else if (symbology === "QR_EMAIL") {
                    elements.qrSubformEmail.classList.remove("hidden");
                }
            }
        } else {
            // Restore labels for Barcode mode
            elements.barcodeParamsHeader.textContent = "3. Barcode Drawing Parameters";
            elements.barcodeColorLabel.textContent = "Barcode Color";
            elements.barcodeBgLabel.textContent = "Inner Background Fill";
            
            // Move value input back to barcode format group
            elements.barcodeValueGroup.classList.remove("hidden");
            elements.barcodeValueLabel.textContent = "Barcode Value / Data";
            elements.barcodeFormatGroup.insertBefore(elements.barcodeValueGroup, elements.barcodeFormatGroup.querySelector(".form-row"));
        }
    }

    function syncInputsFromState() {
        elements.barcodeValueInput.value = state.barcodeValue;
        elements.barcodeSymbology.value = state.symbology;
        if (elements.qrcodeSymbology) {
            elements.qrcodeSymbology.value = state.symbology.startsWith("QR_") ? state.symbology : "QR_TEXT";
        }
        elements.barcodeBarWidth.value = state.barWidth;
        elements.barcodeBarHeight.value = state.barHeight;
        if (elements.qrcodeSize) {
            elements.qrcodeSize.value = state.qrSize;
        }
        elements.barcodeShowNumber.checked = state.showText;
        if (elements.barcodeTextBold) elements.barcodeTextBold.checked = !!state.textBold;
        if (elements.barcodeTextBoldSync) elements.barcodeTextBoldSync.checked = !!state.textBold;
        elements.barcodeTextSize.value = state.textSize;
        elements.barcodeColor.value = state.barcodeColor;
        elements.barcodeColorHex.textContent = state.barcodeColor;
        elements.barcodeBg.value = state.barcodeBg;
        elements.barcodeBgHex.textContent = state.barcodeBg;
        if (elements.barcodeOffsetX) {
            elements.barcodeOffsetX.value = state.barcodeX;
        }
        elements.barcodeOffsetY.value = state.barcodeY;

        elements.labelUnit.value = state.unit;
        elements.labelWidth.value = state.width;
        elements.labelHeight.value = state.height;
        elements.labelPadding.value = state.padding;
        elements.labelRadius.value = state.radius;
        elements.cardBg.value = state.labelBg;
        elements.cardBgHex.textContent = state.labelBg;
        elements.cardBorderShow.value = state.borderStyle;
        updatePresetUIFromDimensions();

        elements.printMode.value = state.printMode;
        updatePrintStickersCountDisplay();
        elements.gridCols.value = state.gridCols;
        elements.gridRows.value = state.gridRows;
        elements.gridGapX.value = state.gridGapX;
        elements.gridGapY.value = state.gridGapY;
        elements.gridMarginTop.value = state.gridMarginTop;
        elements.gridMarginLeft.value = state.gridMarginLeft;
        elements.gridShowCutLines.checked = state.gridShowCutLines;

        // Sync category segment buttons
        if (elements.codeCategoryControl) {
            const isQR = state.symbology.startsWith("QR_");
            state.codeCategory = isQR ? "qrcode" : "barcode";
            
            elements.codeCategoryControl.querySelectorAll(".segment-btn").forEach(btn => {
                const cat = btn.getAttribute("data-category");
                const isActive = cat === state.codeCategory;
                btn.classList.toggle("active", isActive);
                btn.style.background = isActive ? "var(--accent-color)" : "transparent";
                btn.style.color = isActive ? "white" : "var(--text-secondary)";
                btn.style.fontWeight = isActive ? "600" : "500";
            });
        }

        // Populate QR sub-forms and visibility
        updateSymbologyInputsVisibility(state.symbology);
        if (state.symbology === "QR_WIFI") {
            const raw = state.barcodeValue || "";
            const ssidMatch = raw.match(/S:([^;]+)/);
            const passMatch = raw.match(/P:([^;]+)/);
            const secMatch = raw.match(/T:([^;]+)/);
            
            elements.qrWifiSsid.value = ssidMatch ? ssidMatch[1] : "";
            elements.qrWifiPass.value = passMatch ? passMatch[1] : "";
            elements.qrWifiSec.value = secMatch ? secMatch[1] : "WPA";
        } else if (state.symbology === "QR_SMS") {
            const raw = state.barcodeValue || "";
            const match = raw.match(/^SMSTO:([^:]+):(.*)$/);
            if (match) {
                elements.qrSmsPhone.value = match[1];
                elements.qrSmsMsg.value = match[2];
            } else {
                elements.qrSmsPhone.value = "";
                elements.qrSmsMsg.value = "";
            }
        } else if (state.symbology === "QR_EMAIL") {
            const raw = state.barcodeValue || "";
            const toMatch = raw.match(/TO:([^;]+)/);
            const subMatch = raw.match(/SUB:([^;]+)/);
            const bodyMatch = raw.match(/BODY:([^;]+)/);
            
            elements.qrEmailTo.value = toMatch ? toMatch[1] : "";
            elements.qrEmailSub.value = subMatch ? subMatch[1] : "";
            elements.qrEmailBody.value = bodyMatch ? bodyMatch[1] : "";
        }
    }

    function bindInput(element, stateProp, type = 'string', callback = null) {
        if (!element) return;
        element.addEventListener("input", (e) => {
            let val = e.target.value;
            if (type === 'number') {
                val = parseFloat(val) || 0;
            } else if (type === 'boolean') {
                val = val === 'true';
            }
            state[stateProp] = val;
            if (callback) callback(val);
        });
    }

    function bindInputHexColor(pickerEl, hexTextEl, stateProp, callback = null) {
        if (!pickerEl) return;
        pickerEl.addEventListener("input", (e) => {
            const val = e.target.value;
            if (hexTextEl) hexTextEl.textContent = val.toUpperCase();
            state[stateProp] = val;
            if (callback) callback(val);
        });
    }

    function parsePreset(presetVal) {
        if (presetVal === "70x30") return [70.0, 30.0, "mm"];
        if (presetVal === "50x25") return [50.0, 25.0, "mm"];
        if (presetVal === "100x50") return [100.0, 50.0, "mm"];
        if (presetVal === "100x150") return [100.0, 150.0, "mm"];
        if (presetVal === "1.5x1") return [1.5, 1.0, "in"];
        if (presetVal === "3x2") return [3.0, 2.0, "in"];
        return [70.0, 30.0, "mm"];
    }

    function adjustDimensionsForUnitChange() {
        const prevUnit = state.unit === "mm" ? "in" : "mm";
        if (state.unit === "px") {
            state.width = Math.round(state.width * (prevUnit === "mm" ? PX_PER_MM : PX_PER_INCH));
            state.height = Math.round(state.height * (prevUnit === "mm" ? PX_PER_MM : PX_PER_INCH));
        } else if (state.unit === "mm") {
            state.width = state.width * (prevUnit === "in" ? 25.4 : 1 / PX_PER_MM);
            state.height = state.height * (prevUnit === "in" ? 25.4 : 1 / PX_PER_MM);
            state.width = parseFloat(state.width.toFixed(1));
            state.height = parseFloat(state.height.toFixed(1));
        } else if (state.unit === "in") {
            state.width = state.width * (prevUnit === "mm" ? 1 / 25.4 : 1 / PX_PER_INCH);
            state.height = state.height * (prevUnit === "mm" ? 1 / 25.4 : 1 / PX_PER_INCH);
            state.width = parseFloat(state.width.toFixed(2));
            state.height = parseFloat(state.height.toFixed(2));
        }
        
        elements.labelWidth.value = state.width;
        elements.labelHeight.value = state.height;
    }

    function applyGridPreset(template) {
        if (template === "a4-3x7") {
            state.gridCols = 3;
            state.gridRows = 7;
            state.gridGapX = 2.0;
            state.gridGapY = 0.0;
            state.gridMarginTop = 10;
            state.gridMarginLeft = 10;
        } else if (template === "a4-4x10") {
            state.gridCols = 4;
            state.gridRows = 10;
            state.gridGapX = 1.0;
            state.gridGapY = 0.0;
            state.gridMarginTop = 8;
            state.gridMarginLeft = 8;
        } else if (template === "letter-2x5") {
            state.gridCols = 2;
            state.gridRows = 5;
            state.gridGapX = 3.0;
            state.gridGapY = 2.0;
            state.gridMarginTop = 12;
            state.gridMarginLeft = 12;
        } else if (template === "letter-3x10") {
            state.gridCols = 3;
            state.gridRows = 10;
            state.gridGapX = 3.175;
            state.gridGapY = 0.0;
            state.gridMarginTop = 12.7;
            state.gridMarginLeft = 4.76;
        }
        
        elements.gridCols.value = state.gridCols;
        elements.gridRows.value = state.gridRows;
        elements.gridGapX.value = state.gridGapX;
        elements.gridGapY.value = state.gridGapY;
        elements.gridMarginTop.value = state.gridMarginTop;
        elements.gridMarginLeft.value = state.gridMarginLeft;
    }

    function detectMatchingPreset(w, h, unit) {
        w = parseFloat(w);
        h = parseFloat(h);
        if (unit === "mm") {
            if (Math.abs(w - 70) < 0.2 && Math.abs(h - 30) < 0.2) return "70x30";
            if (Math.abs(w - 50) < 0.2 && Math.abs(h - 25) < 0.2) return "50x25";
            if (Math.abs(w - 100) < 0.2 && Math.abs(h - 50) < 0.2) return "100x50";
            if (Math.abs(w - 100) < 0.2 && Math.abs(h - 150) < 0.2) return "100x150";
        } else if (unit === "in") {
            if (Math.abs(w - 1.5) < 0.05 && Math.abs(h - 1.0) < 0.05) return "1.5x1";
            if (Math.abs(w - 3.0) < 0.05 && Math.abs(h - 2.0) < 0.05) return "3x2";
        }
        return "custom";
    }

    function updatePresetUIFromDimensions() {
        const matched = detectMatchingPreset(state.width, state.height, state.unit);
        state.preset = matched;
        if (elements.labelPreset) {
            elements.labelPreset.value = matched;
        }
    }

    function showToast(message, type = "success") {
        let toast = document.getElementById("scanforge-toast-notification");
        if (!toast) {
            toast = document.createElement("div");
            toast.id = "scanforge-toast-notification";
            toast.className = "scanforge-toast";
            document.body.appendChild(toast);
        }
        toast.className = `scanforge-toast toast-${type}`;
        const icon = type === "success" ? "✓" : (type === "error" ? "✕" : "ℹ");
        toast.innerHTML = `<span style="font-size: 1.1rem; font-weight: 700;">${icon}</span> <span>${message}</span>`;
        toast.classList.add("show");
        clearTimeout(window.scanforgeToastTimer);
        window.scanforgeToastTimer = setTimeout(() => {
            toast.classList.remove("show");
        }, 3200);
    }

    let autoSaveTimer = null;
    function autoSaveActiveDesign() {
        clearTimeout(autoSaveTimer);
        autoSaveTimer = setTimeout(() => {
            try {
                const pkg = serializeCurrentDesign();
                localStorage.setItem("scanforge_active_design", JSON.stringify(pkg));
            } catch (err) {
                console.warn("ScanForge: Auto-save failed:", err);
            }
        }, 300);
    }

    function serializeCurrentDesign() {
        return {
            format: "ScanForgeDesign",
            version: "1.2",
            layout: {
                unit: state.unit,
                preset: state.preset || detectMatchingPreset(state.width, state.height, state.unit),
                width: state.width,
                height: state.height,
                padding: state.padding,
                radius: state.radius,
                labelBg: state.labelBg,
                borderStyle: state.borderStyle
            },
            barcode: {
                symbology: state.symbology,
                codeCategory: state.codeCategory,
                barWidth: state.barWidth,
                barHeight: state.barHeight,
                qrSize: state.qrSize,
                showText: state.showText,
                textBold: !!state.textBold,
                textSize: state.textSize,
                barcodeColor: state.barcodeColor,
                barcodeBg: state.barcodeBg,
                barcodeX: state.barcodeX,
                barcodeY: state.barcodeY,
                barcodeWidth: state.barcodeWidth,
                barcodeValue: state.barcodeValue
            },
            textFields: state.textFields,
            printing: {
                printMode: state.printMode,
                singlePrintQty: state.singlePrintQty || 1,
                gridCols: state.gridCols,
                gridRows: state.gridRows,
                gridGapX: state.gridGapX,
                gridGapY: state.gridGapY,
                gridMarginTop: state.gridMarginTop,
                gridMarginLeft: state.gridMarginLeft,
                gridShowCutLines: state.gridShowCutLines
            },
            batchItems: state.batchItems,
            imageFields: state.imageFields
        };
    }

    function updateAppTitle() {
        const baseTitle = "ScanForge - Free Premium Custom Barcode & QR Designer";
        if (state.currentFilePath) {
            const fileName = state.currentFilePath.split(/[/\\]/).pop();
            const title = `${fileName} - ScanForge`;
            document.title = title;
            if (window.electronAPI && window.electronAPI.setWindowTitle) {
                window.electronAPI.setWindowTitle(title);
            }
        } else {
            document.title = baseTitle;
            if (window.electronAPI && window.electronAPI.setWindowTitle) {
                window.electronAPI.setWindowTitle(baseTitle);
            }
        }
    }

    function setCurrentFilePath(filePath) {
        state.currentFilePath = filePath;
        updateAppTitle();
    }

    async function saveDesignWithFeedback() {
        try {
            const pkg = serializeCurrentDesign();
            localStorage.setItem("scanforge_active_design", JSON.stringify(pkg));

            if (window.electronAPI) {
                if (state.currentFilePath) {
                    const result = await window.electronAPI.saveFile({
                        filePath: state.currentFilePath,
                        content: JSON.stringify(pkg, null, 2)
                    });

                    if (result && result.success) {
                        const fileName = state.currentFilePath.split(/[/\\]/).pop();
                        showToast(`Design saved to ${fileName}! (Ctrl+S)`, "success");
                        return;
                    } else {
                        throw new Error(result ? result.error : "Failed to write file");
                    }
                } else {
                    await saveDesignAsWithFeedback();
                    return;
                }
            }

            exportDesignPackage();
            showToast("Design saved locally & package downloaded! (Ctrl+S)", "success");
        } catch (err) {
            console.error("Save design error:", err);
            showToast("Failed to save design: " + err.message, "error");
        }
    }

    async function saveDesignAsWithFeedback() {
        try {
            const pkg = serializeCurrentDesign();
            localStorage.setItem("scanforge_active_design", JSON.stringify(pkg));

            if (window.electronAPI) {
                const defaultPath = state.currentFilePath 
                    ? state.currentFilePath 
                    : `scanforge-design-${Date.now()}.sfd`;

                const result = await window.electronAPI.saveFileAs({
                    defaultPath: defaultPath,
                    content: JSON.stringify(pkg, null, 2)
                });

                if (result && result.canceled) {
                    return;
                }

                if (result && result.success && result.filePath) {
                    setCurrentFilePath(result.filePath);
                    const fileName = result.filePath.split(/[/\\]/).pop();
                    showToast(`Design saved as ${fileName}!`, "success");
                    return;
                } else {
                    throw new Error(result ? result.error : "Failed to save file as");
                }
            }

            exportDesignPackage();
            showToast("Design saved as new package!", "success");
        } catch (err) {
            console.error("Save As error:", err);
            showToast("Failed to save design: " + err.message, "error");
        }
    }

    async function openDesignOrData() {
        if (window.electronAPI && window.electronAPI.openFileDialog) {
            try {
                const result = await window.electronAPI.openFileDialog();
                if (result && !result.canceled && result.filePath && result.content) {
                    const lower = result.filePath.toLowerCase();
                    if (lower.endsWith('.sfd') || lower.endsWith('.json') || lower.endsWith('.sf')) {
                        try {
                            const parsed = JSON.parse(result.content);
                            if (parsed.format === "ScanForgeDesign") {
                                importDesignPackage(parsed, true);
                                setCurrentFilePath(result.filePath);
                                const displayName = result.filePath.split(/[/\\]/).pop();
                                showToast(`Opened: ${displayName}`, "info");
                                return;
                            } else {
                                alert("Invalid design package format.");
                                return;
                            }
                        } catch (err) {
                            alert("Error parsing design package: " + err.message);
                            return;
                        }
                    } else if (lower.endsWith('.csv')) {
                        parseCSVText(result.content);
                        return;
                    }
                }
                return;
            } catch (err) {
                console.warn("Electron native open failed, falling back to input:", err);
            }
        }
        if (elements.csvFileInput) {
            elements.csvFileInput.click();
        }
    }

    function updatePrintStickersCountDisplay() {
        // 1. Single Print Stickers Count
        const singleQty = Math.max(1, parseInt(elements.singlePrintQty ? elements.singlePrintQty.value : 1) || 1);
        state.singlePrintQty = singleQty;
        if (elements.singlePrintQty && parseInt(elements.singlePrintQty.value) !== singleQty) {
            elements.singlePrintQty.value = singleQty;
        }
        if (elements.btnPrintSingleText) {
            elements.btnPrintSingleText.textContent = singleQty === 1 ? "Print 1 Sticker" : `Print ${singleQty} Stickers`;
        }

        // 2. Batch Print Stickers Count
        const checkedItems = state.batchItems.filter(i => i.checked);
        const totalBatchStickers = checkedItems.reduce((sum, item) => sum + (Math.max(1, parseInt(item.qty) || 1)), 0);
        
        if (elements.batchStickersCount) {
            elements.batchStickersCount.textContent = totalBatchStickers;
        }
        if (elements.btnPrintBatchText) {
            elements.btnPrintBatchText.textContent = totalBatchStickers === 1 ? "Print Batch (1 Sticker)" : `Print Batch (${totalBatchStickers} Stickers)`;
        }

        // 3. Tab Printing live summary
        if (elements.printTabStickersCount && elements.printTabModeInfo) {
            const isBatch = state.workspaceMode === "batch";
            const currentQty = isBatch ? totalBatchStickers : singleQty;
            elements.printTabStickersCount.textContent = currentQty === 1 ? "1 Sticker" : `${currentQty} Stickers`;
            
            if (state.printMode === "roll") {
                elements.printTabModeInfo.textContent = currentQty === 1 ? "Roll (1 sticker)" : `Roll (${currentQty} stickers)`;
            } else {
                const perPage = (state.gridCols * state.gridRows) || 1;
                const sheets = Math.ceil(currentQty / perPage);
                elements.printTabModeInfo.textContent = `${sheets} Sheet${sheets === 1 ? '' : 's'} (${perPage}/sheet)`;
            }
        }
    }


    function renderAnalyticsTab() {
        if (!elements.dynamicLinksList) return;
        
        // Calculate global stats
        const totalScans = state.dynamicLinks.reduce((sum, lnk) => sum + lnk.scans, 0);
        const activeLinks = state.dynamicLinks.length;
        
        elements.metricTotalScans.textContent = totalScans;
        elements.metricActiveLinks.textContent = activeLinks;
        
        // Calculate aggregated weekly traffic for the chart
        const weeklyScans = [0, 0, 0, 0, 0, 0, 0];
        state.dynamicLinks.forEach(lnk => {
            for (let i = 0; i < 7; i++) {
                weeklyScans[i] += lnk.history[i] || 0;
            }
        });
        
        // Update chart bars heights in UI
        const maxScans = Math.max(...weeklyScans, 10);
        const bars = document.querySelectorAll(".analytics-chart-container .chart-bar");
        bars.forEach((bar, idx) => {
            const scansVal = weeklyScans[idx];
            const pct = Math.max(10, Math.min(100, (scansVal / maxScans) * 100));
            bar.style.height = `${pct}%`;
            bar.setAttribute("data-scans", scansVal);
        });
        
        // Render Registry List in Sidebar
        elements.dynamicLinksList.innerHTML = "";
        
        if (state.dynamicLinks.length === 0) {
            const emptyCard = document.createElement("div");
            emptyCard.style.textAlign = "center";
            emptyCard.style.padding = "24px 14px";
            emptyCard.style.color = "var(--text-secondary)";
            emptyCard.style.fontSize = "0.75rem";
            emptyCard.style.border = "1px dashed var(--border-color)";
            emptyCard.style.borderRadius = "8px";
            emptyCard.style.marginTop = "8px";
            emptyCard.style.boxSizing = "border-box";
            emptyCard.innerHTML = `
                <div style="font-size: 1.8rem; margin-bottom: 8px;">📂</div>
                <strong style="color: var(--text-primary); display: block; margin-bottom: 4px;">No Dynamic Links Tracked</strong>
                <p style="margin: 0; line-height: 1.4;">Switch your <strong>Code Category</strong> to <strong>2D QR Code</strong>, select the <strong>Dynamic Redirect</strong> format, and type a target destination to create your first trackable QR code!</p>
            `;
            elements.dynamicLinksList.appendChild(emptyCard);
            return;
        }
        
        state.dynamicLinks.forEach(lnk => {
            const card = document.createElement("div");
            card.className = "registry-link-card";
            card.innerHTML = `
                <div class="registry-link-header" style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
                    <span class="registry-link-code">${lnk.code}</span>
                    <div style="display: flex; align-items: center; gap: 8px;">
                        <span class="registry-link-scans">📊 <strong>${lnk.scans}</strong> scans</span>
                        <button class="btn-action-delete btn-delete-link" data-code="${lnk.code}" title="Delete Dynamic QR" style="padding: 4px; line-height: 0; background: none; border: none; cursor: pointer; color: var(--text-secondary); border-radius: 4px;">
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="vertical-align: middle;"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><line x1="10" y1="11" x2="10" y2="17"/><line x1="14" y1="11" x2="14" y2="17"/></svg>
                        </button>
                    </div>
                </div>
                <div style="font-size: 0.75rem; color: var(--text-secondary); margin-bottom: 4px; word-break: break-all;">
                    Redirect URL: <span class="font-mono" style="color: var(--accent-color);">barcode-designer-ecru.vercel.app/r/${lnk.code.toLowerCase()}</span>
                </div>
                <div class="form-field" style="margin-bottom: 0;">
                    <label style="font-size: 0.7rem;">Destination Target URL</label>
                    <div class="registry-link-dest">
                        <input type="text" class="link-target-input" data-code="${lnk.code}" value="${lnk.dest}" style="flex: 1;">
                        <button class="btn btn-secondary btn-save-dest" data-code="${lnk.code}" style="padding: 0 10px;">Update</button>
                    </div>
                </div>
            `;
            
            // Bind delete button
            card.querySelector(".btn-delete-link").addEventListener("click", () => {
                if (confirm(`Are you sure you want to delete the dynamic QR code redirect for ${lnk.code}?`)) {
                    // Remove from local state
                    state.dynamicLinks = state.dynamicLinks.filter(l => l.code !== lnk.code);
                    localStorage.setItem("scanforge_dynamic_links", JSON.stringify(state.dynamicLinks));
                    
                    // Remove from Firestore if configured
                    if (state.firebaseConfigured && typeof firebase !== "undefined") {
                        try {
                            const db = firebase.firestore();
                            db.collection("dynamic_links").doc(lnk.code).delete()
                                .then(() => console.log(`ScanForge: Dynamic link ${lnk.code} deleted from Firestore.`))
                                .catch(err => console.error("ScanForge Firestore delete error:", err));
                        } catch (e) {
                            console.warn("ScanForge Firestore delete connection error:", e);
                        }
                    }
                    
                    renderAnalyticsTab();
                }
            });

            // Bind inline destination updates
            card.querySelector(".btn-save-dest").addEventListener("click", () => {
                const input = card.querySelector(".link-target-input");
                const newDest = input.value.trim();
                if (newDest) {
                    lnk.dest = newDest;
                    saveDynamicLinkToDatabase(lnk);
                    
                    // If this matches the currently active visual QR target URL, update it!
                    const itemCodeId = 1000 + (state.selectedItemId || 1);
                    const code = `SF-${itemCodeId}`;
                    if (code === lnk.code) {
                        elements.qrDynamicTarget.value = newDest;
                    }
                    
                    renderAnalyticsTab();
                    alert(`Destination for redirect link ${lnk.code} updated to ${newDest} successfully!`);
                }
            });
            
            elements.dynamicLinksList.appendChild(card);
        });
    }

    // Smartphone Scan Simulator Actions
    function resetSimulatorPhone() {
        // Clear timeout handles if any
        clearTimeout(state.simScanTimeout);
        clearTimeout(state.simRedirectTimeout);
        
        // Show camera viewfinder app, hide browser app
        elements.phoneAppCamera.classList.add("active");
        elements.phoneAppBrowser.classList.remove("active");
        
        // Hide browser pages, show redirecting loader spinner
        elements.browserLoader.classList.remove("hidden");
        elements.browserPageBody.classList.add("hidden");
        
        // Reset time in status bar to current clock time
        const now = new Date();
        const hrs = now.getHours().toString().padStart(2, '0');
        const mins = now.getMinutes().toString().padStart(2, '0');
        const clockEl = document.getElementById("simulator-phone-time");
        if (clockEl) clockEl.textContent = `${hrs}:${mins}`;
    }

    function runSimulatedScanSequence() {
        // Clear any prior scan timers
        clearTimeout(state.simScanTimeout);
        
        // play synthesized barcode beep sound!
        playScanBeep();
        
        // Transition to Browser app screen
        elements.phoneAppCamera.classList.remove("active");
        elements.phoneAppBrowser.classList.add("active");
        
        // Figure out active dynamic link info
        const itemCodeId = 1000 + (state.selectedItemId || 1);
        const code = `SF-${itemCodeId}`;
        let linkItem = state.dynamicLinks.find(l => l.code === code);
        
        if (!linkItem) {
            // Create default link item if none exists
            linkItem = {
                code: code,
                dest: "https://mybusiness.com/promo",
                scans: 0,
                history: [0, 0, 0, 0, 0, 0, 0]
            };
            state.dynamicLinks.push(linkItem);
        }
        
        // Display redirecting url in search bar
        elements.phoneBrowserUrl.textContent = `barcode-designer-ecru.vercel.app/r/${code.toLowerCase()}`;
        
        // Simulate Redirect latency, then update stats and load target website
        state.simRedirectTimeout = setTimeout(() => {
            // Increment scans database!
            linkItem.scans++;
            linkItem.history[6]++; // increment today's scan spike!
            
            // Save state
            saveDynamicLinkToDatabase(linkItem);
            
            // Re-render Analytics
            renderAnalyticsTab();
            
            // Parse target domain name for premium display header
            let targetDomain = "mybusiness.com";
            try {
                targetDomain = new URL(linkItem.dest).hostname;
            } catch (err) {
                targetDomain = linkItem.dest.replace("https://", "").replace("http://", "").split("/")[0];
            }
            
            // Populate Web Browser markup data
            elements.browserDestDomain.textContent = targetDomain;
            elements.phoneDetailOrigin.textContent = code;
            elements.phoneDetailDest.textContent = linkItem.dest;
            elements.browserVisitBtn.href = linkItem.dest;
            
            // Hide spinner loader, show loaded mock page
            elements.browserLoader.classList.add("hidden");
            elements.browserPageBody.classList.remove("hidden");
        }, 1200);
    }

    // Synthesize physical scanner BEEP oscillator tone
    function playScanBeep() {
        try {
            const AudioContextClass = window.AudioContext || window.webkitAudioContext;
            const audioCtx = new AudioContextClass();
            const osc = audioCtx.createOscillator();
            const gain = audioCtx.createGain();
            
            osc.type = "sine";
            osc.frequency.setValueAtTime(1400, audioCtx.currentTime); // High pitch scanner tone
            gain.gain.setValueAtTime(0.08, audioCtx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.12);
            
            osc.connect(gain);
            gain.connect(audioCtx.destination);
            
            osc.start();
            osc.stop(audioCtx.currentTime + 0.12);
        } catch (e) {
            console.log("Scan Audio beep synthesis failed", e);
        }
    }

    // --- Google Authentication & Lock Gateway Helpers ---

    // Synchronize authentication UI widgets and lock overlays across the application
    function syncAuthUI() {
        if (state.isAuthenticated && state.userProfile) {
            // User is authenticated
            if (elements.btnHeaderLogin) elements.btnHeaderLogin.classList.add("hidden");
            if (elements.headerUserProfile) elements.headerUserProfile.classList.remove("hidden");
            
            // Draw profile initials
            if (elements.headerUserAvatar) {
                elements.headerUserAvatar.textContent = state.userProfile.initials || "US";
            }
            if (elements.dropdownUserName) {
                elements.dropdownUserName.textContent = state.userProfile.name || "";
            }
            if (elements.dropdownUserEmail) {
                elements.dropdownUserEmail.textContent = state.userProfile.email || "";
            }
            
            // Remove design dynamic QR input locked gateways
            if (elements.qrDynamicLockOverlay) elements.qrDynamicLockOverlay.classList.add("hidden");
            if (elements.qrDynamicFieldsAuth) elements.qrDynamicFieldsAuth.classList.remove("hidden");
            
            // Remove analytics locked gateways
            if (elements.analyticsLockOverlay) elements.analyticsLockOverlay.classList.add("hidden");
            if (elements.analyticsContentAuth) elements.analyticsContentAuth.classList.remove("hidden");
            
            // Database status badge synchronization
            if (elements.dbStatusText) {
                if (state.firebaseConfigured) {
                    elements.dbStatusText.textContent = "Connected to Live Google Cloud Firestore";
                    const badgeDot = document.querySelector("#db-status-container .pulse-dot");
                    if (badgeDot) {
                        badgeDot.style.backgroundColor = "var(--accent-success)";
                        badgeDot.className = "pulse-dot pulse-green";
                    }
                } else {
                    elements.dbStatusText.textContent = "Demo Sandbox Mode (Local Sync)";
                    const badgeDot = document.querySelector("#db-status-container .pulse-dot");
                    if (badgeDot) {
                        badgeDot.style.backgroundColor = "var(--accent-warning, #f59e0b)";
                        badgeDot.className = "pulse-dot pulse-amber";
                    }
                }
            }
        } else {
            // User is anonymous (Logged out)
            if (elements.btnHeaderLogin) elements.btnHeaderLogin.classList.remove("hidden");
            if (elements.headerUserProfile) elements.headerUserProfile.classList.add("hidden");
            
            // Restore locked gateways to block elements
            if (elements.qrDynamicLockOverlay) elements.qrDynamicLockOverlay.classList.remove("hidden");
            if (elements.qrDynamicFieldsAuth) elements.qrDynamicFieldsAuth.classList.add("hidden");
            
            if (elements.analyticsLockOverlay) elements.analyticsLockOverlay.classList.remove("hidden");
            if (elements.analyticsContentAuth) elements.analyticsContentAuth.classList.add("hidden");
        }
    }

    // Opens the simulated Google Account selector dialog popup
    function triggerGoogleLogin() {
        console.log("ScanForge: triggerGoogleLogin() clicked! Modal element =", elements.googleAuthModal);
        
        // If running inside Electron desktop, trigger loopback web redirect server
        if (window.electronAPI) {
            console.log("ScanForge: Initiating Electron local redirect server sign-in...");
            window.electronAPI.startDesktopAuth();
            return;
        }

        // Attempt a REAL Google Login via Firebase popup if active and configured
        if (state.firebaseConfigured && typeof firebase !== "undefined" && firebase.auth) {
            try {
                console.log("ScanForge: Attempting real Google sign-in popup...");
                const provider = new firebase.auth.GoogleAuthProvider();
                firebase.auth().signInWithPopup(provider)
                    .then((result) => {
                        console.log("ScanForge: Real Google Auth successful!", result.user);
                        const user = result.user;
                        const name = user.displayName || "Google User";
                        const email = user.email || "";
                        const initials = name.split(" ").map(n => n[0]).join("").substring(0, 2).toUpperCase() || "US";
                        
                        authenticateGoogleAccount(name, email, initials);
                    })
                    .catch((error) => {
                        console.warn("ScanForge: Real Google Sign-In popup failed or was closed. Falling back to simulated login modal.", error);
                        triggerGoogleLoginSimulated();
                    });
                return;
            } catch (err) {
                console.warn("ScanForge: Real Google sign-in failed during initiation. Falling back to simulated login modal.", err);
            }
        }
        
        // Default simulated fallback
        triggerGoogleLoginSimulated();
    }

    // Opens the mock account selector popup modal
    function triggerGoogleLoginSimulated() {
        if (elements.googleAuthModal) {
            elements.googleAuthModal.classList.add("active");
            elements.googleAuthModal.style.display = "flex";
            
            // Reset view states inside modal
            if (elements.googleAuthAccountsView) elements.googleAuthAccountsView.style.display = "flex";
            if (elements.googleAuthLoader) elements.googleAuthLoader.classList.add("hidden");
            if (elements.googleAuthCustomFields) elements.googleAuthCustomFields.classList.add("hidden");
            
            // Reset custom input values
            if (elements.inputCustomEmail) elements.inputCustomEmail.value = "";
            if (elements.inputCustomName) elements.inputCustomName.value = "";
        }
    }

    // Processes account selection transition, saves credentials, chime tone trigger, and closes popup
    function authenticateGoogleAccount(name, email, initials) {
        // Show simulated authorization spinner spinner
        if (elements.googleAuthAccountsView) elements.googleAuthAccountsView.style.display = "none";
        if (elements.googleAuthCustomFields) elements.googleAuthCustomFields.classList.add("hidden");
        if (elements.googleAuthLoader) elements.googleAuthLoader.classList.remove("hidden");
        
        // Add 900ms of visual latency to feel authentic and professional
        setTimeout(() => {
            state.isAuthenticated = true;
            state.userProfile = {
                name: name,
                email: email,
                initials: initials
            };
            
            // Persist session locally
            localStorage.setItem("scanforge_user_session", JSON.stringify(state.userProfile));
            
            // If live Firestore is active, save user meta block
            if (state.firebaseConfigured && typeof firebase !== "undefined") {
                try {
                    // Connect Firestore listener to sync dynamic links
                    connectFirestore();
                    
                    const db = firebase.firestore();
                    db.collection("users").doc(email).set({
                        name: name,
                        email: email,
                        lastLogin: firebase.firestore.FieldValue.serverTimestamp()
                    }, { merge: true }).catch(err => {
                        console.warn("ScanForge: Could not write user session metadata to Firestore collection.", err);
                    });
                    
                    // Upload all local offline storage links to Firestore database so data is preserved!
                    state.dynamicLinks.forEach(lnk => {
                        db.collection("dynamic_links").doc(lnk.code).set(lnk, { merge: true });
                    });
                } catch (e) {
                    console.log("Firestore session logging failed", e);
                }
            }
            
            // Play synthesized verification success chime
            playAuthSuccessSound();
            
            // Close dialogue modal overlay
            if (elements.googleAuthModal) {
                elements.googleAuthModal.classList.remove("active");
                setTimeout(() => {
                    elements.googleAuthModal.style.display = "none";
                }, 250);
            }
            
            // Synchronize layouts and unlock screens!
            syncAuthUI();
            
            // Refresh Active preview & render analytics
            if (state.symbology === "QR_DYNAMIC") {
                handleQrSubformChange();
            } else {
                renderActivePreview();
            }
            renderAnalyticsTab();
            
        }, 900);
    }

    // Logs the user out of the session, clears credentials cache, and re-locks overlays
    function logout() {
        if (confirm("Are you sure you want to sign out from ScanForge?")) {
            state.isAuthenticated = false;
            state.userProfile = null;
            
            localStorage.removeItem("scanforge_user_session");
            
            // Sign out of live Firebase Auth session if configured
            if (state.firebaseConfigured && typeof firebase !== "undefined" && firebase.auth) {
                try {
                    // Unsubscribe from Firestore snapshot listener
                    if (firestoreListener) {
                        firestoreListener();
                        firestoreListener = null;
                        console.log("ScanForge: Unsubscribed from Firestore dynamic links listener.");
                    }
                    
                    firebase.auth().signOut().then(() => {
                        console.log("ScanForge: Signed out of live Firebase Auth session.");
                    });
                } catch (e) {
                    console.log("Firebase Auth signOut failed", e);
                }
            }
            
            // Re-render interfaces to apply lockouts immediately
            syncAuthUI();
            
            // If user has the dynamic QR tab open or selected, refresh preview
            if (state.symbology === "QR_DYNAMIC") {
                renderActivePreview();
            }
            
            // Automatically close dropdown panel block
            if (elements.headerProfileDropdown) {
                elements.headerProfileDropdown.classList.add("hidden");
            }
        }
    }

    // Synthesize beautiful professional dual-pitch unlock confirmation sound
    function playAuthSuccessSound() {
        try {
            const AudioContextClass = window.AudioContext || window.webkitAudioContext;
            const audioCtx = new AudioContextClass();
            
            // Chime 1: C5 (523.25 Hz)
            const osc1 = audioCtx.createOscillator();
            const gain1 = audioCtx.createGain();
            osc1.type = "sine";
            osc1.frequency.setValueAtTime(523.25, audioCtx.currentTime);
            gain1.gain.setValueAtTime(0.06, audioCtx.currentTime);
            gain1.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.18);
            osc1.connect(gain1);
            gain1.connect(audioCtx.destination);
            osc1.start();
            osc1.stop(audioCtx.currentTime + 0.18);
            
            // Chime 2: E5 (659.25 Hz) after 90ms (lovely major third chime)
            setTimeout(() => {
                const osc2 = audioCtx.createOscillator();
                const gain2 = audioCtx.createGain();
                osc2.type = "sine";
                osc2.frequency.setValueAtTime(659.25, audioCtx.currentTime);
                gain2.gain.setValueAtTime(0.06, audioCtx.currentTime);
                gain2.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.28);
                osc2.connect(gain2);
                gain2.connect(audioCtx.destination);
                osc2.start();
                osc2.stop(audioCtx.currentTime + 0.28);
            }, 90);
        } catch (e) {
            console.log("Scan Audio Auth success chime synthesis failed", e);
        }
    }

    // Synchronize dynamic link database persistence (Local vs Firestore)
    function saveDynamicLinkToDatabase(lnk) {
        // 1. Save in local storage registry
        localStorage.setItem("scanforge_dynamic_links", JSON.stringify(state.dynamicLinks));
        
        // 2. Synchronize to Firestore live database if configured
        if (state.firebaseConfigured && typeof firebase !== "undefined") {
            try {
                const db = firebase.firestore();
                db.collection("dynamic_links").doc(lnk.code).set(lnk)
                  .then(() => console.log(`ScanForge: Dynamic link ${lnk.code} synchronized to Firestore.`))
                  .catch(err => console.error("ScanForge Firestore write error:", err));
            } catch (e) {
                console.warn("ScanForge Firestore connection lost:", e);
            }
        }
    }

    // Start App
    init();
});
