console.log("script loaded");

// Navigation nodes
const nodes = {};


// Navigation edges
const edges = [];


// Load navigation data from HA.svg
async function loadNavigationData() {

    const response = await fetch("maps/HA.svg");
    const svgText = await response.text();

    const parser = new DOMParser();
    const svg = parser.parseFromString(svgText, "image/svg+xml");


    // navigation layers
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
                distance: path.getTotalLength() //this gives the length of the paths
            });
        });
    }


    console.log("Navigation nodes:", nodes);
    console.log("Navigation edges:", edges);
}


// begin loading the navig data
loadNavigationData();