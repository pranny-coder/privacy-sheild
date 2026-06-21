chrome.tabs.query(
    {
        active: true,
        currentWindow: true
    },
    (tabs) => {
        const currentTabId = tabs[0].id;
        chrome.storage.local.get(
            [
                "tabTelemetry",
                "fingerprintSignals"
            ],
            (data) => {
                const telemetry     = data.tabTelemetry || {};
                const currentTabData = telemetry[currentTabId];
                const fp            = data.fingerprintSignals || {};

                const infoEl = document.getElementById("info");

                // ----------------------------------------------------------------
                // No telemetry
                // ----------------------------------------------------------------
                if (!currentTabData) {
                    infoEl.innerHTML = `
                        <div class="ps-body">
                            <div class="ps-loading">No telemetry data found for this tab.</div>
                        </div>`;
                    return;
                }

                const categories = currentTabData.categories;

                // ─── Network Risk Score ─────────────────────────────────────────
                let networkScore = 0;
                networkScore += categories.Analytics.length     * 2;
                networkScore += categories.Advertising.length   * 3;
                networkScore += categories.SocialTracking.length * 3;
                networkScore += categories.VideoTelemetry.length * 2;

                // ─── Entropy Diversity ──────────────────────────────────────────
                let entropySources = [];
                if ((fp.canvasEntropyReads     || 0) > 0) entropySources.push("Canvas");
                if ((fp.gpuInfoAccess           || 0) > 0) entropySources.push("GPU");
                if ((fp.audio                   || 0) > 0) entropySources.push("Audio");
                if ((fp.navigatorAccess         || 0) > 0) entropySources.push("Navigator");
                if ((fp.hardwareConcurrencyAccess|| 0) > 0) entropySources.push("Hardware");
                if ((fp.deviceMemoryAccess      || 0) > 0) entropySources.push("Memory");
                if ((fp.screenAccess            || 0) > 0) entropySources.push("Screen");
                if ((fp.timezoneAccess          || 0) > 0) entropySources.push("Timezone");

                const entropyDiversity = entropySources.length;

                // ─── Fingerprinting Confidence ──────────────────────────────────
                let fingerprintRisk = "LOW";
                if (entropyDiversity >= 3) fingerprintRisk = "MEDIUM";
                if (entropyDiversity >= 5) fingerprintRisk = "HIGH";

                // ─── Ecosystem Attribution ──────────────────────────────────────
                let ecosystems = [];
                const trackers = currentTabData.trackers || [];
                if (trackers.some(t => t.includes("Google") || t.includes("YouTube")))
                    ecosystems.push("Google Ecosystem");
                if (trackers.some(t => t.includes("Facebook") || t.includes("Instagram")))
                    ecosystems.push("Meta Ecosystem");
                if (trackers.some(t => t.includes("Amazon")))
                    ecosystems.push("Amazon Advertising");
                if (trackers.some(t => t.includes("DoubleClick")))
                    ecosystems.push("DoubleClick Ad Network");

                // ─── Cross-site Profiling Potential ────────────────────────────
                let profilingRisk = "LOW";
                if (ecosystems.length >= 2) profilingRisk = "MEDIUM";
                if (ecosystems.length >= 3) profilingRisk = "HIGH";

                // ─── Tracker Relationship Graph ─────────────────────────────────
                let trackerRelationships = [];
                for (let i = 0; i < trackers.length; i++) {
                    for (let j = i + 1; j < trackers.length; j++) {
                        trackerRelationships.push(trackers[i] + " <-> " + trackers[j]);
                    }
                }
                trackerRelationships = [...new Set(trackerRelationships)];

                // ─── Tracker Centrality Analysis ────────────────────────────────
                let centrality = {};
                trackers.forEach(tracker => { centrality[tracker] = 0; });
                trackerRelationships.forEach(relation => {
                    const parts = relation.split(" <-> ");
                    const left  = parts[0];
                    const right = parts[1];
                    if (centrality[left]  !== undefined) centrality[left]++;
                    if (centrality[right] !== undefined) centrality[right]++;
                });
                const sortedCentrality = Object.entries(centrality).sort((a, b) => b[1] - a[1]);

                // ─── Overall Privacy Risk ───────────────────────────────────────
                const totalScore = networkScore + entropyDiversity * 5;
                let overallRisk  = "LOW";
                if (totalScore > 25) overallRisk = "MEDIUM";
                if (totalScore > 50) overallRisk = "HIGH";

                // ================================================================
                // UI RENDERING
                // ================================================================

                // helpers
                const riskClass = (r) => r.toLowerCase();

                const badge = (risk) =>
                    `<span class="ps-badge ${riskClass(risk)}">${risk}</span>`;

                // ring SVG for overall risk (score capped at 100 for display)
                const ringPct   = Math.min(totalScore / 100, 1);
                const ringColor = overallRisk === "HIGH" ? "var(--high)"
                                : overallRisk === "MEDIUM" ? "var(--medium)"
                                : "var(--low)";
                const circumference = 2 * Math.PI * 18; // r=18
                const dashOffset    = circumference * (1 - ringPct);

                // ecosystem badge css class
                const ecoClass = (name) => {
                    if (name.includes("Google")) return "google";
                    if (name.includes("Meta"))   return "meta";
                    if (name.includes("Amazon")) return "amazon";
                    if (name.includes("DoubleClick")) return "doubleclick";
                    return "unknown";
                };

                // tracker category bar (max visually ~20 requests)
                const barPct = (n, max = 20) => Math.min((n / max) * 100, 100).toFixed(1);

                // fingerprint cells
                const fpCells = [
                    { label: "Canvas",      val: fp.canvas                    || 0, active: (fp.canvas || 0) > 0 },
                    { label: "Canvas Ent.", val: fp.canvasEntropyReads         || 0, active: (fp.canvasEntropyReads || 0) > 0 },
                    { label: "AudioCtx",    val: fp.audio                      || 0, active: (fp.audio || 0) > 0 },
                    { label: "WebGL",       val: fp.webgl                      || 0, active: (fp.webgl || 0) > 0 },
                    { label: "GPU Info",    val: fp.gpuInfoAccess              || 0, active: (fp.gpuInfoAccess || 0) > 0 },
                    { label: "Navigator",   val: fp.navigatorAccess            || 0, active: (fp.navigatorAccess || 0) > 0 },
                    { label: "HW Concur.",  val: fp.hardwareConcurrencyAccess  || 0, active: (fp.hardwareConcurrencyAccess || 0) > 0 },
                    { label: "Dev Memory",  val: fp.deviceMemoryAccess         || 0, active: (fp.deviceMemoryAccess || 0) > 0 },
                    { label: "Screen Ent.", val: fp.screenAccess               || 0, active: (fp.screenAccess || 0) > 0 },
                    { label: "Timezone",    val: fp.timezoneAccess             || 0, active: (fp.timezoneAccess || 0) > 0 },
                ];

                // centrality max for bar scaling
                const maxCentrality = sortedCentrality.length > 0 ? sortedCentrality[0][1] : 1;

                // [CHANGED] Modified collapsible card builder to use data attributes instead of inline onclick
                const card = (id, icon, title, bodyHTML, collapsed = false) => `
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

                // ── Build HTML ──────────────────────────────────────────────────
                let html = `<div class="ps-body">`;

                // Domain bar
                html += `
                <div class="ps-domain-bar">
                    <span class="ps-domain-icon">⬡</span>
                    <div>
                        <div class="ps-domain-label">Active Domain</div>
                        <div class="ps-domain-value">${currentTabData.domain}</div>
                    </div>
                </div>`;

                // Overall risk banner
                html += `
                <div class="ps-risk-banner ${riskClass(overallRisk)}">
                    <div class="ps-risk-ring">
                        <svg viewBox="0 0 44 44">
                            <circle cx="22" cy="22" r="18"
                                fill="none" stroke="rgba(255,255,255,0.06)" stroke-width="4"/>
                            <circle cx="22" cy="22" r="18"
                                fill="none"
                                stroke="${ringColor}"
                                stroke-width="4"
                                stroke-dasharray="${circumference}"
                                stroke-dashoffset="${dashOffset}"
                                stroke-linecap="round"/>
                        </svg>
                        <div class="ps-risk-ring-label">${Math.round(ringPct * 100)}%</div>
                    </div>
                    <div class="ps-risk-info">
                        <div class="ps-risk-title">Overall Privacy Risk</div>
                        <div class="ps-risk-value">${overallRisk}</div>
                        <div class="ps-risk-score">Score: ${totalScore} &nbsp;|&nbsp; Network: ${networkScore}</div>
                    </div>
                </div>`;

                // ── Card 1: Tracker Categories ──────────────────────────────────
                const cats = [
                    { label: "Analytics",     count: categories.Analytics.length,      weight: 2, color: "var(--cyan)" },
                    { label: "Advertising",   count: categories.Advertising.length,    weight: 3, color: "var(--medium)" },
                    { label: "Social",        count: categories.SocialTracking.length,  weight: 3, color: "var(--high)" },
                    { label: "Video Telem.",  count: categories.VideoTelemetry.length,  weight: 2, color: "var(--low)" },
                ];
                const catsHTML = cats.map(c => `
                    <div class="ps-stat-row">
                        <span class="ps-stat-label">${c.label}</span>
                        <div class="ps-stat-bar-wrap">
                            <div class="ps-stat-bar" style="width:${barPct(c.count)}%;background:${c.color}"></div>
                        </div>
                        <span class="ps-stat-value">${c.count}</span>
                    </div>`).join("");

                html += card("trackers", "◈", "Tracker Categories", catsHTML);

                // ── Card 2: Fingerprinting Activity ─────────────────────────────
                const fpHTML = `
                    <div class="ps-fp-grid">
                        ${fpCells.map(c => `
                        <div class="ps-fp-cell ${c.active ? 'active' : ''}">
                            <div class="ps-fp-cell-name">${c.label}</div>
                            <div class="ps-fp-cell-val">${c.val}</div>
                        </div>`).join("")}
                    </div>`;

                html += card("fingerprint", "⬡", "Fingerprinting Activity", fpHTML);

                // ── Card 3: Entropy Diversity ───────────────────────────────────
                const entropyHTML = `
                    <div class="ps-stat-row">
                        <span class="ps-stat-label">Diversity Score</span>
                        <div class="ps-stat-bar-wrap">
                            <div class="ps-stat-bar" style="width:${(entropyDiversity / 8) * 100}%;background:var(--cyan)"></div>
                        </div>
                        <span class="ps-stat-value">${entropyDiversity} / 8</span>
                    </div>
                    <div class="ps-stat-row">
                        <span class="ps-stat-label">Confidence</span>
                        <span></span>
                        ${badge(fingerprintRisk)}
                    </div>
                    <div class="ps-chip-row">
                        ${entropySources.length
                            ? entropySources.map(s => `<span class="ps-chip">${s}</span>`).join("")
                            : `<span class="ps-chip-none">No entropy sources detected</span>`}
                    </div>`;

                html += card("entropy", "⊛", "Entropy Diversity", entropyHTML);

                // ── Card 4: Tracking Ecosystems ─────────────────────────────────
                const ecoHTML = `
                    <div class="ps-stat-row">
                        <span class="ps-stat-label">Profiling Risk</span>
                        <span></span>
                        ${badge(profilingRisk)}
                    </div>
                    <div class="ps-eco-row">
                        ${ecosystems.length
                            ? ecosystems.map(e => `<span class="ps-eco-badge ${ecoClass(e)}">${e}</span>`).join("")
                            : `<span class="ps-chip-none">No ecosystems detected</span>`}
                    </div>`;

                html += card("ecosystems", "◉", "Tracking Ecosystems", ecoHTML);

                // ── Card 5: Tracker Relationship Graph ──────────────────────────
                const relHTML = trackerRelationships.length
                    ? `<div class="ps-relation-list">
                        ${trackerRelationships.slice(0, 10).map(r =>
                            `<div class="ps-relation-item">⇄ ${r}</div>`
                        ).join("")}
                       </div>`
                    : `<span class="ps-chip-none">No tracker relationships detected</span>`;

                html += card("relations", "⬡", "Tracker Relationship Graph", relHTML, true);

                // ── Card 6: Tracker Centrality ──────────────────────────────────
                const centralHTML = sortedCentrality.length
                    ? `<div class="ps-centrality-list">
                        ${sortedCentrality.map(([name, score]) => `
                        <div class="ps-centrality-row">
                            <span class="ps-centrality-name" title="${name}">${name}</span>
                            <div class="ps-centrality-bar-wrap">
                                <div class="ps-centrality-bar"
                                    style="width:${maxCentrality > 0 ? (score / maxCentrality * 100) : 0}%">
                                </div>
                            </div>
                            <span class="ps-centrality-score">${score}</span>
                        </div>`).join("")}
                       </div>`
                    : `<span class="ps-chip-none">No centrality data</span>`;

                html += card("centrality", "◈", "Tracker Centrality", centralHTML, true);

                html += `</div>`; // .ps-body

                // Footer
                html += `
                <div class="ps-footer">
                    <span class="ps-footer-label">Total Unique Requests</span>
                    <span class="ps-footer-count">${currentTabData.trackers.length}</span>
                </div>`;

                infoEl.innerHTML = html;

                // [CHANGED] Add event listeners dynamically to comply with Manifest V3 CSP Rules
                document.querySelectorAll('.ps-card-header').forEach(header => {
                    header.addEventListener('click', () => {
                        const targetId = header.getAttribute('data-target');
                        document.getElementById(targetId).classList.toggle('collapsed');
                    });
                });
            }
        );
    }
);