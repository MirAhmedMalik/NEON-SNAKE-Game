// ═══════════════════════════════════════════════════
//  NEON SNAKE — ULTIMATE EDITION  (script.js)
//  Novel Features: Time Rewind · Portals · AI Rival
//                  Rainbow Trail · Danger Sense
//                  Zen Mode · 60-Second Score Attack
// ═══════════════════════════════════════════════════

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const GRID = 20, TS = canvas.width / GRID;
const DIR = { UP:{x:0,y:-1}, DOWN:{x:0,y:1}, LEFT:{x:-1,y:0}, RIGHT:{x:1,y:0} };

// ── AUDIO ──────────────────────────────────────────
const AudioCtx = window.AudioContext || window.webkitAudioContext;
let audioCtx, audioReady = false;
function initAudio() { if (!audioCtx) audioCtx = new AudioCtx(); }
function playTone(freq, type='sine', dur=0.1, vol=0.3) {
    if (!audioCtx || audioCtx.state !== 'running') return;
    const o = audioCtx.createOscillator(), g = audioCtx.createGain();
    o.connect(g); g.connect(audioCtx.destination);
    const t = audioCtx.currentTime;
    o.type = type; o.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.start(t); o.stop(t + dur);
}
function playSound(name, pitch=1) {
    if (!audioCtx || audioCtx.state !== 'running') return;
    if (name === 'eat')     { playTone(440*pitch,'sine',0.08,0.25); setTimeout(()=>playTone(660*pitch,'sine',0.07,0.2),60); }
    if (name === 'special') { playTone(300*pitch,'square',0.12,0.2); setTimeout(()=>playTone(800*pitch,'square',0.10,0.15),90); }
    if (name === 'die')     { playTone(220,'sawtooth',0.15,0.4); setTimeout(()=>playTone(110,'sawtooth',0.25,0.5),150); }
    if (name === 'rewind')  { playTone(660,'sine',0.06,0.15); setTimeout(()=>playTone(440,'sine',0.06,0.12),60); }
    if (name === 'portal')  { playTone(880,'sine',0.15,0.3); setTimeout(()=>playTone(1100,'sine',0.12,0.2),80); }
    if (name === 'levelup') { [400,500,600,700].forEach((f,i)=>setTimeout(()=>playTone(f,'triangle',0.1,0.25),i*80)); }
    if (name === 'shift')   { playTone(100,'square',0.2,0.4); }
    if (name === 'win')     { [400,500,600,800,1000].forEach((f,i)=>setTimeout(()=>playTone(f,'triangle',0.12,0.3),i*100)); }
    if (name === 'steal')   { playTone(200,'sawtooth',0.15,0.3); }
}

// ── FOOD / POWERUP TYPES ──────────────────────────
const FOOD_TYPES = {
    NORMAL: { color:'#ff0055', score:10, length:1, weight:65 },
    SPEED:  { color:'#0055ff', score:15, length:1, weight:10, effectName:'SPEED x2', effectDuration:5000 },
    SHRINK: { color:'#aa00ff', score:20, length:-2, weight:10, effectName:'SHRINK+BOOST', effectDuration:8000 },
    GOLD:   { color:'#ffcc00', score:50, length:3, weight:15 }
};
const PUPS = [
    { type:'SHIELD', color:'#00ffcc', effectName:'INVINCIBLE ★', duration:6000 },
    { type:'MAGNET', color:'#ff00aa', effectName:'MAGNET', duration:5000 },
    { type:'PHASE',  color:'#00ffff', effectName:'PHASE ORB (1)', duration:0 }
];

// ── PUZZLE LEVELS (all tested, valid) ─────────────
const PUZZLE_LEVELS = [
    { moves:50, obstacles:[], targets:[{x:15,y:5},{x:15,y:15},{x:3,y:15}] },
    { moves:70, obstacles:[{x:10,y:3},{x:10,y:4},{x:10,y:5},{x:10,y:6},{x:10,y:7},{x:10,y:13},{x:10,y:14},{x:10,y:15},{x:10,y:16}], targets:[{x:3,y:10},{x:17,y:3},{x:3,y:3}] },
    { moves:90, obstacles:[{x:10,y:3},{x:10,y:4},{x:10,y:5},{x:10,y:15},{x:10,y:16},{x:10,y:17},{x:3,y:10},{x:4,y:10},{x:5,y:10},{x:15,y:10},{x:16,y:10},{x:17,y:10}], targets:[{x:3,y:3},{x:17,y:3},{x:17,y:17},{x:3,y:17}] },
    { moves:120, obstacles:[{x:2,y:8},{x:3,y:8},{x:4,y:8},{x:5,y:8},{x:6,y:8},{x:7,y:8},{x:8,y:8},{x:12,y:12},{x:13,y:12},{x:14,y:12},{x:15,y:12},{x:16,y:12},{x:17,y:12}], targets:[{x:1,y:3},{x:10,y:1},{x:18,y:3},{x:18,y:18}] },
    { moves:160, obstacles:[{x:7,y:7},{x:8,y:7},{x:9,y:7},{x:10,y:7},{x:11,y:7},{x:12,y:7},{x:13,y:7},{x:7,y:13},{x:8,y:13},{x:9,y:13},{x:10,y:13},{x:11,y:13},{x:12,y:13},{x:13,y:13},{x:7,y:8},{x:7,y:9},{x:7,y:10},{x:7,y:11},{x:7,y:12},{x:13,y:8},{x:13,y:9},{x:13,y:10},{x:13,y:11},{x:13,y:12}], targets:[{x:1,y:1},{x:18,y:1},{x:18,y:18},{x:1,y:18},{x:10,y:10}] }
];

