/**
 * Privacy Shield - Tracker Heatmap Engine
 * 
 * Tracks history of intercepted trackers across all pages, 
 * aggregating them into ranking metrics and a domain-tracker matrix.
 */

/**
 * Records a tracker detection event in chrome.storage.local.
 * Prunes entries older than 30 days.
 * 
 * @param {string} domain The active page domain where tracker was found.
 * @param {string} tracker The name of the tracker.
 * @returns {Promise<void>}
 */
async function recordTrackerDetection(domain, tracker) {
    if (!domain || !tracker) return;
    try {
        const data = await ext.storage.local.get("trackerHistory");
        let history = data.trackerHistory || [];
        
        // Add new record
        history.push({
            domain: domain,
            tracker: tracker,
            timestamp: Date.now()
        });
        
        // Prune older than 30 days
        const thirtyDaysAgo = Date.now() - (30 * 24 * 60 * 60 * 1000);
        history = history.filter(item => item.timestamp >= thirtyDaysAgo);
        
        await ext.storage.local.set({ trackerHistory: history });
    } catch (e) {
        console.error("Error recording tracker detection:", e);
    }
}

/**
 * Aggregates tracker history data to compile:
 * 1. Top Trackers (tracker name -> count)
 * 2. Most Frequent Domains (domain name -> count)
 * 3. Heatmap Matrix ({ domain, tracker, count })
 * 
 * @param {Array<object>} history The tracker history logs.
 * @returns {object} Aggregated heatmap data.
 */
function getHeatmapData(history) {
    if (!history || history.length === 0) {
        return {
            topTrackers: [],
            topDomains: [],
            heatmapMatrix: []
        };
    }

    const trackerCounts = {};
    const domainCounts = {};
    const matrix = {}; // Key: "domain||tracker"

    history.forEach(item => {
        const { domain, tracker } = item;
        if (!domain || !tracker) return;

        trackerCounts[tracker] = (trackerCounts[tracker] || 0) + 1;
        domainCounts[domain] = (domainCounts[domain] || 0) + 1;

        const key = `${domain}||${tracker}`;
        matrix[key] = (matrix[key] || 0) + 1;
    });

    // 1. Top Trackers (ranked and sliced to top 5)
    const topTrackers = Object.entries(trackerCounts)
        .map(([tracker, count]) => ({ tracker, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 5);

    // 2. Most Frequent Domains (ranked and sliced to top 5)
    const topDomains = Object.entries(domainCounts)
        .map(([domain, count]) => ({ domain, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 5);

    // 3. Heatmap Matrix list of { domain, tracker, count }
    const heatmapMatrix = Object.entries(matrix)
        .map(([key, count]) => {
            const [domain, tracker] = key.split("||");
            return { domain, tracker, count };
        })
        .sort((a, b) => b.count - a.count)
        .slice(0, 20); // Show top 20 relations to keep UI fast and clean

    return {
        topTrackers,
        topDomains,
        heatmapMatrix
    };
}
