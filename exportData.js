/**
 * Privacy Shield - Data Export Center
 * 
 * Compiles stored tracker history, cookie metrics, ML risk scores, and 
 * page visit trends, triggering local browser file downloads in JSON/CSV.
 */

/**
 * Downloads a string payload as a local file in the browser.
 * 
 * @param {string} content The file text content.
 * @param {string} mimeType The file MIME type.
 * @param {string} filename The target download filename.
 */
function downloadBlobFile(content, mimeType, filename) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
}

/**
 * Initiates JSON export of all collected privacy intelligence records.
 * 
 * @returns {Promise<void>}
 */
async function exportToJSON() {
    try {
        const data = await extCompat.getStorage([
            "trackerHistory",
            "visitHistory",
            "cookieTelemetry",
            "mlTelemetry"
        ]);

        const exportPayload = {
            exportTimestamp: Date.now(),
            version: "2.0",
            trackerHistory: data.trackerHistory || [],
            cookieIntelligence: data.cookieTelemetry || {},
            privacyHistory: data.visitHistory || [],
            mlRiskAnalysis: data.mlTelemetry || {}
        };

        const jsonString = JSON.stringify(exportPayload, null, 2);
        const dateStr = new Date().toISOString().split('T')[0];
        
        downloadBlobFile(
            jsonString, 
            "application/json", 
            `privacy-report-${dateStr}.json`
        );
    } catch (e) {
        console.error("JSON export error:", e);
    }
}

/**
 * Initiates CSV export of all collected privacy records.
 * Generates a structured multi-table CSV document using header boundaries.
 * 
 * @returns {Promise<void>}
 */
async function exportToCSV() {
    try {
        const data = await extCompat.getStorage([
            "trackerHistory",
            "visitHistory",
            "cookieTelemetry",
            "mlTelemetry"
        ]);

        let csvContent = "";

        // 1. SECTION: SYSTEM METADATA
        csvContent += "=== SYSTEM METADATA ===\n";
        csvContent += "Export Date,Version\n";
        csvContent += `"${new Date().toLocaleString()}",2.0\n\n`;

        // 2. SECTION: ML RISK ANALYSIS SUMMARY
        csvContent += "=== ML RISK ANALYSIS SUMMARY ===\n";
        csvContent += "Tab ID,Risk Probability (%),Classification Label,Trackers Impact (%),Fingerprint Impact (%),Cookie Impact (%),Ecosystem Impact (%)\n";
        
        const ml = data.mlTelemetry || {};
        Object.entries(ml).forEach(([tabId, res]) => {
            const bd = res.breakdown || {};
            csvContent += `${tabId},${res.probability},${res.label},${bd.networkTrackers || 0},${bd.fingerprinting || 0},${bd.cookies || 0},${bd.ecosystems || 0}\n`;
        });
        csvContent += "\n";

        // 3. SECTION: COOKIE INTELLIGENCE SNAPSHOT
        csvContent += "=== COOKIE INTELLIGENCE SNAPSHOT ===\n";
        csvContent += "Total Cookies,First-Party,Third-Party,Secure,HttpOnly,SameSite=None,Long-Lived,Session,Tracking Cookies,Cookie Risk Score\n";
        const cookies = data.cookieTelemetry || {};
        if (cookies.totalCookies !== undefined) {
            csvContent += `${cookies.totalCookies},${cookies.firstPartyCookies},${cookies.thirdPartyCookies},${cookies.secureCookies},${cookies.httpOnly},${cookies.sameSiteNoneCookies},${cookies.longLivedCookies},${cookies.sessionCookies},${cookies.trackingCookies},${cookies.cookieRiskScore}\n`;
        } else {
            csvContent += "No cookie data found\n";
        }
        csvContent += "\n";

        // 4. SECTION: HISTORICAL TRACKER EVENT LOGS
        csvContent += "=== HISTORICAL TRACKER EVENT LOGS ===\n";
        csvContent += "Timestamp,Source Domain,Tracker Name,Category\n";
        const trackerHistory = data.trackerHistory || [];
        
        // Define simple helper to map tracker name to category
        const getTrackerCategory = (tracker) => {
            const name = tracker.toLowerCase();
            if (name.includes("analytic") || name.includes("gtag")) return "Analytics";
            if (name.includes("doubleclick") || name.includes("ad") || name.includes("pixel")) return "Advertising";
            if (name.includes("facebook") || name.includes("instagram")) return "SocialTracking";
            if (name.includes("youtube")) return "VideoTelemetry";
            return "General Tracker";
        };

        trackerHistory.forEach(item => {
            const time = new Date(item.timestamp).toISOString();
            const cat = getTrackerCategory(item.tracker);
            csvContent += `"${time}","${item.domain}","${item.tracker}","${cat}"\n`;
        });
        csvContent += "\n";

        // 5. SECTION: PAGE VISIT SNAPSHOTS
        csvContent += "=== PAGE VISIT SNAPSHOTS ===\n";
        csvContent += "Timestamp,Domain,Risk Score (%),Tracker Count,Entropy Score (0-8),Fingerprint Confidence\n";
        const visitHistory = data.visitHistory || [];
        visitHistory.forEach(item => {
            const time = new Date(item.timestamp).toISOString();
            csvContent += `"${time}","${item.domain}",${item.riskScore},${item.trackerCount},${item.entropyScore},${item.fingerprintConfidence}\n`;
        });

        const dateStr = new Date().toISOString().split('T')[0];
        downloadBlobFile(
            csvContent, 
            "text/csv;charset=utf-8;", 
            `privacy-report-${dateStr}.csv`
        );
    } catch (e) {
        console.error("CSV export error:", e);
    }
}

// Bind to window for popup use
if (typeof window !== "undefined") {
    window.exportToJSON = exportToJSON;
    window.exportToCSV = exportToCSV;
}