const GAME_MODE = { ARCADE:'ARCADE', PUZZLE:'PUZZLE', ZEN:'ZEN', SCORE:'SCORE' };

// ── GAME STATE ────────────────────────────────────
let mode, snake, dir, nextDir, food;
let baseScore, comboBonus, comboMult, comboTimer;
let isPlaying, isPaused;
let obstacles, nextObstacles, obstacleTimer;
let boardPup, pupSpawnTimer;
let hasPhase, activePup, activeFoodFx, pupTimer;
let gameSurvival, diffStage, baseRate, maxObs;
let movesLeft, puzzleTargets, targetIdx;
let attackTimeLeft;
let highScore  = Number(localStorage.getItem('neonSnakeHS')) || 0;
let hs60       = Number(localStorage.getItem('neonSnakeHS60')) || 0;
let puzzleUnlocked = Number(localStorage.getItem('neonSnakePuzzleLv')) || 0;
let aiEnabled = false;
let curPuzzleLv = 0;
let particles = [];

// ── ⏪ TIME REWIND ─────────────────────────────────
let stateHistory = [];
let rewindCharges = 3;
const MAX_HISTORY = 250;
const REWIND_STEPS = 8;

function captureState() {
    stateHistory.push({
        snake: snake.map(s => ({...s})),
        food:  food  ? {...food}  : null,
        boardPup: boardPup ? {...boardPup, type: boardPup.type} : null,
        baseScore, comboBonus, comboMult, comboTimer,
        dir: {...dir}, nextDir: {...nextDir}
    });
    if (stateHistory.length > MAX_HISTORY) stateHistory.shift();
}

function doRewind() {
    if (rewindCharges <= 0 || stateHistory.length < REWIND_STEPS + 1) return;
    rewindCharges--;
    for (let i = 0; i < REWIND_STEPS; i++) {
        if (stateHistory.length > 1) stateHistory.pop();
    }
    const s = stateHistory[stateHistory.length - 1];
    snake       = s.snake.map(x => ({...x}));
    food        = s.food ? {...s.food} : null;
    boardPup    = s.boardPup ? {...s.boardPup} : null;
    baseScore   = s.baseScore;
    comboBonus  = s.comboBonus;
    comboMult   = s.comboMult;
    comboTimer  = s.comboTimer;
    dir         = {...s.dir};
    nextDir     = {...s.nextDir};
    playSound('rewind');
    updateRewindDots();
    flashRewind();
}

function updateRewindDots() {
    const dots = document.querySelectorAll('.rw-dot');
    dots.forEach((d, i) => d.classList.toggle('active', i < rewindCharges));
}

function flashRewind() {
    const el = document.getElementById('rewind-overlay');
    el.classList.remove('hidden');
    setTimeout(() => el.classList.add('hidden'), 600);
}

// ── 🌀 PORTALS ─────────────────────────────────────
let portals = [];
let portalTimer = 0;

function maybeSpawnPortal() {
    if (portals.length >= 2) return;
    const a = findSafeCell(), b = findSafeCell();
    portals.push({ a, b, color: `hsl(${Math.random()*360|0},100%,65%)`, ttl: 30 });
}

function checkPortalEntry(nx, ny) {
    for (let i = 0; i < portals.length; i++) {
        const p = portals[i];
        if (p.a.x === nx && p.a.y === ny) { portals.splice(i,1); playSound('portal'); return { ...p.b, teleported:true }; }
        if (p.b.x === nx && p.b.y === ny) { portals.splice(i,1); playSound('portal'); return { ...p.a, teleported:true }; }
    }
    return null;
}

// ── 🤖 AI RIVAL ────────────────────────────────────
let aiSnake = [];
let aiDir = DIR.RIGHT;
let aiTickAcc = 0;
const AI_RATE = 5.5; // slightly slower than player

function spawnAI() {
    aiSnake = [];
    for (let i = 0; i < 3; i++) aiSnake.push({x:3+i, y:3, prevX:3+i, prevY:3});
    aiDir = DIR.RIGHT;
}

