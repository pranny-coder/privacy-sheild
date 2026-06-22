/**
 * Privacy Shield - Tracker Network Graph Simulator
 * 
 * Implements a lightweight, local, force-directed graph physics engine on Canvas.
 * Models connections between: Website -> Trackers -> Ad/Tracker Ecosystems.
 * Suppports dragging, node highlight, and interactive centrality/hover sidebar audits.
 */

class TrackerGraph {
    /**
     * Initializes the Force-directed graph simulator.
     * 
     * @param {HTMLCanvasElement} canvas The target rendering canvas.
     * @param {HTMLElement} detailPanel The side/footer panel for showing node metadata.
     */
    constructor(canvas, detailPanel) {
        this.canvas = canvas;
        this.ctx = canvas.getContext("2d");
        this.detailPanel = detailPanel;
        
        this.nodes = [];
        this.edges = [];
        
        // Physics hyperparameters
        this.k = 0.08;             // Spring stiffness constant
        this.repulsion = 600;     // Electrostatic repulsion multiplier
        this.gravity = 0.03;      // Central gravity pull constant
        this.friction = 0.75;     // Damping drag constant
        this.nodeRadius = 6;      // Node circle radius
        
        this.draggedNode = null;
        this.hoveredNode = null;
        
        this.animationFrameId = null;
        this.cx = canvas.width / 2;
        this.cy = canvas.height / 2;
        
        this.setupEvents();
    }

    /**
     * Rebuilds node and edge arrays based on active tab telemetry.
     * 
     * @param {string} siteDomain Main site domain.
     * @param {string[]} trackers Intercepted trackers.
     * @param {string[]} ecosystems Attributed ecosystems.
     */
    setData(siteDomain, trackers, ecosystems) {
        const nodeMap = new Map();
        this.nodes = [];
        this.edges = [];

        // 1. Add center Website Node
        if (siteDomain) {
            const webNode = { id: siteDomain, label: siteDomain, type: "Website", x: this.cx, y: this.cy, vx: 0, vy: 0 };
            this.nodes.push(webNode);
            nodeMap.set(siteDomain, webNode);
        }

        // 2. Add Ecosystem Nodes
        ecosystems.forEach(eco => {
            if (!nodeMap.has(eco)) {
                // Position randomly in a circle around center
                const angle = Math.random() * Math.PI * 2;
                const r = 40 + Math.random() * 20;
                const ecoNode = {
                    id: eco,
                    label: eco,
                    type: "Ecosystem",
                    x: this.cx + Math.cos(angle) * r,
                    y: this.cy + Math.sin(angle) * r,
                    vx: 0,
                    vy: 0
                };
                this.nodes.push(ecoNode);
                nodeMap.set(eco, ecoNode);
            }
        });

        // 3. Add Tracker Nodes & Edges
        trackers.forEach((tracker, idx) => {
            if (!nodeMap.has(tracker)) {
                const angle = Math.random() * Math.PI * 2;
                const r = 60 + Math.random() * 30;
                const trackerNode = {
                    id: tracker,
                    label: tracker,
                    type: "Tracker",
                    x: this.cx + Math.cos(angle) * r,
                    y: this.cy + Math.sin(angle) * r,
                    vx: 0,
                    vy: 0
                };
                this.nodes.push(trackerNode);
                nodeMap.set(tracker, trackerNode);
            }

            // Create Edge: Website -> Tracker
            if (siteDomain) {
                this.edges.push({ source: siteDomain, target: tracker, weight: 1 });
            }

            // Map Tracker to appropriate Ecosystem Edge
            let mappedEco = null;
            if (tracker.includes("Google") || tracker.includes("YouTube")) mappedEco = "Google Ecosystem";
            else if (tracker.includes("Facebook") || tracker.includes("Instagram")) mappedEco = "Meta Ecosystem";
            else if (tracker.includes("Amazon")) mappedEco = "Amazon Advertising";
            else if (tracker.includes("DoubleClick")) mappedEco = "DoubleClick Ad Network";

            if (mappedEco && nodeMap.has(mappedEco)) {
                this.edges.push({ source: tracker, target: mappedEco, weight: 1.5 });
            }
        });

        this.startSimulation();
    }

