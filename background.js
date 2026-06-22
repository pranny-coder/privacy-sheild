/**
 * Privacy Shield - Background Service Worker
 * 
 * Manages the extension network listener, handles sub-resource intercepts,
 * imports domain logic engines, and services requests for data from the popup dashboard.
 * Normalizes browser namespaces using browserCompat.js.
 */

// Import modular intelligence engines
if (typeof importScripts !== "undefined") {
    importScripts(
        "browserCompat.js",
        "cookieInspector.js",
        "trackerHeatmap.js",
        "privacyHistory.js",
        "blockingEngine.js",
        "mlRiskEngine.js",
        "privacyDatabase.js",
        "comparisonEngine.js"
    );
}

// Rules for categorizing tracker domains
const categoryRules = {
    Analytics: [
        "google-analytics",
        "analytics",
        "gtag"
    ],

    Advertising: [
        "ads",
        "doubleclick",
        "adservice",
        "amazon-adsystem",
        "googletagmanager"
    ],

    SocialTracking: [
        "facebook",
        "instagram",
        "login_sync",
        "sync"
    ],

    VideoTelemetry: [
        "youtube",
        "ptracking"
    ]
};

// In-memory tab telemetry registry
let tabData = {};

// Clean up tab data when tab is closed to prevent memory leaks
ext.tabs.onRemoved.addListener((tabId) => {
    delete tabData[tabId];
    
    // Also clean up fingerprinting storage for this tab to avoid bloating storage
    ext.storage.local.get("fingerprintSignals", (res) => {
        const fpSignalsMap = res.fingerprintSignals || {};
        if (fpSignalsMap[tabId]) {
            delete fpSignalsMap[tabId];
            ext.storage.local.set({ fingerprintSignals: fpSignalsMap });
        }
    });
});

// Main network request listener
ext.webRequest.onBeforeRequest.addListener(
    function(details) {
        const url = details.url;
        const tabId = details.tabId;

        // Skip background or system-level requests
        if (tabId < 0) return;

        // 1. Initialize or reset tab telemetry on main frame navigation
        if (details.type === "main_frame") {
            try {
                const parsedUrl = new URL(url);
                const currentDomain = parsedUrl.hostname;

                tabData[tabId] = {
                    domain: currentDomain,
                    trackers: [],
                    categories: {
                        Analytics: new Set(),
                        Advertising: new Set(),
                        SocialTracking: new Set(),
                        VideoTelemetry: new Set()
                    },
                    requestedDomains: new Set([currentDomain]),
                    activeVisitId: null
                };

                // Asynchronously register new visit snapshot in historical logs
                startNewVisit(currentDomain).then(visitId => {
                    if (tabData[tabId] && tabData[tabId].domain === currentDomain) {
                        tabData[tabId].activeVisitId = visitId;
                    }
                });

            } catch (e) {
                console.error("Error setting up main frame navigation:", e);
            }
            return;
        }

        // Initialize telemetry block if not already present (failsafe for sub-resources loaded before main_frame events)
        if (!tabData[tabId]) {
            tabData[tabId] = {
                domain: "",
                trackers: [],
                categories: {
                    Analytics: new Set(),
                    Advertising: new Set(),
                    SocialTracking: new Set(),
                    VideoTelemetry: new Set()
                },
                requestedDomains: new Set(),
                activeVisitId: null
            };
        }

        // 2. Track all sub-resource domains queried by the page (for cookie inspection)
        try {
            const parsedUrl = new URL(url);
            tabData[tabId].requestedDomains.add(parsedUrl.hostname);
            if (!tabData[tabId].domain) {
                tabData[tabId].domain = parsedUrl.hostname;
            }
        } catch (e) {}

        // 3. Categorize request against tracker signatures
        let trackerDetected = false;
        let detectedTrackerName = "";

        for (const category in categoryRules) {
            categoryRules[category].forEach(keyword => {
                if (url.includes(keyword)) {
                    try {
                        let trackerName = keyword;

                        if (url.includes("facebook")) {
                            trackerName = "Facebook Tracker";
                        } else if (url.includes("instagram")) {
                            trackerName = "Instagram Tracker";
                        } else if (url.includes("doubleclick")) {
                            trackerName = "DoubleClick Ads";
                        } else if (url.includes("google-analytics")) {
                            trackerName = "Google Analytics";
                        } else if (url.includes("googletagmanager")) {
                            trackerName = "Google Tag Manager";
                        } else if (url.includes("amazon-adsystem")) {
                            trackerName = "Amazon Adsystem";
                        } else if (url.includes("youtube")) {
                            trackerName = "YouTube Telemetry";
                        }

                        tabData[tabId].trackers.push(trackerName);
                        tabData[tabId].categories[category].add(trackerName);
                        trackerDetected = true;
                        detectedTrackerName = trackerName;
                    } catch (e) {}
                }
            });
        }

        if (trackerDetected) {
            // Deduplicate trackers
            tabData[tabId].trackers = [...new Set(tabData[tabId].trackers)];

            // Record in historical tracker heatmap logs
            recordTrackerDetection(tabData[tabId].domain, detectedTrackerName);

            // Update active visit tracker count in persistent history
            if (tabData[tabId].activeVisitId) {
                updateActiveVisit(tabData[tabId].activeVisitId, {
                    trackerCount: tabData[tabId].trackers.length
                });
            }
        }

        // 4. Save serializeable network telemetry in local storage
        const serializableData = {};
        for (const id in tabData) {
            serializableData[id] = {
                domain: tabData[id].domain,
                trackers: tabData[id].trackers,
                categories: {
                    Analytics: [...tabData[id].categories.Analytics],
                    Advertising: [...tabData[id].categories.Advertising],
                    SocialTracking: [...tabData[id].categories.SocialTracking],
                    VideoTelemetry: [...tabData[id].categories.VideoTelemetry]
                }
            };
        }

        ext.storage.local.set({
            tabTelemetry: serializableData
        });
    },
    { urls: ["<all_urls>"] }
);

