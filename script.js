console.log("script loaded");

const SVG_NS = "http://www.w3.org/2000/svg";

// every level of the campus, the first one loads first
const LEVELS = [
    { id: "F1", name: "Main level", map: "maps/HA.svg", data: "data/F1.json" },
    { id: "LL", name: "Lower level", map: "maps/lowerlevel.svg", data: "data/LL.json" }
];

// how far it costs to go up or down between levels (stairs, elevator, ramp)
const LEVEL_CHANGE_COST = 150;

// the data of every level, by level id
let levelData = {};

// which level each node is on
let nodeLevel = {};

// the level on screen right now
let currentLevel = LEVELS[0].id;

// the last route and you-are-here node, so they come back when the level changes
let lastPath = null;
let hereNode = null;


// the data of the level on screen (this is what the editor changes)
let navData = { floor: "", nodes: [], edges: [] };

// nodes by id, used by dijkstra
let nodes = {};

// edges in both directions
let graphEdges = [];

// the map that is on the page
let mapSvg = null;


// Load the map (walls only) from HA.svg
async function loadMap() {

    const response = await fetch(LEVELS[0].map);
    const svgText = await response.text();

    const parser = new DOMParser();
    const svg = parser.parseFromString(svgText, "image/svg+xml");

    // put the map on the page
    mapSvg = document.importNode(svg.documentElement, true);
    document.getElementById("map-container").appendChild(mapSvg);

    hideOldLayers();

    // css set the size of my svg
    mapSvg.removeAttribute("width");
    mapSvg.removeAttribute("height");
}


// the old inkscape nodes and edges are not in used anymore
function hideOldLayers() {

    [...mapSvg.querySelectorAll("g")].forEach(layer => {

        const label = layer.getAttribute("inkscape:label");

        if (label === "Navigation - Nodes" || label === "Navigation - Edges") {
            layer.style.display = "none";
        }
    });
}


// Loadingg nodes and edges from the data file of every level
async function loadNavigationData() {

    for (const level of LEVELS) {

        try {
            const response = await fetch(level.data, { cache: "no-store" });
            levelData[level.id] = await response.json();
        } catch (error) {
            // a level with no file yet is just empty
            console.log("No data for", level.id, error);
            levelData[level.id] = { floor: level.id, nodes: [], edges: [] };
        }
    }

    navData = levelData[currentLevel];

    updateGraph();

    console.log("Navigation data:", levelData);
}


// rebuild nodes + graph edges after the data changes
function updateGraph() {

    nodes = {};
    nodeLevel = {};
    graphEdges = [];

    // every level goes in the same graph so a route can change levels
    LEVELS.forEach(level => {

        const data = levelData[level.id];

        data.nodes.forEach(node => {

            if (nodes[node.id]) console.log("Same id on two levels:", node.id);

            nodes[node.id] = node;
            nodeLevel[node.id] = level.id;
        });

        graphEdges.push(...buildGraphEdges(data.edges));
    });

    // stairs, elevators and ramps that join two levels
    Object.values(nodes).forEach(node => {

        if (node.connectsTo && nodes[node.connectsTo]) {

            graphEdges.push({ id: `${node.id}-up`, from: node.id, to: node.connectsTo, distance: LEVEL_CHANGE_COST, points: [] });
            graphEdges.push({ id: `${node.id}-down`, from: node.connectsTo, to: node.id, distance: LEVEL_CHANGE_COST, points: [] });
        }
    });

    fillDropdowns();
}


// zoom the map in on the nodes
function zoomToNodes() {

    // a level with no nodes yet keeps the map's own view
    if (navData.nodes.length === 0) return;

    const xs = navData.nodes.map(node => node.x);
    const ys = navData.nodes.map(node => node.y);

    const padding = 120;

    const minX = Math.min(...xs) - padding;
    const minY = Math.min(...ys) - padding;
    const width = Math.max(...xs) - Math.min(...xs) + padding * 2;
    const height = Math.max(...ys) - Math.min(...ys) + padding * 2;

    mapSvg.setAttribute("viewBox", `${minX} ${minY} ${width} ${height}`);
}


