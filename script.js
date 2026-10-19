console.log("script loaded");

// nodes
const nodes = {};


// edges
const edges = [];


// the map that is on the page
let mapSvg = null;

const SVG_NS = "http://www.w3.org/2000/svg";


// names shown in the dropdowns (junctions are left out)
const nodeNames = {
    "HA-E-1": "Entrance 1",
    "HA-E-2": "Entrance 2",
    "HA-E-3": "Entrance 3",
    "HA-E-4": "Entrance 4",
    "HA-F1-L-E-1": "Library Entrance",
    "HA-F1-SSC": "Student Success Centre",
    "HA108": "Bookstore (HA108)",
    "HA120": "HA120 Student & Enrolment Services",
    "HA-F1-WS-M": "Men's Washroom",
    "HA-F1-WS-F": "Women's Washroom",
    "HA-F1-LIFT": "Elevator",
    "HA-F1-STAIRS-1": "Stairs 1",
    "HA-F1-STAIRS-2": "Stairs 2",
    "HA-F1-STAIRS-3": "Stairs 3"
};


// Load navigation data from HA.svg
async function loadNavigationData() {

    const response = await fetch("maps/HA.svg");
    const svgText = await response.text();

    const parser = new DOMParser();
    const svg = parser.parseFromString(svgText, "image/svg+xml");

    // put the map on the page
    mapSvg = document.importNode(svg.documentElement, true);
    document.getElementById("map-container").appendChild(mapSvg);

    // nav layers
    const nodeLayer = [...mapSvg.querySelectorAll("g")].find(
        layer => layer.getAttribute("inkscape:label") === "Navigation - Nodes"
    );

    const edgeLayer = [...mapSvg.querySelectorAll("g")].find(
        layer => layer.getAttribute("inkscape:label") === "Navigation - Edges"
    );

    // Load nodes
    if (nodeLayer) {

        const circles = nodeLayer.querySelectorAll("circle");

        circles.forEach(circle => {

            const id = circle.getAttribute("inkscape:label");

            if (!id) return;

            nodes[id] = {
                x: parseFloat(circle.getAttribute("cx")),
                y: parseFloat(circle.getAttribute("cy"))
            };
        });
    }


    // Load edges
    if (edgeLayer) {

        const paths = edgeLayer.querySelectorAll("path");

        paths.forEach(path => {

            const id = path.getAttribute("inkscape:label");

            if (!id) return;

            edges.push({
                id: id,
                path: path,
                distance: path.getTotalLength()
            });
        });

        // hide the green edges, only the route gets shown
        edgeLayer.style.visibility = "hidden";
    }


    console.log("Navigation nodes:", nodes);
    console.log("Navigation edges:", edges);
}


// zoom the map in on the nodes
function zoomToNodes() {

    const xs = Object.values(nodes).map(node => node.x);
    const ys = Object.values(nodes).map(node => node.y);

    const padding = 120;

    const minX = Math.min(...xs) - padding;
    const minY = Math.min(...ys) - padding;
    const width = Math.max(...xs) - Math.min(...xs) + padding * 2;
    const height = Math.max(...ys) - Math.min(...ys) + padding * 2;

    mapSvg.setAttribute("viewBox", `${minX} ${minY} ${width} ${height}`);

    // let css set the size
    mapSvg.removeAttribute("width");
    mapSvg.removeAttribute("height");
}


// Find the closest position of a node on an edge path
function findClosestPositionOnPath(path, node) {

    const totalLength = path.getTotalLength();

    let bestPosition = 0;
    let bestDistance = Infinity;

    const step = 5;

    // Search along the path
    for (let position = 0; position <= totalLength; position += step) {

        const point = path.getPointAtLength(position);

        const dx = point.x - node.x;
        const dy = point.y - node.y;

        const distance = Math.sqrt(dx * dx + dy * dy);

        if (distance < bestDistance) {

            bestDistance = distance;
            bestPosition = position;
        }
    }

    return {
        position: bestPosition,
        distance: bestDistance
    };
}


// Find nodes on each edge
function findNodesOnEdges() {

    const graphEdges = [];

    edges.forEach(edge => {

        const connectedNodes = [];

        for (const [nodeId, node] of Object.entries(nodes)) {

            const result = findClosestPositionOnPath(edge.path, node);

            //  if it is close enough, Node is considered part of the path
            if (result.distance <= 10) {

                connectedNodes.push({
                    id: nodeId,
                    position: result.position,
                    distanceToPath: result.distance
                });
            }
        }

        // Put nodes in the order they appear on the path
        connectedNodes.sort((a, b) => a.position - b.position);


        // Create graph edges between consecutive nodes
        for (let i = 0; i < connectedNodes.length - 1; i++) {

            const start = connectedNodes[i];
            const end = connectedNodes[i + 1];

            const distance = end.position - start.position;

            // forward dir
            graphEdges.push({
                id: `${edge.id}-${i + 1}-forward`,
                from: start.id,
                to: end.id,
                distance: distance,
                path: edge.path,
                startPosition: start.position,
                endPosition: end.position
            });

            // reverse dir
            graphEdges.push({
                id: `${edge.id}-${i + 1}-reverse`,
                from: end.id,
                to: start.id,
                distance: distance,
                path: edge.path,
                startPosition: end.position,
                endPosition: start.position
            });
        }
    });


    console.log("Graph edges:", graphEdges);

    return graphEdges;
}