// -----------------------------------------------------------------
// Passive Tab Update Listener: Automated background rating DB logger
// -----------------------------------------------------------------
ext.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
    if (changeInfo.status === "complete" && tab.url && !tab.url.startsWith("chrome://") && !tab.url.startsWith("about:")) {
        const currentTabData = tabData[tabId];
        if (!currentTabData || !currentTabData.domain) return;
        
        const url = tab.url;
        const trackers = currentTabData.trackers || [];
        
        // Grab fingerprinting signals from storage
        ext.storage.local.get("fingerprintSignals", (res) => {
            const fpMap = res.fingerprintSignals || {};
            const fp = fpMap[tabId] || {};
            
            // Calculate entropy diversity
            let entropySources = [];
            if ((fp.canvas || 0) > 0) entropySources.push("Canvas");
            if ((fp.canvasEntropyReads || 0) > 0) entropySources.push("Canvas Entropy");
            if ((fp.audio || 0) > 0) entropySources.push("Audio");
            if ((fp.webgl || 0) > 0) entropySources.push("WebGL");
            if ((fp.gpuInfoAccess || 0) > 0) entropySources.push("GPU Info");
            if ((fp.navigatorAccess || 0) > 0) entropySources.push("Navigator");
            if ((fp.hardwareConcurrencyAccess || 0) > 0) entropySources.push("Hardware");
            if ((fp.deviceMemoryAccess || 0) > 0) entropySources.push("Memory");
            if ((fp.screenAccess || 0) > 0) entropySources.push("Screen");
            if ((fp.timezoneAccess || 0) > 0) entropySources.push("Timezone");
            const entropyDiversity = entropySources.length;
            const totalFpSignals = Object.values(fp).reduce((sum, v) => sum + (typeof v === 'number' ? v : 0), 0);
            
            // Run cookie inspector
            inspectCookies(tabId, url, currentTabData.requestedDomains, trackers).then(cookieResults => {
                let ecosystems = [];
                if (trackers.some(t => t.includes("Google") || t.includes("YouTube"))) ecosystems.push("Google Ecosystem");
                if (trackers.some(t => t.includes("Facebook") || t.includes("Instagram"))) ecosystems.push("Meta Ecosystem");
                if (trackers.some(t => t.includes("Amazon"))) ecosystems.push("Amazon Advertising");
                if (trackers.some(t => t.includes("DoubleClick"))) ecosystems.push("DoubleClick Ad Network");
                
                const features = {
                    trackerCount: trackers.length,
                    analyticsCount: (currentTabData.categories.Analytics || []).length || 0,
                    advertisingCount: (currentTabData.categories.Advertising || []).length || 0,
                    socialTrackingCount: (currentTabData.categories.SocialTracking || []).length || 0,
                    entropyScore: entropyDiversity,
                    fingerprintingSignals: totalFpSignals,
                    thirdPartyCookieCount: cookieResults ? cookieResults.thirdPartyCookies : 0,
                    ecosystemCount: ecosystems.length
                };
                
                const mlResult = calculateMLRiskScore(features);
                
                // Save ML result
                ext.storage.local.get("mlTelemetry", (r) => {
                    const mlTelemetry = r.mlTelemetry || {};
                    mlTelemetry[tabId] = mlResult;
                    ext.storage.local.set({ mlTelemetry });
                });
                
                // Record in site ratings database
                recordSiteVisit(
                    currentTabData.domain,
                    mlResult.probability,
                    trackers.length,
                    cookieResults ? cookieResults.cookieRiskScore : 0,
                    entropyDiversity
                );
                
                // Update final visit history snapshot
                if (currentTabData.activeVisitId) {
                    let fingerprintRisk = "LOW";
                    if (entropyDiversity >= 3) fingerprintRisk = "MEDIUM";
                    if (entropyDiversity >= 5) fingerprintRisk = "HIGH";
                    
                    updateActiveVisit(currentTabData.activeVisitId, {
                        riskScore: mlResult.probability,
                        trackerCount: trackers.length,
                        entropyScore: entropyDiversity,
                        fingerprintConfidence: fingerprintRisk,
                        ecosystemCount: ecosystems.length,
                        thirdPartyCookieCount: cookieResults ? cookieResults.thirdPartyCookies : 0
                    });
                }
            });
        });
    }
});

