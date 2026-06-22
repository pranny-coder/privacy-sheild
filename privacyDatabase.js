/**
 * Privacy Shield - Website Privacy Rating Database
 * 
 * Aggregates visit telemetry locally (visits, risk, trackers, cookies, fingerprinting)
 * and classifies sites using a letter-grade scorecard (A+ to F).
 */

/**
 * Calculates a letter grade based on a composite privacy risk score.
 * 
 * @param {number} averageRisk The running average ML risk score (0-100).
 * @returns {string} The assigned letter grade (A+ to F).
 */
function getPrivacyLetterGrade(averageRisk) {
    if (averageRisk <= 10) return "A+";
    if (averageRisk <= 20) return "A";
    if (averageRisk <= 40) return "B";
    if (averageRisk <= 60) return "C";
    if (averageRisk <= 80) return "D";
    return "F";
}

/**
 * Logs or updates a website profile record in the local database.
 * 
 * @param {string} domain The domain being visited.
 * @param {number} riskScore ML risk score for this visit.
 * @param {number} trackerCount Count of trackers encountered.
 * @param {number} cookieRisk Cookie risk index score.
 * @param {number} fingerprintingScore Entropy diversity score (0-8).
 * @returns {Promise<object>} The updated/created site record.
 */
async function recordSiteVisit(domain, riskScore, trackerCount, cookieRisk, fingerprintingScore) {
    if (!domain) return null;
    try {
        const storage = await extCompat.getStorage("sitePrivacyDb");
        const db = storage.sitePrivacyDb || {};

        let record = db[domain];
        
        if (record) {
            // Update running average values
            const oldVisits = record.visits;
            const newVisits = oldVisits + 1;
            
            record.visits = newVisits;
            record.averageRisk = Math.round(((record.averageRisk * oldVisits) + riskScore) / newVisits);
            record.trackerCount = Math.round(((record.trackerCount * oldVisits) + trackerCount) / newVisits);
            record.cookieRisk = Math.round(((record.cookieRisk * oldVisits) + cookieRisk) / newVisits);
            record.fingerprintingScore = Math.round(((record.fingerprintingScore * oldVisits) + fingerprintingScore) / newVisits);
        } else {
            // Initialize new domain profile
            record = {
                domain: domain,
                averageRisk: riskScore,
                visits: 1,
                trackerCount: trackerCount,
                cookieRisk: cookieRisk,
                fingerprintingScore: fingerprintingScore
            };
        }

        db[domain] = record;
        await extCompat.setStorage({ sitePrivacyDb: db });
        return record;
    } catch (e) {
        console.error("Error logging visit in privacyDatabase:", e);
        return null;
    }
}

/**
 * Retrieves a site profile record from local storage.
 * 
 * @param {string} domain Target domain hostname.
 * @returns {Promise<object|null>} The site profile record, or null.
 */
async function getSiteRecord(domain) {
    if (!domain) return null;
    try {
        const storage = await extCompat.getStorage("sitePrivacyDb");
        const db = storage.sitePrivacyDb || {};
        return db[domain] || null;
    } catch (e) {
        console.error("Error loading site record:", e);
        return null;
    }
}

// Bind to window for popup use
if (typeof window !== "undefined") {
    window.getPrivacyLetterGrade = getPrivacyLetterGrade;
    window.recordSiteVisit = recordSiteVisit;
    window.getSiteRecord = getSiteRecord;
}
