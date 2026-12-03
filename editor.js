// edit mode: add, move and delete nodes and edges 

let editTool = "node";        
let edgeInProgress = null;    
let dragNode = null;
let unsavedChanges = false;
let saveHandle = null;

const toolHints = {
    node: "Click the map to add a node and/or click on a blue line to split it. Click a node to rename.",
    edge: "Click a node to start, click the map for bends and/or hold shift for straight lines, click another node to finish. Esc cancels.",
    move: "Drag a node to move it. Drag the map to move around.",
    delete: "Click a node or an edge to delete it."
};


function isEditing() {
    return document.getElementById("editMode").checked;
}


function setUpEditor() {

    // turn edit mode on/off
    document.getElementById("editMode").addEventListener("change", () => {

        document.getElementById("editorBar").hidden = !isEditing();

        cancelEdge();
        clearRoute();
        drawEditLayer();
    });

    // tool buttons
    document.querySelectorAll("[data-tool]").forEach(button => {
        button.addEventListener("click", () => setTool(button.dataset.tool));
    });

    document.getElementById("saveButton").addEventListener("click", saveData);

    mapSvg.addEventListener("click", onMapClick);
    mapSvg.addEventListener("mousedown", onMapMouseDown);
    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", onMouseUp);

    window.addEventListener("keydown", event => {
        if (event.key === "Escape") cancelEdge();
    });

    // warning  unsaved changes
    window.addEventListener("beforeunload", event => {
        if (unsavedChanges) event.preventDefault();
    });

    setTool("node");
}


function setTool(tool) {

    editTool = tool;
    cancelEdge();

    document.querySelectorAll("[data-tool]").forEach(button => {
        button.classList.toggle("active", button.dataset.tool === tool);
    });

    setStatus(toolHints[tool]);
}


function setStatus(text) {
    document.getElementById("editStatus").textContent =
        (unsavedChanges ? "(not saved) " : "") + text;
}


// rebuild and redraw
function dataChanged() {

    unsavedChanges = true;
    updateGraph();
    drawEditLayer();
    setStatus(toolHints[editTool]);
}


// ---------- mouse ------

function onMapClick(event) {

    if (!isEditing()) return;

    const nodeEl = event.target.closest("[data-node]");
    const edgeEl = event.target.closest("[data-edge]");
    const point = getMapPoint(event);

    if (editTool === "node") {

        if (nodeEl) {
            editNode(nodeEl.dataset.node);
        } else {
            addNode(point);
        }
    }

    else if (editTool === "edge") {

        if (nodeEl) {
            clickNodeForEdge(nodeEl.dataset.node);
        } else if (edgeInProgress) {
            edgeInProgress.points.push(snapPoint(point, event.shiftKey));
            drawEditLayer();
        }
    }

    else if (editTool === "delete") {

        if (nodeEl) {
            deleteNode(nodeEl.dataset.node);
        } else if (edgeEl) {
            deleteEdge(edgeEl.dataset.edge);
        }
    }
}


function onMapMouseDown(event) {

    if (!isEditing() || editTool !== "move" || event.button !== 0) return;

    const nodeEl = event.target.closest("[data-node]");

    if (nodeEl) {
        dragNode = nodeEl.dataset.node;
    } else {
        startPan(event);
    }
}


function onMouseMove(event) {

    if (!isEditing()) return;

    // dragging a node
    if (dragNode) {

        const point = getMapPoint(event);
        moveNode(dragNode, point.x, point.y);
        drawEditLayer();
        return;
    }

    // line follows mouse while drawing  edge
    if (edgeInProgress) {

        const preview = mapSvg.querySelector("#edge-preview");
        const point = snapPoint(getMapPoint(event), event.shiftKey);

        if (preview) {
            const points = [...edgeInProgress.points, point];
            preview.setAttribute("points", points.map(p => p.join(",")).join(" "));
        }
    }
}


function onMouseUp() {

    if (dragNode) {
        dragNode = null;
        dataChanged();
    }
}


// hold shift, line up with the last point 
function snapPoint(point, shift) {

    let x = round(point.x);
    let y = round(point.y);

    if (shift && edgeInProgress) {

        const last = edgeInProgress.points[edgeInProgress.points.length - 1];

        if (Math.abs(x - last[0]) < Math.abs(y - last[1])) {
            x = last[0];
        } else {
            y = last[1];
        }
    }

    return [x, y];
}


function round(value) {
    return Math.round(value * 10) / 10;
}


// ---------- nodes ----------

