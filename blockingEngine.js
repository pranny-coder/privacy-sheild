/**
 * Privacy Shield - Tracker Blocking Engine
 * 
 * Manages Manifest V3 compliant network blocking using chrome.declarativeNetRequest.
 * Intercepts and blocks requests to Google Analytics, DoubleClick, Facebook Pixel,
 * Google Tag Manager, and Amazon Adsystem when protection is enabled.
 */

// Define declarative blocking rules matching requirements
const BLOCK_RULES = [
    {
        id: 1,
        priority: 1,
        action: { type: "block" },
        condition: { 
            urlFilter: "google-analytics.com", 
            resourceTypes: ["script", "xmlhttprequest", "image", "sub_frame", "other"] 
        }
    },
    {
        id: 2,
        priority: 1,
        action: { type: "block" },
        condition: { 
            urlFilter: "doubleclick.net", 
            resourceTypes: ["script", "xmlhttprequest", "image", "sub_frame", "other"] 
        }
    },
    {
        id: 3,
        priority: 1,
        action: { type: "block" },
        condition: { 
            urlFilter: "connect.facebook.net", 
            resourceTypes: ["script", "xmlhttprequest", "image", "sub_frame", "other"] 
        }
    },
    {
        id: 4,
        priority: 1,
        action: { type: "block" },
        condition: { 
            urlFilter: "googletagmanager.com", 
            resourceTypes: ["script", "xmlhttprequest", "image", "sub_frame", "other"] 
        }
    },
    {
        id: 5,
        priority: 1,
        action: { type: "block" },
        condition: { 
            urlFilter: "amazon-adsystem.com", 
            resourceTypes: ["script", "xmlhttprequest", "image", "sub_frame", "other"] 
        }
    }
];

/**
 * Activates blocking rules in declarativeNetRequest.
 * 
 * @returns {Promise<void>}
 */
async function enableProtection() {
    try {
        const ruleIds = BLOCK_RULES.map(r => r.id);
        
        // Remove existing dynamic rules with same IDs to avoid conflict, then add new ones
        await ext.declarativeNetRequest.updateDynamicRules({
            removeRuleIds: ruleIds,
            addRules: BLOCK_RULES
        });
        
        await ext.storage.local.set({ protectionEnabled: true });
        console.log("Privacy Shield Protection enabled successfully.");
    } catch (e) {
        console.error("Error enabling tracker protection:", e);
    }
}

/**
 * Deactivates blocking rules in declarativeNetRequest.
 * 
 * @returns {Promise<void>}
 */
async function disableProtection() {
    try {
        const ruleIds = BLOCK_RULES.map(r => r.id);
        
        // Remove active dynamic rules matching our IDs
        await ext.declarativeNetRequest.updateDynamicRules({
            removeRuleIds: ruleIds
        });
        
        await ext.storage.local.set({ protectionEnabled: false });
        console.log("Privacy Shield Protection disabled successfully.");
    } catch (e) {
        console.error("Error disabling tracker protection:", e);
    }
}

// -----------------------------------------------------------------
// Blocked Requests Counter Logic
// -----------------------------------------------------------------

/**
 * Increments the blocked requests counter for global metrics and tab-specific metrics.
 * 
 * @param {number} tabId The tab ID where block occurred.
 */
function incrementBlockedCount(tabId) {
    ext.storage.local.get(["blockedCount", "tabBlockedCounts"], (data) => {
        const count = (data.blockedCount || 0) + 1;
        const tabCounts = data.tabBlockedCounts || {};
        
        if (tabId && tabId >= 0) {
            tabCounts[tabId] = (tabCounts[tabId] || 0) + 1;
        }
        
        ext.storage.local.set({ 
            blockedCount: count,
            tabBlockedCounts: tabCounts
        });
    });
}

// Listen to declarativeNetRequest rule matches (requires declarativeNetRequestFeedback permission)
if (ext.declarativeNetRequest && ext.declarativeNetRequest.onRuleMatched) {
    ext.declarativeNetRequest.onRuleMatched.addListener((info) => {
        if (info && info.rule && BLOCK_RULES.some(r => r.id === info.rule.ruleId)) {
            incrementBlockedCount(info.tabId);
        }
    });
}

// Fallback listener for webRequest to detect ERR_BLOCKED_BY_CLIENT
if (ext.webRequest && ext.webRequest.onErrorOccurred) {
    ext.webRequest.onErrorOccurred.addListener(
        (details) => {
            if (details.error === "net::ERR_BLOCKED_BY_CLIENT") {
                const url = details.url.toLowerCase();
                const isBlockedTracker = BLOCK_RULES.some(rule => 
                    url.includes(rule.condition.urlFilter)
                );
                
                if (isBlockedTracker) {
                    incrementBlockedCount(details.tabId);
                }
            }
        },
        { urls: ["<all_urls>"] }
    );
}
