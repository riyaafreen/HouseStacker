const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");
// Background Image
const cityBG = new Image();
cityBG.src = "assets/background/city.png";

canvas.width = window.innerWidth;
canvas.height = window.innerHeight;


// --- Game State Management ---
let gameState = "START"; // Options: "START", "PLAYING", "GAMEOVER"


// --- Audio Synthesizer Engine ---
const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
let noiseBuffer = null;
let windNode = null;


// Helper to create white noise for wind and collapse effects
function createNoiseBuffer() {
    const bufferSize = audioCtx.sampleRate * 2;
    const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
    const output = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
        output[i] = Math.random() * 2 - 1;
    }
    return buffer;
}


function startWindNoise() {
    if (!noiseBuffer) noiseBuffer = createNoiseBuffer();
    if (windNode) return; // Already playing
   
    const noiseSrc = audioCtx.createBufferSource();
    noiseSrc.buffer = noiseBuffer;
    noiseSrc.loop = true;
   
    const filter = audioCtx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 350; // Deep, rustling wind


    const gain = audioCtx.createGain();
    gain.gain.value = 0.15; // Light background noise


    noiseSrc.connect(filter).connect(gain).connect(audioCtx.destination);
    noiseSrc.start();
    windNode = noiseSrc;
}


function playSound(type) {
    if (audioCtx.state === 'suspended') audioCtx.resume();
   
    const osc = audioCtx.createOscillator();
    const gainNode = audioCtx.createGain();
   
    if (type === "place" || type === "perfect") {
        osc.connect(gainNode);
        gainNode.connect(audioCtx.destination);
    }


    if (type === "place") {
        osc.type = "sine";
        osc.frequency.setValueAtTime(300, audioCtx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(150, audioCtx.currentTime + 0.15);
        gainNode.gain.setValueAtTime(0.3, audioCtx.currentTime);
        gainNode.gain.linearRampToValueAtTime(0, audioCtx.currentTime + 0.15);
        osc.start();
        osc.stop(audioCtx.currentTime + 0.15);
    } else if (type === "perfect") {
        osc.type = "triangle";
        osc.frequency.setValueAtTime(600, audioCtx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(900, audioCtx.currentTime + 0.2);
        gainNode.gain.setValueAtTime(0.4, audioCtx.currentTime);
        gainNode.gain.linearRampToValueAtTime(0, audioCtx.currentTime + 0.2);
        osc.start();
        osc.stop(audioCtx.currentTime + 0.2);
    } else if (type === "collapse") {
        // --- NEW: Building Collapse Rumble Sound ---
        if (!noiseBuffer) noiseBuffer = createNoiseBuffer();
        const noiseSrc = audioCtx.createBufferSource();
        noiseSrc.buffer = noiseBuffer;
       
        const filter = audioCtx.createBiquadFilter();
        filter.type = "lowpass";
        filter.frequency.setValueAtTime(1000, audioCtx.currentTime);
        filter.frequency.exponentialRampToValueAtTime(50, audioCtx.currentTime + 1.5);
       
        const noiseGain = audioCtx.createGain();
        noiseGain.gain.setValueAtTime(1.0, audioCtx.currentTime);
        noiseGain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 1.5);
       
        noiseSrc.connect(filter).connect(noiseGain).connect(audioCtx.destination);
        noiseSrc.start();
    }
}


// Game Variables
let score = 0;
let cameraY = 0;
let shake = 0;
let craneOffsetY = 0;
const BLOCK_SIZE = 100;
const houseColors = ["#E53935", "#1E88E5", "#43A047", "#FB8C00", "#8E24AA", "#00ACC1"];


let particles = [];
let debris = [];
let clouds = [];
let birds = [];
let blocks = [];


let trolleyX = canvas.width / 2;
let trolleySpeed = 4;
let currentBlock = {};


// --- NEW: Animated Disney-Style Pixel Skyline Layers ---
const skylineLayers = [
    { color: "#1B1035", speed: 0.1, buildings: [] }, // Deep Night Purple
    { color: "#3A1C54", speed: 0.3, buildings: [] }, // Magenta
    { color: "#6A2C5A", speed: 0.6, buildings: [] }  // Twilight Pink
];


function initGame() {
    score = 0;
    cameraY = 0;
    shake = 0;
    craneOffsetY = 0;
    trolleyX = canvas.width / 2;
    particles = [];
    debris = [];
   
    currentBlock = {
        x: 0,
        y: canvas.height - 260,
        width: BLOCK_SIZE,
        height: BLOCK_SIZE
    };


    blocks = [{
        x: canvas.width/2 - BLOCK_SIZE/2,
        y: canvas.height - 180,
        width: BLOCK_SIZE,
        height: BLOCK_SIZE,
        vy: 0,
        rotation: 0
    }];


    // Generate Magical Pixel Skyline
    skylineLayers.forEach(layer => {
        layer.buildings = [];
        for (let i = 0; i < 60; i++) {
            layer.buildings.push({
                x: i * 60,
                width: 30 + Math.random() * 40,
                height: 100 + Math.random() * 300
            });
        }
    });


    // Generate Clouds & Birds
    clouds = [];
    for(let i=0; i<8; i++){
        clouds.push({
            x: Math.random() * canvas.width,
            y: 50 + Math.random() * 200,
            size: 30 + Math.random() * 40,
            speed: 0.3 + Math.random() * 0.5
        });
    }


    birds = [];
    for(let i=0; i<15; i++){
        birds.push({
            x: Math.random() * canvas.width,
            y: 80 + Math.random() * 120,
            speed: 1 + Math.random()
        });
    }
}


function drawClouds(){
    clouds.forEach(cloud=>{
        cloud.x += cloud.speed;
        if(cloud.x > canvas.width + 100){ cloud.x = -100; }
        ctx.fillStyle = "rgba(255, 230, 240, 0.6)"; // Slightly pinkish magical clouds
        ctx.beginPath();
        ctx.arc(cloud.x, cloud.y, cloud.size, 0, Math.PI*2);
        ctx.arc(cloud.x+35, cloud.y, cloud.size*0.8, 0, Math.PI*2);
        ctx.arc(cloud.x+70, cloud.y, cloud.size, 0, Math.PI*2);
        ctx.fill();
    });
}





function drawDebris(){
    for(let i = debris.length-1; i >= 0; i--){
        const d = debris[i];
        d.vy += 0.8;
        d.y += d.vy;
        d.rotation += 0.1;
        ctx.save();
        ctx.translate(d.x + d.width/2, d.y + d.height/2);
        ctx.rotate(d.rotation);
       
        ctx.fillStyle = houseColors[Math.floor(score / 5) % houseColors.length];
        ctx.fillRect(-d.width/2, -d.height/2, d.width, d.height);
        ctx.restore();
        if(d.y > canvas.height + 200){ debris.splice(i,1); }
    }
}


function drawParticles(){
    for(let i = particles.length - 1; i >= 0; i--){
        const p = particles[i];
        p.x += p.dx; p.y += p.dy;
        p.life--;
        ctx.fillStyle = "gold";
        ctx.fillRect(p.x, p.y, 4, 4);
        if(p.life <= 0){ particles.splice(i,1); }
    }
}


function drawHouse(x,y,w,h, index){
    ctx.save();
   
    // Allow rotation for the collapse animation
    if (gameState === "GAMEOVER") {
        ctx.translate(x + w/2, y + h/2);
        ctx.rotate(blocks[index].rotation || 0);
        ctx.translate(-(x + w/2), -(y + h/2));
    }


    const colorIndex = index !== undefined ? Math.floor(index / 5) % houseColors.length : Math.floor(score / 5) % houseColors.length;
    ctx.fillStyle = houseColors[colorIndex];
    ctx.fillRect(x,y,w,h);


    ctx.fillStyle = "#FFD178";
    ctx.fillRect(x,y,w,8);


    const winW = Math.floor(w*0.22);
    const winH = Math.floor(h*0.28);
    const winX1 = x + Math.floor(w*0.1);
    const winX2 = x + w - winW - Math.floor(w*0.1);
    const winY = y + Math.floor(h*0.25);


    ctx.fillStyle = "#2D2E4A";
    ctx.fillRect(winX1-4,winY-4,winW+8,winH+8);
    ctx.fillRect(winX2-4,winY-4,winW+8,winH+8);


    ctx.fillStyle = "#7EC8FF";
    ctx.fillRect(winX1,winY,winW,winH);
    ctx.fillRect(winX2,winY,winW,winH);


    ctx.strokeStyle = "#2D2E4A";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(winX1+winW/2,winY);
    ctx.lineTo(winX1+winW/2,winY+winH);
    ctx.moveTo(winX2+winW/2,winY);
    ctx.lineTo(winX2+winW/2,winY+winH);
    ctx.stroke();
   
    ctx.restore();
}


function drawStartScreen() {
    ctx.fillStyle = "rgba(20, 10, 30, 0.85)";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#FFD60A";
    ctx.font = "bold 64px Courier New"; // Pixel-ish font
    ctx.textAlign = "center";
    ctx.fillText("HouseStacker", canvas.width / 2, canvas.height / 2 - 40);
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "24px Courier New";
    ctx.fillText("Click anywhere or Spacebar to Play", canvas.width / 2, canvas.height / 2 + 40);
    ctx.textAlign = "left";
}


function drawGameOverScreen() {
    ctx.fillStyle = "rgba(40, 10, 20, 0.85)";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
   
    ctx.fillStyle = "#FF5555";
    ctx.font = "bold 64px Courier New";
    ctx.textAlign = "center";
    ctx.fillText("GAME OVER", canvas.width / 2, canvas.height / 2 - 60);
   
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "bold 40px Courier New";
    ctx.fillText("Final Score: " + score, canvas.width / 2, canvas.height / 2 + 10);
   
    ctx.fillStyle = "#AAAAAA";
    ctx.font = "24px Courier New";
    ctx.fillText("Click or press Spacebar to Restart", canvas.width / 2, canvas.height / 2 + 70);
    ctx.textAlign = "left";
}


function draw(){
    ctx.clearRect(0, 0, canvas.width, canvas.height);


    // Magical Twilight Sky Gradient
    const sky = ctx.createLinearGradient(0, 0, 0, canvas.height);
    sky.addColorStop(0, "#0F0C29");
    sky.addColorStop(0.5, "#302B63");
    sky.addColorStop(1, "#24243E");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, canvas.width, canvas.height);


    // Draw background image (scaled to cover full canvas, anchored to bottom)
    if (cityBG.complete && cityBG.naturalWidth > 0) {
        const imgRatio = cityBG.naturalWidth / cityBG.naturalHeight;
        const canvasRatio = canvas.width / canvas.height;

        let drawWidth, drawHeight;
        if (canvasRatio > imgRatio) {
            // Canvas is relatively wider than the image -> fit width, overscale height
            drawWidth = canvas.width;
            drawHeight = canvas.width / imgRatio;
        } else {
            // Canvas is relatively taller/narrower -> fit height, overscale width
            drawHeight = canvas.height;
            drawWidth = canvas.height * imgRatio;
        }

        const drawX = (canvas.width - drawWidth) / 2; // center horizontally
        const drawY = canvas.height - drawHeight;      // anchor to bottom

        ctx.drawImage(cityBG, drawX, drawY, drawWidth, drawHeight);
    }

// Clouds above buildings
drawClouds();

drawDebris();
drawParticles();

    // Ground
    ctx.fillStyle = "#0A0815"; // Dark ground for contrast
    ctx.fillRect(0, canvas.height - 100, canvas.width, 100);


    ctx.save();
    const shakeX = (Math.random() - 0.5) * shake;
    const shakeY = (Math.random() - 0.5) * shake;
    ctx.translate(shakeX, cameraY + shakeY);
    shake *= 0.9;


    // --- NEW: Physics for Collapse Animation ---
    if (gameState === "GAMEOVER") {
        blocks.forEach(block => {
            block.vy = (block.vy || 0) + 0.4; // Gravity
            block.y += block.vy;
            block.rotation = (block.rotation || 0) + (Math.random() * 0.04 - 0.02);
        });
    }


    blocks.forEach((block, index) => {
        drawHouse(block.x, block.y, block.width, block.height, index);
    });


    const craneCenterX = canvas.width / 2;


    // CRANE TOWER & ARM
    ctx.fillStyle = "#444";
    ctx.fillRect(craneCenterX + 250, -craneOffsetY, 20, 250);
    ctx.fillRect(craneCenterX - 250, 20 - craneOffsetY, 520, 15);


    if (gameState === "PLAYING") {
        trolleyX += trolleySpeed;
        if(trolleyX < craneCenterX - 250 || trolleyX > craneCenterX + 250){
            trolleySpeed *= -1;
        }
        currentBlock.x = trolleyX - currentBlock.width / 2;
    }


    // TROLLEY & CABLE
    ctx.fillStyle = "#222";
    ctx.fillRect(trolleyX - 20, 15 - craneOffsetY, 40, 20);
    ctx.beginPath();
    ctx.moveTo(trolleyX, 35 - craneOffsetY);
    ctx.lineTo(trolleyX, currentBlock.y + BLOCK_SIZE/2 - craneOffsetY);
    ctx.strokeStyle = "#111";
    ctx.lineWidth = 4;
    ctx.stroke();


    // HOOK
    ctx.beginPath();
    ctx.arc(trolleyX, currentBlock.y, 12, 0, Math.PI * 2);
    ctx.fillStyle = "gold";
    ctx.fill();


    // Only draw current block if not game over
    if (gameState !== "GAMEOVER") {
        drawHouse(currentBlock.x, currentBlock.y, currentBlock.width, currentBlock.height);
    }
     
    ctx.restore();


    if (gameState === "PLAYING" || gameState === "START") {
        ctx.fillStyle = "white";
        ctx.font = "bold 30px Courier New";
        ctx.fillText("Score: " + score, 20, 50);
    }


    if (gameState === "START") drawStartScreen();
    if (gameState === "GAMEOVER") drawGameOverScreen();


    requestAnimationFrame(draw);
}


