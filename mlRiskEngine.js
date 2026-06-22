/**
 * Privacy Shield - Machine Learning Risk Scoring Engine
 * 
 * Computes a local privacy risk probability (0-100) using a weighted logistic
 * regression style model. Evaluates network telemetry, fingerprinting activities,
 * cookie structure, and tracking ecosystem footprints.
 */

/**
 * Calculates local ML Privacy Risk Probability.
 * 
 * Formula:
 * z = beta_0 + sum(beta_i * x_i)
 * P = 1 / (1 + e^-z)
 * riskScore = round(P * 100)
 * 
 * @param {object} features Feature vectors for the current tab analysis.
 * @param {number} features.trackerCount Total number of unique trackers.
 * @param {number} features.analyticsCount Analytics tracker count.
 * @param {number} features.advertisingCount Advertising tracker count.
 * @param {number} features.socialTrackingCount Social tracking tracker count.
 * @param {number} features.entropyScore Fingerprinting API categories read count (0-8).
 * @param {number} features.fingerprintingSignals Raw count of fingerprinting events.
 * @param {number} features.thirdPartyCookieCount Count of third party cookies.
 * @param {number} features.ecosystemCount Count of large tracking ecosystems (0-4).
 * @returns {object} The score probability, risk label, and feature impact breakdown.
 */
function calculateMLRiskScore(features) {
    const {
        trackerCount = 0,
        analyticsCount = 0,
        advertisingCount = 0,
        socialTrackingCount = 0,
        entropyScore = 0,
        fingerprintingSignals = 0,
        thirdPartyCookieCount = 0,
        ecosystemCount = 0
    } = features;

    // Model Hyperparameters (Weights calibrated for browser security risk profile)
    const intercept = -2.2;            // Baseline log-odds
    const wTracker = 0.12;             // General tracker multiplier
    const wAnalytics = 0.15;           // Analytics footprint multiplier
    const wAdvertising = 0.28;         // Ads tracking multiplier
    const wSocial = 0.40;              // Social tracking multiplier (highly invasive)
    const wEntropy = 0.45;             // Fingerprinting diversity multiplier (active profiling)
    const wFpSignals = 0.04;           // Raw frequency of fingerprinting reads
    const wCookie = 0.15;              // Third-party cookie exposure
    const wEcosystem = 0.60;           // Multi-system ecosystem footprint (e.g. Google + Meta + Amazon)

    // Compute log-odds (z-score)
    const z = intercept +
              (trackerCount * wTracker) +
              (analyticsCount * wAnalytics) +
              (advertisingCount * wAdvertising) +
              (socialTrackingCount * wSocial) +
              (entropyScore * wEntropy) +
              (Math.min(fingerprintingSignals, 25) * wFpSignals) + // Capped to avoid extreme outliers
              (thirdPartyCookieCount * wCookie) +
              (ecosystemCount * wEcosystem);

    // Logistic Sigmoid Function: Maps any real value z to the range (0, 1)
    const probability = 1 / (1 + Math.exp(-z));
    
    // Scale to percentage (0 - 100)
    const score = Math.round(probability * 100);

    // Classification labels
    let label = "LOW";
    if (score > 30) label = "MEDIUM";
    if (score > 70) label = "HIGH";

    // Calculate individual feature contributions (estimated log-odds impact converted to percentage)
    const totalImpact = Math.abs(intercept) + 
                        (trackerCount * wTracker) + 
                        (analyticsCount * wAnalytics) + 
                        (advertisingCount * wAdvertising) + 
                        (socialTrackingCount * wSocial) + 
                        (entropyScore * wEntropy) + 
                        (Math.min(fingerprintingSignals, 25) * wFpSignals) + 
                        (thirdPartyCookieCount * wCookie) + 
                        (ecosystemCount * wEcosystem);
    
    const getContribution = (val, weight) => {
        if (totalImpact === 0 || val === 0) return 0;
        return Math.round(((val * weight) / totalImpact) * 100);
    };

    const breakdown = {
        networkTrackers: getContribution(trackerCount, wTracker) + getContribution(analyticsCount, wAnalytics) + getContribution(advertisingCount, wAdvertising) + getContribution(socialTrackingCount, wSocial),
        fingerprinting: getContribution(entropyScore, wEntropy) + getContribution(Math.min(fingerprintingSignals, 25), wFpSignals),
        cookies: getContribution(thirdPartyCookieCount, wCookie),
        ecosystems: getContribution(ecosystemCount, wEcosystem)
    };

    return {
        probability: score,
        label: label,
        breakdown: breakdown
    };
}