    /**
     * Physics cycle: updates velocities, pulls springs, repels all nodes, draws layout.
     */
    tick() {
        const cx = this.canvas.width / 2;
        const cy = this.canvas.height / 2;

        // 1. Apply Repulsive forces (Coulomb's Law approximation: 1 / distance)
        for (let i = 0; i < this.nodes.length; i++) {
            const n1 = this.nodes[i];
            for (let j = i + 1; j < this.nodes.length; j++) {
                const n2 = this.nodes[j];
                const dx = n2.x - n1.x;
                const dy = n2.y - n1.y;
                const distSq = dx * dx + dy * dy + 0.1; // avoid divide by zero
                const dist = Math.sqrt(distSq);

                if (dist < 100) {
                    const force = this.repulsion / distSq;
                    const fx = (dx / dist) * force;
                    const fy = (dy / dist) * force;

                    n1.vx -= fx;
                    n1.vy -= fy;
                    n2.vx += fx;
                    n2.vy += fy;
                }
            }
        }

        // 2. Apply Attractive forces (Hooke's Law: tension proportional to distance)
        this.edges.forEach(edge => {
            let srcNode = this.nodes.find(n => n.id === edge.source);
            let tgtNode = this.nodes.find(n => n.id === edge.target);

            if (srcNode && tgtNode) {
                const dx = tgtNode.x - srcNode.x;
                const dy = tgtNode.y - srcNode.y;
                const dist = Math.sqrt(dx * dx + dy * dy) || 0.1;
                
                // Spring resting distance set to ~35px
                const restDist = 35;
                const tension = this.k * (dist - restDist) * edge.weight;
                const fx = (dx / dist) * tension;
                const fy = (dy / dist) * tension;

                srcNode.vx += fx;
                srcNode.vy += fy;
                tgtNode.vx -= fx;
                tgtNode.vy -= fy;
            }
        });

        // 3. Gravity: Pulls nodes toward the canvas origin
        this.nodes.forEach(node => {
            const dx = cx - node.x;
            const dy = cy - node.y;
            node.vx += dx * this.gravity;
            node.vy += dy * this.gravity;

            // 4. Update coordinates with friction damping
            if (node !== this.draggedNode) {
                node.vx *= this.friction;
                node.vy *= this.friction;
                node.x += node.vx;
                node.y += node.vy;
            } else {
                node.vx = 0;
                node.vy = 0;
            }

            // Bound checking to keep inside viewport
            node.x = Math.max(10, Math.min(this.canvas.width - 10, node.x));
            node.y = Math.max(10, Math.min(this.canvas.height - 10, node.y));
        });

        // Render scene
        this.draw();

        this.animationFrameId = requestAnimationFrame(() => this.tick());
    }

    /**
     * Standard Canvas Draw cycle.
     */
    draw() {
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

        // 1. Draw Edges
        this.edges.forEach(edge => {
            const src = this.nodes.find(n => n.id === edge.source);
            const tgt = this.nodes.find(n => n.id === edge.target);
            if (src && tgt) {
                this.ctx.beginPath();
                this.ctx.moveTo(src.x, src.y);
                this.ctx.lineTo(tgt.x, tgt.y);
                
                // Highlight edges connected to the hovered node
                const isHighlighted = this.hoveredNode && (src.id === this.hoveredNode.id || tgt.id === this.hoveredNode.id);
                this.ctx.strokeStyle = isHighlighted ? "rgba(0, 212, 255, 0.7)" : "rgba(30, 58, 95, 0.45)";
                this.ctx.lineWidth = isHighlighted ? 1.5 : 1;
                this.ctx.stroke();
            }
        });

        // 2. Draw Nodes
        this.nodes.forEach(node => {
            // Assign varying sizes and explicit colors based on node type
            let color = "#00d4ff"; // Website (Cyan)
            let r = this.nodeRadius;
            
            if (node.type === "Website") {
                color = "#00d4ff";
                r = 9;
            } else if (node.type === "Tracker") {
                color = "#ff3355"; // Tracker (Red)
                r = 6;
            } else if (node.type === "Ecosystem") {
                color = "#ffaa00"; // Ecosystem (Amber)
                r = 7.5;
            }
            
            this.ctx.beginPath();
            this.ctx.arc(node.x, node.y, r, 0, Math.PI * 2);
            this.ctx.fillStyle = color;
            
            // Draw glow on hover
            if (node === this.hoveredNode || node === this.draggedNode) {
                this.ctx.shadowBlur = 10;
                this.ctx.shadowColor = color;
            } else {
                this.ctx.shadowBlur = 0;
            }
            
            this.ctx.fill();
            this.ctx.shadowBlur = 0; // Reset shadow glow
            
            // Label Draw
            this.ctx.font = "9px 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
            this.ctx.fillStyle = node.type === "Website" ? "#ffffff" : "#c8dff0";
            this.ctx.textAlign = "center";
            
            // Display node labels under the nodes (offset based on radius)
            let labelText = node.label;
            if (node.type === "Website" && labelText.length > 20) {
                labelText = labelText.substring(0, 18) + "..";
            } else if (labelText.length > 15) {
                labelText = labelText.substring(0, 13) + "..";
            }
            this.ctx.fillText(labelText, node.x, node.y + r + 11);
        });
    }