// Find the shortest path between two nodes
function findShortestPath(graphEdges, startNode, endNode) {

    const distances = {};
    const previous = {};
    const unvisited = new Set(Object.keys(nodes));

    // Set all distances to infinity
    for (const nodeId of Object.keys(nodes)) {
        distances[nodeId] = Infinity;
        previous[nodeId] = null;
    }

    // Distance from the starting node to itself is 0
    distances[startNode] = 0;


    while (unvisited.size > 0) {

        // Find the unvisited node with the smallest distance
        let currentNode = null;
        let smallestDistance = Infinity;

        for (const nodeId of unvisited) {

            if (distances[nodeId] < smallestDistance) {

                smallestDistance = distances[nodeId];
                currentNode = nodeId;
            }
        }

        // Stop if there are no more reachable nodes
        if (currentNode === null) {
            break;
        }

        // Stop when we reach the destination
        if (currentNode === endNode) {
            break;
        }

        unvisited.delete(currentNode);


        // Find all edges connected to the current node
        const connectedEdges = graphEdges.filter(
            edge => edge.from === currentNode
        );


        // Check each connected edge
        for (const edge of connectedEdges) {

            const newDistance = distances[currentNode] + edge.distance;

            if (newDistance < distances[edge.to]) {

                distances[edge.to] = newDistance;
                previous[edge.to] = currentNode;
            }
        }
    }


    // Build the shortest path
    const path = [];

    let currentNode = endNode;

    while (currentNode !== null) {

        path.unshift(currentNode);

        currentNode = previous[currentNode];
    }


    // Check if a path was actually found
    if (path[0] !== startNode) {

        console.log("No path found.");

        return null;
    }


    console.log("Shortest path:", path);
    console.log("Total distance:", distances[endNode]);

    return {
        path: path,
        distance: distances[endNode]
    };
}


// fill the from/to dropdowns
function fillDropdowns() {

    const startSelect = document.getElementById("startSelect");
    const endSelect = document.getElementById("endSelect");

    // junctions are not places people pick
    const places = Object.keys(nodes)
        .filter(id => !id.includes("-J-"))
        .sort((a, b) => getName(a).localeCompare(getName(b)));

    places.forEach(id => {
        startSelect.add(new Option(getName(id), id));
        endSelect.add(new Option(getName(id), id));
    });
}


// name for a node, or its id if it has no name yet
function getName(id) {
    return nodeNames[id] || id;
}


// draw the route on the map
function drawRoute(graphEdges, path) {

    // remove the old route
    const oldRoute = mapSvg.querySelector("#route-layer");
    if (oldRoute) oldRoute.remove();

    const routeLayer = document.createElementNS(SVG_NS, "g");
    routeLayer.setAttribute("id", "route-layer");
    mapSvg.appendChild(routeLayer);

    const points = [];

    for (let i = 0; i < path.length - 1; i++) {

        // the edge between these two nodes
        const edge = graphEdges
            .filter(e => e.from === path[i] && e.to === path[i + 1])
            .sort((a, b) => a.distance - b.distance)[0];

        points.push(`${nodes[path[i]].x},${nodes[path[i]].y}`);

        // follow the drawn edge so the line bends with the hallway
        const step = edge.startPosition < edge.endPosition ? 2 : -2;
        let position = edge.startPosition;

        while (step > 0 ? position <= edge.endPosition : position >= edge.endPosition) {
            const point = edge.path.getPointAtLength(position);
            points.push(`${point.x},${point.y}`);
            position += step;
        }
    }

    const lastNode = nodes[path[path.length - 1]];
    points.push(`${lastNode.x},${lastNode.y}`);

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
    addDot(routeLayer, lastNode, "#d82828");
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


// show the route as text under the dropdowns
function showRouteInfo(result) {

    const info = document.getElementById("routeInfo");

    if (!result) {
        info.textContent = "No route found.";
        return;
    }

    // only list real places, not junctions
    const stops = result.path
        .filter(id => !id.includes("-J-"))
        .map(id => getName(id));

    info.textContent =
        stops.join(" → ") + "  (" + Math.round(result.distance) + " map units)";
}


// start to loading the nav data
loadNavigationData().then(() => {

    zoomToNodes();

    const graphEdges = findNodesOnEdges();

    fillDropdowns();

    // run the route when Go is pressed
    document.getElementById("goButton").addEventListener("click", () => {

        const startNode = document.getElementById("startSelect").value;
        const endNode = document.getElementById("endSelect").value;

        const result = findShortestPath(graphEdges, startNode, endNode);

        if (result) {
            drawRoute(graphEdges, result.path);
        }

        showRouteInfo(result);
    });

});