// -----------------------------------------------------------------
// Message Listener: Intersects popup requests for real-time dashboards
// -----------------------------------------------------------------
ext.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.type === "REPORT_FINGERPRINT_SIGNALS") {
        const tabId = sender.tab ? sender.tab.id : null;
        if (tabId) {
            ext.storage.local.get("fingerprintSignals", (res) => {
                const fpSignalsMap = res.fingerprintSignals || {};
                fpSignalsMap[tabId] = message.signals;
                ext.storage.local.set({ fingerprintSignals: fpSignalsMap });
            });
        }
        return false; // Synchronous
    }

    // Standard Enable/Disable Protection handlers
    if (message.type === "ENABLE_PROTECTION") {
        enableProtection().then(() => sendResponse({ success: true }));
        return true;
    }
    if (message.type === "DISABLE_PROTECTION") {
        disableProtection().then(() => sendResponse({ success: true }));
        return true;
    }

    if (message.type === "GET_DASHBOARD_DATA") {
        const { tabId, url } = message;
        
        // Grab current data or fall back to empty structure
        const currentTabData = tabData[tabId] || {
            domain: "",
            trackers: [],
            categories: { Analytics: new Set(), Advertising: new Set(), SocialTracking: new Set(), VideoTelemetry: new Set() },
            requestedDomains: new Set()
        };

        // Standardize structure for response
        const formattedTab = {
            domain: currentTabData.domain || (url ? new URL(url).hostname : ""),
            trackers: currentTabData.trackers || [],
            categories: {
                Analytics: [...(currentTabData.categories.Analytics || [])],
                Advertising: [...(currentTabData.categories.Advertising || [])],
                SocialTracking: [...(currentTabData.categories.SocialTracking || [])],
                VideoTelemetry: [...(currentTabData.categories.VideoTelemetry || [])]
            }
        };

        // Retrieve background variables asynchronously
        Promise.all([
            ext.storage.local.get(["fingerprintSignals", "trackerHistory", "visitHistory", "protectionEnabled", "tabBlockedCounts", "blockedCount"]),
            inspectCookies(tabId, url, currentTabData.requestedDomains, formattedTab.trackers)
        ]).then(([storage, cookieResults]) => {
            const fpMap = storage.fingerprintSignals || {};
            const fp = fpMap[tabId] || {};
            const protectionEnabled = storage.protectionEnabled || false;
            const blockedCounts = storage.tabBlockedCounts || {};
            const totalBlocked = storage.blockedCount || 0;
            const tabBlocked = blockedCounts[tabId] || 0;

            // Save cookie intelligence calculations to storage
            ext.storage.local.set({ cookieTelemetry: cookieResults });

            // 1. Calculate entropy diversity
            let entropySources = [];
            if ((fp.canvas || 0) > 0) entropySources.push("Canvas");
            if ((fp.canvasEntropyReads || 0) > 0) entropySources.push("Canvas Entropy");
            if ((fp.audio || 0) > 0) entropySources.push("Audio");
            if ((fp.webgl || 0) > 0) entropySources.push("WebGL");
            if ((fp.gpuInfoAccess || 0) > 0) entropySources.push("GPU Info");
            if ((fp.navigatorAccess || 0) > 0) entropySources.push("Navigator");
            if ((fp.hardwareConcurrencyAccess || 0) > 0) entropySources.push("Hardware");
            if ((fp.deviceMemoryAccess || 0) > 0) entropySources.push("Memory");
            if ((fp.screenAccess || 0) > 0) entropySources.push("Screen");
            if ((fp.timezoneAccess || 0) > 0) entropySources.push("Timezone");
            
            const entropyDiversity = entropySources.length;
            const totalFpSignals = Object.values(fp).reduce((sum, v) => sum + (typeof v === 'number' ? v : 0), 0);

            let fingerprintConfidence = "LOW";
            if (entropyDiversity >= 3) fingerprintConfidence = "MEDIUM";
            if (entropyDiversity >= 5) fingerprintConfidence = "HIGH";

            // 2. Identify loaded Ecosystems
            let ecosystems = [];
            const trackers = formattedTab.trackers;
            if (trackers.some(t => t.includes("Google") || t.includes("YouTube"))) ecosystems.push("Google Ecosystem");
            if (trackers.some(t => t.includes("Facebook") || t.includes("Instagram"))) ecosystems.push("Meta Ecosystem");
            if (trackers.some(t => t.includes("Amazon"))) ecosystems.push("Amazon Advertising");
            if (trackers.some(t => t.includes("DoubleClick"))) ecosystems.push("DoubleClick Ad Network");

            // 3. Run Local Logistic Regression ML Scoring
            const features = {
                trackerCount: trackers.length,
                analyticsCount: formattedTab.categories.Analytics.length,
                advertisingCount: formattedTab.categories.Advertising.length,
                socialTrackingCount: formattedTab.categories.SocialTracking.length,
                entropyScore: entropyDiversity,
                fingerprintingSignals: totalFpSignals,
                thirdPartyCookieCount: cookieResults ? cookieResults.thirdPartyCookies : 0,
                ecosystemCount: ecosystems.length
            };

            const mlRiskResult = calculateMLRiskScore(features);

            // Save ML results under local key
            ext.storage.local.get("mlTelemetry", (res) => {
                const mlTelemetry = res.mlTelemetry || {};
                mlTelemetry[tabId] = mlRiskResult;
                ext.storage.local.set({ mlTelemetry });
            });

            // 4. Update persistent history logs
            if (currentTabData.activeVisitId) {
                updateActiveVisit(currentTabData.activeVisitId, {
                    riskScore: mlRiskResult.probability,
                    trackerCount: trackers.length,
                    entropyScore: entropyDiversity,
                    fingerprintConfidence: fingerprintConfidence,
                    ecosystemCount: ecosystems.length,
                    thirdPartyCookieCount: cookieResults ? cookieResults.thirdPartyCookies : 0
                });
            }

            // 5. Log visit inside ratings database
            recordSiteVisit(
                formattedTab.domain,
                mlRiskResult.probability,
                trackers.length,
                cookieResults ? cookieResults.cookieRiskScore : 0,
                entropyDiversity
            ).then(siteRecord => {
                // 6. Compute site comparative averages and rankings
                getComparisonData(siteRecord).then(comparisonStats => {
                    const heatmapData = getHeatmapData(storage.trackerHistory || []);
                    const historyStats = getHistoricalStats(storage.visitHistory || []);

                    // 7. Return payload to popup
                    sendResponse({
                        success: true,
                        currentTabData: formattedTab,
                        cookieData: cookieResults,
                        fpData: {
                            rawSignals: fp,
                            entropySources: entropySources,
                            entropyDiversity: entropyDiversity,
                            fingerprintConfidence: fingerprintConfidence
                        },
                        mlRisk: mlRiskResult,
                        protection: {
                            enabled: protectionEnabled,
                            tabBlockedCount: tabBlocked,
                            totalBlockedCount: totalBlocked
                        },
                        heatmap: heatmapData,
                        history: historyStats,
                        siteRating: siteRecord,
                        comparison: comparisonStats
                    });
                });
            });

        }).catch(err => {
            console.error("Dashboard calculation error:", err);
            sendResponse({ success: false, error: err.toString() });
        });

        return true; // Keep message channel open for async sendResponse
    }
});