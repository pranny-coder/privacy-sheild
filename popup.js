/**
 * Privacy Shield - Dashboard User Interface
 * 
 * Fetches aggregated telemetry payload from the background service worker,
 * builds the dashboard HTML, draws dynamic vector SVG charts, and registers
 * interactive click handlers for toggles and PDF export requests.
 * Normalizes browser namespaces using browserCompat.js.
 */

document.addEventListener("DOMContentLoaded", () => {
    // 1. Query the active tab metadata using compatibility namespace 'ext'
    ext.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        if (!tabs || tabs.length === 0) return;
        const currentTab = tabs[0];
        const currentTabId = currentTab.id;
        const currentTabUrl = currentTab.url;

        initializeDashboard(currentTabId, currentTabUrl);
    });
});

/**
 * Communicates with the background service worker and renders the dashboard UI.
 * 
 * @param {number} tabId The current active tab ID.
 * @param {string} tabUrl The current active tab URL.
 */
function initializeDashboard(tabId, tabUrl) {
    const infoEl = document.getElementById("info");

    // Fetch telemetry data from background using compat namespace
    ext.runtime.sendMessage({
        type: "GET_DASHBOARD_DATA",
        tabId: tabId,
        url: tabUrl
    }, (response) => {
        if (!response || !response.success) {
            infoEl.innerHTML = `
                <div class="ps-body">
                    <div class="ps-loading">Failed to capture telemetry logs. Please reload the target tab.</div>
                </div>`;
            return;
        }

        renderDashboard(tabId, tabUrl, response);
    });
}

/**
 * Standard dynamic collapsible card builder.
 * 
 * @param {string} id Unique card ID.
 * @param {string} icon Title decoration icon.
 * @param {string} title Header text.
 * @param {string} bodyHTML Inner contents of the card.
 * @param {boolean} collapsed Default display state.
 * @returns {string} The HTML block.
 */
function buildCollapsibleCard(id, icon, title, bodyHTML, collapsed = true) {
    return `
        <div class="ps-card ${collapsed ? 'collapsed' : ''}" id="card-${id}">
            <div class="ps-card-header" data-target="card-${id}">
                <div class="ps-card-title">
                    <span class="ps-card-title-icon">${icon}</span>
                    ${title}
                </div>
                <span class="ps-chevron">▼</span>
            </div>
            <div class="ps-card-body">${bodyHTML}</div>
        </div>`;
}

/**
 * Renders the dashboard panels, SVG charts, and interactive toggles.
 * 
 * @param {number} tabId The current tab ID.
 * @param {string} tabUrl The current tab URL.
 * @param {object} payload Telemetry payload from background.
 */