// fill the from/to dropdowns with every node that has a name
function fillDropdowns() {

    const startSelect = document.getElementById("startSelect");
    const endSelect = document.getElementById("endSelect");

    // keep what was picked before
    const oldStart = startSelect.value;
    const oldEnd = endSelect.value;

    startSelect.innerHTML = "";
    endSelect.innerHTML = "";
    // nothing is choosen until the user chooses
    startSelect.add(new Option("Choose a place...", ""));
    endSelect.add(new Option("Choose a place...", ""));

    // for rooms that share same entrance/area and are super close together
    const places = [];

    LEVELS.forEach((level, index) => {

        levelData[level.id].nodes
            .filter(node => node.name && !["washroom", "elevator", "stairs"].includes(node.type))
            .forEach(node => {
                const labels = node.rooms ? node.rooms : [node.name];

                // places on the other levels say which level they are on
                labels.forEach(label => places.push({
                    label: index === 0 ? label : label + " (" + level.name + ")",
                    id: node.id
                }));
            });
    });

    places.sort((a, b) => a.label.localeCompare(b.label));

    places.forEach(place => {
        startSelect.add(new Option(place.label, place.id));
        endSelect.add(new Option(place.label, place.id));
    });

    if (nodes[oldStart]) startSelect.value = oldStart;
    if (nodes[oldEnd]) endSelect.value = oldEnd;
}


// draw the route on the map (only the part that is on this level)
function drawRoute(path) {

    clearRoute();
    lastPath = path;

    const routeLayer = document.createElementNS(SVG_NS, "g");
    routeLayer.setAttribute("id", "route-layer");
    mapSvg.appendChild(routeLayer);

    // a new line starts every time the route comes back to this level
    const lines = [[]];

    for (let i = 0; i < path.length - 1; i++) {

        // parts on another level, or the stairs between levels, are not drawn here
        if (nodeLevel[path[i]] !== currentLevel || nodeLevel[path[i + 1]] !== currentLevel) {

            if (lines[lines.length - 1].length > 0) lines.push([]);
            continue;
        }

        // the shortest edge between these two nodes
        const edge = graphEdges
            .filter(e => e.from === path[i] && e.to === path[i + 1])
            .sort((a, b) => a.distance - b.distance)[0];

        edge.points.forEach(point => lines[lines.length - 1].push(point.join(",")));
    }

    const points = [];

    // the route lines
    lines.filter(line => line.length > 0).forEach(linePoints => {

        const line = document.createElementNS(SVG_NS, "polyline");
        line.setAttribute("points", linePoints.join(" "));
        line.setAttribute("fill", "none");
        line.setAttribute("stroke", "#008f0a");
        line.setAttribute("stroke-width", "6");
        line.setAttribute("stroke-linecap", "round");
        line.setAttribute("stroke-linejoin", "round");
        routeLayer.appendChild(line);

        points.push(...linePoints);
    });

    // orange dots where the route goes up or down to another level
    path.forEach((id, i) => {

        const next = path[i + 1];
        const before = path[i - 1];

        const changesLevel = (next && nodeLevel[next] !== nodeLevel[id]) || (before && nodeLevel[before] !== nodeLevel[id]);

        if (changesLevel && nodeLevel[id] === currentLevel) {
            addDot(routeLayer, nodes[id], "#e69500");
        }
    });

    // start and end dots
    if (nodeLevel[path[0]] === currentLevel) addDot(routeLayer, nodes[path[0]], "#1a5fd1");

    const last = path[path.length - 1];
    if (nodeLevel[last] === currentLevel) addDot(routeLayer, nodes[last], "#d82828");

    // zoom so the whole route is in view
    if (points.length > 0) fitToRoute(points);
}


// change the level on screen
async function switchLevel(levelId) {

    if (levelId === currentLevel) return;

    // the editor saves one file per level, don't lose changes
    if (unsavedChanges && !confirm("This level has changes that are not saved. Switch anyway?")) return;

    const level = LEVELS.find(l => l.id === levelId);

    const response = await fetch(level.map);
    const svgText = await response.text();
    const root = new DOMParser().parseFromString(svgText, "image/svg+xml").documentElement;

    // put the new map in the same svg so the zoom and tap code keeps working
    currentLevel = levelId;
    navData = levelData[levelId];
    unsavedChanges = false;
    saveHandle = null;

    mapSvg.replaceChildren(...[...root.childNodes].map(child => document.importNode(child, true)));
    mapSvg.setAttribute("viewBox", root.getAttribute("viewBox"));
    hideOldLayers();
    zoomToNodes();

    // bring back what belongs on this level
    if (hereNode && nodeLevel[hereNode.id] === currentLevel) showHereMarker(hereNode);
    if (lastPath) drawRoute(lastPath);
    drawEditLayer();

    document.querySelectorAll("#levels button").forEach(button => {
        button.classList.toggle("active", button.dataset.level === currentLevel);
    });
}