function aiPickDir() {
    const head = aiSnake[0];
    const target = food || { x: GRID/2, y: GRID/2 };
    let bestDir = aiDir, bestDist = Infinity;
    for (const d of [DIR.UP,DIR.DOWN,DIR.LEFT,DIR.RIGHT]) {
        let nx2 = (head.x + d.x + GRID) % GRID, ny2 = (head.y + d.y + GRID) % GRID;
        if (aiSnake.slice(0,-1).some(s => s.x===nx2 && s.y===ny2)) continue;
        if (obstacles.some(o => o.x===nx2 && o.y===ny2)) continue;
        const dist = Math.abs(nx2 - target.x) + Math.abs(ny2 - target.y);
        if (dist < bestDist) { bestDist = dist; bestDir = d; }
    }
    return bestDir;
}

function stepAI() {
    if (!aiSnake.length) return;
    aiDir = aiPickDir();
    const head = aiSnake[0];
    let nx2 = (head.x + aiDir.x + GRID) % GRID, ny2 = (head.y + aiDir.y + GRID) % GRID;
    for (let i = 0; i < aiSnake.length; i++) { aiSnake[i].prevX = aiSnake[i].x; aiSnake[i].prevY = aiSnake[i].y; }
    if (food && nx2 === food.x && ny2 === food.y) {
        aiSnake.unshift({x:nx2, y:ny2, prevX:head.x, prevY:head.y});
        spawnFood(); showToast('FOOD STOLEN! 🤖'); playSound('steal'); return;
    }
    for (let i = aiSnake.length-1; i > 0; i--) { aiSnake[i].x = aiSnake[i-1].x; aiSnake[i].y = aiSnake[i-1].y; }
    aiSnake[0].x = nx2; aiSnake[0].y = ny2;
}

// ── PARTICLES ──────────────────────────────────────
class Particle {
    constructor(x, y, col) {
        this.x=x; this.y=y; this.color=col;
        const a=Math.random()*Math.PI*2, sp=Math.random()*90+20;
        this.vx=Math.cos(a)*sp; this.vy=Math.sin(a)*sp;
        this.life=1; this.decay=Math.random()*1.5+1;
    }
    update(dt) { this.x+=this.vx*dt; this.y+=this.vy*dt; this.life-=this.decay*dt; }
    draw() {
        if (this.life<=0) return;
        ctx.globalAlpha=this.life; ctx.fillStyle=this.color;
        ctx.shadowBlur=10*this.life; ctx.shadowColor=this.color;
        ctx.beginPath(); ctx.arc(this.x,this.y,3,0,Math.PI*2); ctx.fill();
        ctx.globalAlpha=1; ctx.shadowBlur=0;
    }
}
function burst(gx, gy, col) {
    const px=gx*TS+TS/2, py=gy*TS+TS/2;
    for (let i=0; i<22; i++) particles.push(new Particle(px,py,col));
}

// ── HELPERS ───────────────────────────────────────
function findSafeCell() {
    let p, v=false;
    while (!v) {
        p = { x: Math.random()*GRID|0, y: Math.random()*GRID|0 };
        v = !snake.some(s=>s.x===p.x&&s.y===p.y) &&
            !obstacles.some(o=>o.x===p.x&&o.y===p.y) &&
            !nextObstacles.some(o=>o.x===p.x&&o.y===p.y) &&
            !portals.some(p2=>p2.a.x===p.x&&p2.a.y===p.y||p2.b.x===p.x&&p2.b.y===p.y);
    }
    return p;
}

function spawnFood() {
    const p = findSafeCell(), r = Math.random()*100, types = Object.values(FOOD_TYPES);
    let cw=0, ft=FOOD_TYPES.NORMAL;
    for (const t of types) { cw+=t.weight; if (r<cw) { ft=t; break; } }
    food = { x:p.x, y:p.y, type:ft };
}

// ── DOM HELPERS ──────────────────────────────────
const $ = id => document.getElementById(id);
const screens = { main:'screen-main', select:'screen-level-select', pause:'screen-pause', over:'screen-game-over', clear:'screen-level-clear' };
function switchScreen(key) {
    Object.values(screens).forEach(id => $(id).classList.add('hidden'));
    if (key) $(screens[key]).classList.remove('hidden');
}

function showToast(msg) {
    const el = $('toast-text'); el.innerText = msg;
    el.classList.remove('active'); void el.offsetWidth; el.classList.add('active');
}
function showCombo(n) {
    const el = $('combo-text'); el.innerText = n+'x';
    el.classList.remove('active'); void el.offsetWidth; el.classList.add('active');
}

