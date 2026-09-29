console.log("script loaded");

// Navigation nodes
const nodes = {

    // Exterior entrances / exits
    "HA-E-2": {
        name: "Exterior Entrance 2",
        x: 0,
        y: 0
    },

    "HA-E-3": {
        name: "Exterior Entrance 3",
        x: 0,
        y: 0
    },

    "HA-E-4": {
        name: "Exterior Entrance 4",
        x: 0,
        y: 0
    },

    // Stairs / lift
    "HA-F1-STAIRS-1": {
        name: "Stairs 1",
        x: 0,
        y: 0
    },

    "HA-F1-STAIRS-2": {
        name: "Stairs 2",
        x: 0,
        y: 0
    },

    "HA-F1-STAIRS-3": {
        name: "Stairs 3",
        x: 0,
        y: 0
    },

    "HA-F1-LIFT": {
        name: "Lift",
        x: 0,
        y: 0
    },

    // Junctions
    "HA-F1-J-1": {
        name: "Junction 1",
        x: 0,
        y: 0
    },

    "HA-F1-J-2": {
        name: "Junction 2",
        x: 0,
        y: 0
    },

    "HA-F1-J-3": {
        name: "Junction 3",
        x: 0,
        y: 0
    },

    "HA-F1-J-4": {
        name: "Junction 4",
        x: 0,
        y: 0
    },

    "HA-F1-J-5": {
        name: "Junction 5",
        x: 0,
        y: 0
    },

    "HA-F1-J-6": {
        name: "Junction 6",
        x: 0,
        y: 0
    },

    "HA-F1-J-7": {
        name: "Junction 7",
        x: 0,
        y: 0
    },

    // destinations
    "HA-F1-WS-F": {
        name: "Women's Washroom",
        x: 0,
        y: 0
    },

    "HA-F1-WS-M": {
        name: "Men's Washroom",
        x: 0,
        y: 0
    },

    "HA-F1-SSC": {
        name: "Student Success Centre",
        x: 0,
        y: 0
    },

    "HA108": {
        name: "Bookstore",
        x: 0,
        y: 0
    },

    "HA120": {
        name: "HA120",
        x: 0,
        y: 0
    },

    "HA-F1-L-E-1": {
        name: "Library Entrance",
        x: 0,
        y: 0
    }
};


// Navigation edges
const edges = [


];


// Map set-up
const map = document.getElementById("mapImage");
const canvas = document.getElementById("canvasMap");
const ctx = canvas.getContext("2d");


// nodes
function drawNodes() {

    for (const id in nodes) {

        const node = nodes[id];

        ctx.beginPath();
        ctx.arc(node.x, node.y, 6, 0, Math.PI * 2);

        ctx.fillStyle = "red";
        ctx.fill();
    }
}


map.onload = function () {

    canvas.width = map.width;
    canvas.height = map.height;

    drawNodes();
};