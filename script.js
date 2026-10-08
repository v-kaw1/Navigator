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
                distance: path.getTotalLength()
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
                distance: distance
            });

            // reverse dir
            graphEdges.push({
                id: `${edge.id}-${i + 1}-reverse`,
                from: end.id,
                to: start.id,
                distance: distance
            });
        }
    });


    console.log("Graph edges:", graphEdges);

    return graphEdges;
}


// start to loading the nav data
loadNavigationData().then(() => {

    const graphEdges = findNodesOnEdges();

});