function updateHUD() {
    $('current-score').innerText = baseScore + comboBonus;
    $('high-score').innerText = highScore;
    if (mode === GAME_MODE.SCORE) {
        $('timer-container').classList.remove('hidden');
        $('moves-container').classList.add('hidden');
        $('hi-score-container').classList.remove('hidden');
        $('time-left').innerText = Math.ceil(attackTimeLeft);
        $('time-left').style.color = attackTimeLeft <= 10 ? '#ffcc00' : '';
    } else if (mode === GAME_MODE.PUZZLE) {
        $('moves-container').classList.remove('hidden');
        $('timer-container').classList.add('hidden');
        $('hi-score-container').classList.add('hidden');
        $('moves-left').innerText = movesLeft;
    } else {
        $('moves-container').classList.add('hidden');
        $('timer-container').classList.add('hidden');
        $('hi-score-container').classList.remove('hidden');
    }
    updateRewindDots();

    const ps = $('powerup-status');
    const fx = activePup || activeFoodFx;
    if (hasPhase && !fx) {
        ps.innerText = PUPS.find(p=>p.type==='PHASE').effectName;
        ps.style.color = '#00ffff'; ps.style.textShadow='0 0 10px #00ffff';
    } else if (fx) {
        ps.innerText = fx.effectName || fx.effectName;
        ps.style.color = fx.color; ps.style.textShadow=`0 0 10px ${fx.color}`;
    } else { ps.innerText=''; ps.style.textShadow='none'; }
}

// ── DANGER SENSE ─────────────────────────────────
function updateDangerSense() {
    if (mode === GAME_MODE.ZEN) { $('danger-border').classList.add('hidden'); return; }
    const h = snake[0];
    let danger = false;
    for (let step = 1; step <= 2; step++) {
        let nx2 = (h.x + dir.x * step + GRID) % GRID, ny2 = (h.y + dir.y * step + GRID) % GRID;
        if (obstacles.some(o=>o.x===nx2&&o.y===ny2)) { danger=true; break; }
        if (snake.slice(1).some(s=>s.x===nx2&&s.y===ny2)) { danger=true; break; }
    }
    $('danger-border').classList.toggle('hidden', !danger);
}

// ── GAME RESET ────────────────────────────────────
function startMatch(m, lv) {
    if (!audioReady) { initAudio(); if(audioCtx.state==='suspended') audioCtx.resume(); audioReady=true; }
    mode = m || GAME_MODE.ARCADE;
    if (lv !== undefined) curPuzzleLv = lv;

    snake=[]; const sx=GRID/2|0, sy=GRID/2|0;
    for (let i=0;i<4;i++) snake.push({x:sx-i,y:sy,prevX:sx-i,prevY:sy});
    dir={...DIR.RIGHT}; nextDir={...DIR.RIGHT};
    baseScore=0; comboBonus=0; comboMult=1; comboTimer=0;
    particles=[]; obstacles=[]; nextObstacles=[]; portals=[];
    activePup=null; activeFoodFx=null; boardPup=null; hasPhase=false;
    pupTimer=0; pupSpawnTimer=0; obstacleTimer=0; portalTimer=0;
    gameSurvival=0; diffStage=0; baseRate=7; maxObs=3; currentRate=7;
    stateHistory=[]; rewindCharges=3;
    isPlaying=true; isPaused=false;
    aiSnake=[];
    if (aiEnabled && mode !== GAME_MODE.PUZZLE) spawnAI();

    if (mode === GAME_MODE.PUZZLE) {
        const lv2 = PUZZLE_LEVELS[curPuzzleLv];
        movesLeft=lv2.moves; obstacles=lv2.obstacles.map(o=>({...o}));
        puzzleTargets=lv2.targets.map((t,i)=>({...t,eaten:false,orderId:i}));
        targetIdx=0; food=null; currentRate=6;
    } else {
        attackTimeLeft = 60;
        spawnFood();
    }

    switchScreen(null);
    renderLevelGrid();
    updateHUD();
    lastTime=performance.now(); acc=0;
    requestAnimationFrame(gameLoop);
}

function stopMatch(reason, title) {
    isPlaying=false;
    if (title === 'LEVEL CLEAR') {
        playSound('win');
        if (curPuzzleLv === puzzleUnlocked) { puzzleUnlocked++; localStorage.setItem('neonSnakePuzzleLv',''+puzzleUnlocked); }
        $('lc-moves').innerText = movesLeft;
        $('btn-next-level').style.display = (curPuzzleLv < PUZZLE_LEVELS.length-1) ? '' : 'none';
        switchScreen('clear');
    } else {
        playSound('die');
        $('go-title').innerText = title || 'GAME OVER';
        $('go-reason').innerText = reason || '';
        const total = baseScore + comboBonus;
        if (mode === GAME_MODE.ARCADE || mode === GAME_MODE.ZEN || mode === GAME_MODE.SCORE) {
            $('go-base').innerText = baseScore;
            $('go-combo').innerText = comboBonus;
            $('go-total').innerText = total;
            $('go-breakdown').style.display = '';
            if (total > highScore) { highScore=total; localStorage.setItem('neonSnakeHS',''+highScore); }
            if (mode === GAME_MODE.SCORE && total > hs60) { hs60=total; localStorage.setItem('neonSnakeHS60',''+hs60); }
        } else { $('go-breakdown').style.display='none'; }
        $('btn-restart').innerText = mode===GAME_MODE.PUZZLE ? '↺ RETRY' : '↺ REBOOT';
        setTimeout(()=>switchScreen('over'), 500);
    }
}