    /**
     * Setup drag, drop, hover, and selection event listener scopes.
     */
    setupEvents() {
        const getMousePos = (e) => {
            const rect = this.canvas.getBoundingClientRect();
            return {
                x: e.clientX - rect.left,
                y: e.clientY - rect.top
            };
        };

        const findNodeAt = (pos) => {
            return this.nodes.find(node => {
                const dx = node.x - pos.x;
                const dy = node.y - pos.y;
                return (dx * dx + dy * dy) < (this.nodeRadius + 6) * (this.nodeRadius + 6);
            });
        };

        this.canvas.addEventListener("mousedown", (e) => {
            const pos = getMousePos(e);
            const node = findNodeAt(pos);
            if (node) {
                this.draggedNode = node;
                this.updateDetailPanel(node);
            }
        });

        this.canvas.addEventListener("mousemove", (e) => {
            const pos = getMousePos(e);
            
            if (this.draggedNode) {
                this.draggedNode.x = pos.x;
                this.draggedNode.y = pos.y;
                return;
            }

            const node = findNodeAt(pos);
            if (node !== this.hoveredNode) {
                this.hoveredNode = node;
                this.canvas.style.cursor = node ? "pointer" : "default";
                if (node) {
                    this.updateDetailPanel(node);
                }
            }
        });

        this.canvas.addEventListener("mouseup", () => {
            this.draggedNode = null;
        });

        this.canvas.addEventListener("mouseleave", () => {
            this.draggedNode = null;
            this.hoveredNode = null;
        });
    }

    /**
     * Starts physics loop if not already running.
     */
    startSimulation() {
        if (!this.animationFrameId) {
            this.tick();
        }
    }

    /**
     * Stop physics loop.
     */
    stopSimulation() {
        if (this.animationFrameId) {
            cancelAnimationFrame(this.animationFrameId);
            this.animationFrameId = null;
        }
    }

    /**
     * Updates detail panel with node relationship information.
     * 
     * @param {object} node Selected node object.
     */
    updateDetailPanel(node) {
        if (!this.detailPanel || !node) return;

        // Calculate Centrality / Connected Edges count
        const connectedEdges = this.edges.filter(edge => edge.source === node.id || edge.target === node.id);
        const degree = connectedEdges.length;

        // Find relations
        const relations = connectedEdges.map(edge => {
            return edge.source === node.id ? edge.target : edge.source;
        });

        this.detailPanel.innerHTML = `
            <div style="font-size: 10px; line-height: 1.45;">
                <div style="margin-bottom: 4px;">
                    <span style="color:var(--text-dim); text-transform:uppercase; font-size:8.5px;">Node:</span>
                    <strong style="color:var(--cyan); word-break:break-all;">${node.label}</strong>
                </div>
                <div style="margin-bottom: 4px;">
                    <span style="color:var(--text-dim); text-transform:uppercase; font-size:8.5px;">Type:</span>
                    <strong style="color:#fff;">${node.type}</strong>
                </div>
                <div style="margin-bottom: 4px;">
                    <span style="color:var(--text-dim); text-transform:uppercase; font-size:8.5px;">Centrality Degree:</span>
                    <strong style="color:var(--low);">${degree} link(s)</strong>
                </div>
                <div style="border-top: 1px solid rgba(255,255,255,0.05); padding-top:4px; margin-top:4px;">
                    <span style="color:var(--text-dim); text-transform:uppercase; font-size:8.5px;">Direct Relations:</span>
                    <div style="color:var(--text); font-size:9.5px; max-height: 50px; overflow-y:auto; font-family:var(--font-mono); margin-top:2px;">
                        ${relations.length ? relations.map(r => `• ${r}`).join("<br>") : "None"}
                    </div>
                </div>
            </div>`;
    }
}

// Bind to window for popup use
if (typeof window !== "undefined") {
    window.TrackerGraph = TrackerGraph;
}