function addNode(point) {

    const id = prompt("Node id (like HA-F1-J-9, HA-F1-STAIRS-4 etcc):", nextNodeId());
    if (!id) return;

    if (nodes[id]) {
        alert(`${id} already exists.`);
        return;
    }

    const name = prompt("Name for the dropdown (leave empty for a junction):", "");
    if (name === null) return;
    
    const type = prompt("Type (washroom, elevator, stairs, or leave empty):", "");
    if (type === null) return;

    // stairs, elevators and ramps can join to the same thing on another level
    let connectsTo = "";
    if (["stairs", "elevator", "ramp"].includes(type.trim().toLowerCase())) {
        connectsTo = prompt("Joins to which node on the other level? (its id, or leave empty):", "");
        if (connectsTo === null) return;
    }

    // if the click was on an edge, put the node on it and split the edge
    const hit = findEdgeNear(point, 8);

    const node = {
        id: id.trim(),
        name: name.trim(),
        x: round(hit ? hit.x : point.x),
        y: round(hit ? hit.y : point.y)
    };
    if (type.trim()) node.type = type.trim().toLowerCase();
    if (connectsTo.trim()) node.connectsTo = connectsTo.trim();

    navData.nodes.push(node);

    if (hit) splitEdge(hit, node);

    dataChanged();
}


// closest edge to a point, if it is close enough
function findEdgeNear(point, maxDistance) {

    let best = null;

    navData.edges.forEach(edge => {

        for (let i = 0; i < edge.points.length - 1; i++) {

            const [ax, ay] = edge.points[i];
            const [bx, by] = edge.points[i + 1];

            const lengthSquared = (bx - ax) ** 2 + (by - ay) ** 2;
            if (lengthSquared === 0) continue;

            // closest spot on this piece of the line
            let t = ((point.x - ax) * (bx - ax) + (point.y - ay) * (by - ay)) / lengthSquared;
            t = Math.max(0, Math.min(1, t));

            const x = ax + t * (bx - ax);
            const y = ay + t * (by - ay);
            const distance = Math.hypot(point.x - x, point.y - y);

            if (distance <= maxDistance && (!best || distance < best.distance)) {
                best = { edge: edge, segment: i, x: x, y: y, distance: distance };
            }
        }
    });

    return best;
}


// cut an edge in two at a new node
function splitEdge(hit, node) {

    const edge = hit.edge;
    const nodePoint = [node.x, node.y];

    const firstPart = {
        id: edge.id,
        from: edge.from,
        to: node.id,
        points: [...edge.points.slice(0, hit.segment + 1), nodePoint]
    };

    const secondPart = {
        id: nextEdgeId(),
        from: node.id,
        to: edge.to,
        points: [nodePoint, ...edge.points.slice(hit.segment + 1)]
    };

    navData.edges = navData.edges.filter(e => e !== edge);
    navData.edges.push(firstPart, secondPart);
}


// rename a node (and fix the edges that use it)
function editNode(id) {

    const node = nodes[id];

    const newId = prompt("Node id:", id);
    if (newId === null) return;

    const name = prompt("Name for the dropdown (leave empty for a junction):", node.name);
    if (name === null) return;
    const type = prompt("Type (washroom, elevator, stairs, or leave empty):", node.type || "");
    if (type === null) return;

    // stairs, elevators and ramps can join to the same thing on another level
    let connectsTo = node.connectsTo || "";
    if (["stairs", "elevator", "ramp"].includes(type.trim().toLowerCase())) {
        connectsTo = prompt("Joins to which node on the other level? (its id, or leave empty):", connectsTo);
        if (connectsTo === null) return;
    }

    const cleanId = newId.trim();

    if (cleanId !== id) {

        if (nodes[cleanId]) {
            alert(`${cleanId} already exists.`);
            return;
        }

        navData.edges.forEach(edge => {
            if (edge.from === id) edge.from = cleanId;
            if (edge.to === id) edge.to = cleanId;
        });

        node.id = cleanId;
    }

    node.name = name.trim();
    if (type.trim()) {
        node.type = type.trim().toLowerCase();
    } else {
        delete node.type;
    }

    if (connectsTo.trim()) {
        node.connectsTo = connectsTo.trim();
    } else {
        delete node.connectsTo;
    }

    dataChanged();
}


function moveNode(id, x, y) {

    const node = nodes[id];
    node.x = round(x);
    node.y = round(y);

    // the edges follow the node
    navData.edges.forEach(edge => {
        if (edge.from === id) edge.points[0] = [node.x, node.y];
        if (edge.to === id) edge.points[edge.points.length - 1] = [node.x, node.y];
    });
}


