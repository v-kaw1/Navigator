console.log("script loaded");

const map = document.getElementById("mapImage");
const canvas = document.getElementById("canvasMap");
const ctx = canvas.getContext("2d");

// landmark nodes
const landmarks = {
    MAIN_ENTRANCE: { x: 1715, y: 1095 },
    MAIN_FL_ELEVATOR: { x:1720, y: 1200},
    MAIN_FL_WC: {x: 1749, y: 1261},
    STUDENT_SUCCESS: { x: 1898, y: 1145 },
    BOOKSTORE: { x: 1894, y: 1250 },
    HA120: { x: 2140, y: 1206 },
    LIBRARY_ENTRANCE: { x: 2102, y: 914 },
    SOUTH_ENTRANCE: { x: 2084, y: 1362 }
};

map.onload = function () {

    canvas.width = map.width;
    canvas.height = map.height;

    drawLandmarks();
};

function drawLandmarks() {

    for (let key in landmarks) {

        const node = landmarks[key];

        ctx.beginPath();
        ctx.arc(node.x, node.y, 6, 0, Math.PI * 2);
        ctx.fillStyle = "red";
        ctx.fill();
    }

}

// Used this to easily get a copy/paste log for my nodes
canvas.addEventListener("click", function (event) {

    const rect = canvas.getBoundingClientRect();

    const x = Math.floor(event.clientX - rect.left);
    const y = Math.floor(event.clientY - rect.top);

    ctx.beginPath();
    ctx.arc(x, y, 6, 0, Math.PI * 2);
    ctx.fillStyle = "blue";
    ctx.fill();
    console.log(`NODE_NAME: { x: ${x}, y: ${y} },`);
});