// zoom the map so the whole route fits on screen
function fitToRoute(points) {

    const xs = points.map(point => Number(point.split(",")[0]));
    const ys = points.map(point => Number(point.split(",")[1]));

    const padding = 150;

    // size of the route with some room around it (not too zoomed in on short routes)
    let width = Math.max(Math.max(...xs) - Math.min(...xs) + padding * 2, 500);
    let height = Math.max(Math.max(...ys) - Math.min(...ys) + padding * 2, 500);

    // keep the same shape as the map on screen so the page doesn't jump around
    const [, , currentWidth, currentHeight] = mapSvg.getAttribute("viewBox").split(" ").map(Number);
    const shape = currentWidth / currentHeight;

    if (width / height < shape) {
        width = height * shape;
    } else {
        height = width / shape;
    }

    // centre of the route
    const centreX = (Math.min(...xs) + Math.max(...xs)) / 2;
    const centreY = (Math.min(...ys) + Math.max(...ys)) / 2;

    mapSvg.setAttribute("viewBox", `${centreX - width / 2} ${centreY - height / 2} ${width} ${height}`);
}


// remove the route from the map
function clearRoute() {

    const oldRoute = mapSvg.querySelector("#route-layer");
    if (oldRoute) oldRoute.remove();

    lastPath = null;
}


// a dot on the route layer
function addDot(layer, node, colour) {

    const dot = document.createElementNS(SVG_NS, "circle");
    dot.setAttribute("cx", node.x);
    dot.setAttribute("cy", node.y);
    dot.setAttribute("r", "10");
    dot.setAttribute("fill", colour);
    dot.setAttribute("stroke", "white");
    dot.setAttribute("stroke-width", "3");
    layer.appendChild(dot);
}
// show a marker where you are
function showHereMarker(node) {

    hereNode = node;

    // remove the old marker
    const oldMarker = mapSvg.querySelector("#here-layer");
    if (oldMarker) oldMarker.remove();

    // its own layer so the route doesn't wipe it
    const layer = document.createElementNS(SVG_NS, "g");
    layer.setAttribute("id", "here-layer");
    mapSvg.appendChild(layer);

    // the ring around the dot
    const ring = document.createElementNS(SVG_NS, "circle");
    ring.setAttribute("cx", node.x);
    ring.setAttribute("cy", node.y);
    ring.setAttribute("r", "18");
    ring.setAttribute("fill", "rgba(26, 95, 209, 0.25)");
    ring.setAttribute("stroke", "#1a5fd1");
    ring.setAttribute("stroke-width", "3");
    layer.appendChild(ring);

    // the dot in the middle
    addDot(layer, node, "#1a5fd1");
}

// show the route as text under the dropdowns
function showRouteInfo(result) {

    const info = document.getElementById("routeInfo");

    if (!result) {
        info.textContent = "No route found.";
        return;
    }

    // only list places with a name, not junctions
    const stops = [];
    let level = nodeLevel[result.path[0]];

    result.path.forEach(id => {

        // say when the route changes level
        if (nodeLevel[id] !== level) {
            level = nodeLevel[id];
            stops.push("[" + LEVELS.find(l => l.id === level).name + "]");
        }

        if (nodes[id].name) stops.push(nodes[id].name);
    });

    let text = stops.join(" → ") + "  (" + Math.round(result.distance) + " map units)";

    // the route is on more than one level
    if (result.path.some(id => nodeLevel[id] !== nodeLevel[result.path[0]])) {
        text += "  Use the level buttons to see each part.";
    }

    info.textContent = text;
}


// map point (svg units) from a mouse event
function getMapPoint(event) {

    const point = mapSvg.createSVGPoint();
    point.x = event.clientX;
    point.y = event.clientY;

    const mapPoint = point.matrixTransform(mapSvg.getScreenCTM().inverse());

    return { x: mapPoint.x, y: mapPoint.y };
}


