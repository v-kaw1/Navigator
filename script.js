console.log("script loaded");

// nodes
const nodes = {};


// edges
const edges = [];


// Load navigation data from HA.svg
async function loadNavigationData() {

    const response = await fetch("maps/HA.svg");
    const svgText = await response.text();

    const parser = new DOMParser();
    const svg = parser.parseFromString(svgText, "image/svg+xml");

    // nav layers
    const nodeLayer = [...svg.querySelectorAll("g")].find(
        layer => layer.getAttribute("inkscape:label") === "Navigation - Nodes"
    );

    const edgeLayer = [...svg.querySelectorAll("g")].find(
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
                distance: path.getTotalLength() // this gives the length of the paths
            });
        });
    }


    console.log("Navigation nodes:", nodes);
    console.log("Navigation edges:", edges);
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


// Find which nodes are on each edge
function findNodesOnEdges() {

    edges.forEach(edge => {

        const connectedNodes = [];

        for (const [nodeId, node] of Object.entries(nodes)) {

            const result = findClosestPositionOnPath(edge.path, node);

            //  if it is close, node is considered part of path
            if (result.distance <= 10) {

                connectedNodes.push({
                    id: nodeId,
                    position: result.position,
                    distanceToPath: result.distance
                });
            }
        }

        // sort nodes in the order they show up on path
        connectedNodes.sort((a, b) => a.position - b.position);

        console.log(edge.id, connectedNodes);
    });
}


// start to loading the navig data
loadNavigationData().then(() => {
    findNodesOnEdges();
});