/**
 * Privacy Shield - Cookie Intelligence Engine
 * 
 * Analyzes first-party, third-party, secure, HttpOnly, SameSite=None, session,
 * and long-lived cookies. Generates a cookie risk score using the formula:
 * risk = thirdParty*5 + sameSiteNone*3 + longLived*2 + trackingCookies*5
 */

/**
 * Extracts the effective Top-Level Domain plus one label (eTLD+1) of a hostname.
 * Falls back to last two segments if not a common multi-part TLD (e.g. co.uk, net.in).
 * 
 * @param {string} hostname The hostname to parse.
 * @returns {string} The eTLD+1 domain.
 */
function getETLDPlusOne(hostname) {
    if (!hostname) return "";
    hostname = hostname.toLowerCase();
    
    // Remove leading dot if any
    if (hostname.startsWith(".")) {
        hostname = hostname.substring(1);
    }
    
    // Check for IP addresses (IPv4 or IPv6)
    if (/^[0-9.]+$/.test(hostname) || hostname.includes(":")) {
        return hostname;
    }
    
    const parts = hostname.split(".");
    if (parts.length <= 2) {
        return hostname;
    }
    
    // Common multi-part TLDs that are effectively registry suffixes
    const registrySecondLabels = new Set([
        "co", "com", "org", "net", "gov", "edu", "mil", "asn", "id", "ltd", "me", "plc", "ac"
    ]);
    const secondLast = parts[parts.length - 2];
    const last = parts[parts.length - 1];
    
    // If last label is a two-letter country code and second last is a common registry label
    if (last.length === 2 && registrySecondLabels.has(secondLast)) {
        if (parts.length >= 3) {
            return parts.slice(-3).join(".");
        }
    }
    
    return parts.slice(-2).join(".");
}

/**
 * Checks if a cookie domain corresponds to a known tracker from the detected list.
 * 
 * @param {string} cookieDomain The domain of the cookie.
 * @param {string[]} trackerList The list of tracker names detected.
 * @returns {boolean} True if matching a tracker.
 */
function isTrackerDomain(cookieDomain, trackerList) {
    if (!cookieDomain || !trackerList) return false;
    const cleanCookieDomain = cookieDomain.startsWith(".") ? cookieDomain.substring(1) : cookieDomain;
    const lowerCookie = cleanCookieDomain.toLowerCase();
    
    return trackerList.some(tracker => {
        const cleanTracker = tracker.toLowerCase();
        // Check if tracker name matches the cookie domain or vice versa
        return lowerCookie.includes(cleanTracker) || cleanTracker.includes(lowerCookie);
    });
}

/**
 * Enumerates and analyzes all cookies relevant to the active tab.
 * 
 * @param {number} tabId The current active tab ID.
 * @param {string} tabUrl The current active tab URL.
 * @param {Set<string>} requestedDomains All domains requested by the tab.
 * @param {string[]} detectedTrackers Trackers detected on the page.
 * @returns {Promise<object>} The aggregated cookie analytics data.
 */
async function inspectCookies(tabId, tabUrl, requestedDomains, detectedTrackers) {
    try {
        if (!tabUrl || tabUrl.startsWith("chrome://") || tabUrl.startsWith("edge://") || tabUrl.startsWith("about:")) {
            return {
                totalCookies: 0,
                firstPartyCookies: 0,
                thirdPartyCookies: 0,
                secureCookies: 0,
                httpOnlyCookies: 0,
                sameSiteNoneCookies: 0,
                longLivedCookies: 0,
                sessionCookies: 0,
                trackingCookies: 0,
                cookieRiskScore: 0
            };
        }

        const parsedUrl = new URL(tabUrl);
        const tabDomain = parsedUrl.hostname;
        const tabETLD1 = getETLDPlusOne(tabDomain);

        // Fetch all cookies from the extension compatibility store
        const allCookies = await new Promise((resolve) => {
            ext.cookies.getAll({}, (cookies) => resolve(cookies || []));
        });

        // Convert requested domains set to eTLD+1s for accurate comparison
        const requestedETLD1s = new Set();
        if (requestedDomains) {
            requestedDomains.forEach(domain => {
                requestedETLD1s.add(getETLDPlusOne(domain));
            });
        }

        // Filter cookies that are relevant to this tab.
        // A cookie is relevant if its domain matches the tab's domain or any requested domain,
        // or if its eTLD+1 matches the tab's eTLD+1 or any requested domain's eTLD+1.
        const tabCookies = allCookies.filter(cookie => {
            const cookieDomain = cookie.domain.startsWith(".") ? cookie.domain.substring(1) : cookie.domain;
            const cookieETLD1 = getETLDPlusOne(cookieDomain);
            
            // First-party check
            if (cookieETLD1 === tabETLD1 || tabDomain.endsWith(cookieDomain)) {
                return true;
            }
            
            // Third-party check (was the domain loaded in the tab's network lifecycle?)
            if (requestedDomains && (requestedDomains.has(cookieDomain) || requestedETLD1s.has(cookieETLD1))) {
                return true;
            }
            
            return false;
        });

        let totalCookies = tabCookies.length;
        let firstPartyCookies = 0;
        let thirdPartyCookies = 0;
        let secureCookies = 0;
        let httpOnlyCookies = 0;
        let sameSiteNoneCookies = 0;
        let longLivedCookies = 0;
        let sessionCookies = 0;
        let trackingCookies = 0;

        tabCookies.forEach(cookie => {
            const cookieDomain = cookie.domain.startsWith(".") ? cookie.domain.substring(1) : cookie.domain;
            const cookieETLD1 = getETLDPlusOne(cookieDomain);

            // 1. First-party vs Third-party (eTLD+1 comparison)
            if (cookieETLD1 === tabETLD1) {
                firstPartyCookies++;
            } else {
                thirdPartyCookies++;
            }

            // 2. Secure Check
            if (cookie.secure) {
                secureCookies++;
            }

            // 3. HttpOnly Check
            if (cookie.httpOnly) {
                httpOnlyCookies++;
            }

            // 4. SameSite=None Check (represented in Chrome as "no_restriction")
            if (cookie.sameSite === "no_restriction") {
                sameSiteNoneCookies++;
            }

            // 5. Session vs Persistent Check
            if (cookie.session || !cookie.expirationDate) {
                sessionCookies++;
            } else {
                // 6. Long-lived (> 180 days) Check
                const daysRemaining = (cookie.expirationDate * 1000 - Date.now()) / (1000 * 60 * 60 * 24);
                if (daysRemaining > 180) {
                    longLivedCookies++;
                }
            }

            // 7. Tracking Cookies Check (matching known tracker domains)
            if (isTrackerDomain(cookieDomain, detectedTrackers)) {
                trackingCookies++;
            }
        });

        // Formula: risk = thirdParty*5 + sameSiteNone*3 + longLived*2 + trackingCookies*5
        const cookieRiskScore = (thirdPartyCookies * 5) + 
                                (sameSiteNoneCookies * 3) + 
                                (longLivedCookies * 2) + 
                                (trackingCookies * 5);

        return {
            totalCookies,
            firstPartyCookies,
            thirdPartyCookies,
            secureCookies,
            httpOnlyCookies,
            sameSiteNoneCookies,
            longLivedCookies,
            sessionCookies,
            trackingCookies,
            cookieRiskScore
        };
    } catch (e) {
        console.error("Error inside cookieInspector:", e);
        return null;
    }
}