// zoom with the mouse wheel
function setUpZoom() {

    mapSvg.addEventListener("wheel", event => {

        event.preventDefault();

        const [x, y, w, h] = mapSvg.getAttribute("viewBox").split(" ").map(Number);
        const mouse = getMapPoint(event);

        const scale = event.deltaY > 0 ? 1.15 : 1 / 1.15;

        const newW = w * scale;
        const newH = h * scale;
        const newX = mouse.x - (mouse.x - x) * scale;
        const newY = mouse.y - (mouse.y - y) * scale;

        mapSvg.setAttribute("viewBox", `${newX} ${newY} ${newW} ${newH}`);

    }, { passive: false });
}
// drag the map to move around
let panStart = null;

function startPan(event) {

    const [x, y] = mapSvg.getAttribute("viewBox").split(" ").map(Number);

    panStart = {
        mouseX: event.clientX,
        mouseY: event.clientY,
        x: x,
        y: y,
        scale: mapSvg.getScreenCTM().a
    };
}
function movePan(event) {

    if (!panStart) return;

    const [, , w, h] = mapSvg.getAttribute("viewBox").split(" ").map(Number);

    // how far the mouse moved, in map units
    const dx = (event.clientX - panStart.mouseX) / panStart.scale;
    const dy = (event.clientY - panStart.mouseY) / panStart.scale;

    mapSvg.setAttribute("viewBox", `${panStart.x - dx} ${panStart.y - dy} ${w} ${h}`);
}

function endPan() {
    panStart = null;
}
// phone: drag and pinch zoom
function setUpTouch() {

    let pinchStart = null;

    mapSvg.addEventListener("touchstart", event => {

        // one finger drag
        if (event.touches.length === 1) {
            startPan(event.touches[0]);
        }

        // two finger zoom
        if (event.touches.length === 2) {

            endPan();

            const [x, y, w, h] = mapSvg.getAttribute("viewBox").split(" ").map(Number);

            pinchStart = {
                distance: touchDistance(event.touches),
                viewBox: { x: x, y: y, w: w, h: h },
                centre: getMapPoint(touchCentre(event.touches))
            };
        }

    }, { passive: false });

    mapSvg.addEventListener("touchmove", event => {

        // stop page scroll
        event.preventDefault();

        if (event.touches.length === 1 && panStart) {
            movePan(event.touches[0]);
        }

        if (event.touches.length === 2 && pinchStart) {

            const scale = pinchStart.distance / touchDistance(event.touches);
            const box = pinchStart.viewBox;
            const centre = pinchStart.centre;

            const newW = box.w * scale;
            const newH = box.h * scale;
            const newX = centre.x - (centre.x - box.x) * scale;
            const newY = centre.y - (centre.y - box.y) * scale;

            mapSvg.setAttribute("viewBox", `${newX} ${newY} ${newW} ${newH}`);
        }

    }, { passive: false });

    mapSvg.addEventListener("touchend", event => {

        // fingers lifted
        if (event.touches.length === 0) {
            endPan();
            pinchStart = null;
        }

        // back to one finger, keep dragging
        if (event.touches.length === 1) {
            pinchStart = null;
            startPan(event.touches[0]);
        }
    });
}

// gap between fingers
function touchDistance(touches) {
    return Math.hypot(
        touches[0].clientX - touches[1].clientX,
        touches[0].clientY - touches[1].clientY
    );
}
// midpoint of fingers
function touchCentre(touches) {
    return {
        clientX: (touches[0].clientX + touches[1].clientX) / 2,
        clientY: (touches[0].clientY + touches[1].clientY) / 2
    };
}