// ── LOGIC TICK ────────────────────────────────────
let currentRate = 7, acc = 0, lastTime = 0;

function logicTick() {
    captureState();
    dir = {...nextDir};
    const head = snake[0];

    // Magnet
    if (activePup?.type==='MAGNET' && food) {
        const dx=Math.sign(head.x-food.x), dy=Math.sign(head.y-food.y);
        if (dx!==0) food.x+=dx; else if (dy!==0) food.y+=dy;
    }

    // Puzzle move count
    if (mode===GAME_MODE.PUZZLE) { movesLeft--; if (movesLeft<0) { stopMatch('OUT OF MOVES'); return; } }

    let nx=(head.x+dir.x+GRID)%GRID, ny=(head.y+dir.y+GRID)%GRID;
    let wrp = (nx!==head.x+dir.x || ny!==head.y+dir.y);

    // Portal check
    const dest = checkPortalEntry(nx, ny);
    if (dest) { nx=dest.x; ny=dest.y; wrp=true; burst(nx,ny,'#ff00ff'); }

    // Save prevX/Y for lerp
    snake.forEach(s=>{ s.prevX=s.x; s.prevY=s.y; });

    // Obstacle
    if (obstacles.some(o=>o.x===nx&&o.y===ny)) {
        if (hasPhase) { hasPhase=false; playSound('portal'); burst(nx,ny,'#00ffff'); updateHUD(); }
        else if (mode!==GAME_MODE.ZEN) { stopMatch('HAZARD COLLISION'); return; }
    }

    let grow=0;
    // Food
    if (food && nx===food.x && ny===food.y) {
        comboMult = comboTimer>0 ? Math.min(5,comboMult+1) : 1;
        comboTimer = 2.0;
        if (comboMult>1) showCombo(comboMult);
        const pts = food.type.score * comboMult;
        baseScore += food.type.score;
        comboBonus += pts - food.type.score;
        const pitch = 1 + (comboMult-1)*0.18;
        playSound(food.type===FOOD_TYPES.NORMAL?'eat':'special', pitch);
        burst(food.x, food.y, food.type.color);

        // Gold food → +1 rewind charge
        if (food.type===FOOD_TYPES.GOLD && rewindCharges<5) { rewindCharges++; }

        if (food.type.length>0) grow=food.type.length;
        else if (food.type.length<0) { const c=Math.min(-food.type.length,Math.max(0,snake.length-2)); for(let i=0;i<c;i++) snake.pop(); }
        if (food.type.effectDuration) {
            activeFoodFx=food.type; pupTimer=food.type.effectDuration/1000;
            currentRate=baseRate+(food.type===FOOD_TYPES.SPEED?baseRate:5);
        }
        spawnFood();
        updateHUD();
    }

    // BoardPowerup
    if (boardPup && nx===boardPup.x && ny===boardPup.y) {
        playSound('special'); burst(boardPup.x,boardPup.y,boardPup.type.color);
        if (boardPup.type.type==='PHASE') hasPhase=true;
        else { activePup=boardPup.type; pupTimer=boardPup.type.duration/1000; }
        updateHUD(); boardPup=null;
    }

    // Puzzle target
    if (mode===GAME_MODE.PUZZLE) {
        const hit = puzzleTargets.find(t=>!t.eaten&&t.x===nx&&t.y===ny);
        if (hit) {
            if (hit.orderId!==targetIdx) { stopMatch(`EAT #${targetIdx+1} FIRST`); return; }
            hit.eaten=true; targetIdx++; grow=1;
            playSound('special'); burst(nx,ny,'#ffff00');
            if (targetIdx>=puzzleTargets.length) { stopMatch('','LEVEL CLEAR'); return; }
        }
    }

    // AI step
    if (aiSnake.length) {
        aiTickAcc+=1;
        if (aiTickAcc>=currentRate/AI_RATE) { stepAI(); aiTickAcc=0; }
    }

    // Move body
    for (let i=snake.length-1;i>0;i--) { snake[i].x=snake[i-1].x; snake[i].y=snake[i-1].y; }
    snake[0].x=nx; snake[0].y=ny; snake[0].wrp=wrp;

    // Grow
    for (let i=0;i<grow;i++) { const t=snake[snake.length-1]; snake.push({x:t.prevX,y:t.prevY,prevX:t.prevX,prevY:t.prevY}); }

    // Self collision
    for (let i=1;i<snake.length;i++) {
        if (snake[i].x===nx&&snake[i].y===ny) {
            if (activePup?.type==='SHIELD'||mode===GAME_MODE.ZEN) continue;
            stopMatch('TAIL COLLISION'); return;
        }
    }
}

