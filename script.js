console.log("script loaded");

// Navigation nodes
const nodes = {};


// Navigation edges
const edges = [];


// Load navigation nodes from HA.svg
async function loadNavigationNodes() {

    const response = await fetch("maps/HA.svg");
    const svgText = await response.text();

    const parser = new DOMParser();
    const svg = parser.parseFromString(svgText, "image/svg+xml");

    const nodeLayer = [...svg.querySelectorAll("g")].find(
        layer => layer.getAttribute("inkscape:label") === "Navigation - Nodes"
    );

    if (!nodeLayer) {
        console.error("Navigation - Nodes layer not found.");
        return;
    }

    const circles = nodeLayer.querySelectorAll("circle");

    circles.forEach(circle => {

        const id = circle.getAttribute("inkscape:label");

        if (!id) return;

        nodes[id] = {
            x: parseFloat(circle.getAttribute("cx")),
            y: parseFloat(circle.getAttribute("cy"))
        };
    });

    console.log("Navigation nodes:", nodes);
}


// Map set-up
const map = document.getElementById("mapImage");


// Load navigation data
loadNavigationNodes();