function deleteNode(id) {

    const connected = navData.edges.filter(edge => edge.from === id || edge.to === id);

    if (!confirm(`Delete ${id} and its ${connected.length} edge(s)?`)) return;

    navData.nodes = navData.nodes.filter(node => node.id !== id);
    navData.edges = navData.edges.filter(edge => edge.from !== id && edge.to !== id);

    dataChanged();
}


// next free junction number for this floor
function nextNodeId() {

    let highest = 0;

    navData.nodes.forEach(node => {
        const match = node.id.match(new RegExp(`^${navData.floor}-J-(\\d+)$`));
        if (match) highest = Math.max(highest, Number(match[1]));
    });

    return `${navData.floor}-J-${highest + 1}`;
}


// ---------- edges ----------

function clickNodeForEdge(id) {

    const node = nodes[id];

    // first click starts the edge
    if (!edgeInProgress) {
        edgeInProgress = { from: id, points: [[node.x, node.y]] };
        setStatus(`Edge from ${id}. Click the map for bends, then click the end node.`);
        drawEditLayer();
        return;
    }

    // clicking the start node again cancels
    if (id === edgeInProgress.from) {
        cancelEdge();
        return;
    }

    navData.edges.push({
        id: nextEdgeId(),
        from: edgeInProgress.from,
        to: id,
        points: [...edgeInProgress.points, [node.x, node.y]]
    });

    edgeInProgress = null;
    dataChanged();
}


function cancelEdge() {

    if (!edgeInProgress) return;

    edgeInProgress = null;
    drawEditLayer();
    setStatus(toolHints[editTool]);
}


function deleteEdge(id) {

    navData.edges = navData.edges.filter(edge => edge.id !== id);
    dataChanged();
}


function nextEdgeId() {

    let highest = 0;

    navData.edges.forEach(edge => {
        const match = edge.id.match(/^E-(\d+)$/);
        if (match) highest = Math.max(highest, Number(match[1]));
    });

    return `E-${String(highest + 1).padStart(3, "0")}`;
}


// ---------- drawing ----------

function drawEditLayer() {

    const oldLayer = mapSvg.querySelector("#edit-layer");
    if (oldLayer) oldLayer.remove();

    if (!isEditing()) return;

    const layer = document.createElementNS(SVG_NS, "g");
    layer.setAttribute("id", "edit-layer");
    mapSvg.appendChild(layer);

    // edges
    navData.edges.forEach(edge => {

        const line = document.createElementNS(SVG_NS, "polyline");
        line.setAttribute("points", edge.points.map(p => p.join(",")).join(" "));
        line.setAttribute("class", "edit-edge");
        line.dataset.edge = edge.id;
        layer.appendChild(line);
    });

    // edge being drawn
    if (edgeInProgress) {

        const preview = document.createElementNS(SVG_NS, "polyline");
        preview.setAttribute("id", "edge-preview");
        preview.setAttribute("points", edgeInProgress.points.map(p => p.join(",")).join(" "));
        layer.appendChild(preview);
    }

    // nodes
    navData.nodes.forEach(node => {

        const circle = document.createElementNS(SVG_NS, "circle");
        circle.setAttribute("cx", node.x);
        circle.setAttribute("cy", node.y);
        circle.setAttribute("r", "7");
        circle.setAttribute("class", node.name ? "edit-node place" : "edit-node");
        circle.dataset.node = node.id;

        if (edgeInProgress && edgeInProgress.from === node.id) {
            circle.classList.add("selected");
        }

        layer.appendChild(circle);

        const label = document.createElementNS(SVG_NS, "text");
        label.setAttribute("x", node.x + 9);
        label.setAttribute("y", node.y - 7);
        label.setAttribute("class", "edit-label");
        label.textContent = node.id;
        layer.appendChild(label);
    });
}


// ---------- saving ----------

async function saveData() {

    const text = JSON.stringify(navData, null, 2);

    // chrome can save straight into the data folder
    if (window.showSaveFilePicker) {

        try {

            if (!saveHandle) {
                saveHandle = await window.showSaveFilePicker({
                    suggestedName: LEVELS.find(l => l.id === currentLevel).data.split("/").pop(),
                    types: [{ description: "JSON", accept: { "application/json": [".json"] } }]
                });
            }

            const writable = await saveHandle.createWritable();
            await writable.write(text);
            await writable.close();

            unsavedChanges = false;
            setStatus("Saved.");
            return;

        } catch (error) {

            // cancelled the save box
            if (error.name === "AbortError") return;

            console.log("Save box failed, downloading instead:", error);
        }
    }

    // other browsers: download the file
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([text], { type: "application/json" }));
    link.download = LEVELS.find(l => l.id === currentLevel).data.split("/").pop();
    link.click();

    unsavedChanges = false;
    setStatus("Downloaded. Put it in the data folder.");
}
