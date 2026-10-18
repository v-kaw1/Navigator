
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
 
 
// start to loading the nav data 
loadNavigationData().then(() => { 
 
    const graphEdges = findNodesOnEdges(); 
 
    // testing the shortest path function
    findShortestPath( 
        graphEdges, 
        "HA-E-1", 
        "HA120" 
    ); 
 
});

