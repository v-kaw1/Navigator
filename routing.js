// length of a line made of points
function lineLength(points) {

    let length = 0;

    for (let i = 0; i < points.length - 1; i++) {
        const dx = points[i + 1][0] - points[i][0];
        const dy = points[i + 1][1] - points[i][1];
        length += Math.sqrt(dx * dx + dy * dy);
    }

    return length;
}


// turn the edges from the data file into graph edges (both directions)
function buildGraphEdges(edges) {

    const graphEdges = [];

    edges.forEach(edge => {

        const distance = lineLength(edge.points);

        // forward dir
        graphEdges.push({
            id: `${edge.id}-forward`,
            from: edge.from,
            to: edge.to,
            distance: distance,
            points: edge.points
        });

        // reverse dir
        graphEdges.push({
            id: `${edge.id}-reverse`,
            from: edge.to,
            to: edge.from,
            distance: distance,
            points: [...edge.points].reverse()
        });
    });

    return graphEdges;
}


// Find the shortest path between two nodes
function findShortestPath(nodes, graphEdges, startNode, endNode) {

    const distances = {};
    const previous = {};
    const unvisited = new Set(Object.keys(nodes));

    // set all distances to infinity
    for (const nodeId of Object.keys(nodes)) {
        distances[nodeId] = Infinity;
        previous[nodeId] = null;
    }

    // distance from the starting node to itself is 0
    distances[startNode] = 0;


    while (unvisited.size > 0) {

        // Find unvisited node with the smallest distance
        let currentNode = null;
        let smallestDistance = Infinity;

        for (const nodeId of unvisited) {

            if (distances[nodeId] < smallestDistance) {

                smallestDistance = distances[nodeId];
                currentNode = nodeId;
            }
        }

        // Stop if no more reachable node
        if (currentNode === null) {
            break;
        }

        // Stop when reached the destinationn
        if (currentNode === endNode) {
            break;
        }

        unvisited.delete(currentNode);


        // find all edges connected to the current node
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


    // Build  shortest path
    const path = [];

    let currentNode = endNode;

    while (currentNode !== null) {

        path.unshift(currentNode);

        currentNode = previous[currentNode];
    }


    // Check if a path  actually found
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

// closest node of a type by walking distance
function findNearest(nodes, graphEdges, startNode, type) {

    let best = null;

    Object.values(nodes)
        .filter(node => node.type === type && node.id !== startNode)
        .forEach(node => {

            const result = findShortestPath(nodes, graphEdges, startNode, node.id);

            if (result && (!best || result.distance < best.distance)) {
                best = result;
            }
        });

    return best;
}