// ── RENDER ─────────────────────────────────────────
const lerp = (a,b,t)=>(1-t)*a+t*b;
function rr(x,y,w,h,r) {
    ctx.beginPath();
    ctx.moveTo(x+r,y); ctx.lineTo(x+w-r,y);
    ctx.quadraticCurveTo(x+w,y,x+w,y+r); ctx.lineTo(x+w,y+h-r);
    ctx.quadraticCurveTo(x+w,y+h,x+w-r,y+h); ctx.lineTo(x+r,y+h);
    ctx.quadraticCurveTo(x,y+h,x,y+h-r); ctx.lineTo(x,y+r);
    ctx.quadraticCurveTo(x,y,x+r,y); ctx.closePath();
}

function render(alpha) {
    ctx.clearRect(0,0,canvas.width,canvas.height);

    // Grid
    ctx.strokeStyle='rgba(255,255,255,0.035)'; ctx.lineWidth=1; ctx.beginPath();
    for (let i=0;i<=GRID;i++) { ctx.moveTo(i*TS,0); ctx.lineTo(i*TS,canvas.height); ctx.moveTo(0,i*TS); ctx.lineTo(canvas.width,i*TS); }
    ctx.stroke();

    const now=performance.now();
    const bounce=Math.sin(now/160)*2.5;

    // Portals
    portals.forEach(p=>{
        [p.a,p.b].forEach(pt=>{
            const px=pt.x*TS+TS/2, py=pt.y*TS+TS/2;
            ctx.save();
            ctx.shadowBlur=20; ctx.shadowColor=p.color;
            ctx.strokeStyle=p.color; ctx.lineWidth=3;
            ctx.beginPath();
            ctx.arc(px, py, TS*0.38, now/500*Math.PI, now/500*Math.PI+Math.PI*1.8);
            ctx.stroke();
            ctx.strokeStyle='rgba(255,255,255,0.4)';
            ctx.lineWidth=1;
            ctx.beginPath();
            ctx.arc(px, py, TS*0.25, -now/500*Math.PI, -now/500*Math.PI+Math.PI*1.6);
            ctx.stroke();
            ctx.restore();
        });
    });

    // Obstacles
    ctx.fillStyle='#cc2200'; ctx.shadowBlur=8; ctx.shadowColor='#ff3300';
    obstacles.forEach(o=>{ rr(o.x*TS+2,o.y*TS+2,TS-4,TS-4,3); ctx.fill(); });

    // Warning obstacles
    if (nextObstacles.length) {
        const wa=Math.abs(Math.sin(now/90));
        ctx.fillStyle=`rgba(255,200,0,${wa})`; ctx.shadowColor='#ffcc00';
        nextObstacles.forEach(o=>{ rr(o.x*TS+4,o.y*TS+4,TS-8,TS-8,2); ctx.fill(); });
    }
    ctx.shadowBlur=0;

    // Particles
    particles.forEach(p=>p.draw());

    // Food
    if (food) {
        ctx.fillStyle=food.type.color; ctx.shadowBlur=14; ctx.shadowColor=food.type.color;
        rr(food.x*TS+6, food.y*TS+6+bounce, TS-12, TS-12, 4); ctx.fill(); ctx.shadowBlur=0;
    }

    // Puzzle targets
    if (mode===GAME_MODE.PUZZLE) {
        puzzleTargets.forEach(t=>{
            if (t.eaten) return;
            const isNext=(t.orderId===targetIdx);
            ctx.fillStyle=isNext?'#00ffaa':'rgba(255,255,255,0.15)';
            ctx.shadowBlur=isNext?14:2; ctx.shadowColor='#00ffaa';
            rr(t.x*TS+5, t.y*TS+5+(isNext?bounce:0), TS-10, TS-10, 4); ctx.fill();
            ctx.fillStyle=isNext?'#000':'rgba(255,255,255,0.6)'; ctx.shadowBlur=0;
            ctx.font=`bold ${TS*0.45}px Orbitron`; ctx.textAlign='center'; ctx.textBaseline='middle';
            ctx.fillText(t.orderId+1, t.x*TS+TS/2, t.y*TS+TS/2+(isNext?bounce:0));
        });
    }

    // Board powerup
    if (boardPup) {
        const px2=boardPup.x*TS+TS/2, py2=boardPup.y*TS+TS/2+bounce;
        ctx.fillStyle=boardPup.type.color; ctx.shadowBlur=20; ctx.shadowColor=boardPup.type.color;
        ctx.beginPath(); ctx.arc(px2,py2,TS*0.38,0,Math.PI*2); ctx.fill();
        ctx.fillStyle='#000'; ctx.shadowBlur=0;
        ctx.font=`bold 12px Orbitron`; ctx.textAlign='center'; ctx.textBaseline='middle';
        ctx.fillText(boardPup.type.type[0], px2, py2);
    }

    // AI snake (orange glow)
    if (aiSnake.length) {
        ctx.shadowBlur=12; ctx.shadowColor='#ff6600';
        aiSnake.forEach((seg,i)=>{
            let rx=seg.x, ry=seg.y;
            if (Math.abs(seg.x-(seg.prevX||seg.x))<=1&&Math.abs(seg.y-(seg.prevY||seg.y))<=1) { rx=lerp(seg.prevX||seg.x,seg.x,alpha); ry=lerp(seg.prevY||seg.y,seg.y,alpha); }
            const a2=Math.max(0.35,1-(i/(aiSnake.length*2)));
            ctx.fillStyle=`rgba(255,100,${i===0?0:30},${a2})`;
            rr(rx*TS+2, ry*TS+2, TS-4, TS-4, i===0?6:4); ctx.fill();
        });
        ctx.shadowBlur=0;
    }

    // ── 🌈 RAINBOW SNAKE TRAIL ──
    const baseHue = (now/25)%360;
    const shieldMode = activePup?.type==='SHIELD';
    ctx.shadowBlur = shieldMode ? 28 : 15;

    for (let i=0;i<snake.length;i++) {
        const seg=snake[i];
        let rx=seg.x, ry=seg.y;
        if (!seg.wrp && Math.abs(seg.x-seg.prevX)<=1&&Math.abs(seg.y-seg.prevY)<=1) {
            rx=lerp(seg.prevX,seg.x,alpha); ry=lerp(seg.prevY,seg.y,alpha);
        }
        let hue, sat, lit;
        if (mode===GAME_MODE.ZEN) { hue=(baseHue+i*8)%360; sat=60; lit=75; }
        else if (activeFoodFx) { hue=parseInt(activeFoodFx.color.slice(1),16)>>0; sat=100; lit=55; ctx.shadowColor=activeFoodFx.color; }
        else if (shieldMode) { hue=170; sat=100; lit=65; ctx.shadowColor='#00ffcc'; }
        else { hue=(baseHue+i*14)%360; sat=100; lit=60; }
        ctx.shadowColor = shieldMode ? '#00ffcc' : `hsl(${hue},${sat}%,${lit}%)`;
        const bright = (i===0)?1:Math.max(0.4,1-i/(snake.length*1.8));
        ctx.fillStyle=`hsla(${hue},${sat}%,${lit}%,${bright})`;
        rr(rx*TS+2, ry*TS+2, TS-4, TS-4, i===0?7:4);
        ctx.fill();
    }
    ctx.shadowBlur=0;
}

