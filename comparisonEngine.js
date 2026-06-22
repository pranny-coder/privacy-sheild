/**
 * Privacy Shield - Privacy Score Comparison & Benchmarking Engine
 * 
 * Computes comparative benchmarks for the active website against all 
 * previously visited domains, and compiles rankings of best/worst privacy sites.
 */

/**
 * Calculates comparative privacy data for the active domain.
 * 
 * @param {object} currentRecord The local site record of the active tab.
 * @returns {Promise<object>} Compiled comparative indicators and rankings.
 */
async function getComparisonData(currentRecord) {
    try {
        const storage = await extCompat.getStorage(["sitePrivacyDb", "visitHistory"]);
        const db = storage.sitePrivacyDb || {};
        const history = storage.visitHistory || [];
        const records = Object.values(db);

        // Fallbacks if database is empty or single-visit
        if (records.length === 0) {
            return {
                averages: { risk: 0, trackers: 0, cookieRisk: 0, fp: 0 },
                deltas: { risk: 0, trackers: 0, cookieRisk: 0, fp: 0 },
                rankings: { best: [], worst: [] },
                exposure: { score: 0, label: "LOW", breakdown: { eco: 0, cookies: 0, fp: 0 } }
            };
        }

        // 1. Calculate Global averages
        let totalRisk = 0;
        let totalTrackers = 0;
        let totalCookieRisk = 0;
        let totalFp = 0;
        let count = records.length;

        records.forEach(r => {
            totalRisk += r.averageRisk || 0;
            totalTrackers += r.trackerCount || 0;
            totalCookieRisk += r.cookieRisk || 0;
            totalFp += r.fingerprintingScore || 0;
        });

        const averages = {
            risk: Math.round(totalRisk / count),
            trackers: Math.round((totalTrackers / count) * 10) / 10,
            cookieRisk: Math.round(totalCookieRisk / count),
            fp: Math.round((totalFp / count) * 10) / 10
        };

        // 2. Calculate deltas for current tab site record
        const deltas = { risk: 0, trackers: 0, cookieRisk: 0, fp: 0 };
        if (currentRecord) {
            deltas.risk = currentRecord.averageRisk - averages.risk;
            deltas.trackers = Math.round((currentRecord.trackerCount - averages.trackers) * 10) / 10;
            deltas.cookieRisk = currentRecord.cookieRisk - averages.cookieRisk;
            deltas.fp = Math.round((currentRecord.fingerprintingScore - averages.fp) * 10) / 10;
        }

        // 3. Compile best and worst site rankings (excluding localhost or chrome://)
        const sortedSites = records
            .filter(r => r.domain && !r.domain.includes("localhost") && !r.domain.includes("127.0.0.1"))
            .sort((a, b) => a.averageRisk - b.averageRisk);

        const bestSites = sortedSites.slice(0, 3).map(r => ({ domain: r.domain, risk: r.averageRisk }));
        const worstSites = [...sortedSites].reverse().slice(0, 3).map(r => ({ domain: r.domain, risk: r.averageRisk }));

        // 4. Calculate Cross-Site Tracking Exposure Score (last 30 days)
        let visitsWithEcosystems = 0;
        let visitsWithCookies = 0;
        let visitsWithFingerprinting = 0;
        const totalVisits = history.length;

        history.forEach(v => {
            const ecoCount = v.ecosystemCount || 0;
            const cookiesCount = v.thirdPartyCookieCount || 0;
            const hasFp = v.fingerprintConfidence && v.fingerprintConfidence !== "LOW";

            if (ecoCount > 0) visitsWithEcosystems++;
            if (cookiesCount > 0) visitsWithCookies++;
            if (hasFp) visitsWithFingerprinting++;
        });

        const rEco = totalVisits > 0 ? (visitsWithEcosystems / totalVisits) : 0;
        const rCookies = totalVisits > 0 ? (visitsWithCookies / totalVisits) : 0;
        const rFp = totalVisits > 0 ? (visitsWithFingerprinting / totalVisits) : 0;

        // Formula: score = (rEco * 40) + (rCookies * 30) + (rFp * 30)
        const exposureScore = Math.round((rEco * 40) + (rCookies * 30) + (rFp * 30));

        let exposureLabel = "LOW";
        if (exposureScore > 35) exposureLabel = "MEDIUM";
        if (exposureScore > 70) exposureLabel = "HIGH";

        const exposureStats = {
            score: exposureScore,
            label: exposureLabel,
            breakdown: {
                eco: Math.round(rEco * 100),
                cookies: Math.round(rCookies * 100),
                fp: Math.round(rFp * 100)
            }
        };

        return {
            averages,
            deltas,
            rankings: {
                best: bestSites,
                worst: worstSites
            },
            exposure: exposureStats
        };
    } catch (e) {
        console.error("Comparison Engine execution error:", e);
        return null;
    }
}

// Bind to window for popup use
if (typeof window !== "undefined") {
    window.getComparisonData = getComparisonData;
}