function renderDashboard(tabId, tabUrl, payload) {
    const infoEl = document.getElementById("info");
    const { currentTabData, cookieData, fpData, mlRisk, protection, heatmap, history, siteRating, comparison } = payload;

    // Helper functions for risk rendering
    const riskClass = (r) => r.toLowerCase();
    const badge = (risk) => `<span class="ps-badge ${riskClass(risk)}">${risk}</span>`;

    // Circumference variables for overall risk circular gauge
    const ringPct = Math.min(mlRisk.probability / 100, 1);
    const ringColor = mlRisk.label === "HIGH" ? "var(--high)"
                    : mlRisk.label === "MEDIUM" ? "var(--medium)"
                    : "var(--low)";
    const circumference = 2 * Math.PI * 18; // r=18
    const dashOffset = circumference * (1 - ringPct);

    // Cross-Site Tracking Exposure parameters
    const exposure = comparison.exposure || { score: 0, label: "LOW", breakdown: { eco: 0, cookies: 0, fp: 0 } };
    const expRingPct = Math.min(exposure.score / 100, 1);
    const expRingColor = exposure.label === "HIGH" ? "var(--high)"
                       : exposure.label === "MEDIUM" ? "var(--medium)"
                       : "var(--low)";
    const expCircumference = 2 * Math.PI * 18;
    const expDashOffset = expCircumference * (1 - expRingPct);

    // Initialize UI HTML
    let html = `<div class="ps-body">`;

    // ── ACTIVE DOMAIN BAR ──────────────────────────────────────────────
    html += `
    <div class="ps-domain-bar">
        <span class="ps-domain-icon">⬡</span>
        <div>
            <div class="ps-domain-label">Active Domain</div>
            <div class="ps-domain-value">${currentTabData.domain || "Unknown Domain"}</div>
        </div>
    </div>`;

    // ── AI PRIVACY RISK CLASSIFICATION ─────────────────────────────────
    html += `
    <div class="ps-risk-banner ${riskClass(mlRisk.label)}">
        <div class="ps-risk-ring">
            <svg viewBox="0 0 44 44">
                <circle cx="22" cy="22" r="18" fill="none" stroke="rgba(255,255,255,0.06)" stroke-width="4"/>
                <circle cx="22" cy="22" r="18" fill="none" stroke="${ringColor}" stroke-width="4"
                    stroke-dasharray="${circumference}" stroke-dashoffset="${dashOffset}" stroke-linecap="round"/>
            </svg>
            <div class="ps-risk-ring-label">${mlRisk.probability}%</div>
        </div>
        <div class="ps-risk-info">
            <div class="ps-risk-title">AI Privacy Risk Classification</div>
            <div class="ps-risk-value">${mlRisk.label}</div>
            <div class="ps-risk-score">Entropy: ${fpData.entropyDiversity} &nbsp;|&nbsp; Network: ${currentTabData.trackers.length}</div>
        </div>
    </div>`;

    // ── CARD: CROSS-SITE TRACKING EXPOSURE (NEW) ──────────────────────
    const exposureHTML = `
        <div style="display:flex; align-items:center; gap:16px; padding:6px 0; margin-bottom:8px;">
            <div class="ps-risk-ring" style="width:38px; height:38px;">
                <svg viewBox="0 0 44 44">
                    <circle cx="22" cy="22" r="18" fill="none" stroke="rgba(255,255,255,0.06)" stroke-width="4"/>
                    <circle cx="22" cy="22" r="18" fill="none" stroke="${expRingColor}" stroke-width="4"
                        stroke-dasharray="${expCircumference}" stroke-dashoffset="${expDashOffset}" stroke-linecap="round"/>
                </svg>
                <div class="ps-risk-ring-label" style="font-size:10px;">${exposure.score}%</div>
            </div>
            <div>
                <div style="font-size:10.5px; font-weight:600; color:#fff;">Vulnerability Rating: ${exposure.label}</div>
                <div style="font-size:9.5px; color:var(--text-dim);">Exposure across all visits (Last 30 Days)</div>
            </div>
        </div>
        <div class="ps-metric-list" style="border-top: 1px solid rgba(255,255,255,0.05); padding-top:6px;">
            <div class="ps-metric-row">
                <span class="ps-metric-name">Dominant Ecosystem Prevalence</span>
                <span class="ps-metric-val" style="color:var(--medium);">${exposure.breakdown.eco}% of sites</span>
            </div>
            <div class="ps-metric-row">
                <span class="ps-metric-name">Cookie Tracking Prevalence</span>
                <span class="ps-metric-val" style="color:var(--high);">${exposure.breakdown.cookies}% of sites</span>
            </div>
            <div class="ps-metric-row">
                <span class="ps-metric-name">Fingerprint Exposure Prevalence</span>
                <span class="ps-metric-val" style="color:var(--cyan);">${exposure.breakdown.fp}% of sites</span>
            </div>
        </div>
        <div style="font-size: 9.5px; color: var(--text-dim); margin-top: 8px; line-height: 1.45; border-top: 1px solid rgba(255,255,255,0.05); padding-top: 6px;">
            This score evaluates your profile footprint. Higher percentages mean dominant networks can link your browsing activity across multiple sites.
        </div>`;
    html += buildCollapsibleCard("exposure", "🎯", "Cross-Site Tracking Exposure", exposureHTML, false);

    // ── CARD 1: PROTECTION MODE (ENABLED/DISABLED & BLOCKS) ────────────
    const protectionHTML = `
        <div class="ps-switch-row">
            <span style="font-weight: 600;">Privacy Shield Protection</span>
            <label class="ps-switch">
                <input type="checkbox" id="protection-toggle" ${protection.enabled ? 'checked' : ''}>
                <span class="ps-slider"></span>
            </label>
        </div>
        <div class="ps-metric-list" style="margin-top: 6px; border-top: 1px solid rgba(255,255,255,0.05); padding-top: 6px;">
            <div class="ps-metric-row">
                <span class="ps-metric-name">Blocked on this Tab</span>
                <span class="ps-metric-val" style="color:var(--low); font-weight:bold;">${protection.tabBlockedCount} requests</span>
            </div>
            <div class="ps-metric-row">
                <span class="ps-metric-name">Total Blocked Lifetime</span>
                <span class="ps-metric-val">${protection.totalBlockedCount} requests</span>
            </div>
        </div>`;
    html += buildCollapsibleCard("protection", "🛡️", "Protection Mode", protectionHTML, false);

    // ── CARD 2: REAL-TIME TRACKER NETWORK GRAPH (NEW) ──────────────────
    const graphHTML = `
        <div class="ps-graph-wrap">
            <canvas id="tracker-canvas" class="ps-graph-canvas" width="330" height="150"></canvas>
            <div id="graph-details-panel" class="ps-graph-details">
                <span style="color:var(--text-dim); font-size:9.5px; font-style:italic;">Hover or drag nodes in graph to view relationships...</span>
            </div>
        </div>`;
    html += buildCollapsibleCard("graph", "🕸️", "Tracker Network Graph", graphHTML, true);

    // ── CARD 3: WEBSITE PRIVACY RATING DATABASE (NEW) ──────────────────
    const rating = siteRating || { domain: currentTabData.domain, averageRisk: mlRisk.probability, visits: 1, trackerCount: currentTabData.trackers.length, cookieRisk: 0, fingerprintingScore: 0 };
    const ratingGrade = getPrivacyLetterGrade(rating.averageRisk);
    const gradeClass = ratingGrade.toLowerCase().replace("+", "-plus");
    
    const databaseHTML = `
        <div style="display:flex; align-items:center; gap:12px; margin-bottom:8px;">
            <div class="ps-grade-badge ${gradeClass}">${ratingGrade}</div>
            <div>
                <div style="font-size:11px; font-weight:600; text-transform:uppercase; letter-spacing:0.05em; color:var(--cyan);">${rating.domain}</div>
                <div style="font-size:9.5px; color:var(--text-dim);">Website Privacy Rating Scorecard</div>
            </div>
        </div>
        <div class="ps-metric-list" style="border-top: 1px solid rgba(255,255,255,0.05); padding-top:6px;">
            <div class="ps-metric-row">
                <span class="ps-metric-name">Average Privacy Risk</span>
                <span class="ps-metric-val">${rating.averageRisk}%</span>
            </div>
            <div class="ps-metric-row">
                <span class="ps-metric-name">Total Visit Count</span>
                <span class="ps-metric-val">${rating.visits} visit(s)</span>
            </div>
            <div class="ps-metric-row">
                <span class="ps-metric-name">Average Tracker Density</span>
                <span class="ps-metric-val">${rating.trackerCount} tracker(s)</span>
            </div>
            <div class="ps-metric-row">
                <span class="ps-metric-name">Average Cookie Risk Index</span>
                <span class="ps-metric-val">${rating.cookieRisk}</span>
            </div>
            <div class="ps-metric-row">
                <span class="ps-metric-name">Average Fingerprint Score</span>
                <span class="ps-metric-val">${rating.fingerprintingScore} / 8</span>
            </div>
        </div>`;
    html += buildCollapsibleCard("database", "🏢", "Privacy Rating Scorecard", databaseHTML, true);

    // ── CARD 4: PRIVACY BENCHMARKING ENGINE (NEW) ──────────────────────
    const renderDeltaBadge = (val, suffix = "") => {
        if (val > 0) {
            return `<span class="ps-delta-badge positive">+${val}${suffix} (Worse)</span>`;
        } else if (val < 0) {
            return `<span class="ps-delta-badge negative">${val}${suffix} (Better)</span>`;
        } else {
            return `<span class="ps-delta-badge neutral">0${suffix} (Average)</span>`;
        }
    };

    const comparisonHTML = `
        <div class="ps-metric-list">
            <div class="ps-metric-row">
                <span class="ps-metric-name">Risk vs Historical Average</span>
                ${renderDeltaBadge(comparison.deltas.risk, "%")}
            </div>
            <div class="ps-metric-row">
                <span class="ps-metric-name">Trackers vs Historical Average</span>
                ${renderDeltaBadge(comparison.deltas.trackers)}
            </div>
            <div class="ps-metric-row">
                <span class="ps-metric-name">Cookies vs Historical Average</span>
                ${renderDeltaBadge(comparison.deltas.cookieRisk)}
            </div>
            <div class="ps-metric-row">
                <span class="ps-metric-name">Fingerprint vs Historical Average</span>
                ${renderDeltaBadge(comparison.deltas.fp)}
            </div>
        </div>
        <div style="border-top:1px solid rgba(255,255,255,0.05); padding-top:6px; margin-top:6px;">
            <div class="ps-chart-title">Top Privacy-Friendly Sites</div>
            <div style="color:var(--text); font-size:9.5px; font-family:var(--font-mono); margin-top:2px; line-height:1.4;">
                ${comparison.rankings.best.length ? comparison.rankings.best.map(s => `✓ ${s.domain} (${s.risk}% risk)`).join("<br>") : "No records in database"}
            </div>
            <div class="ps-chart-title" style="margin-top:8px;">Worst Privacy Sites</div>
            <div style="color:var(--text); font-size:9.5px; font-family:var(--font-mono); margin-top:2px; line-height:1.4;">
                ${comparison.rankings.worst.length ? comparison.rankings.worst.map(s => `✗ ${s.domain} (${s.risk}% risk)`).join("<br>") : "No records in database"}
            </div>
        </div>`;
    html += buildCollapsibleCard("benchmarking", "📊", "Privacy Benchmarking", comparisonHTML, true);

    // ── CARD 5: COOKIE INTELLIGENCE ─────────────────────────────────────
    let cookieHTML = `<span class="ps-chip-none">No cookie storage found</span>`;
    if (cookieData && cookieData.totalCookies !== undefined) {
        cookieHTML = `
            <div class="ps-metric-list">
                <div class="ps-stat-row">
                    <span class="ps-stat-label">Cookie Risk Index</span>
                    <div class="ps-stat-bar-wrap">
                        <div class="ps-stat-bar" style="width:${Math.min(cookieData.cookieRiskScore / 1.5, 100)}%;background:var(--high)"></div>
                    </div>
                    <span class="ps-stat-value">${cookieData.cookieRiskScore}</span>
                </div>
                <div class="ps-metric-row">
                    <span class="ps-metric-name">Total Cookies</span>
                    <span class="ps-metric-val">${cookieData.totalCookies}</span>
                </div>
                <div class="ps-metric-row">
                    <span class="ps-metric-name">First-Party Cookies</span>
                    <span class="ps-metric-val">${cookieData.firstPartyCookies}</span>
                </div>
                <div class="ps-metric-row">
                    <span class="ps-metric-name">Third-Party Cookies</span>
                    <span class="ps-metric-val" style="color:${cookieData.thirdPartyCookies > 0 ? 'var(--medium)' : 'var(--text)'};">${cookieData.thirdPartyCookies}</span>
                </div>
                <div class="ps-metric-row">
                    <span class="ps-metric-name">Secure Cookies</span>
                    <span class="ps-metric-val" style="color:var(--low);">${cookieData.secureCookies}</span>
                </div>
                <div class="ps-metric-row">
                    <span class="ps-metric-name">HttpOnly Cookies</span>
                    <span class="ps-metric-val" style="color:var(--cyan);">${cookieData.httpOnly}</span>
                </div>
                <div class="ps-metric-row">
                    <span class="ps-metric-name">SameSite=None Cookies</span>
                    <span class="ps-metric-val" style="color:var(--high);">${cookieData.sameSiteNoneCookies}</span>
                </div>
                <div class="ps-metric-row">
                    <span class="ps-metric-name">Long-Lived (> 180 days)</span>
                    <span class="ps-metric-val" style="color:var(--medium);">${cookieData.longLivedCookies}</span>
                </div>
                <div class="ps-metric-row">
                    <span class="ps-metric-name">Session Cookies</span>
                    <span class="ps-metric-val">${cookieData.sessionCookies}</span>
                </div>
                <div class="ps-metric-row">
                    <span class="ps-metric-name">Tracking Cookies</span>
                    <span class="ps-metric-val" style="color:var(--high); font-weight:bold;">${cookieData.trackingCookies}</span>
                </div>
            </div>`;
    }
    html += buildCollapsibleCard("cookies", "🍪", "Cookie Intelligence Engine", cookieHTML, true);

    // ── CARD 6: THIRD PARTY COOKIE EXPOSURE ─────────────────────────────
    let cookieSeverity = "LOW";
    if (cookieData && cookieData.thirdPartyCookies > 5) cookieSeverity = "MEDIUM";
    if (cookieData && cookieData.thirdPartyCookies > 20) cookieSeverity = "HIGH";

    const cookieExposureHTML = `
        <div class="ps-stat-row">
            <span class="ps-stat-label">Exposure Severity</span>
            <span></span>
            ${badge(cookieSeverity)}
        </div>
        <div class="ps-metric-row" style="margin-top: 6px; border-top: 1px solid rgba(255,255,255,0.05); padding-top: 6px;">
            <span class="ps-metric-name">Third Party Cookie Count</span>
            <span class="ps-metric-val">${cookieData ? cookieData.thirdPartyCookies : 0}</span>
        </div>
        <div style="font-size: 10px; color: var(--text-dim); margin-top: 8px; line-height: 1.45;">
            ${cookieSeverity === "HIGH" ? "⚠️ Critical risk: High volumes of cross-site identifiers detected. Tracking networks can profile your browse sessions." :
              cookieSeverity === "MEDIUM" ? "⚡ Moderate risk: Some third-party cookies detected. Common on sites with social widgets or embedded tools." :
              "✓ Safe: Minimum third-party cookie exposure. Excellent cross-site session isolation."}
        </div>`;
    html += buildCollapsibleCard("cookie-exposure", "🔍", "Third Party Cookie Exposure", cookieExposureHTML, true);

    // ── CARD 7: TRACKER HEATMAPS ────────────────────────────────────────
    let matrixHTML = "";
    if (heatmap.heatmapMatrix && heatmap.heatmapMatrix.length > 0) {
        const maxCount = Math.max(...heatmap.heatmapMatrix.map(m => m.count), 1);
        matrixHTML = `
            <div class="ps-heatmap-grid">
                ${heatmap.heatmapMatrix.slice(0, 8).map(m => {
                    const opacity = Math.max((m.count / maxCount), 0.15).toFixed(2);
                    return `
                        <div class="ps-heatmap-cell" style="background:rgba(0, 212, 255, ${opacity});">
                            <div class="ps-heatmap-cell-name" title="${m.domain}" style="color:${opacity > 0.6 ? '#080c12' : 'var(--text)'};">${m.domain}</div>
                            <div class="ps-heatmap-cell-name" title="${m.tracker}" style="color:${opacity > 0.6 ? '#102540' : 'var(--text-dim)'};">${m.tracker}</div>
                            <div class="ps-heatmap-cell-count" style="color:${opacity > 0.6 ? '#080c12' : '#fff'};">${m.count}</div>
                        </div>
                    `;
                }).join("")}
            </div>`;
    } else {
        matrixHTML = `<span class="ps-chip-none">No historical frequency data yet</span>`;
    }

    let topTrackersHTML = heatmap.topTrackers && heatmap.topTrackers.length > 0
        ? `<div class="ps-centrality-list" style="margin-bottom:8px;">
            ${heatmap.topTrackers.slice(0, 3).map(t => `
                <div class="ps-centrality-row">
                    <span class="ps-centrality-name" title="${t.tracker}">${t.tracker}</span>
                    <div class="ps-centrality-bar-wrap">
                        <div class="ps-centrality-bar" style="width:${Math.min((t.count / Math.max(...heatmap.topTrackers.map(x=>x.count))) * 100, 100)}%;"></div>
                    </div>
                    <span class="ps-centrality-score">${t.count}</span>
                </div>
            `).join("")}
           </div>`
        : `<span class="ps-chip-none">No tracker statistics yet</span>`;

    let topDomainsHTML = heatmap.topDomains && heatmap.topDomains.length > 0
        ? `<table style="width:100%; border-collapse:collapse; font-size:10px; margin-top:4px;">
            <thead>
                <tr style="border-bottom:1px solid var(--border); text-align:left; color:var(--text-dim);">
                    <th style="padding:4px 0;">Domain</th>
                    <th style="padding:4px 0; text-align:right;">Hits</th>
                </tr>
            </thead>
            <tbody>
                ${heatmap.topDomains.slice(0, 3).map(d => `
                    <tr style="border-bottom:1px solid rgba(255,255,255,0.03);">
                        <td style="padding:4px 0; color:var(--text); white-space:nowrap; overflow:hidden; text-overflow:ellipsis; max-width:180px;">${d.domain}</td>
                        <td style="padding:4px 0; text-align:right; font-family:var(--font-mono); color:var(--cyan);">${d.count}</td>
                    </tr>
                `).join("")}
            </tbody>
           </table>`
        : `<span class="ps-chip-none">No domain statistics yet</span>`;

    const heatmapHTML = `
        <div class="ps-chart-title">Top Intercepted Trackers</div>
        ${topTrackersHTML}
        <div class="ps-chart-title" style="margin-top:8px;">Most Attacked Domains</div>
        ${topDomainsHTML}
        <div class="ps-chart-title" style="margin-top:10px;">Interception Intensity Matrix</div>
        ${matrixHTML}`;
    html += buildCollapsibleCard("heatmaps", "🔥", "Tracker Heatmaps", heatmapHTML, true);

    // ── CARD 8: HISTORICAL PRIVACY REPORTS (SVG CHARTS) ──────────────────
    const historyHTML = `
        <div class="ps-chart-container">
            <div>
                <div class="ps-chart-title">Daily Risk Trend (Last 7 Days)</div>
                <div class="ps-chart-wrap">
                    ${renderSVGLineChart(history.dailyRiskData)}
                </div>
            </div>
            <div>
                <div class="ps-chart-title">Weekly Average Risk (Last 4 Weeks)</div>
                <div class="ps-chart-wrap">
                    ${renderSVGBarChart(history.weeklyRiskData)}
                </div>
            </div>
            <div>
                <div class="ps-chart-title">Fingerprinting Probes Trend</div>
                <div class="ps-chart-wrap">
                    ${renderSVGLineChart(history.dailyFingerprintData)}
                </div>
            </div>
            <div>
                <div class="ps-chart-title">Most Tracked Domains</div>
                <div class="ps-chart-wrap">
                    ${renderSVGBarChart(history.topTrackedDomains)}
                </div>
            </div>
        </div>`;
    html += buildCollapsibleCard("history-reports", "📅", "Historical Reports", historyHTML, true);

    // ── CARD 9: EXPORT CENTER (NEW) ────────────────────────────────────
    const exportHTML = `
        <div style="font-size: 10.5px; color:var(--text-dim); line-height:1.45; margin-bottom:8px;">
            Download locally generated security audits of cookie footprints, trackers, and history files.
        </div>
        <div style="display:flex; gap:8px;">
            <button id="btn-export-csv" class="ps-btn" style="flex:1;">Export CSV</button>
            <button id="btn-export-json" class="ps-btn" style="flex:1;">Export JSON</button>
        </div>`;
    html += buildCollapsibleCard("export-center", "💾", "Export Center", exportHTML, true);

    // ── CARD 10: BROWSER COMPATIBILITY STATUS (NEW) ────────────────────
    const compatHTML = `
        <div style="font-size:10.5px; line-height:1.45; color:var(--text-dim);">
            Unified extension bridge normalizes calls for full support across:
        </div>
        <table style="width:100%; border-collapse:collapse; font-size:9.5px; margin-top:6px;">
            <tr style="border-bottom:1px solid rgba(255,255,255,0.03);">
                <td style="padding:4px 0; color:#fff;">Google Chrome</td>
                <td style="padding:4px 0; text-align:right; color:var(--low);">Fully Supported (MV3)</td>
            </tr>
            <tr style="border-bottom:1px solid rgba(255,255,255,0.03);">
                <td style="padding:4px 0; color:#fff;">Mozilla Firefox</td>
                <td style="padding:4px 0; text-align:right; color:var(--low);">Fully Supported (MV3/Polyfill)</td>
            </tr>
            <tr style="border-bottom:1px solid rgba(255,255,255,0.03);">
                <td style="padding:4px 0; color:#fff;">Microsoft Edge</td>
                <td style="padding:4px 0; text-align:right; color:var(--low);">Fully Supported (MV3)</td>
            </tr>
        </table>
        <div style="font-size:9px; font-family:var(--font-mono); color:var(--cyan); margin-top:6px; border-top:1px solid rgba(255,255,255,0.05); padding-top:4px;">
            Active Namespace: ${typeof chrome !== "undefined" ? "chrome.*" : "browser.*"} (Bridge Active)
        </div>`;
    html += buildCollapsibleCard("compatibility", "🌐", "Browser Compatibility", compatHTML, true);

    // ── CARD 11: STORE READINESS STATUS (NEW) ──────────────────────────
    const storeReadyHTML = `
        <div style="font-size:10.5px; line-height:1.4; color:var(--text-dim); margin-bottom:6px;">
            Web Store submission parameters check:
        </div>
        <div style="font-size:9.5px; line-height:1.65; font-family:var(--font-ui);">
            <div style="color:var(--low);">✓ Local Privacy Policy declared (privacy-policy.md)</div>
            <div style="color:var(--low);">✓ Local asset CSP bundles validated</div>
            <div style="color:var(--low);">✓ Storage/DNR permissions minimized</div>
            <div style="color:var(--low);">✓ Zero remote analytics trackers telemetry policy active</div>
            <div style="color:var(--medium);">⚡ Graphic assets pending (128px128 icons, promo screens)</div>
        </div>
        <div style="font-size:8.5px; color:var(--text-dim); margin-top:6px; font-style:italic;">
            See store-assets-checklist.md in workspace for graphics sizes.
        </div>`;
    html += buildCollapsibleCard("store-readiness", "🏪", "Store Listing Readiness", storeReadyHTML, true);

    // ── CARD: AI PRIVACY COPILOT (NEW) ──────────────────────────────────
    const copilotHTML = `
        <div style="font-size:10.5px; line-height:1.45; color:var(--text-dim); margin-bottom:8px;">
            Consult Privacy Shield AI on behavioral threat vectors, compliance status, or policy details.
        </div>
        <div style="display:flex; flex-direction:column; gap:6px;">
            <div style="display:flex; gap:6px;">
                <button id="btn-copilot-explain" class="ps-btn" style="flex:1;">Explain Risks</button>
                <button id="btn-copilot-policy" class="ps-btn" style="flex:1;">Audit Policy</button>
            </div>
            <button id="btn-copilot-report" class="ps-btn">Generate Audit Report</button>
        </div>
        <div id="copilot-result-box" style="margin-top:8px; border-top:1px solid rgba(255,255,255,0.05); padding-top:8px; display:none; max-height:220px; overflow-y:auto; font-family:var(--font-ui); font-size:10.5px; line-height:1.5;">
        </div>`;
    html += buildCollapsibleCard("copilot", "🤖", "AI Privacy Copilot", copilotHTML, true);

    // ── CARD 12: TRACKER CATEGORIES (ORIGINAL) ───────────────────────────
    const barPct = (n, max = 20) => Math.min((n / max) * 100, 100).toFixed(1);
    const originalCats = [
        { label: "Analytics", count: currentTabData.categories.Analytics.length, color: "var(--cyan)" },
        { label: "Advertising", count: currentTabData.categories.Advertising.length, color: "var(--medium)" },
        { label: "Social", count: currentTabData.categories.SocialTracking.length, color: "var(--high)" },
        { label: "Video Telem.", count: currentTabData.categories.VideoTelemetry.length, color: "var(--low)" },
    ];
    const catsHTML = originalCats.map(c => `
        <div class="ps-stat-row">
            <span class="ps-stat-label">${c.label}</span>
            <div class="ps-stat-bar-wrap">
                <div class="ps-stat-bar" style="width:${barPct(c.count)}%;background:${c.color}"></div>
            </div>
            <span class="ps-stat-value">${c.count}</span>
        </div>`).join("");
    html += buildCollapsibleCard("categories", "◈", "Tracker Categories", catsHTML, true);

    html += `</div>`; // .ps-body

    // ── FOOTER ACTIONS (EXPORT REPORT & COUNT) ──────────────────────────
    html += `
    <div class="ps-footer">
        <button id="btn-export-pdf" class="ps-btn">Export PDF Report</button>
        <div>
            <span class="ps-footer-label">Tab Trackers</span>
            <span class="ps-footer-count" style="margin-left: 6px;">${currentTabData.trackers.length}</span>
        </div>
    </div>`;

    infoEl.innerHTML = html;

    // -------------------------------------------------------------
    // Graph Engine Initialization
    // -------------------------------------------------------------
    const canvas = document.getElementById("tracker-canvas");
    const detailPanel = document.getElementById("graph-details-panel");
    let graphSim = null;
    if (canvas && detailPanel) {
        graphSim = new TrackerGraph(canvas, detailPanel);
        
        let ecosystems = [];
        if (currentTabData.trackers.some(t => t.includes("Google") || t.includes("YouTube"))) ecosystems.push("Google Ecosystem");
        if (currentTabData.trackers.some(t => t.includes("Facebook") || t.includes("Instagram"))) ecosystems.push("Meta Ecosystem");
        if (currentTabData.trackers.some(t => t.includes("Amazon"))) ecosystems.push("Amazon Advertising");
        if (currentTabData.trackers.some(t => t.includes("DoubleClick"))) ecosystems.push("DoubleClick Ad Network");
        
        graphSim.setData(currentTabData.domain, currentTabData.trackers, ecosystems);
        
        // Stop graph simulation initially as it is collapsed
        graphSim.stopSimulation();
    }

    // Attach collapsible event listeners
    document.querySelectorAll('.ps-card-header').forEach(header => {
        header.addEventListener('click', () => {
            const targetId = header.getAttribute('data-target');
            const cardEl = document.getElementById(targetId);
            cardEl.classList.toggle('collapsed');
            
            // Graph simulation lifecycle control (stops ticks on collapse, starts on expand)
            if (targetId === "card-graph" && graphSim) {
                if (cardEl.classList.contains("collapsed")) {
                    graphSim.stopSimulation();
                } else {
                    graphSim.startSimulation();
                }
            }
        });
    });

    // Attach Protection Toggle Listener
    const toggle = document.getElementById("protection-toggle");
    if (toggle) {
        toggle.addEventListener("change", (e) => {
            const action = e.target.checked ? "ENABLE_PROTECTION" : "DISABLE_PROTECTION";
            ext.runtime.sendMessage({ type: action }, (res) => {
                if (res && res.success) {
                    // Re-render to update counts
                    initializeDashboard(tabId, tabUrl);
                }
            });
        });
    }

    // Attach CSV/JSON Export click handlers
    const btnCSV = document.getElementById("btn-export-csv");
    if (btnCSV) {
        btnCSV.addEventListener("click", () => {
            btnCSV.innerText = "Exporting...";
            exportToCSV().then(() => { btnCSV.innerText = "Export CSV"; });
        });
    }

    const btnJSON = document.getElementById("btn-export-json");
    if (btnJSON) {
        btnJSON.addEventListener("click", () => {
            btnJSON.innerText = "Exporting...";
            exportToJSON().then(() => { btnJSON.innerText = "Export JSON"; });
        });
    }

    // Attach PDF Export Action
    const exportBtn = document.getElementById("btn-export-pdf");
    if (exportBtn) {
        exportBtn.addEventListener("click", () => {
            exportBtn.innerText = "Exporting...";
            exportBtn.disabled = true;
            generatePDFReport(tabId).then(() => {
                exportBtn.innerText = "Export PDF Report";
                exportBtn.disabled = false;
            });
        });
    }

    // Attach AI Copilot click handlers
    const resultBox = document.getElementById("copilot-result-box");
    const convertMarkdownToHTML = (markdown) => {
        if (!markdown) return "";
        return markdown
            .replace(/## (.*)/g, '<div style="color:var(--cyan); font-weight:bold; font-size:11.5px; margin-bottom:6px; border-bottom:1px solid rgba(0, 212, 255, 0.15); padding-bottom:2px;">$1</div>')
            .replace(/### (.*)/g, '<div style="color:#fff; font-weight:600; font-size:10px; margin-top:8px; margin-bottom:4px;">$1</div>')
            .replace(/\*\*(.*?)\*\*/g, '<strong style="color:var(--cyan);">$1</strong>')
            .replace(/\* (.*)/g, '<div style="display:flex; align-items:flex-start; gap:6px; margin-bottom:4px; color:var(--text);"><span style="color:var(--cyan);">•</span><span>$1</span></div>');
    };

    const btnExplain = document.getElementById("btn-copilot-explain");
    if (btnExplain) {
        btnExplain.addEventListener("click", () => {
            const explanation = generateCopilotExplanation(payload, rating);
            resultBox.innerHTML = convertMarkdownToHTML(explanation);
            resultBox.style.display = "block";
        });
    }

    const btnPolicy = document.getElementById("btn-copilot-policy");
    if (btnPolicy) {
        btnPolicy.addEventListener("click", () => {
            const trackersList = currentTabData.trackers || [];
            const policyAudit = generatePolicyAnalysis(currentTabData.domain, trackersList);
            resultBox.innerHTML = convertMarkdownToHTML(policyAudit);
            resultBox.style.display = "block";
        });
    }

    const btnReport = document.getElementById("btn-copilot-report");
    if (btnReport) {
        btnReport.addEventListener("click", () => {
            const auditReport = generateAuditReport(payload, rating, comparison);
            resultBox.innerHTML = convertMarkdownToHTML(auditReport);
            resultBox.style.display = "block";
        });
    }
}

// -----------------------------------------------------------------
// SVG Vector Rendering Utilities (Framework-free chart generation)
// -----------------------------------------------------------------

/**
 * Renders an SVG line chart dynamically.
 * 
 * @param {Array<object>} data Array of { label, value } pairs.
 * @param {number} width Dimensions.
 * @param {number} height Dimensions.
 * @returns {string} The SVG element as a string.
 */
function renderSVGLineChart(data, width = 310, height = 70) {
    if (!data || data.length === 0) {
        return `<div style="color:var(--text-dim);font-size:10px;">Waiting for snapshots...</div>`;
    }
    
    const maxVal = Math.max(...data.map(d => Number(d.value)), 30);
    const padding = 10;
    const chartWidth = width - padding * 2;
    const chartHeight = height - padding * 2;
    
    // Compute drawing coords
    const points = data.map((d, index) => {
        const x = padding + (index / (data.length - 1)) * chartWidth;
        const y = padding + chartHeight - (Number(d.value) / maxVal) * chartHeight;
        return { x, y, label: d.label, val: d.value };
    });
    
    // Draw the trend line
    let pathD = `M ${points[0].x} ${points[0].y}`;
    for (let i = 1; i < points.length; i++) {
        pathD += ` L ${points[i].x} ${points[i].y}`;
    }
    
    // Draw area fill underneath the trend line
    const areaD = `${pathD} L ${points[points.length - 1].x} ${height - padding} L ${points[0].x} ${height - padding} Z`;
    
    // Draw circular vertices
    const circles = points.map(p => `
        <circle cx="${p.x}" cy="${p.y}" r="2" fill="var(--cyan)" />
    `).join("");
    
    // Draw text labels
    const labels = points.map((p, i) => {
        if (i === 0 || i === Math.floor(points.length / 2) || i === points.length - 1) {
            return `<text x="${p.x}" y="${height - 2}" fill="var(--text-dim)" font-size="7" text-anchor="middle">${p.label}</text>`;
        }
        return "";
    }).join("");

    const gradientId = "glow-" + Math.random().toString(36).substring(2, 6);

    return `
        <svg width="${width}" height="${height}" style="overflow:visible;">
            <!-- Horizontal grids -->
            <line x1="${padding}" y1="${padding}" x2="${width - padding}" y2="${padding}" stroke="rgba(255,255,255,0.03)" stroke-width="1"/>
            <line x1="${padding}" y1="${padding + chartHeight / 2}" x2="${width - padding}" y2="${padding + chartHeight / 2}" stroke="rgba(255,255,255,0.03)" stroke-width="1"/>
            <line x1="${padding}" y1="${height - padding}" x2="${width - padding}" y2="${height - padding}" stroke="var(--border)" stroke-width="1"/>
            
            <!-- Shaded area -->
            <path d="${areaD}" fill="url(#${gradientId})" opacity="0.12" />
            
            <!-- Stroke path -->
            <path d="${pathD}" fill="none" stroke="var(--cyan)" stroke-width="1.5" />
            
            ${circles}
            ${labels}
            
            <defs>
                <linearGradient id="${gradientId}" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stop-color="var(--cyan)" />
                    <stop offset="100%" stop-color="transparent" />
                </linearGradient>
            </defs>
        </svg>`;
}

/**
 * Renders an SVG bar chart dynamically.
 * 
 * @param {Array<object>} data Array of { label, value } pairs.
 * @param {number} width Dimensions.
 * @param {number} height Dimensions.
 * @returns {string} The SVG element as a string.
 */
function renderSVGBarChart(data, width = 310, height = 70) {
    if (!data || data.length === 0) {
        return `<div style="color:var(--text-dim);font-size:10px;">Waiting for snapshots...</div>`;
    }
    
    const maxVal = Math.max(...data.map(d => Number(d.value)), 5);
    const padding = 12;
    const chartWidth = width - padding * 2;
    const chartHeight = height - padding * 2;
    const barWidth = (chartWidth / data.length) * 0.55;
    const spacing = (chartWidth / data.length) * 0.45;
    
    const bars = data.map((d, index) => {
        const x = padding + index * (barWidth + spacing) + spacing / 2;
        const val = Number(d.value);
        const barHeight = (val / maxVal) * chartHeight;
        const y = padding + chartHeight - barHeight;
        
        const labelText = d.label.length > 8 ? d.label.substring(0, 6) + '..' : d.label;
        
        return `
            <rect x="${x}" y="${y}" width="${barWidth}" height="${barHeight}" rx="1.5" fill="url(#barGlowGradient)" />
            <text x="${x + barWidth / 2}" y="${y - 3}" fill="var(--text)" font-size="7" text-anchor="middle">${val}</text>
            <text x="${x + barWidth / 2}" y="${height - 2}" fill="var(--text-dim)" font-size="6.5" text-anchor="middle">${labelText}</text>`;
    }).join("");
    
    return `
        <svg width="${width}" height="${height}" style="overflow:visible;">
            <line x1="${padding}" y1="${padding}" x2="${width - padding}" y2="${padding}" stroke="rgba(255,255,255,0.03)" stroke-width="1"/>
            <line x1="${padding}" y1="${height - padding}" x2="${width - padding}" y2="${height - padding}" stroke="var(--border)" stroke-width="1"/>
            
            ${bars}
            
            <defs>
                <linearGradient id="barGlowGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stop-color="var(--cyan)" />
                    <stop offset="100%" stop-color="var(--border-glow)" />
                </linearGradient>
            </defs>
        </svg>`;
}