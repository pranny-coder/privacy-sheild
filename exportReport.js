/**
 * Privacy Shield - PDF Report Generation Engine
 * 
 * Compiles telemetry data, cookie audits, fingerprint signals, 
 * machine learning risk profiles, and historical trends into a 
 * professional multi-page PDF document.
 */

/**
 * Generates and triggers download of the PDF privacy audit report.
 * 
 * @param {number} currentTabId The ID of the current active tab to generate report for.
 * @returns {Promise<void>}
 */
async function generatePDFReport(currentTabId) {
    try {
        const { jsPDF } = window.jspdf;
        const doc = new jsPDF({
            orientation: "portrait",
            unit: "mm",
            format: "a4"
        });

        // 1. Retrieve all necessary telemetry and settings from local storage
        const data = await new Promise((resolve) => {
            ext.storage.local.get(
                [
                    "tabTelemetry", 
                    "fingerprintSignals", 
                    "cookieTelemetry", 
                    "visitHistory", 
                    "tabBlockedCounts",
                    "mlTelemetry"
                ],
                (res) => resolve(res || {})
            );
        });

        const telemetry = data.tabTelemetry || {};
        const currentTabData = telemetry[currentTabId] || { 
            domain: "Unknown Session", 
            trackers: [], 
            categories: { Analytics: [], Advertising: [], SocialTracking: [], VideoTelemetry: [] } 
        };
        const fpMap = data.fingerprintSignals || {};
        const fp = fpMap[currentTabId] || {};
        const cookieData = data.cookieTelemetry || {};
        const history = data.visitHistory || [];
        const blockedCounts = data.tabBlockedCounts || {};
        const mlData = data.mlTelemetry || {};
        
        const tabBlocked = blockedCounts[currentTabId] || 0;
        const currentMl = mlData[currentTabId] || { probability: 0, label: "LOW", breakdown: { networkTrackers: 0, fingerprinting: 0, cookies: 0, ecosystems: 0 } };

        const dateStr = new Date().toISOString().split('T')[0];

        // ---------------------------------------------------------
        // Typography and Color Palettes (Cybersecurity Dark / Professional Blue)
        // ---------------------------------------------------------
        const primaryColor = [13, 20, 32];      // Surface/Header dark (#0d1420)
        const accentColor = [0, 180, 216];       // Cyan secondary (#00b4d8)
        const textDark = [45, 55, 72];          // Charcoal text
        const textLight = [240, 244, 248];      // Light grey text for dark banner
        const lineSeparator = [226, 232, 240];  // Divider color
        
        // ---------------------------------------------------------
        // Document Header
        // ---------------------------------------------------------
        doc.setFillColor(...primaryColor);
        doc.rect(0, 0, 210, 42, "F");

        // Cyan accent strip at the top
        doc.setFillColor(...accentColor);
        doc.rect(0, 0, 210, 2, "F");

        doc.setTextColor(...accentColor);
        doc.setFont("helvetica", "bold");
        doc.setFontSize(22);
        doc.text("PRIVACY SHIELD", 15, 18);

        doc.setTextColor(...textLight);
        doc.setFont("helvetica", "normal");
        doc.setFontSize(9);
        doc.text("PROFESSIONAL PRIVACY OBSERVABILITY & INTELLIGENCE AUDIT", 15, 25);
        doc.text(`Generated: ${new Date().toLocaleString()}`, 15, 30);
        doc.text(`Report Identifier: PS-AUDIT-${currentTabId}-${Date.now().toString().slice(-6)}`, 15, 35);

        let y = 52;

        // ---------------------------------------------------------
        // SECTION 1: TARGET SUMMARY
        // ---------------------------------------------------------
        doc.setTextColor(...primaryColor);
        doc.setFont("helvetica", "bold");
        doc.setFontSize(13);
        doc.text("1. Target Audit Session", 15, y);
        y += 2;
        doc.setDrawColor(...lineSeparator);
        doc.line(15, y, 195, y);
        y += 7;

        doc.setTextColor(...textDark);
        doc.setFont("helvetica", "normal");
        doc.setFontSize(10);
        doc.text(`Target Domain:`, 15, y);
        doc.setFont("helvetica", "bold");
        doc.text(currentTabData.domain, 45, y);
        
        doc.setFont("helvetica", "normal");
        doc.text(`Protection Level:`, 110, y);
        doc.setFont("helvetica", "bold");
        doc.text(currentMl.label, 145, y);
        y += 6;

        doc.setFont("helvetica", "normal");
        doc.text(`ML Risk Score:`, 15, y);
        doc.setFont("helvetica", "bold");
        doc.text(`${currentMl.probability}%`, 45, y);

        doc.setFont("helvetica", "normal");
        doc.text(`Blocked Tracker Requests:`, 110, y);
        doc.setFont("helvetica", "bold");
        doc.text(String(tabBlocked), 160, y);
        y += 12;

        // ---------------------------------------------------------
        // SECTION 2: MACHINE LEARNING RISK BREAKDOWN
        // ---------------------------------------------------------
        doc.setTextColor(...primaryColor);
        doc.setFont("helvetica", "bold");
        doc.setFontSize(13);
        doc.text("2. Machine Learning Risk Analysis", 15, y);
        y += 2;
        doc.line(15, y, 195, y);
        y += 7;

        doc.setTextColor(...textDark);
        doc.setFont("helvetica", "normal");
        doc.setFontSize(10);
        doc.text("A local weighted logistic regression calculates risk distribution by threat category:", 15, y);
        y += 6;

        const bd = currentMl.breakdown || { networkTrackers: 0, fingerprinting: 0, cookies: 0, ecosystems: 0 };
        doc.text(`- Network Tracker Footprint:`, 20, y);
        doc.setFont("helvetica", "bold");
        doc.text(`${bd.networkTrackers}% impact`, 75, y);
        
        doc.setFont("helvetica", "normal");
        doc.text(`- Browser Fingerprinting:`, 110, y);
        doc.setFont("helvetica", "bold");
        doc.text(`${bd.fingerprinting}% impact`, 160, y);
        y += 6;

        doc.setFont("helvetica", "normal");
        doc.text(`- Cookie Data Exposure:`, 20, y);
        doc.setFont("helvetica", "bold");
        doc.text(`${bd.cookies}% impact`, 75, y);
        
        doc.setFont("helvetica", "normal");
        doc.text(`- Ecosystem Centralization:`, 110, y);
        doc.setFont("helvetica", "bold");
        doc.text(`${bd.ecosystems}% impact`, 160, y);
        y += 12;

        // ---------------------------------------------------------
        // SECTION 3: NETWORK TRACKERS
        // ---------------------------------------------------------
        doc.setTextColor(...primaryColor);
        doc.setFont("helvetica", "bold");
        doc.setFontSize(13);
        doc.text("3. Network Tracker Audit", 15, y);
        y += 2;
        doc.line(15, y, 195, y);
        y += 7;

        doc.setTextColor(...textDark);
        doc.setFont("helvetica", "normal");
        doc.setFontSize(10);
        doc.text(`Total Intercepted Trackers:`, 15, y);
        doc.setFont("helvetica", "bold");
        doc.text(String(currentTabData.trackers.length), 65, y);
        y += 6;

        doc.setFont("helvetica", "normal");
        const cats = currentTabData.categories || { Analytics: [], Advertising: [], SocialTracking: [], VideoTelemetry: [] };
        doc.text(`- Analytics Trackers: ${cats.Analytics.length}`, 20, y);
        doc.text(`- Advertising Trackers: ${cats.Advertising.length}`, 110, y);
        y += 5;
        doc.text(`- Social Network Trackers: ${cats.SocialTracking.length}`, 20, y);
        doc.text(`- Video Telemetry: ${cats.VideoTelemetry.length}`, 110, y);
        y += 8;

        if (currentTabData.trackers.length > 0) {
            doc.setFont("helvetica", "italic");
            doc.setFontSize(9);
            const trackerStr = currentTabData.trackers.slice(0, 10).join(", ") + (currentTabData.trackers.length > 10 ? "..." : "");
            doc.text(`Unique trackers: ${trackerStr}`, 15, y);
            doc.setFontSize(10);
            doc.setFont("helvetica", "normal");
        }
        y += 12;

        // Page boundary check
        if (y > 240) {
            doc.addPage();
            y = 20;
        }

        // ---------------------------------------------------------
        // SECTION 4: BROWSER FINGERPRINTING
        // ---------------------------------------------------------
        doc.setTextColor(...primaryColor);
        doc.setFont("helvetica", "bold");
        doc.setFontSize(13);
        doc.text("4. Browser Fingerprinting Audit", 15, y);
        y += 2;
        doc.line(15, y, 195, y);
        y += 7;

        doc.setTextColor(...textDark);
        doc.setFont("helvetica", "normal");
        doc.setFontSize(10);

        let fpSources = [];
        if ((fp.canvas || 0) > 0) fpSources.push("Canvas (" + fp.canvas + ")");
        if ((fp.canvasEntropyReads || 0) > 0) fpSources.push("Canvas Entropy (" + fp.canvasEntropyReads + ")");
        if ((fp.audio || 0) > 0) fpSources.push("AudioContext (" + fp.audio + ")");
        if ((fp.webgl || 0) > 0) fpSources.push("WebGL (" + fp.webgl + ")");
        if ((fp.gpuInfoAccess || 0) > 0) fpSources.push("GPU Info Access (" + fp.gpuInfoAccess + ")");
        if ((fp.navigatorAccess || 0) > 0) fpSources.push("Navigator (" + fp.navigatorAccess + ")");
        if ((fp.hardwareConcurrencyAccess || 0) > 0) fpSources.push("Hardware Concurrency (" + fp.hardwareConcurrencyAccess + ")");
        if ((fp.deviceMemoryAccess || 0) > 0) fpSources.push("Device Memory (" + fp.deviceMemoryAccess + ")");
        if ((fp.screenAccess || 0) > 0) fpSources.push("Screen (" + fp.screenAccess + ")");
        if ((fp.timezoneAccess || 0) > 0) fpSources.push("Timezone (" + fp.timezoneAccess + ")");

        const diversity = fpSources.length;
        doc.text(`Entropy Sources Touched:`, 15, y);
        doc.setFont("helvetica", "bold");
        doc.text(`${diversity} / 10 monitored APIs`, 58, y);
        y += 6;

        doc.setFont("helvetica", "normal");
        doc.text("Detected Access Points:", 15, y);
        y += 5;
        if (fpSources.length === 0) {
            doc.setFont("helvetica", "italic");
            doc.text("No active fingerprinting attempts or API probes detected.", 20, y);
            doc.setFont("helvetica", "normal");
            y += 5;
        } else {
            // Print them in sublists
            for (let i = 0; i < fpSources.length; i += 2) {
                const col1 = fpSources[i];
                const col2 = fpSources[i+1] || "";
                doc.text(`- ${col1}`, 20, y);
                if (col2) doc.text(`- ${col2}`, 110, y);
                y += 5;
            }
        }
        y += 8;

        // Page boundary check
        if (y > 240) {
            doc.addPage();
            y = 20;
        }

        // ---------------------------------------------------------
        // SECTION 5: COOKIE INTELLIGENCE
        // ---------------------------------------------------------
        doc.setTextColor(...primaryColor);
        doc.setFont("helvetica", "bold");
        doc.setFontSize(13);
        doc.text("5. Cookie Intelligence Audit", 15, y);
        y += 2;
        doc.line(15, y, 195, y);
        y += 7;

        doc.setTextColor(...textDark);
        doc.setFont("helvetica", "normal");
        doc.setFontSize(10);

        if (cookieData && cookieData.totalCookies !== undefined) {
            doc.text(`Total cookies associated with current tab lifecycle:`, 15, y);
            doc.setFont("helvetica", "bold");
            doc.text(String(cookieData.totalCookies), 90, y);
            y += 6;
            
            doc.setFont("helvetica", "normal");
            doc.text(`- First-Party Cookies: ${cookieData.firstPartyCookies}`, 20, y);
            doc.text(`- Third-Party Cookies: ${cookieData.thirdPartyCookies}`, 110, y);
            y += 5;
            doc.text(`- Secure Cookies: ${cookieData.secureCookies}`, 20, y);
            doc.text(`- HttpOnly Cookies: ${cookieData.httpOnly}`, 110, y);
            y += 5;
            doc.text(`- SameSite=None Cookies: ${cookieData.sameSiteNoneCookies}`, 20, y);
            doc.text(`- Long-Lived Cookies (> 180d): ${cookieData.longLivedCookies}`, 110, y);
            y += 5;
            doc.text(`- Tracking Cookies Match: ${cookieData.trackingCookies}`, 20, y);
            y += 7;

            doc.text(`Cookie Aggregated Risk Index:`, 15, y);
            doc.setFont("helvetica", "bold");
            doc.text(`${cookieData.cookieRiskScore}`, 68, y);
            doc.setFont("helvetica", "normal");
        } else {
            doc.setFont("helvetica", "italic");
            doc.text("No active cookie database snapshot found for this tab.", 15, y);
            doc.setFont("helvetica", "normal");
        }
        y += 12;

        // Page boundary check
        if (y > 230) {
            doc.addPage();
            y = 20;
        }

        // ---------------------------------------------------------
        // SECTION 6: HISTORICAL PRIVACY SNAPSHOTS
        // ---------------------------------------------------------
        doc.setTextColor(...primaryColor);
        doc.setFont("helvetica", "bold");
        doc.setFontSize(13);
        doc.text("6. Historical Privacy Trends (Last 30 Days)", 15, y);
        y += 2;
        doc.line(15, y, 195, y);
        y += 7;

        doc.setTextColor(...textDark);
        doc.setFont("helvetica", "normal");
        doc.setFontSize(10);

        if (history && history.length > 0) {
            const avgRisk = Math.round(history.reduce((sum, v) => sum + v.riskScore, 0) / history.length);
            const totalBlocked = history.reduce((sum, v) => sum + v.trackerCount, 0);

            doc.text(`Total page visits recorded in storage: ${history.length}`, 15, y);
            y += 5;
            doc.text(`Average Historical Privacy Risk: ${avgRisk}%`, 15, y);
            y += 5;
            doc.text(`Total Trackers detected across session: ${totalBlocked}`, 15, y);
            y += 8;

            doc.setFont("helvetica", "bold");
            doc.text("Recent Activity Log Snapshots:", 15, y);
            y += 6;
            
            doc.setFont("helvetica", "normal");
            const recentVisits = history.slice(-5).reverse();
            recentVisits.forEach((visit) => {
                const dateText = new Date(visit.timestamp).toLocaleDateString();
                const logLine = `${dateText} | ${visit.domain.padEnd(20).substring(0, 20)} | Risk: ${visit.riskScore}% (Trackers: ${visit.trackerCount}, FP Conf: ${visit.fingerprintConfidence})`;
                doc.setFont("courier", "normal");
                doc.setFontSize(8.5);
                doc.text(logLine, 15, y);
                y += 4.5;
            });
            doc.setFont("helvetica", "normal");
            doc.setFontSize(10);
        } else {
            doc.setFont("helvetica", "italic");
            doc.text("Telemetry database is currently empty. Visit more pages to generate snapshots.", 15, y);
            doc.setFont("helvetica", "normal");
        }

        // ---------------------------------------------------------
        // Footer signature on each page
        // ---------------------------------------------------------
        const pageCount = doc.internal.getNumberOfPages();
        for (let i = 1; i <= pageCount; i++) {
            doc.setPage(i);
            doc.setDrawColor(...lineSeparator);
            doc.line(15, 280, 195, 280);
            doc.setTextColor(...textDark);
            doc.setFont("helvetica", "normal");
            doc.setFontSize(7.5);
            doc.text("PRIVACY SHIELD TELEMETRY OBSERVER ENGINE | DEEP OBSERVED LOCAL AUDIT", 15, 285);
            doc.text(`Page ${i} of ${pageCount}`, 180, 285);
        }

        // Trigger file download
        doc.save(`privacy-report-${dateStr}.pdf`);
        console.log(`Privacy Report privacy-report-${dateStr}.pdf generated successfully.`);
    } catch (e) {
        console.error("Error generating PDF report:", e);
    }
}