function placeBlock(){
    if(gameState !== "PLAYING") return;


    const lastBlock = blocks[blocks.length - 1];
    let overlap = Math.min(currentBlock.x + currentBlock.width, lastBlock.x + lastBlock.width) - Math.max(currentBlock.x, lastBlock.x);
   
    if(overlap > lastBlock.width - 10) overlap = lastBlock.width;
    const cutWidth = currentBlock.width - overlap;


    if(overlap <= 0){
        // --- NEW: Trigger Game Over Sequence ---
        gameState = "GAMEOVER";
        shake = 20; // Big screen shake
        playSound("collapse");
       
        // Push the current block into debris so it falls too
        debris.push({
            x: currentBlock.x,
            y: currentBlock.y,
            width: currentBlock.width,
            height: currentBlock.height,
            vy: 0,
            rotation: 0
        });
        return;
    }
   
    if(overlap >= lastBlock.width - 5){
        playSound("perfect");
        for(let i=0; i<20; i++){
            particles.push({
                x: currentBlock.x + overlap/2,
                y: currentBlock.y,
                dx: (Math.random()-0.5)*4,
                dy: (Math.random()-0.5)*4,
                life: 40
            });
        }
    } else {
        playSound("place");
    }


    if(cutWidth > 0){
        debris.push({
            x: currentBlock.x < lastBlock.x ? currentBlock.x : lastBlock.x + overlap,
            y: currentBlock.y,
            width: cutWidth,
            height: BLOCK_SIZE,
            vy: 0,
            rotation: 0
        });
    }


    const newBlock = {
        x: lastBlock.x + (lastBlock.width - overlap)/2,
        y: lastBlock.y - BLOCK_SIZE,
        width: overlap,
        height: BLOCK_SIZE,
        vy: 0,
        rotation: 0
    };


    blocks.push(newBlock);
    shake = 8;
   
    if(newBlock.y < 250){
        cameraY += 80;
        craneOffsetY += 80;
    }  
   
    score++;


    currentBlock = {
        x: canvas.width/2 - overlap/2,
        y: newBlock.y - BLOCK_SIZE,
        width: overlap,
        height: BLOCK_SIZE
    };
}


function handleInput() {
    if (gameState === "START" || gameState === "GAMEOVER") {
        initGame();
        gameState = "PLAYING";
        if (audioCtx.state === 'suspended') audioCtx.resume();
        startWindNoise(); // Start the background wind
    } else {
        placeBlock();
    }
}


window.addEventListener("keydown", (e) => {
    if(e.code === "Space") handleInput();
});
window.addEventListener("click", handleInput);


// Initialize setup and start loop
initGame();
draw();
 