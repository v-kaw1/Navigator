console.log("script loaded");

const SVG_NS = "http://www.w3.org/2000/svg";

// files for this floor
const MAP_FILE = "maps/HA.svg";
const DATA_FILE = "data/F1.json";


// everything from the data file
let navData = { floor: "", nodes: [], edges: [] };

// nodes by id, used by dijkstra
let nodes = {};

// edges in both directions
let graphEdges = [];

// the map that is on the page
let mapSvg = null;


// Load the map (walls only) from HA.svg
async function loadMap() {

    const response = await fetch(MAP_FILE);
    const svgText = await response.text();

    const parser = new DOMParser();
    const svg = parser.parseFromString(svgText, "image/svg+xml");

    // put the map on the page
    mapSvg = document.importNode(svg.documentElement, true);
    document.getElementById("map-container").appendChild(mapSvg);

    // the old inkscape nodes and edges are not in used anymor
    [...mapSvg.querySelectorAll("g")].forEach(layer => {

        const label = layer.getAttribute("inkscape:label");

        if (label === "Navigation - Nodes" || label === "Navigation - Edges") {
            layer.style.display = "none";
        }
    });

    // css set the size of my svg
    mapSvg.removeAttribute("width");
    mapSvg.removeAttribute("height");
}


// Loadingg nodes and edges from the data file
async function loadNavigationData() {

    const response = await fetch(DATA_FILE, { cache: "no-store" });
    navData = await response.json();

    updateGraph();

    console.log("Navigation data:", navData);
}


// rebuild nodes + graph edges after the data changes
function updateGraph() {

    nodes = {};

    navData.nodes.forEach(node => {
        nodes[node.id] = node;
    });

    graphEdges = buildGraphEdges(navData.edges);

    fillDropdowns();
}


// zoom the map in on the nodes
function zoomToNodes() {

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

    navData.nodes
        .filter(node => node.name && !["washroom", "elevator", "stairs"].includes(node.type))
        .forEach(node => {
            const labels = node.rooms ? node.rooms : [node.name];
            labels.forEach(label => places.push({ label: label, id: node.id }));
        });

    places.sort((a, b) => a.label.localeCompare(b.label));

    places.forEach(place => {
        startSelect.add(new Option(place.label, place.id));
        endSelect.add(new Option(place.label, place.id));
    });

    if (nodes[oldStart]) startSelect.value = oldStart;
    if (nodes[oldEnd]) endSelect.value = oldEnd;
}


// draw the route on the map
function drawRoute(path) {

    clearRoute();

    const routeLayer = document.createElementNS(SVG_NS, "g");
    routeLayer.setAttribute("id", "route-layer");
    mapSvg.appendChild(routeLayer);

    const points = [];

    for (let i = 0; i < path.length - 1; i++) {

        // the shortest edge between these two nodes
        const edge = graphEdges
            .filter(e => e.from === path[i] && e.to === path[i + 1])
            .sort((a, b) => a.distance - b.distance)[0];

        edge.points.forEach(point => points.push(point.join(",")));
    }

    // the route line
    const line = document.createElementNS(SVG_NS, "polyline");
    line.setAttribute("points", points.join(" "));
    line.setAttribute("fill", "none");
    line.setAttribute("stroke", "#008f0a");
    line.setAttribute("stroke-width", "6");
    line.setAttribute("stroke-linecap", "round");
    line.setAttribute("stroke-linejoin", "round");
    routeLayer.appendChild(line);

    // start and end dots
    addDot(routeLayer, nodes[path[0]], "#1a5fd1");
    addDot(routeLayer, nodes[path[path.length - 1]], "#d82828");

    // zoom so the whole route is in view
    fitToRoute(points);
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
    const stops = result.path
        .filter(id => nodes[id].name)
        .map(id => nodes[id].name);

    info.textContent =
        stops.join(" → ") + "  (" + Math.round(result.distance) + " map units)";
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

        places.forEach(node => {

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
    document.getElementById("goButton").addEventListener("click", () => {

        const startNode = document.getElementById("startSelect").value;
        const endNode = document.getElementById("endSelect").value;

        // need both places picked
        if (!startNode || !endNode) {
            document.getElementById("routeInfo").textContent = "Pick where you are and where you want to go.";
            return;
        }

        const result = findShortestPath(nodes, graphEdges, startNode, endNode);

        if (result) {
            drawRoute(result.path);
        } else {
            clearRoute();
        }

        showRouteInfo(result);
    });

    // nearest washroom / elevator / stairs from the "From" place
    document.querySelectorAll(".nearest-btn").forEach(button => {

        button.addEventListener("click", () => {

            const startNode = document.getElementById("startSelect").value;
            if (!startNode) {
                document.getElementById("routeInfo").textContent = "Tap Set my location first.";
                return;
            }
            const result = findNearest(nodes, graphEdges, startNode, button.dataset.type);

            if (result) {
                drawRoute(result.path);
            } else {
                clearRoute();
            }

            showRouteInfo(result);
        });
    });

    // clear everything and go back to the full map
    document.getElementById("clearButton").addEventListener("click", () => {

        clearRoute();

        const oldMarker = mapSvg.querySelector("#here-layer");
        if (oldMarker) oldMarker.remove();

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