// pick a place in a dropdown, will add it if it isn't listed (likewashrooms, stairs, elevators)
function pickPlace(select, node) {

    // remove the last temporary one
    const old = select.querySelector("option[data-temp]");
    if (old) old.remove();

    // add if the dropdown don't got it
    if (![...select.options].some(option => option.value === node.id)) {
        const option = document.createElement("option");
        option.value = node.id;
        option.textContent = node.name;
        option.dataset.temp = "true";
        select.appendChild(option);
    }

    select.value = node.id;
}
// tap the map to pick where to go, or set where you are
function setUpTapToGo() {

    let downX = 0;
    let downY = 0;
    let settingStart = false;

    // where the press started
    mapSvg.addEventListener("mousedown", event => {
        downX = event.clientX;
        downY = event.clientY;
    });

    mapSvg.addEventListener("click", event => {

        if (isEditing()) return;

        // it was a drag, not a tap
        if (Math.hypot(event.clientX - downX, event.clientY - downY) > 10) return;

        const point = getMapPoint(event);
        const endSelect = document.getElementById("endSelect");

        // closest place in the dropdown
        let best = null;
        let bestDistance = 100;

        const places = [...endSelect.options].filter(option => option.value).map(option => nodes[option.value]);
        Object.values(nodes).forEach(node => {
            if (node.type) places.push(node);
        });

        // only places on the level on screen
        const placesHere = places.filter(node => nodeLevel[node.id] === currentLevel);

        placesHere.forEach(node => {

            const distance = Math.hypot(node.x - point.x, node.y - point.y);

            if (distance < bestDistance) {
                best = node;
                bestDistance = distance;
            }
        });

        if (!best) {
            document.getElementById("routeInfo").textContent = "No place close to there. Tap nearer a room or entrance.";
            return;
        }

        // this tap is where you are
        if (settingStart) {
            pickPlace(document.getElementById("startSelect"), best);

            // mark it and ask for the destination
            showHereMarker(best);
            document.getElementById("routeInfo").textContent = "You are at " + best.name + ". Now tap where you want to go.";
            settingStart = false;
            return;
        }

        // no location choosen yet, so ask for one 1st
        if (!document.getElementById("startSelect").value) {
            document.getElementById("routeInfo").textContent = "Tap Set my location first, then tap where you want to go.";
            return;
        }

        // this tap is where to go
        pickPlace(endSelect, best);
        document.getElementById("goButton").click();
    });

    // next tap sets where we are
    document.getElementById("setHereButton").addEventListener("click", () => {
        settingStart = true;

        //  removing the old  route and marker
        clearRoute();
        const oldMarker = mapSvg.querySelector("#here-layer");
        if (oldMarker) oldMarker.remove();

        document.getElementById("routeInfo").textContent = "Tap the map where you are.";
    });
}
// start loading everything
async function start() {

    await loadMap();
    await loadNavigationData();

    zoomToNodes();
    setUpZoom();
    setUpTouch();
    setUpTapToGo();

    // middle click always pans, left click pans when not editing
    mapSvg.addEventListener("mousedown", event => {

        if (event.button === 1) {
            event.preventDefault();
            startPan(event);
        } else if (event.button === 0 && !isEditing()) {
            startPan(event);
        }
    });
    window.addEventListener("mousemove", movePan);
    window.addEventListener("mouseup", endPan);

    // run the route when Go is pressed
    document.getElementById("goButton").addEventListener("click", async () => {

        const startNode = document.getElementById("startSelect").value;
        const endNode = document.getElementById("endSelect").value;

        // need both places picked
        if (!startNode || !endNode) {
            document.getElementById("routeInfo").textContent = "Pick where you are and where you want to go.";
            return;
        }

        const result = findShortestPath(nodes, graphEdges, startNode, endNode);

        if (result) {
            // show the level the route starts on
            await switchLevel(nodeLevel[result.path[0]]);
            drawRoute(result.path);
        } else {
            clearRoute();
        }

        showRouteInfo(result);
    });

    // nearest washroom / elevator / stairs from the "From" place
    document.querySelectorAll(".nearest-btn").forEach(button => {

        button.addEventListener("click", async () => {

            const startNode = document.getElementById("startSelect").value;
            if (!startNode) {
                document.getElementById("routeInfo").textContent = "Tap Set my location first.";
                return;
            }
            const result = findNearest(nodes, graphEdges, startNode, button.dataset.type);

            if (result) {
                await switchLevel(nodeLevel[result.path[0]]);
                drawRoute(result.path);
            } else {
                clearRoute();
            }

            showRouteInfo(result);
        });
    });

    // one button for every level
    LEVELS.forEach(level => {

        const button = document.createElement("button");
        button.textContent = level.name;
        button.dataset.level = level.id;
        button.classList.toggle("active", level.id === currentLevel);
        button.addEventListener("click", () => switchLevel(level.id));

        document.getElementById("levels").appendChild(button);
    });

    // clear everything and go back to the full map
    document.getElementById("clearButton").addEventListener("click", () => {

        clearRoute();

        const oldMarker = mapSvg.querySelector("#here-layer");
        if (oldMarker) oldMarker.remove();
        hereNode = null;

        document.getElementById("startSelect").value = "";
        document.getElementById("endSelect").value = "";
        document.getElementById("routeInfo").textContent = "";

        zoomToNodes();
    });

    // edit mode is only for me, open the page with ?edit=1 to see it
    if (!new URLSearchParams(location.search).has("edit")) {
        document.querySelector(".edit-toggle").style.display = "none";
    }

    setUpEditor();
}

start();