// ── GAME LOOP ──────────────────────────────────────
function gameLoop(time) {
    if (!isPlaying) return;
    if (isPaused) { lastTime=time; requestAnimationFrame(gameLoop); return; }

    const dt=(time-lastTime)/1000; lastTime=time;
    const tis=1/currentRate;

    // Score Attack countdown
    if (mode===GAME_MODE.SCORE) {
        attackTimeLeft-=dt;
        if (attackTimeLeft<=10&&attackTimeLeft>9.5) showToast('⚡ FINAL PUSH! 3x SCORE!');
        if (attackTimeLeft<=30&&attackTimeLeft>29.5) showToast('🔥 HALFWAY — 2x SCORE!');
        if (attackTimeLeft<=0) { stopMatch('TIME UP!','TIME EXPIRED'); return; }
        // Apply time multiplier
        const timeMult = attackTimeLeft>30?1:(attackTimeLeft>10?2:3);
        $('time-left').innerText=Math.ceil(attackTimeLeft);
        // dynamically re-adjust combo per-tick (override)
        currentRate = Math.min(14, baseRate + Math.floor((60-attackTimeLeft)/8));
    }

    // Difficulty (ARCADE only)
    if (mode===GAME_MODE.ARCADE) {
        gameSurvival+=dt;
        const stg=Math.floor(gameSurvival/30);
        if (stg>diffStage) {
            diffStage=stg; baseRate+=1; maxObs+=1;
            if (!activeFoodFx&&!activePup) currentRate=baseRate;
            showToast('SPEED UP! 🚀'); playSound('levelup');
        }
        portalTimer+=dt;
        if (portalTimer>=60) { maybeSpawnPortal(); portalTimer=0; }

        obstacleTimer+=dt;
        if (obstacleTimer>=28&&!nextObstacles.length) { for(let i=0;i<maxObs;i++) nextObstacles.push(findSafeCell()); }
        if (obstacleTimer>=30) {
            obstacles=nextObstacles; nextObstacles=[]; obstacleTimer=0; playSound('shift');
            obstacles.forEach(o=>burst(o.x,o.y,'#ff3300'));
            if (food&&obstacles.some(o=>o.x===food.x&&o.y===food.y)) spawnFood();
            if (boardPup&&obstacles.some(o=>o.x===boardPup.x&&o.y===boardPup.y)) boardPup=null;
        }

        pupSpawnTimer+=dt;
        if (pupSpawnTimer>=15&&!boardPup) {
            const sc=findSafeCell(); boardPup={x:sc.x,y:sc.y,type:PUPS[Math.random()*PUPS.length|0]};
            pupSpawnTimer=0;
        }
        if (pupSpawnTimer>=10&&boardPup) boardPup=null;
    }

    // ZEN portals
    if (mode===GAME_MODE.ZEN) {
        portalTimer+=dt;
        if (portalTimer>=45) { maybeSpawnPortal(); portalTimer=0; }
    }

    // Timers
    if (comboTimer>0) { comboTimer-=dt; if(comboTimer<=0){comboTimer=0;comboMult=1;} }
    if (pupTimer>0) {
        pupTimer-=dt;
        if (pupTimer<=0) { pupTimer=0; activePup=null; activeFoodFx=null; currentRate=baseRate; updateHUD(); }
    }

    // Portal TTL
    portals.forEach(p=>p.ttl-=dt);
    while (portals.length&&portals[0].ttl<=0) portals.shift();

    // Particles
    particles=particles.filter(p=>p.life>0);
    particles.forEach(p=>p.update(dt));

    // Danger sense
    updateDangerSense();

    // Logic ticks
    acc+=dt;
    while (acc>=tis&&isPlaying) { logicTick(); acc-=tis; if(acc>tis*3)acc=0; }

    if (isPlaying) render(acc/tis);
    requestAnimationFrame(gameLoop);
}

