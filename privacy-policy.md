# Privacy Policy - Privacy Shield

**Effective Date: June 21, 2026**

Privacy Shield ("we", "our", or "us") is dedicated to protecting your online privacy. This privacy policy describes how our browser extension processes and protects your data.

## 1. Local Processing Only
Privacy Shield is built as a **local-first** security extension. 
- All telemetry analysis, cookie inspections, fingerprinting checks, and machine learning risk evaluations occur entirely on your local machine.
- We do not run any cloud APIs, remote servers, or external telemetry channels.

## 2. Data Collection and Transmission
- **No External Data Collection**: We do not collect, monitor, store, or transmit any of your personal data or browsing history to our own or third-party servers.
- **No Telemetry Uploads**: The extension does not collect or transmit any diagnostics, errors, usage statistics, or analytics. Everything stays inside your browser instance.
- **Local Storage Only**: The extension stores logs of visited domains, tracking occurrences, and cookie parameters locally in your browser's private memory (`chrome.storage.local`). You can wipe this data at any time by clearing your extension storage or reinstalling the extension.

## 3. Account Creation
- **No Account Required**: You do not need to register, create an account, or log in to use Privacy Shield. No email addresses, names, or credentials are ever collected.

## 4. Third-Party WebRequest and Declarative Rules
- The extension intercepts network requests locally in order to block and classify known trackers. This analysis is executed locally inside the extension's service worker environment using `declarativeNetRequest` and `webRequest` APIs. No request records leave your local computer.

## 5. Offline Data Export
- The CSV and JSON data export actions compile stored logs locally in the browser sandboxed environment. File assembly and downloads are triggered offline without server communication.

## 6. Policy Changes
- Any changes to this policy will be updated in the extension distribution package. Because we do not compile accounts or contact lists, we cannot notify users individually. We encourage checking this file in the source repo for updates.

For any questions regarding our local privacy architecture, feel free to contact us via the GitHub repository.
