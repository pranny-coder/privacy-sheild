/**
 * Privacy Shield - Historical Privacy Reports Engine
 * 
 * Records, stores, and aggregates page-visit snapshots for historical trends.
 * Snapshots include: timestamp, domain, riskScore, trackerCount, entropyScore, fingerprintConfidence.
 * Data is pruned after 30 days.
 */

/**
 * Commences a new page visit snapshot in the history list.
 * Prunes entries older than 30 days.
 * 
 * @param {string} domain The domain name of the visit.
 * @returns {Promise<string>} The unique ID of this visit.
 */
async function startNewVisit(domain) {
    if (!domain) return null;
    try {
        const data = await ext.storage.local.get("visitHistory");
        let history = data.visitHistory || [];
        
        const visitId = Math.random().toString(36).substring(2, 9);
        
        const newVisit = {
            id: visitId,
            timestamp: Date.now(),
            domain: domain,
            riskScore: 0,
            trackerCount: 0,
            entropyScore: 0,
            fingerprintConfidence: "LOW",
            ecosystemCount: 0,
            thirdPartyCookieCount: 0
        };
        
        history.push(newVisit);
        
        // Prune older than 30 days
        const thirtyDaysAgo = Date.now() - (30 * 24 * 60 * 60 * 1000);
        history = history.filter(v => v.timestamp >= thirtyDaysAgo);
        
        await ext.storage.local.set({ visitHistory: history });
        return visitId;
    } catch (e) {
        console.error("Error starting new visit in history:", e);
        return null;
    }
}

/**
 * Updates properties of an active visit snapshot.
 * 
 * @param {string} visitId Unique visit ID.
 * @param {object} updates Object containing values to merge (e.g. riskScore, trackerCount).
 * @returns {Promise<void>}
 */
async function updateActiveVisit(visitId, updates) {
    if (!visitId || !updates) return;
    try {
        const data = await ext.storage.local.get("visitHistory");
        let history = data.visitHistory || [];
        
        const index = history.findIndex(v => v.id === visitId);
        if (index !== -1) {
            history[index] = {
                ...history[index],
                ...updates
            };
            await ext.storage.local.set({ visitHistory: history });
        }
    } catch (e) {
        console.error("Error updating active visit in history:", e);
    }
}

/**
 * Aggregates visitHistory into analytics data for UI charts.
 * 
 * @param {Array<object>} history The visit history logs.
 * @returns {object} Aggregated stats for rendering charts.
 */
function getHistoricalStats(history) {
    const now = Date.now();
    const oneDayMs = 24 * 60 * 60 * 1000;
    
    // 1. Daily Risk Trend (last 7 days)
    const dailyRisk = {};
    for (let i = 6; i >= 0; i--) {
        const dateStr = new Date(now - i * oneDayMs).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
        dailyRisk[dateStr] = { totalRisk: 0, count: 0 };
    }
    
    // 2. Weekly Average Risk (last 4 weeks)
    const weeklyRisk = [
        { label: "Wk -3", totalRisk: 0, count: 0 },
        { label: "Wk -2", totalRisk: 0, count: 0 },
        { label: "Wk -1", totalRisk: 0, count: 0 },
        { label: "Curr Wk", totalRisk: 0, count: 0 }
    ];
    
    // 3. Most Tracked Domains (historical top 5)
    const domainTrackerCounts = {};
    
    // 4. Fingerprinting Trend (last 7 days)
    const dailyFingerprints = {};
    for (let i = 6; i >= 0; i--) {
        const dateStr = new Date(now - i * oneDayMs).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
        dailyFingerprints[dateStr] = { totalEntropy: 0, count: 0 };
    }
    
    history.forEach(v => {
        const visitDate = new Date(v.timestamp);
        const dateStr = visitDate.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
        
        // Aggregate daily risk
        if (dailyRisk[dateStr] !== undefined) {
            dailyRisk[dateStr].totalRisk += v.riskScore;
            dailyRisk[dateStr].count++;
        }
        
        // Aggregate daily fingerprints (entropy score)
        if (dailyFingerprints[dateStr] !== undefined) {
            dailyFingerprints[dateStr].totalEntropy += v.entropyScore;
            dailyFingerprints[dateStr].count++;
        }
        
        // Aggregate weekly risk
        const weeksAgo = Math.floor((now - v.timestamp) / (7 * oneDayMs));
        if (weeksAgo >= 0 && weeksAgo < 4) {
            const weekIndex = 3 - weeksAgo; // 3 is current week, 0 is 3 weeks ago
            weeklyRisk[weekIndex].totalRisk += v.riskScore;
            weeklyRisk[weekIndex].count++;
        }
        
        // Aggregate domains
        if (v.domain) {
            domainTrackerCounts[v.domain] = (domainTrackerCounts[v.domain] || 0) + v.trackerCount;
        }
    });
    
    // Finalize Daily Risk Data array
    const dailyRiskData = Object.entries(dailyRisk).map(([date, data]) => ({
        label: date,
        value: data.count > 0 ? Math.round(data.totalRisk / data.count) : 0
    }));
    
    // Finalize Daily Fingerprints Data array
    const dailyFingerprintData = Object.entries(dailyFingerprints).map(([date, data]) => ({
        label: date,
        value: data.count > 0 ? Math.round((data.totalEntropy / data.count) * 10) / 10 : 0
    }));
    
    // Finalize Weekly Risk Data array
    const weeklyRiskData = weeklyRisk.map(w => ({
        label: w.label,
        value: w.count > 0 ? Math.round(w.totalRisk / w.count) : 0
    }));
    
    // Finalize Most Tracked Domains ranked top 5
    const topTrackedDomains = Object.entries(domainTrackerCounts)
        .map(([domain, count]) => ({ label: domain, value: count }))
        .sort((a, b) => b.value - a.value)
        .slice(0, 5);
        
    return {
        dailyRiskData,
        weeklyRiskData,
        topTrackedDomains,
        dailyFingerprintData
    };
}