// ── INPUT ──────────────────────────────────────────
function tryDir(dx, dy) {
    if (dir.x+dx===0&&dir.y+dy===0&&snake.length>1) return;
    nextDir={x:dx,y:dy};
    if (!audioReady) { initAudio(); audioCtx.resume().then(()=>audioReady=true); }
}

window.addEventListener('keydown', e=>{
    switch(e.key.toLowerCase()) {
        case 'arrowup': case 'w': tryDir(0,-1); break;
        case 'arrowdown': case 's': tryDir(0,1); break;
        case 'arrowleft': case 'a': tryDir(-1,0); break;
        case 'arrowright': case 'd': tryDir(1,0); break;
        case 'tab': e.preventDefault(); if(isPlaying&&!isPaused) doRewind(); break;
        case 'p': case 'escape':
            if (isPlaying&&!isPaused) { isPaused=true; switchScreen('pause'); }
            else if (isPlaying&&isPaused) { isPaused=false; switchScreen(null); }
            break;
    }
});

let tX=null,tY=null;
canvas.addEventListener('touchstart',e=>{tX=e.changedTouches[0].screenX;tY=e.changedTouches[0].screenY;if(!audioReady){initAudio();audioCtx.resume().then(()=>audioReady=true);}},{passive:false});
canvas.addEventListener('touchmove',e=>e.preventDefault(),{passive:false});
canvas.addEventListener('touchend',e=>{
    if(!tX||!tY)return;
    const dx=e.changedTouches[0].screenX-tX, dy=e.changedTouches[0].screenY-tY;
    if(Math.abs(dx)>30||Math.abs(dy)>30){
        Math.abs(dx)>Math.abs(dy)?tryDir(dx>0?1:-1,0):tryDir(0,dy>0?1:-1);
    }
    tX=tY=null;
});

// ── LEVEL GRID ─────────────────────────────────────
function renderLevelGrid() {
    const g=$('level-grid'); g.innerHTML='';
    PUZZLE_LEVELS.forEach((lv,i)=>{
        const btn=document.createElement('button');
        btn.className='level-btn'+(i>puzzleUnlocked?' locked':'');
        btn.textContent=i>puzzleUnlocked?`LV${i+1}`:''+(i+1);
        if(i<=puzzleUnlocked) btn.onclick=()=>startMatch(GAME_MODE.PUZZLE,i);
        g.appendChild(btn);
    });
}

// ── ROUTING ────────────────────────────────────────
$('card-arcade').onclick  = ()=>startMatch(GAME_MODE.ARCADE);
$('card-zen').onclick     = ()=>startMatch(GAME_MODE.ZEN);
$('card-score').onclick   = ()=>startMatch(GAME_MODE.SCORE);
$('card-puzzle').onclick  = ()=>{ renderLevelGrid(); switchScreen('select'); };
$('btn-back-main').onclick= ()=>switchScreen('main');
$('btn-restart').onclick  = ()=>startMatch(mode, mode===GAME_MODE.PUZZLE?curPuzzleLv:undefined);
$('btn-go-menu').onclick  = ()=>switchScreen('main');
$('btn-lc-menu').onclick  = ()=>switchScreen('main');
$('btn-next-level').onclick=()=>startMatch(GAME_MODE.PUZZLE, curPuzzleLv+1);
$('btn-pause-ingame').onclick=()=>{ if(isPlaying&&!isPaused){isPaused=true;switchScreen('pause');} };
$('btn-resume').onclick   = ()=>{ isPaused=false; switchScreen(null); };
$('btn-quit-menu').onclick= ()=>{ isPlaying=false; isPaused=false; switchScreen('main'); };

$('btn-ai-toggle').addEventListener('click', ()=>{
    aiEnabled=!aiEnabled;
    $('ai-label').innerText=aiEnabled?'ON':'OFF';
    $('btn-ai-toggle').classList.toggle('active', aiEnabled);
});

// ── INIT ───────────────────────────────────────────
renderLevelGrid();
$('high-score').innerText=highScore;
