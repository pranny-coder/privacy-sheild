# 🛡️ Privacy Shield

**Privacy Shield** is a local-first, professional browser privacy observability and intelligence platform. It maps tracker connections in real-time, blocks invasive third-party networks, analyzes cookie structures, runs an on-device Machine Learning risk classifier, and aggregates security scorecards—all completely offline with **zero remote data collection**.

---

## 🚀 Key Features

- **🛡️ Protection Mode (Dynamic Blocking)**: Compliant with Manifest V3 `declarativeNetRequest` specifications to intercept and block tracking requests from major ad networks (Google Analytics, DoubleClick, Facebook Pixel, Google Tag Manager, Amazon Adsystem).
- **🧠 Local Machine Learning Risk Scoring**: An on-device weighted logistic regression model evaluates 8 distinct privacy risk features in real-time to compute a threat probability (0-100%) and feature breakdowns.
- **🕸️ Interactive Tracker Network Graph**: A lightweight, force-directed graph simulator rendered on an HTML5 `<canvas>` that models relationships between the site, trackers, and ecosystems. Supports dragging and node selection.
- **🍪 Cookie Intelligence Engine**: Scans active tab cookies to identify third-party cookie exposure, SameSite=None, HttpOnly, and long-lived identifiers.
- **🏢 Website Privacy Rating Database**: Aggregates records across visits, calculating grading scorecard indices (A+ to F) for each domain.
- **📊 Privacy Benchmarking**: Contextualizes your active tab metrics by comparing them to your historical averages.
- **💾 Export Center**: Export your complete local database in structured CSV or JSON formats, or generate a printable multi-page PDF privacy audit report.

---

## 📂 File Architecture

- `manifest.json`: WebExtension Manifest V3 parameters (Chrome, Edge).
- `firefox/manifest-firefox.json`: Firefox-specific WebExtension Manifest V3 parameters.
- `browserCompat.js`: Browser compatibility wrapper polyfilling namespaces.
- `background.js`: Central service worker orchestrating tracking audits.
- `content.js` & `inject.js`: Injects API monitors to intercept fingerprinting requests (canvas, audio, WebGL).
- `cookieInspector.js`: Scans cookie structures and calculates risk.
- `trackerHeatmap.js`: Manages local database snapshots of trackers.
- `privacyHistory.js`: Compiles 30-day visit trends for SVG charts.
- `blockingEngine.js`: Controls declarative Net Request rule toggles.
- `mlRiskEngine.js`: Computes logistic regression risk probability.
- `exportData.js` & `exportReport.js`: CSV, JSON, and PDF report exporters.
- `jspdf.umd.min.js`: Local dependency of the PDF builder.
- `popup.html` & `popup.js`: Responsive security dashboard UI and SVG canvas drawer.

---

## 🛠️ Installation & Setup

### Google Chrome & Microsoft Edge (Chromium)
1. Open Chrome or Edge.
2. Go to the extension settings page (`chrome://extensions/` or `edge://extensions/`).
3. Enable **Developer Mode** (toggle switch in top-right).
4. Click **Load unpacked** (top-left) and select the extension workspace directory.

### Mozilla Firefox
1. Copy `firefox/manifest-firefox.json` to overwrite `manifest.json` temporarily (or package it separately).
2. Open Firefox and go to `about:debugging#/this-firefox`.
3. Click **Load Temporary Add-on** and select `manifest.json` in the extension folder.

---

## 🔒 Security & Privacy Policy
Privacy Shield is designed to operate on a strict **zero-data-collection** policy:
- **100% Offline**: No remote APIs or external servers are queried.
- **Local Storage Only**: All tracking history and ratings database are saved locally inside your browser's private extension memory.
- **Local Asset Bundling**: Dependencies (like jsPDF) are packaged locally in compliance with Content Security Policy (CSP) guidelines.
