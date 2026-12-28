/**
 * ============================================================================
 * INTO THE FANTASY — LEVEL 2: THE TIME (levels/level2_time.js)
 * True 3D 90-Degree Turning Clockwork World:
 *   - Act 1 (0:00–0:38): Clock Towers along +X
 *   - Turn 1 (0:38–0:42.5): UFO turns 90° LEFT; clocks already waiting in -Z
 *   - Act 2 (0:42.5–1:24): Giant Clock Chamber (no clock turning, crisp animations,
 *     balanced gap, dynamic camera shifts)
 *   - Turn 2 (1:24–1:28.5): UFO turns 90° RIGHT; Act 3 towers already waiting in +X
 *   - Act 3 (1:28.5–2:00): Clock Towers leading to a freestanding glowing Exit Stand
 *     with volumetric light beams visible from far away
 *   - Outro: Colossal masonry clock tower, bright daylight sky, UFO flies off-screen
 * ============================================================================
 */
class Level2_Time {
    static META = {
        id: 'level_2',
        number: 2,
        title: 'The Time',
        duration: 120.0,
        gemTimes: [34.0, 74.0, 108.0],
        flightSpeed: 4.35
    };

    constructor(ctx) {
        this.ctx = ctx; // { scene, audio, lightningLight, onGemCollected, onShake }
        this.root = new THREE.Group();
        this.ctx.scene.add(this.root);

        this.duration = Level2_Time.META.duration;
        this.gemTimes = Level2_Time.META.gemTimes;
        this.flightSpeed = Level2_Time.META.flightSpeed;
        this.obstacleSpacing = 9.4;

        // Slow, grand outro timing (accounts for 1.3s portal entry + white flash)
        this.outroTitleDelay = 6.6;
        this.outroTotalDuration = 12.2;
        this._switchedToExterior = false;
        this._outroCamSnapped = false;

        // 3-Act Timeline (in seconds)
        this.TURN1_START = 38.0;
        this.TURN1_END = 42.5;
        this.TURN2_START = 84.0;
        this.TURN2_END = 88.5;

        this.colorAct1Fog = new THREE.Color(0x161b2e);
        this.colorAct2Fog = new THREE.Color(0x1d172b);
        this.colorAct3Fog = new THREE.Color(0x191b2e);
        this.colorExitBrightFog = new THREE.Color(0xdce8f5);
        this.colorDaylightFog = new THREE.Color(0xdbeaf7);

        this.pillarStyles = [];
        this.obstacles = [];
        this.allObstaclesSpawned = false;
        this.act3Prepopulated = false;
        this.exitDoorMesh = null;
        this.exitDoorPassed = false;
        this.portalParticles = [];

        this.bgGroup = new THREE.Group();
        this.root.add(this.bgGroup);
        this.bgGearsX = [];
        this.bgGearsZ = [];
        this.bgRings = [];
        this.dustPoints = null;
        this.gems = [];
        this.animBag = [];
        this.spawnGemsState = [false, false, false];
        this.activeQuotes = [];
        this.quotesTriggered = new Set();

        this.outroGroup = null;
        this.outroClockHands = null;

        // Route Director State
        this.routeMode = 'STEADY';
        this.lastRouteIndex = 0;
        this.lastGapY = 0;
        this.zigzagSign = 1;

        // Floating 3D Time Quotes
        this.quoteSchedule = [
            { time: 14, text: 'TIME WAITS FOR NO ONE' },
            { time: 60, text: 'THE PAST IS ONLY AN ECHO' },
            { time: 102, text: 'EVEN ETERNITY HAS A PULSE' }
        ];

        // True 90° Camera Presets
        this.camPosX = new THREE.Vector3(-9.2, 1.1, 12.6);
        this.camLookX = new THREE.Vector3(11.5, 0.3, 0.0);
        this.camPosZ = new THREE.Vector3(12.6, 1.1, 9.2);
        this.camLookZ = new THREE.Vector3(0.0, 0.3, -11.5);
        this._yAxis = new THREE.Vector3(0, 1, 0);

        // Harder Act 2 (-Z Clock Chamber) Dynamic Camera Angles
        this.act2CamOffsets = [
            { pos: new THREE.Vector3(12.6, 1.1, 9.2), look: new THREE.Vector3(0.0, 0.3, -11.5), roll: 0.0 },
            { pos: new THREE.Vector3(13.8, 3.6, 6.8), look: new THREE.Vector3(0.0, -0.4, -10.5), roll: 0.06 },
            { pos: new THREE.Vector3(11.8, -1.8, 10.2), look: new THREE.Vector3(0.0, 0.9, -12.0), roll: -0.07 },
            { pos: new THREE.Vector3(14.6, 0.8, 5.2), look: new THREE.Vector3(0.0, 0.2, -8.0), roll: 0.1 }
        ];

        this.curCamPos = this.camPosX.clone();
        this.curCamLook = this.camLookX.clone();
        this.curCamRoll = 0;

        // Level 2 Music
        this.bgmVolume = 0.65;
        this.bgm = new Audio('music/Ticking Through Time.mp3');
        this.bgm.preload = 'auto';
        this.bgm.loop = false;
        this.bgm.volume = this.bgmVolume;
        this._bgmSynced = false;

        this.tickTimer = 0;
        this.tickParity = false;

        this._clockFaceTex = this._createLiveClockFaceTexture();
        this._stoneMasonryTex = this._createStoneMasonryTexture();
        this._glowTex = this._createRadialGlowTexture();

        this._initInteriorSky();
        this._initPillarStyles();
        this._initClockworkBackdrops();
        this._initGoldenDust();
        this._buildDeterministicBlueprint();
        this.resetObstacles(0);
    }

    _createRng(seed) {
        let s = seed >>> 0;
        return () => {
            s = (s + 0x6D2B79F5) >>> 0;
            let t = Math.imul(s ^ (s >>> 15), 1 | s);
            t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
    }

    _buildDeterministicBlueprint() {
        const rng = this._createRng(209715);
        this.levelBlueprint = [];
        let animBag = [];
        let lastBagAct = -1;
        let routeMode = 'STEADY';
        let lastRouteIndex = 0;
        let lastGapY = 0;
        let zigzagSign = 1;

        const pickAnim = (t, act) => {
            if (t < 4.5) return 'STATIC';
            if (animBag.length === 0 || lastBagAct !== act) {
                lastBagAct = act;
                animBag = act === 2
                    ? ['CLOCK_PENDULUM', 'DROP_TOP', 'RISE_BOT', 'CLOCK_PENDULUM', 'HOURGLASS_SQUEEZE', 'COUNTER_SHIFT', 'ALTERNATE_BOB']
                    : ['STATIC', 'DROP_TOP', 'RISE_BOT', 'PENDULUM_SWING', 'CLOCK_TWIST', 'COUNTER_SHIFT'];
                for (let i = animBag.length - 1; i > 0; i--) {
                    const j = Math.floor(rng() * (i + 1));
                    [animBag[i], animBag[j]] = [animBag[j], animBag[i]];
                }
            }
            return animBag.pop();
        };

        const nextGapY = (estTime, act) => {
            const routeIdx = Math.floor(estTime / 12.0);
            if (routeIdx !== lastRouteIndex && estTime > 8.0) {
                lastRouteIndex = routeIdx;
                const modes = act === 2
                    ? ['ZIGZAG', 'CLIMB', 'DIVE', 'ZIGZAG']
                    : ['STEADY', 'CLIMB', 'DIVE', 'STEADY'];
                routeMode = modes[routeIdx % modes.length];
            }
            let y = lastGapY;
            if (routeMode === 'CLIMB') {
                y = Math.min(3.3, lastGapY + 1.45);
            } else if (routeMode === 'DIVE') {
                y = Math.max(-3.3, lastGapY - 1.45);
            } else if (routeMode === 'ZIGZAG') {
                zigzagSign *= -1;
                y = zigzagSign * (1.85 + rng() * 1.45);
            } else {
                zigzagSign *= -1;
                y = rng() < 0.72
                    ? zigzagSign * (1.55 + rng() * 1.55)
                    : (rng() * 2 - 1) * 2.8;
            }
            y = Math.max(lastGapY - 2.95, Math.min(lastGapY + 2.95, y));
            y = Math.max(-3.3, Math.min(3.3, y));
            lastGapY = y;
            return y;
        };

        const acts = [
            { act: 1, axis: 'X', speed: 4.35, moveStart: 0.0,                 firstDist: 11.5, endTime: this.TURN1_START },
            { act: 2, axis: 'Z', speed: 4.85, moveStart: this.TURN1_END - 1.2, firstDist: 24.0, endTime: this.TURN2_START },
            { act: 3, axis: 'X', speed: 4.70, moveStart: this.TURN2_END - 1.2, firstDist: 24.0, endTime: this.duration - 2.5 }
        ];

        for (const cfg of acts) {
            for (let i = 0; ; i++) {
                const spawnDist = cfg.firstDist + i * this.obstacleSpacing;
                const estTime = cfg.moveStart + (spawnDist / cfg.speed);
                if (estTime >= cfg.endTime) break;

                const gapY = (cfg.act === 1 && i < 2) ? 0 : nextGapY(estTime, cfg.act);
                const animType = (cfg.act === 1 && i < 2) ? 'STATIC' : pickAnim(estTime, cfg.act);

                this.levelBlueprint.push({
                    act: cfg.act,
                    axis: cfg.axis,
                    speed: cfg.speed,
                    moveStart: cfg.moveStart,
                    spawnDist,
                    gapY,
                    animType,
                    styleTopIdx: Math.floor(rng() * this.pillarStyles.length),
                    styleBotIdx: Math.floor(rng() * this.pillarStyles.length),
                    phaseOffset: rng() * Math.PI * 2,
                    dir: rng() < 0.5 ? 1 : -1,
                    handDirTop: rng() < 0.65 ? -1 : 1,
                    handSpeedTop: 2.5 + rng() * 3.8,
                    handDirBot: rng() < 0.65 ? -1 : 1,
                    handSpeedBot: 2.5 + rng() * 3.8,
                    spawned: false
                });
            }
        }
    }

    destroy() {
        this.bgm.pause();
        this.ctx.scene.fog.near = 16;
        this.ctx.scene.fog.far = 66;
        this.ctx.scene.remove(this.root);
    }

    getOutroText() {
        return {
            eyebrow: 'CHAPTER II  •  THE TIME',
            title: '"THE BAD NEWS IS TIME FLIES, BUT THE GOOD NEWS IS WE ARE THE PILOT."',
            fontSize: 'clamp(18px, 3.2vw, 32px)'
        };
    }

    _seekMusic(seconds) {
        const target = Math.max(0, seconds);
        if (this.bgm.readyState >= 1) {
            try { this.bgm.currentTime = target; } catch (_) {}
        } else {
            const onMeta = () => {
                try { this.bgm.currentTime = target; } catch (_) {}
                this.bgm.removeEventListener('loadedmetadata', onMeta);
            };
            this.bgm.addEventListener('loadedmetadata', onMeta);
        }
    }

    _syncMusic(dt, mode, curLevelTime) {
        if (!this.ctx.audio.enabled) {
            if (!this.bgm.paused) this.bgm.pause();
            return;
        }
        if (mode === 'PLAYING') {
            this.bgm.volume = this.bgmVolume;
            if (this.bgm.paused) {
                if (!this._bgmSynced || Math.abs(this.bgm.currentTime - curLevelTime) > 0.4) {
                    this._seekMusic(curLevelTime);
                    this._bgmSynced = true;
                }
                this.bgm.play().catch(() => {});
            }
        } else if (mode === 'OUTRO') {
            this.bgm.volume = this.bgmVolume;
        } else if (mode === 'VICTORY') {
            if (!this.bgm.paused) {
                this.bgm.volume = Math.max(0, this.bgm.volume - dt * 0.055);
                if (this.bgm.volume <= 0.01) this.bgm.pause();
            }
        } else {
            if (!this.bgm.paused) this.bgm.pause();
        }
    }

    _playClockTick() {
        if (!this.ctx.audio.enabled || !this.ctx.audio.ctx) return;
        const aCtx = this.ctx.audio.ctx;
        const now = aCtx.currentTime;
        const osc = aCtx.createOscillator();
        const gain = aCtx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(this.tickParity ? 1180 : 880, now);
        osc.frequency.exponentialRampToValueAtTime(220, now + 0.025);
        gain.gain.setValueAtTime(0.032, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.03);
        osc.connect(gain);
        gain.connect(aCtx.destination);
        osc.start(now);
        osc.stop(now + 0.035);
        this.tickParity = !this.tickParity;
    }

    _createRadialGlowTexture() {
        const size = 256;
        const c = document.createElement('canvas');
        c.width = size;
        c.height = size;
        const ctx = c.getContext('2d');
        const g = ctx.createRadialGradient(size / 2, size / 2, 6, size / 2, size / 2, size / 2);
        g.addColorStop(0.0, 'rgba(255, 252, 235, 1.0)');
        g.addColorStop(0.32, 'rgba(255, 236, 185, 0.68)');
        g.addColorStop(0.68, 'rgba(255, 210, 130, 0.2)');
        g.addColorStop(1.0, 'rgba(255, 200, 120, 0.0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, size, size);
        return new THREE.CanvasTexture(c);
    }

    _createStoneMasonryTexture() {
        const w = 512, h = 512;
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        const ctx = c.getContext('2d');

        // Smooth dark sapphire-obsidian magical stone gradient (zero pixelated bricks)
        const grad = ctx.createLinearGradient(0, 0, 0, h);
        grad.addColorStop(0.0, '#14192b');
        grad.addColorStop(0.5, '#1d243b');
        grad.addColorStop(1.0, '#121626');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);

        // Subtle ethereal marble veining
        for (let i = 0; i < 45; i++) {
            ctx.beginPath();
            const sx = Math.random() * w;
            const sy = Math.random() * h;
            ctx.moveTo(sx, sy);
            ctx.bezierCurveTo(
                sx + (Math.random() - 0.5) * 180, sy + (Math.random() - 0.5) * 180,
                sx + (Math.random() - 0.5) * 180, sy + (Math.random() - 0.5) * 180,
                sx + (Math.random() - 0.5) * 240, sy + (Math.random() - 0.5) * 240
            );
            ctx.strokeStyle = i % 3 === 0 ? 'rgba(230, 195, 118, 0.08)' : 'rgba(130, 165, 220, 0.05)';
            ctx.lineWidth = 1.2 + Math.random() * 1.5;
            ctx.stroke();
        }

        // Fine vertical arcane gold filigree lines & diamond motifs
        ctx.strokeStyle = 'rgba(218, 178, 92, 0.22)';
        ctx.lineWidth = 2;
        ctx.strokeRect(12, 12, w - 24, h - 24);
        ctx.beginPath();
        ctx.moveTo(w / 2, 12);
        ctx.lineTo(w / 2, h - 12);
        ctx.stroke();

        const tex = new THREE.CanvasTexture(c);
        tex.wrapS = THREE.RepeatWrapping;
        tex.wrapT = THREE.RepeatWrapping;
        tex.repeat.set(5, 6);
        tex.anisotropy = 4;
        return tex;
    }

    _createTimeWorldPortalTexture() {
        const size = 256;
        const c = document.createElement('canvas');
        c.width = size;
        c.height = size;
        const ctx = c.getContext('2d');
        const cx = size / 2, cy = size / 2;

        // Deep Time World colors: midnight indigo, violet nebula & glowing golden clockwork core
        const g = ctx.createRadialGradient(cx, cy, 8, cx, cy, 128);
        g.addColorStop(0.0, '#fff2c2');
        g.addColorStop(0.28, '#d99e3e');
        g.addColorStop(0.6, '#2e224a');
        g.addColorStop(1.0, '#0e1326');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, size, size);

        // Subtle glowing celestial rings & stars inside the doorway
        ctx.strokeStyle = 'rgba(255, 226, 148, 0.45)';
        ctx.lineWidth = 2;
        [36, 62, 88].forEach(r => {
            ctx.beginPath();
            ctx.arc(cx, cy, r, 0, Math.PI * 2);
            ctx.stroke();
        });
        for (let i = 0; i < 40; i++) {
            ctx.fillStyle = `rgba(255, 240, 196, ${0.3 + Math.random() * 0.7})`;
            ctx.fillRect(Math.random() * size, Math.random() * size, 2, 2);
        }

        return new THREE.CanvasTexture(c);
    }

    _createClockworkTexture(baseHex, accentHex, trimHex) {
        const size = 256;
        const c = document.createElement('canvas');
        c.width = size;
        c.height = size;
        const ctx = c.getContext('2d');

        ctx.fillStyle = baseHex;
        ctx.fillRect(0, 0, size, size);

        ctx.strokeStyle = trimHex;
        ctx.lineWidth = 4;
        ctx.strokeRect(10, 10, size - 20, size - 20);

        const cx = size / 2, cy = size / 2, r = 68;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(10, 14, 24, 0.78)';
        ctx.fill();
        ctx.lineWidth = 4;
        ctx.strokeStyle = accentHex;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(cx, cy, r - 10, 0, Math.PI * 2);
        ctx.lineWidth = 1.2;
        ctx.strokeStyle = 'rgba(255, 232, 178, 0.45)';
        ctx.stroke();

        for (let i = 0; i < 12; i++) {
            const a = (i / 12) * Math.PI * 2;
            const inner = i % 3 === 0 ? r - 18 : r - 12;
            ctx.beginPath();
            ctx.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
            ctx.lineTo(cx + Math.cos(a) * (r - 4), cy + Math.sin(a) * (r - 4));
            ctx.strokeStyle = accentHex;
            ctx.lineWidth = i % 3 === 0 ? 2.5 : 1.2;
            ctx.stroke();
        }

        const a1 = Math.random() * Math.PI * 2;
        const a2 = Math.random() * Math.PI * 2;
        ctx.strokeStyle = '#fff3cf';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(a1) * 42, cy + Math.sin(a1) * 42);
        ctx.stroke();

        ctx.strokeStyle = accentHex;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(a2) * 28, cy + Math.sin(a2) * 28);
        ctx.stroke();

        const tex = new THREE.CanvasTexture(c);
        tex.wrapS = THREE.RepeatWrapping;
        tex.wrapT = THREE.RepeatWrapping;
        tex.repeat.set(1, 5.5);
        tex.anisotropy = 4;
        return tex;
    }

    _createLiveClockFaceTexture() {
        const size = 256;
        const c = document.createElement('canvas');
        c.width = size;
        c.height = size;
        const ctx = c.getContext('2d');
        const cx = size / 2, cy = size / 2, r = 118;

        const grad = ctx.createRadialGradient(cx, cy, 10, cx, cy, r);
        grad.addColorStop(0, '#fdf8ec');
        grad.addColorStop(0.8, '#e8dcc0');
        grad.addColorStop(1, '#c4ae82');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = '#4a3820';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(cx, cy, r - 6, 0, Math.PI * 2);
        ctx.stroke();

        const romans = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
        ctx.fillStyle = '#241a0e';
        ctx.font = 'bold 18px Cinzel, serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        for (let i = 0; i < 12; i++) {
            const angle = (i / 12) * Math.PI * 2 - Math.PI / 2;
            ctx.fillText(romans[i], cx + Math.cos(angle) * (r - 28), cy + Math.sin(angle) * (r - 28));
            ctx.beginPath();
            ctx.moveTo(cx + Math.cos(angle) * (r - 12), cy + Math.sin(angle) * (r - 12));
            ctx.lineTo(cx + Math.cos(angle) * (r - 6), cy + Math.sin(angle) * (r - 6));
            ctx.strokeStyle = '#3a2b18';
            ctx.lineWidth = 2.5;
            ctx.stroke();
        }

        const tex = new THREE.CanvasTexture(c);
        tex.anisotropy = 4;
        return tex;
    }

    _initInteriorSky() {
        const c = document.createElement('canvas');
        c.width = 512;
        c.height = 512;
        const ctx = c.getContext('2d');
        const grad = ctx.createLinearGradient(0, 0, 0, 512);
        grad.addColorStop(0.0, '#070a14');
        grad.addColorStop(0.42, '#131930');
        grad.addColorStop(0.7, '#282238');
        grad.addColorStop(0.86, '#4d3a2c');
        grad.addColorStop(1.0, '#1a1622');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, 512, 512);

        for (let i = 0; i < 200; i++) {
            ctx.fillStyle = `rgba(255, 236, 186, ${0.15 + Math.random() * 0.55})`;
            ctx.fillRect(Math.random() * 512, Math.random() * 260, 1.6, 1.6);
        }

        const tex = new THREE.CanvasTexture(c);
        const skyMesh = new THREE.Mesh(
            new THREE.SphereGeometry(96, 24, 16),
            new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, fog: false })
        );
        this.bgGroup.add(skyMesh);
    }

    _initPillarStyles() {
        const palettes = [
            { base: '#1e2436', accent: '#e6b85c', trim: '#8c6b32', cap: 0x3b3224 },
            { base: '#2b221e', accent: '#f0c975', trim: '#9c7336', cap: 0x4a3824 },
            { base: '#1a262b', accent: '#7cd4e8', trim: '#4b8a99', cap: 0x263a42 },
            { base: '#2a1e2e', accent: '#e8b36b', trim: '#87603c', cap: 0x3e2d42 }
        ];
        this.pillarStyles = palettes.map(p => {
            const tex = this._createClockworkTexture(p.base, p.accent, p.trim);
            const sideMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55, metalness: 0.42 });
            const capMat = new THREE.MeshStandardMaterial({ color: p.cap, roughness: 0.45, metalness: 0.6 });
            return { mats: [sideMat, sideMat, capMat, capMat, sideMat, sideMat], capMat };
        });
    }

    _createGearMesh(radius, teeth, colorHex) {
        const group = new THREE.Group();
        const mat = new THREE.MeshStandardMaterial({ color: colorHex, metalness: 0.78, roughness: 0.26 });
        group.add(new THREE.Mesh(new THREE.TorusGeometry(radius, radius * 0.14, 12, 36), mat));

        const hub = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.22, radius * 0.22, radius * 0.25, 16), mat);
        hub.rotation.x = Math.PI / 2;
        group.add(hub);

        for (let i = 0; i < 4; i++) {
            const spoke = new THREE.Mesh(new THREE.BoxGeometry(radius * 1.9, radius * 0.12, radius * 0.14), mat);
            spoke.rotation.z = (i * Math.PI) / 4;
            group.add(spoke);
        }

        for (let i = 0; i < teeth; i++) {
            const angle = (i / teeth) * Math.PI * 2;
            const tooth = new THREE.Mesh(new THREE.BoxGeometry(radius * 0.22, radius * 0.26, radius * 0.16), mat);
            tooth.position.set(Math.cos(angle) * (radius * 1.12), Math.sin(angle) * (radius * 1.12), 0);
            tooth.rotation.z = angle;
            group.add(tooth);
        }
        return group;
    }

    _initClockworkBackdrops() {
        const gearColors = [0x9e7c3e, 0x3b4e6e, 0x6b5535, 0xb58e45];

        // ZONE 1: Behind +X corridor (strictly x >= 16, z <= -17)
        const xSlots = [
            { x: 16, y: 5.2, z: -17, r: 5.0 },
            { x: 26, y: -5.4, z: -20, r: 5.4 },
            { x: 38, y: 6.0, z: -18, r: 4.8 },
            { x: 50, y: -4.2, z: -22, r: 5.8 },
            { x: 64, y: 5.0, z: -18, r: 5.0 }
        ];
        xSlots.forEach((s, idx) => {
            const gear = this._createGearMesh(s.r, 12, gearColors[idx % gearColors.length]);
            gear.position.set(s.x, s.y, s.z);
            this.bgGroup.add(gear);
            this.bgGearsX.push({
                mesh: gear,
                spin: (idx % 2 === 0 ? 1 : -1) * (0.28 + (idx % 3) * 0.12)
            });
        });

        // ZONE 2: Behind -Z left corridor (strictly x <= -18, z <= -18)
        const zSlots = [
            { x: -18, y: 5.4, z: -18, r: 5.0 },
            { x: -21, y: -5.6, z: -30, r: 5.4 },
            { x: -18, y: 5.8, z: -44, r: 4.8 },
            { x: -22, y: -4.6, z: -58, r: 5.6 },
            { x: -19, y: 5.0, z: -72, r: 5.0 }
        ];
        zSlots.forEach((s, idx) => {
            const gear = this._createGearMesh(s.r, 12, gearColors[(idx + 1) % gearColors.length]);
            gear.position.set(s.x, s.y, s.z);
            gear.rotation.y = Math.PI / 2;
            this.bgGroup.add(gear);
            this.bgGearsZ.push({
                mesh: gear,
                spin: (idx % 2 === 0 ? 1 : -1) * (0.28 + (idx % 3) * 0.12)
            });
        });

        const ringMat = new THREE.MeshBasicMaterial({ color: 0xe6c37a, transparent: true, opacity: 0.16 });
        const ringX = new THREE.Mesh(new THREE.TorusGeometry(16, 0.1, 8, 64), ringMat);
        ringX.position.set(22, 1.5, -30);
        this.bgGroup.add(ringX);
        this.bgRings.push({ mesh: ringX, spin: 0.08 });

        const ringZ = new THREE.Mesh(new THREE.TorusGeometry(16, 0.1, 8, 64), ringMat);
        ringZ.position.set(-30, 1.5, -28);
        ringZ.rotation.y = Math.PI / 2;
        this.bgGroup.add(ringZ);
        this.bgRings.push({ mesh: ringZ, spin: -0.08 });
    }

    _initGoldenDust() {
        const count = 200;
        const positions = new Float32Array(count * 3);
        for (let i = 0; i < count; i++) {
            positions[i * 3] = (Math.random() - 0.5) * 56;
            positions[i * 3 + 1] = (Math.random() - 0.5) * 20;
            positions[i * 3 + 2] = (Math.random() - 0.5) * 56;
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        this.dustPoints = new THREE.Points(geo, new THREE.PointsMaterial({
            color: 0xffe094, size: 0.15, transparent: true, opacity: 0.55
        }));
        this.root.add(this.dustPoints);
    }

    /**
     * GOTHIC CLOCKWORK SUNRISE EXIT ARCHWAY:
     * - Floating stepped platform with glowing approach steps
     * - Pointed dark-navy Gothic arch with fine golden brass trim
     * - Glowing circular clock medallion at the apex of the arch
     * - Side panels with glowing golden diamond filigree
     * - Soft sunrise-sky portal inside the arch + hanging golden diamond ornaments
     */
    _spawnInteriorExitDoor(xPos) {
        if (this.exitDoorMesh) return;
        const door = new THREE.Group();
        door.position.set(xPos, -0.2, 0);

        const navyMat = new THREE.MeshStandardMaterial({ color: 0x13192b, roughness: 0.55, metalness: 0.45 });
        const goldMat = new THREE.MeshStandardMaterial({
            color: 0xe6be68,
            emissive: 0x6b4b14,
            emissiveIntensity: 0.45,
            roughness: 0.25,
            metalness: 0.88
        });
        const brightGoldMat = new THREE.MeshBasicMaterial({ color: 0xffe6a3, fog: false });

        // 1. Floating Stepped Platform & Glowing Approach Steps
        const mainDeck = new THREE.Mesh(new THREE.CylinderGeometry(7.2, 5.2, 0.9, 8), navyMat);
        mainDeck.position.set(0, -3.9, 0);
        door.add(mainDeck);

        const deckRim = new THREE.Mesh(new THREE.TorusGeometry(7.15, 0.1, 8, 32), goldMat);
        deckRim.rotation.x = Math.PI / 2;
        deckRim.position.set(0, -3.45, 0);
        door.add(deckRim);

        // Floating stepping stones leading up to the archway
        for (let s = 1; s <= 4; s++) {
            const stepW = 2.8 + (4 - s) * 0.35;
            const step = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.28, stepW), navyMat);
            step.position.set(-5.8 - s * 2.4, -3.65 - s * 0.28, 0);
            door.add(step);

            const stepGlow = new THREE.Mesh(new THREE.BoxGeometry(1.54, 0.06, stepW + 0.06), brightGoldMat);
            stepGlow.position.set(-5.8 - s * 2.4, -3.49 - s * 0.28, 0);
            door.add(stepGlow);
        }

        // 2. Gothic Archway Structure (rotated -90° so the ornate front faces the incoming UFO!)
        const archFrameGroup = new THREE.Group();
        archFrameGroup.rotation.y = -Math.PI / 2;

        const portalShape = new THREE.Shape();
        portalShape.moveTo(-2.1, -3.4);
        portalShape.lineTo(-2.1, 1.3);
        portalShape.absarc(0, 1.3, 2.1, Math.PI, 0, true);
        portalShape.lineTo(2.1, -3.4);
        portalShape.closePath();

        // Deep 3D volumetric light tunnel (replaces the flat white image)
        const tunnelDepthMat = new THREE.MeshBasicMaterial({
            color: 0xffe4a8,
            transparent: true,
            opacity: 0.22,
            blending: THREE.AdditiveBlending,
            side: THREE.DoubleSide,
            depthWrite: false,
            fog: false
        });
        for (let layer = 0; layer < 4; layer++) {
            const layerMesh = new THREE.Mesh(new THREE.ShapeGeometry(portalShape, 28), tunnelDepthMat.clone());
            layerMesh.position.z = -0.35 - layer * 0.55;
            layerMesh.scale.setScalar(1.0 - layer * 0.08);
            archFrameGroup.add(layerMesh);
        }

        // Soft floating light particles drifting out of the archway (no triangle cone)
        this.portalParticles = [];
        for (let p = 0; p < 34; p++) {
            const pMat = new THREE.SpriteMaterial({
                map: this._glowTex,
                color: p % 3 === 0 ? 0xffffff : 0xffe4a0,
                transparent: true,
                opacity: 0.78,
                blending: THREE.AdditiveBlending,
                depthWrite: false,
                fog: false
            });
            const sprite = new THREE.Sprite(pMat);
            const size = 0.35 + Math.random() * 0.65;
            sprite.scale.set(size, size, 1);

            const startX = (Math.random() - 0.5) * 3.4;
            const startY = -2.8 + Math.random() * 5.2;
            const startZ = Math.random() * 6.5;
            sprite.position.set(startX, startY, startZ);
            archFrameGroup.add(sprite);

            this.portalParticles.push({
                sprite,
                baseX: startX,
                baseY: startY,
                speedZ: 1.4 + Math.random() * 2.2,
                driftPhase: Math.random() * Math.PI * 2,
                maxZ: 6.5 + Math.random() * 3.0
            });
        }

        // Pointed Gothic Outer Frame Shape with Arch Hole
        const outerShape = new THREE.Shape();
        outerShape.moveTo(-3.9, -3.4);
        outerShape.lineTo(-3.9, 1.5);
        outerShape.quadraticCurveTo(-3.8, 5.2, 0, 7.6);
        outerShape.quadraticCurveTo(3.8, 5.2, 3.9, 1.5);
        outerShape.lineTo(3.9, -3.4);
        outerShape.closePath();
        outerShape.holes.push(portalShape);

        const frameMesh = new THREE.Mesh(
            new THREE.ExtrudeGeometry(outerShape, { depth: 0.75, bevelEnabled: true, bevelThickness: 0.12, bevelSize: 0.1 }),
            navyMat
        );
        frameMesh.position.z = -0.38;
        archFrameGroup.add(frameMesh);

        // Golden Inner Arch Molding
        const innerGoldArch = new THREE.Mesh(new THREE.TorusGeometry(2.18, 0.14, 10, 32, Math.PI), goldMat);
        innerGoldArch.position.set(0, 1.3, 0.42);
        archFrameGroup.add(innerGoldArch);

        // Golden Pointed Outer Trim Ribs
        const leftRib = new THREE.QuadraticBezierCurve3(
            new THREE.Vector3(-3.95, 1.5, 0.45),
            new THREE.Vector3(-3.85, 5.2, 0.45),
            new THREE.Vector3(0, 7.65, 0.45)
        );
        const rightRib = new THREE.QuadraticBezierCurve3(
            new THREE.Vector3(3.95, 1.5, 0.45),
            new THREE.Vector3(3.85, 5.2, 0.45),
            new THREE.Vector3(0, 7.65, 0.45)
        );
        archFrameGroup.add(new THREE.Mesh(new THREE.TubeGeometry(leftRib, 24, 0.1, 8, false), goldMat));
        archFrameGroup.add(new THREE.Mesh(new THREE.TubeGeometry(rightRib, 24, 0.1, 8, false), goldMat));

        // Glowing Clock Medallion at the Apex of the Gothic Arch
        const apexClock = new THREE.Mesh(
            new THREE.CircleGeometry(1.05, 32),
            new THREE.MeshBasicMaterial({ map: this._clockFaceTex, fog: false })
        );
        apexClock.position.set(0, 5.05, 0.48);
        archFrameGroup.add(apexClock);

        const apexBezel = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.12, 10, 32), goldMat);
        apexBezel.position.set(0, 5.05, 0.48);
        archFrameGroup.add(apexBezel);

        // Flanking Side Panels with Golden Diamond Filigree
        [-3.0, 3.0].forEach((xOff) => {
            [-1.8, -0.3, 1.1].forEach((yOff) => {
                const diamond = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), brightGoldMat);
                diamond.scale.set(0.65, 1.25, 0.25);
                diamond.position.set(xOff, yOff, 0.48);
                archFrameGroup.add(diamond);
            });
            const sideBorder = new THREE.Mesh(new THREE.BoxGeometry(0.08, 4.9, 0.08), goldMat);
            sideBorder.position.set(xOff > 0 ? 3.92 : -3.92, -0.95, 0.45);
            archFrameGroup.add(sideBorder);
        });

        door.add(archFrameGroup);

        // 3. Hanging Golden Diamond Ornaments on Thin Threads
        const ornaments = [
            { x: -1.5, y: 8.6, z: -6.2, len: 5.5 },
            { x: -0.5, y: 10.2, z: -4.2, len: 4.5 },
            { x: 0.4, y: 10.8, z: 3.8, len: 4.8 },
            { x: -1.2, y: 8.8, z: 5.6, len: 5.2 },
            { x: -2.0, y: 7.4, z: 7.4, len: 4.2 }
        ];
        ornaments.forEach((o) => {
            const thread = new THREE.Mesh(
                new THREE.CylinderGeometry(0.025, 0.025, o.len, 6),
                new THREE.MeshBasicMaterial({ color: 0xffe4a0, transparent: true, opacity: 0.55, fog: false })
            );
            thread.position.set(o.x, o.y + o.len * 0.5, o.z);
            door.add(thread);

            const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), brightGoldMat);
            gem.scale.set(0.7, 1.35, 0.7);
            gem.position.set(o.x, o.y, o.z);
            door.add(gem);
        });

        // 4. Warm Sunrise Floor Glow & Real PointLight Reflection
        const sunGlow = new THREE.Sprite(new THREE.SpriteMaterial({
            map: this._glowTex,
            transparent: true,
            opacity: 0.88,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            fog: false
        }));
        sunGlow.scale.set(9.5, 6.5, 1);
        sunGlow.position.set(-0.6, -2.5, 0);
        door.add(sunGlow);

        const doorLight = new THREE.PointLight(0xffe9b3, 6.0, 38);
        doorLight.position.set(-2.6, -1.0, 0);
        door.add(doorLight);

        // Prepare all materials & lights for a smooth fade-in after Turn 2
        door.traverse((child) => {
            if (child.isMesh || child.isSprite) {
                child.material = child.material.clone();
                child.userData.baseOpacity = child.material.opacity !== undefined ? child.material.opacity : 1.0;
                child.material.transparent = true;
                child.material.opacity = 0;
            } else if (child.isLight) {
                child.userData.baseIntensity = child.intensity;
                child.intensity = 0;
            }
        });

        this.exitDoorFade = 0;
        this.root.add(door);
        this.exitDoorMesh = door;
    }

    onOutroStart(playerY) {
        // Phase 1: Do NOT cut immediately — keep the interior & portal visible
        // while the UFO enters and the screen builds to a full white flash!
        this._switchedToExterior = false;
        this._outroCamSnapped = false;
        this._outroEntryStartY = playerY;
        this._outroMagicRings = [];
    }

    _buildMagicalExteriorTower() {
        this.bgGroup.visible = false;
        if (this.dustPoints) this.dustPoints.visible = false;
        if (this.exitDoorMesh) {
            this.root.remove(this.exitDoorMesh);
            this.exitDoorMesh = null;
        }

        this.ctx.scene.fog.near = 70;
        this.ctx.scene.fog.far = 185;

        if (this.outroGroup) {
            this.root.remove(this.outroGroup);
            this.outroGroup = null;
        }

        const outro = new THREE.Group();

        // Magical Twilight-to-Dawn Celestial Sky Dome
        const skyCanvas = document.createElement('canvas');
        skyCanvas.width = 512;
        skyCanvas.height = 512;
        const sCtx = skyCanvas.getContext('2d');
        const grad = sCtx.createLinearGradient(0, 0, 0, 512);
        grad.addColorStop(0.0, '#10182b');
        grad.addColorStop(0.35, '#2b3c5e');
        grad.addColorStop(0.68, '#7a93b8');
        grad.addColorStop(0.88, '#e3cfa8');
        grad.addColorStop(1.0, '#fff0cc');
        sCtx.fillStyle = grad;
        sCtx.fillRect(0, 0, 512, 512);

        for (let i = 0; i < 160; i++) {
            sCtx.fillStyle = `rgba(255, 245, 210, ${0.2 + Math.random() * 0.6})`;
            sCtx.fillRect(Math.random() * 512, Math.random() * 220, 1.5, 1.5);
        }

        const daySky = new THREE.Mesh(
            new THREE.SphereGeometry(145, 24, 16),
            new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(skyCanvas), side: THREE.BackSide, fog: false })
        );
        outro.add(daySky);

        // Warm golden sunlight + cool arcane sky fill
        const extSun = new THREE.DirectionalLight(0xffe6b8, 2.0);
        extSun.position.set(45, 28, 26);
        outro.add(extSun);

        const magicFill = new THREE.PointLight(0x88b8ff, 2.4, 90);
        magicFill.position.set(16, 22, -16);
        outro.add(magicFill);

        const tower = new THREE.Group();
        tower.position.set(-22.0, 0.0, 0);

        const obsidianMat = new THREE.MeshStandardMaterial({
            map: this._stoneMasonryTex,
            roughness: 0.42,
            metalness: 0.35
        });
        const deepTrimMat = new THREE.MeshStandardMaterial({ color: 0x0e1322, roughness: 0.5, metalness: 0.5 });
        const goldMat = new THREE.MeshStandardMaterial({
            color: 0xe8bf64,
            emissive: 0x6b4b12,
            emissiveIntensity: 0.42,
            roughness: 0.24,
            metalness: 0.9
        });
        const runeGlowMat = new THREE.MeshBasicMaterial({ color: 0xffe6a6, fog: false });

        // Colossal Magical Obsidian Facade
        const mainWall = new THREE.Mesh(new THREE.BoxGeometry(40.0, 150.0, 140.0), obsidianMat);
        mainWall.position.y = 22.0;
        tower.add(mainWall);

        // Ornate Gothic Buttresses with Glowing Golden Arcane Strips & Stained-Glass Lancet Windows
        [-40, -24, -12, 12, 24, 40].forEach((zOff) => {
            const buttress = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.8, 150.0, 8), deepTrimMat);
            buttress.position.set(20.4, 22.0, zOff);
            tower.add(buttress);

            const goldVein = new THREE.Mesh(new THREE.BoxGeometry(0.35, 150.0, 0.35), runeGlowMat);
            goldVein.position.set(21.75, 22.0, zOff);
            tower.add(goldVein);

            // Glowing golden collar rings on each spire buttress
            [8.5, 22.0, 36.0].forEach((yRing) => {
                const collar = new THREE.Mesh(new THREE.TorusGeometry(1.75, 0.22, 8, 20), goldMat);
                collar.rotation.x = Math.PI / 2;
                collar.position.set(20.4, yRing, zOff);
                tower.add(collar);
            });
        });

        // Glowing Arcane Lancet Windows flanking the Giant Clock
        [-18, 18].forEach((zWin) => {
            const winGlow = new THREE.Mesh(
                new THREE.PlaneGeometry(3.2, 11.5),
                new THREE.MeshBasicMaterial({ color: 0x70a8ff, transparent: true, opacity: 0.55, fog: false })
            );
            winGlow.rotation.y = Math.PI / 2;
            winGlow.position.set(20.15, 20.5, zWin);
            tower.add(winGlow);

            const winFrame = new THREE.Mesh(new THREE.BoxGeometry(0.5, 12.2, 3.8), goldMat);
            winFrame.position.set(20.0, 20.5, zWin);
            tower.add(winFrame);
        });

        // Ornate Balcony Cornice separating the Doorway from the Clock Face
        const ledge = new THREE.Mesh(new THREE.BoxGeometry(4.6, 1.4, 142.0), deepTrimMat);
        ledge.position.set(20.6, 8.2, 0);
        tower.add(ledge);

        const goldLedge = new THREE.Mesh(new THREE.BoxGeometry(4.9, 0.4, 142.0), goldMat);
        goldLedge.position.set(20.7, 9.0, 0);
        tower.add(goldLedge);

        // --- ARCHED EXIT DOORWAY SHOWING THE TIME WORLD'S COLORS INSIDE ---
        const archGroup = new THREE.Group();
        archGroup.position.set(20.1, 0.5, 0);
        archGroup.rotation.y = Math.PI / 2;

        const timeWorldMat = new THREE.MeshBasicMaterial({
            map: this._createTimeWorldPortalTexture(),
            fog: false
        });
        const doorShape = new THREE.Shape();
        doorShape.moveTo(-2.1, -2.6);
        doorShape.lineTo(-2.1, 1.1);
        doorShape.absarc(0, 1.1, 2.1, Math.PI, 0, true);
        doorShape.lineTo(2.1, -2.6);
        doorShape.closePath();

        const timePortalInside = new THREE.Mesh(new THREE.ShapeGeometry(doorShape, 32), timeWorldMat);
        timePortalInside.position.z = 0.08;
        archGroup.add(timePortalInside);

        const archFrame = new THREE.Mesh(new THREE.TorusGeometry(2.3, 0.45, 12, 32, Math.PI), goldMat);
        archFrame.position.set(0, 1.1, 0.32);
        archGroup.add(archFrame);

        const leftJamb = new THREE.Mesh(new THREE.BoxGeometry(0.9, 4.0, 1.1), goldMat);
        leftJamb.position.set(-2.3, -0.8, 0.32);
        archGroup.add(leftJamb);

        const rightJamb = new THREE.Mesh(new THREE.BoxGeometry(0.9, 4.0, 1.1), goldMat);
        rightJamb.position.set(2.3, -0.8, 0.32);
        archGroup.add(rightJamb);

        tower.add(archGroup);

        // --- MAGICAL GIANT CLOCK FACE WITH ORBITING CELESTIAL RINGS ---
        const clockGroup = new THREE.Group();
        clockGroup.position.set(20.4, 21.5, 0);
        clockGroup.rotation.y = Math.PI / 2;

        const clockFace = new THREE.Mesh(
            new THREE.CircleGeometry(9.2, 48),
            new THREE.MeshBasicMaterial({ map: this._clockFaceTex })
        );
        clockGroup.add(clockFace);

        const bezel = new THREE.Mesh(new THREE.TorusGeometry(9.5, 0.68, 14, 48), goldMat);
        clockGroup.add(bezel);

        // Two floating magical golden celestial rings rotating around the clock face
        const halo1 = new THREE.Mesh(
            new THREE.TorusGeometry(11.4, 0.14, 10, 64),
            new THREE.MeshBasicMaterial({ color: 0xffe49e, transparent: true, opacity: 0.72, fog: false })
        );
        halo1.position.z = 0.6;
        clockGroup.add(halo1);

        const halo2 = new THREE.Mesh(
            new THREE.TorusGeometry(13.0, 0.09, 10, 64),
            new THREE.MeshBasicMaterial({ color: 0x99ccff, transparent: true, opacity: 0.45, fog: false })
        );
        halo2.position.z = 1.1;
        clockGroup.add(halo2);

        this._outroMagicRings = [halo1, halo2];

        const hourPivot = new THREE.Group();
        hourPivot.position.z = 0.22;
        const hHand = new THREE.Mesh(new THREE.BoxGeometry(0.55, 4.6, 0.16), new THREE.MeshBasicMaterial({ color: 0x16120c }));
        hHand.position.y = 2.0;
        hourPivot.add(hHand);
        clockGroup.add(hourPivot);

        const minutePivot = new THREE.Group();
        minutePivot.position.z = 0.3;
        const mHand = new THREE.Mesh(new THREE.BoxGeometry(0.38, 6.8, 0.16), new THREE.MeshBasicMaterial({ color: 0x16120c }));
        mHand.position.y = 3.0;
        minutePivot.add(mHand);
        clockGroup.add(minutePivot);

        this.outroClockHands = { hourPivot, minutePivot };
        tower.add(clockGroup);

        outro.add(tower);
        this.root.add(outro);
        this.outroGroup = outro;
    }

    updateOutroUfo(ufoGroup, dt, outroTimer) {
        const flashEl = document.getElementById('white-flash-overlay');

        // PHASE 1 (0.0s -> 1.25s): UFO flies straight into the portal; screen floods to pure white
        if (outroTimer < 1.25) {
            const p = outroTimer / 1.25;
            ufoGroup.position.x = p * 5.2;
            ufoGroup.position.y = this._outroEntryStartY + (0.4 - this._outroEntryStartY) * p;
            ufoGroup.position.z = 0;
            ufoGroup.rotation.z *= 0.9;
            ufoGroup.rotation.x *= 0.9;

            if (flashEl) {
                const flashP = Math.max(0, (outroTimer - 0.2) / 0.95);
                flashEl.style.opacity = String(Math.min(1, flashP * flashP));
            }
            return;
        }

        // PEAK WHITE: Swap to the Magical Clock Tower Exterior!
        if (!this._switchedToExterior) {
            this._switchedToExterior = true;
            this._buildMagicalExteriorTower();
        }

        // PHASE 2 (1.25s -> 2.45s): White fades out cleanly revealing the exterior
        const extTime = outroTimer - 1.25;
        if (flashEl) {
            const fadeOut = Math.max(0, 1 - (extTime / 1.15));
            flashEl.style.opacity = String(fadeOut);
        }

        // Rotate magical halo rings around the giant clock face
        if (this._outroMagicRings) {
            this._outroMagicRings.forEach((r, idx) => {
                r.rotation.z += dt * (idx === 0 ? 0.25 : -0.18);
            });
        }

        // UFO emerges from the Time-World-colored doorway and keeps flying off-screen!
        const flyX = -1.8 + extTime * 5.6;
        const flyY = 0.55 + Math.sin(extTime * 1.1) * 0.26 + extTime * 0.22;
        ufoGroup.position.set(flyX, flyY, 0);
        ufoGroup.rotation.z += (0.04 - ufoGroup.rotation.z) * Math.min(1, dt * 3.0);
        ufoGroup.rotation.x += (0 - ufoGroup.rotation.x) * Math.min(1, dt * 3.0);
    }

    getOutroCameraPose(dt, outroTimer) {
        // Phase 1: Keep camera steady on the interior portal while UFO enters & white flashes
        if (!this._switchedToExterior) {
            return { pos: this.curCamPos, look: this.curCamLook, snap: false };
        }

        const extTime = Math.max(0, outroTimer - 1.25);
        const p = Math.min(1, extTime / 5.4);
        const ease = window.ITF_SHARED.easeInOutCubic(p);

        const startPos = new THREE.Vector3(4.8, 1.2, 9.2);
        const endPos = new THREE.Vector3(38.0, 14.5, 25.0);
        const startLook = new THREE.Vector3(-2.0, 1.0, 0.0);
        const endLook = new THREE.Vector3(-2.0, 16.5, 0.0);

        const pos = new THREE.Vector3().lerpVectors(startPos, endPos, ease);
        const look = new THREE.Vector3().lerpVectors(startLook, endLook, ease);

        // Continuous subtle cinematic drift even after the quote & rewards appear
        const extra = Math.max(0, extTime - 5.4);
        pos.x += extra * 0.45;
        pos.y += Math.sin(extTime * 0.35) * 0.32 + extra * 0.14;
        pos.z += extra * 0.25;
        look.y += extra * 0.1;

        const shouldSnap = !this._outroCamSnapped;
        this._outroCamSnapped = true;
        return { pos, look, snap: shouldSnap };
    }

    _createClockTowerBlock(width, height, depth, isTop, style) {
        const containerGroup = new THREE.Group();
        const colliders = [];

        const mainMesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), style.mats);
        containerGroup.add(mainMesh);
        colliders.push({ mesh: mainMesh, hx: width * 0.5, hy: height * 0.5, hz: depth * 0.5 });

        const capY = isTop ? -height * 0.5 - 0.14 : height * 0.5 + 0.14;
        const cap = new THREE.Mesh(new THREE.BoxGeometry(width + 0.26, 0.28, depth + 0.26), style.capMat);
        cap.position.y = capY;
        containerGroup.add(cap);
        colliders.push({ mesh: cap, hx: (width + 0.26) * 0.5, hy: 0.14, hz: (depth + 0.26) * 0.5 });

        const miniGear = this._createGearMesh(0.88, 10, 0xc99c47);
        miniGear.position.set(0, isTop ? -height * 0.5 + 1.2 : height * 0.5 - 1.2, depth * 0.5 + 0.12);
        containerGroup.add(miniGear);

        return { group: containerGroup, colliders, gears: [miniGear], clockHands: [] };
    }

    _createGiantClockObstacleBlock(isTop, handDir = -1, handSpeed = 3.5) {
        const containerGroup = new THREE.Group();
        const colliders = [];
        const gears = [];
        const clockHands = [];

        const radius = 2.45;
        const thickness = 0.72;
        const stemHeight = 14.0;

        const stem = new THREE.Mesh(
            new THREE.CylinderGeometry(0.42, 0.42, stemHeight, 12),
            new THREE.MeshStandardMaterial({ color: 0x6b532c, metalness: 0.78, roughness: 0.3 })
        );
        stem.position.y = isTop ? (radius + stemHeight * 0.5 - 0.5) : -(radius + stemHeight * 0.5 - 0.5);
        containerGroup.add(stem);
        colliders.push({ mesh: stem, hx: 0.45, hy: stemHeight * 0.5, hz: 0.45 });

        const clockBody = new THREE.Mesh(
            new THREE.CylinderGeometry(radius, radius, thickness, 32),
            new THREE.MeshStandardMaterial({ color: 0x3b2d1b, metalness: 0.7, roughness: 0.35 })
        );
        clockBody.rotation.x = Math.PI / 2;
        containerGroup.add(clockBody);

        const colliderProxy = new THREE.Object3D();
        containerGroup.add(colliderProxy);
        colliders.push({ mesh: colliderProxy, hx: radius * 0.78, hy: radius * 0.78, hz: thickness * 0.65 });

        const bezel = new THREE.Mesh(
            new THREE.TorusGeometry(radius, 0.24, 12, 36),
            new THREE.MeshStandardMaterial({ color: 0xe6b85c, metalness: 0.85, roughness: 0.22 })
        );
        containerGroup.add(bezel);

        const faceFront = new THREE.Mesh(
            new THREE.CircleGeometry(radius * 0.92, 32),
            new THREE.MeshBasicMaterial({ map: this._clockFaceTex })
        );
        faceFront.position.z = thickness * 0.51;
        containerGroup.add(faceFront);

        const faceBack = new THREE.Mesh(
            new THREE.CircleGeometry(radius * 0.92, 32),
            new THREE.MeshBasicMaterial({ map: this._clockFaceTex })
        );
        faceBack.rotation.y = Math.PI;
        faceBack.position.z = -thickness * 0.51;
        containerGroup.add(faceBack);

        const hourPivot = new THREE.Group();
        hourPivot.position.z = thickness * 0.56;
        const hourHand = new THREE.Mesh(new THREE.BoxGeometry(0.18, radius * 0.46, 0.06), new THREE.MeshBasicMaterial({ color: 0x1a140c }));
        hourHand.position.y = radius * 0.2;
        hourPivot.add(hourHand);
        containerGroup.add(hourPivot);

        const minutePivot = new THREE.Group();
        minutePivot.position.z = thickness * 0.6;
        const minuteHand = new THREE.Mesh(new THREE.BoxGeometry(0.13, radius * 0.68, 0.06), new THREE.MeshBasicMaterial({ color: 0x241a0e }));
        minuteHand.position.y = radius * 0.3;
        minutePivot.add(minuteHand);
        containerGroup.add(minutePivot);

        const secondPivot = new THREE.Group();
        secondPivot.position.z = thickness * 0.64;
        const secondHand = new THREE.Mesh(new THREE.BoxGeometry(0.07, radius * 0.78, 0.04), new THREE.MeshBasicMaterial({ color: 0xc9302c }));
        secondHand.position.y = radius * 0.32;
        secondPivot.add(secondHand);
        containerGroup.add(secondPivot);

        clockHands.push({
            hourPivot, minutePivot, secondPivot,
            dir: handDir,
            speed: handSpeed
        });

        const sideGear = this._createGearMesh(1.1, 10, 0xc99c47);
        sideGear.position.set(radius * 0.72, isTop ? radius * 0.55 : -radius * 0.55, -0.2);
        containerGroup.add(sideGear);
        gears.push(sideGear);

        // Fixed orientation facing the +X camera of the -Z corridor (never turns!)
        containerGroup.rotation.y = Math.PI / 2;

        return { group: containerGroup, colliders, gears, clockHands };
    }

    _getActForTime(t) {
        if (t < this.TURN1_START) return 1;
        if (t < this.TURN1_END) return 'TURN1';
        if (t < this.TURN2_START) return 2;
        if (t < this.TURN2_END) return 'TURN2';
        return 3;
    }

    getUfoTurnPose(curLevelTime) {
        const act = this._getActForTime(curLevelTime);
        if (act === 'TURN1') {
            const p = (curLevelTime - this.TURN1_START) / (this.TURN1_END - this.TURN1_START);
            const curve = Math.sin(p * Math.PI);
            return { bankX: -0.42 * curve, offsetZ: -1.4 * curve };
        }
        if (act === 'TURN2') {
            const p = (curLevelTime - this.TURN2_START) / (this.TURN2_END - this.TURN2_START);
            const curve = Math.sin(p * Math.PI);
            return { bankX: 0.42 * curve, offsetZ: 1.4 * curve };
        }
        return { bankX: 0, offsetZ: 0 };
    }

    getCameraPose(dt, curLevelTime) {
        let targetPos, targetLook, targetRoll = 0;

        if (curLevelTime >= this.TURN1_END && curLevelTime < this.TURN2_START - 1.5) {
            const idx = Math.floor((curLevelTime - this.TURN1_END) / 10.0) % this.act2CamOffsets.length;
            const preset = this.act2CamOffsets[idx];
            targetPos = preset.pos;
            targetLook = preset.look;
            targetRoll = preset.roll;
        } else {
            let yaw = 0;
            if (curLevelTime >= this.TURN1_START + 0.65 && curLevelTime < this.TURN2_START + 0.65) {
                const p = Math.min(1, (curLevelTime - (this.TURN1_START + 0.65)) / 3.0);
                yaw = window.ITF_SHARED.easeInOutCubic(p) * (Math.PI / 2);
            } else if (curLevelTime >= this.TURN2_START + 0.65) {
                const p = Math.min(1, (curLevelTime - (this.TURN2_START + 0.65)) / 3.0);
                yaw = (1 - window.ITF_SHARED.easeInOutCubic(p)) * (Math.PI / 2);
            }
            targetPos = this.camPosX.clone().applyAxisAngle(this._yAxis, yaw);
            targetLook = this.camLookX.clone().applyAxisAngle(this._yAxis, yaw);
            targetRoll = 0;
        }

        if (dt <= 0) {
            this.curCamPos.copy(targetPos);
            this.curCamLook.copy(targetLook);
            this.curCamRoll = targetRoll;
        } else {
            const lerpSpd = Math.min(1, dt * 2.2);
            this.curCamPos.lerp(targetPos, lerpSpd);
            this.curCamLook.lerp(targetLook, lerpSpd);
            this.curCamRoll += (targetRoll - this.curCamRoll) * lerpSpd;
        }
        return { pos: this.curCamPos, look: this.curCamLook, roll: this.curCamRoll };
    }

    _computeNextRouteGapY(estTime, act) {
        const routeIdx = Math.floor(estTime / 12.0);
        if (routeIdx !== this.lastRouteIndex && estTime > 8.0) {
            this.lastRouteIndex = routeIdx;
            const modes = act === 2
                ? ['ZIGZAG', 'CLIMB', 'DIVE', 'ZIGZAG']
                : ['STEADY', 'CLIMB', 'DIVE', 'STEADY'];
            this.routeMode = modes[routeIdx % modes.length];
        }

        let nextY = this.lastGapY;
        if (this.routeMode === 'CLIMB') nextY = Math.min(2.4, this.lastGapY + 1.05);
        else if (this.routeMode === 'DIVE') nextY = Math.max(-2.4, this.lastGapY - 1.05);
        else if (this.routeMode === 'ZIGZAG') {
            this.zigzagSign *= -1;
            nextY = this.zigzagSign * (1.1 + Math.random() * 0.65);
        } else {
            nextY = Math.max(-2.2, Math.min(2.2, this.lastGapY + (Math.random() * 2 - 1) * 1.35));
        }

        nextY = Math.max(this.lastGapY - 1.85, Math.min(this.lastGapY + 1.85, nextY));
        this.lastGapY = nextY;
        return nextY;
    }

    /**
     * Clears the bag whenever the Act changes so Act 1's CLOCK_TWIST never leaks into Act 2.
     */
    _pickAnimType(t, act) {
        if (t < 4.5) return 'STATIC';
        if (this.animBag.length === 0 || this._lastAnimBagAct !== act) {
            this._lastAnimBagAct = act;
            this.animBag = act === 2
                ? ['CLOCK_PENDULUM', 'DROP_TOP', 'RISE_BOT', 'CLOCK_PENDULUM', 'HOURGLASS_SQUEEZE', 'COUNTER_SHIFT', 'ALTERNATE_BOB']
                : ['STATIC', 'DROP_TOP', 'RISE_BOT', 'PENDULUM_SWING', 'CLOCK_TWIST', 'COUNTER_SHIFT'];
            for (let i = this.animBag.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                [this.animBag[i], this.animBag[j]] = [this.animBag[j], this.animBag[i]];
            }
        }
        return this.animBag.pop();
    }

    _getBlueprintDist(bp, curLevelTime) {
        if (curLevelTime <= bp.moveStart) return bp.spawnDist;
        return bp.spawnDist - (curLevelTime - bp.moveStart) * bp.speed;
    }

    _createObstacleFromBlueprint(bp, distAhead) {
        const group = new THREE.Group();
        if (bp.axis === 'X') group.position.set(distAhead, 0, 0);
        else group.position.set(0, 0, -distAhead);

        const isClockChamber = bp.act === 2;
        const gapHeight = isClockChamber ? 4.55 : (bp.act === 3 ? 4.6 : 4.65);

        let topObj, botObj, baseTopY, baseBotY;
        if (isClockChamber) {
            topObj = this._createGiantClockObstacleBlock(true, bp.handDirTop, bp.handSpeedTop);
            botObj = this._createGiantClockObstacleBlock(false, bp.handDirBot, bp.handSpeedBot);
            const clockRadius = 2.45;
            baseTopY = bp.gapY + gapHeight * 0.5 + clockRadius;
            baseBotY = bp.gapY - gapHeight * 0.5 - clockRadius;
        } else {
            const w = 3.25, d = 3.25, h = 18.0;
            const styleTop = this.pillarStyles[bp.styleTopIdx];
            const styleBot = this.pillarStyles[bp.styleBotIdx];
            topObj = this._createClockTowerBlock(w, h, d, true, styleTop);
            botObj = this._createClockTowerBlock(w, h, d, false, styleBot);
            baseTopY = bp.gapY + gapHeight * 0.5 + h * 0.5;
            baseBotY = bp.gapY - gapHeight * 0.5 - h * 0.5;
        }

        topObj.group.position.y = baseTopY;
        botObj.group.position.y = baseBotY;

        if (bp.animType === 'DROP_TOP') topObj.group.position.y = baseTopY + 3.4;
        else if (bp.animType === 'RISE_BOT') botObj.group.position.y = baseBotY - 3.4;

        group.add(topObj.group);
        group.add(botObj.group);
        this.root.add(group);

        return {
            group,
            axis: bp.axis,
            act: bp.act,
            speed: bp.speed,
            topGroup: topObj.group,
            botGroup: botObj.group,
            gears: [...topObj.gears, ...botObj.gears],
            clockHands: [...topObj.clockHands, ...botObj.clockHands],
            colliders: [...topObj.colliders, ...botObj.colliders],
            gapY: bp.gapY,
            baseTopY,
            baseBotY,
            animType: bp.animType,
            triggered: false,
            animProgress: 0,
            phaseOffset: bp.phaseOffset,
            dir: bp.dir
        };
    }

    reset(startTime, lastCpIndex) {
        this.clearGems();
        this.clearQuotes();
        this.bgGroup.visible = true;
        if (this.dustPoints) this.dustPoints.visible = true;

        this.ctx.scene.fog.near = 16;
        this.ctx.scene.fog.far = 66;

        if (this.exitDoorMesh) {
            this.root.remove(this.exitDoorMesh);
            this.exitDoorMesh = null;
        }
        this.portalParticles = [];
        this.exitDoorPassed = false;
        this.act3Prepopulated = startTime >= this.TURN2_END;

        if (this.outroGroup) {
            this.root.remove(this.outroGroup);
            this.outroGroup = null;
            this.outroClockHands = null;
        }

        this.quotesTriggered.clear();
        this.quoteSchedule.forEach(q => {
            if (q.time < startTime) this.quotesTriggered.add(q.time);
        });

        this.routeMode = 'STEADY';
        this.lastRouteIndex = Math.floor(startTime / 12.0);
        this.lastGapY = 0;

        this.bgm.pause();
        this.bgm.volume = this.bgmVolume;
        this._bgmSynced = false;
        this._seekMusic(startTime);

        const inAct2 = startTime >= this.TURN1_END && startTime < this.TURN2_START;
        this.curCamPos.copy(inAct2 ? this.camPosZ : this.camPosX);
        this.curCamLook.copy(inAct2 ? this.camLookZ : this.camLookX);
        this.curCamRoll = 0;

        for (let i = 0; i < 3; i++) {
            this.spawnGemsState[i] = i <= lastCpIndex;
        }
        this.resetObstacles(startTime);
    }

    resetObstacles(startTime = 0) {
        this.obstacles.forEach(o => this.root.remove(o.group));
        this.obstacles = [];
        this.allObstaclesSpawned = false;

        for (const bp of this.levelBlueprint) {
            bp.spawned = false;
            const curDist = this._getBlueprintDist(bp, startTime);
            if (curDist < -16) {
                bp.spawned = true;
                continue;
            }
            const shouldSpawnNow =
                (bp.act === 1 && startTime < this.TURN1_END && curDist <= 66) ||
                (bp.act === 2 && startTime < this.TURN2_END && curDist <= 74) ||
                (bp.act === 3 && startTime >= this.TURN2_START - 2.0 && curDist <= 74);

            if (shouldSpawnNow) {
                bp.spawned = true;
                const obs = this._createObstacleFromBlueprint(bp, curDist);
                this._updateObstacleAnim(obs, 0, startTime);
                this.obstacles.push(obs);
            }
        }

        // If respawning at Checkpoint 3 (Act 3), restore the Exit Portal at its exact distance
        if (startTime >= this.TURN2_END - 0.5) {
            const distToExit = Math.max(12.0, (this.duration - startTime) * 4.7);
            this._spawnInteriorExitDoor(distToExit);
            this.exitDoorFade = 1;
            this.exitDoorMesh.traverse((child) => {
                if ((child.isMesh || child.isSprite) && child.userData.baseOpacity !== undefined) {
                    child.material.opacity = child.userData.baseOpacity;
                } else if (child.isLight && child.userData.baseIntensity !== undefined) {
                    child.intensity = child.userData.baseIntensity;
                }
            });
        }
    }

    clearGems() {
        this.gems.forEach(g => this.root.remove(g.mesh));
        this.gems = [];
    }

    clearQuotes() {
        this.activeQuotes.forEach(q => {
            this.root.remove(q.sprite);
            q.sprite.material.map.dispose();
            q.sprite.material.dispose();
        });
        this.activeQuotes = [];
    }

    _spawnTimeQuote(text, act) {
        const c = document.createElement('canvas');
        c.width = 1024;
        c.height = 160;
        const ctx = c.getContext('2d');
        ctx.font = '700 44px Cinzel, serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = 'rgba(255, 238, 194, 0.9)';
        ctx.shadowColor = 'rgba(0, 0, 0, 0.9)';
        ctx.shadowBlur = 14;
        ctx.fillText(text, 512, 80);

        const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
            map: new THREE.CanvasTexture(c), transparent: true, opacity: 0, depthWrite: false, fog: false
        }));
        sprite.scale.set(11.5, 1.8, 1);
        const axis = act === 2 ? 'Z' : 'X';
        if (axis === 'X') sprite.position.set(30, 1.2, -4.5);
        else sprite.position.set(-4.5, 1.2, -30);
        this.root.add(sprite);
        this.activeQuotes.push({ sprite, axis, age: 0 });
    }

    _spawnCheckpointGem(index, act) {
        const gemGroup = new THREE.Group();
        const core = new THREE.Mesh(
            new THREE.OctahedronGeometry(0.62, 0),
            new THREE.MeshStandardMaterial({
                color: 0x72f0ff, emissive: 0x1b8ca8, emissiveIntensity: 0.75,
                metalness: 0.5, roughness: 0.18
            })
        );
        core.scale.set(0.85, 1.25, 0.85);
        gemGroup.add(core);

        const halo = new THREE.Mesh(
            new THREE.TorusGeometry(0.84, 0.04, 8, 24),
            new THREE.MeshBasicMaterial({ color: 0xffe49e, transparent: true, opacity: 0.78 })
        );
        gemGroup.add(halo);

        const axis = act === 2 ? 'Z' : 'X';
        const dist = 20.5;

        let safeY = this.lastGapY * 0.5;
        let bestDelta = Infinity;
        for (const o of this.obstacles) {
            if (o.axis !== axis) continue;
            const oDist = axis === 'X' ? o.group.position.x : -o.group.position.z;
            const delta = Math.abs(oDist - dist);
            if (delta < bestDelta) {
                bestDelta = delta;
                safeY = o.gapY;
            }
        }

        if (axis === 'X') gemGroup.position.set(dist, safeY, 0);
        else gemGroup.position.set(0, safeY, -dist);

        this.root.add(gemGroup);
        this.gems.push({ mesh: gemGroup, axis, baseY: safeY, index, collected: false });
    }

    _updateObstacleAnim(obs, dt, curLevelTime) {
        for (const g of obs.gears) g.rotation.z = curLevelTime * 1.4 * obs.dir;
        for (const ch of obs.clockHands) {
            ch.secondPivot.rotation.z = ch.dir * ch.speed * curLevelTime;
            ch.minutePivot.rotation.z = ch.dir * (ch.speed / 6.0) * curLevelTime;
            ch.hourPivot.rotation.z = ch.dir * (ch.speed / 36.0) * curLevelTime;
        }

        const distAhead = obs.axis === 'X' ? obs.group.position.x : -obs.group.position.z;
        if (distAhead >= 26.0) return;

        obs.triggered = true;
        obs.animProgress = Math.max(0, Math.min(1, ((26.0 - distAhead) / (obs.speed || 4.5)) * 0.48));
        const e = window.ITF_SHARED.easeInOutCubic(obs.animProgress);

        switch (obs.animType) {
            case 'DROP_TOP':
                obs.topGroup.position.y = obs.baseTopY + 3.4 * (1 - e);
                break;
            case 'RISE_BOT':
                obs.botGroup.position.y = obs.baseBotY - 3.4 * (1 - e);
                break;
            case 'HOURGLASS_SQUEEZE': {
                const pulse = Math.sin(curLevelTime * 1.65 + obs.phaseOffset) * 0.36 * e;
                obs.topGroup.position.y = obs.baseTopY + pulse;
                obs.botGroup.position.y = obs.baseBotY - pulse;
                break;
            }
            case 'COUNTER_SHIFT': {
                const shift = Math.sin(curLevelTime * 1.35 + obs.phaseOffset) * 0.85 * e;
                obs.topGroup.position.y = obs.baseTopY + shift;
                obs.botGroup.position.y = obs.baseBotY + shift;
                break;
            }
            case 'ALTERNATE_BOB': {
                obs.topGroup.position.y = obs.baseTopY + Math.sin(curLevelTime * 1.5 + obs.phaseOffset) * 0.6 * e;
                obs.botGroup.position.y = obs.baseBotY + Math.cos(curLevelTime * 1.5 + obs.phaseOffset) * 0.6 * e;
                break;
            }
            case 'CLOCK_PENDULUM': {
                const sway = Math.sin(curLevelTime * 1.35 + obs.phaseOffset) * 0.14 * e;
                obs.topGroup.rotation.x = sway;
                obs.topGroup.position.z = sway * 4.2;
                obs.botGroup.rotation.x = -sway * 0.85;
                obs.botGroup.position.z = -sway * 3.5;
                break;
            }
            case 'PENDULUM_SWING':
                if (obs.act !== 2) {
                    obs.topGroup.rotation.z = Math.sin(curLevelTime * 1.15 + obs.phaseOffset) * 0.14 * e;
                    obs.botGroup.rotation.z = -Math.sin(curLevelTime * 1.15 + obs.phaseOffset) * 0.1 * e;
                }
                break;
            case 'CLOCK_TWIST':
                if (obs.act !== 2) {
                    obs.topGroup.rotation.y = e * Math.PI * 0.5 * obs.dir;
                    obs.botGroup.rotation.y = -e * Math.PI * 0.5 * obs.dir;
                }
                break;
            default: break;
        }
    }

    getPhaseName(t) {
        const act = this._getActForTime(t);
        if (act === 1) return 'FIRST TICK';
        if (act === 'TURN1') return 'TURNING LEFT';
        if (act === 2) return 'THE CLOCK CHAMBER';
        if (act === 'TURN2') return 'TURNING RIGHT';
        return 'ETERNAL TOWERS';
    }

    hasPassedLastBuilding(ufoX) {
        if (this.exitDoorPassed) return true;
        if (!this.allObstaclesSpawned || this.exitDoorMesh) return false;
        for (const o of this.obstacles) {
            const distAhead = o.axis === 'X' ? o.group.position.x : -o.group.position.z;
            if (distAhead >= -2.0) return false;
        }
        return true;
    }

    update(dt, totalT, mode, curLevelTime, playerY, invuln) {
        this._syncMusic(dt, mode, curLevelTime);

        const curAct = this._getActForTime(curLevelTime);
        this.flightSpeed = curAct === 2 ? 4.85 : (curAct === 3 ? 4.7 : 4.35);

        if (mode !== 'PAUSED') {
            for (const g of this.bgGearsX) g.mesh.rotation.z += g.spin * dt;
            for (const g of this.bgGearsZ) g.mesh.rotation.z += g.spin * dt;
            for (const r of this.bgRings) r.mesh.rotation.z += r.spin * dt;

            if (this.outroClockHands) {
                this.outroClockHands.minutePivot.rotation.z -= dt * 0.35;
                this.outroClockHands.hourPivot.rotation.z -= dt * 0.06;
            }
        }

        if (mode === 'OUTRO' || mode === 'VICTORY') {
            for (let i = this.obstacles.length - 1; i >= 0; i--) {
                const o = this.obstacles[i];
                if (o.axis === 'X') o.group.position.x -= this.flightSpeed * 1.2 * dt;
                else o.group.position.z += this.flightSpeed * 1.2 * dt;
                const distAhead = o.axis === 'X' ? o.group.position.x : -o.group.position.z;
                if (distAhead < -18) {
                    this.root.remove(o.group);
                    this.obstacles.splice(i, 1);
                }
            }
        }

        let hitObstacle = false;
        if (mode === 'PLAYING') {
            this.tickTimer += dt;
            if (this.tickTimer >= (curAct === 2 ? 0.58 : 0.78)) {
                this.tickTimer = 0;
                this._playClockTick();
            }

            // Stream deterministic blueprint obstacles as they come within range
            let anyRemaining = false;
            for (const bp of this.levelBlueprint) {
                if (bp.spawned) continue;
                anyRemaining = true;
                const curDist = this._getBlueprintDist(bp, curLevelTime);
                const ready =
                    (bp.act === 1 && curDist <= 66) ||
                    (bp.act === 2 && curDist <= 74) ||
                    (bp.act === 3 && curLevelTime >= this.TURN2_START - 2.0 && curDist <= 74);
                if (ready) {
                    bp.spawned = true;
                    const obs = this._createObstacleFromBlueprint(bp, curDist);
                    this._updateObstacleAnim(obs, 0, curLevelTime);
                    this.obstacles.push(obs);
                }
            }
            if (!anyRemaining) this.allObstaclesSpawned = true;

            // Spawn the Exit Portal right after the last turn (Turn 2) and fade it in slowly!
            if (!this.exitDoorMesh && curLevelTime >= this.TURN2_END - 0.5) {
                const distToExit = Math.max(58.0, (this.duration - curLevelTime) * 4.7);
                this._spawnInteriorExitDoor(distToExit);
            }

            if (this.exitDoorMesh) {
                this.exitDoorMesh.position.x -= this.flightSpeed * dt;
                if (this.exitDoorFade < 1) {
                    this.exitDoorFade = Math.min(1, this.exitDoorFade + dt * 0.24); // ~4s slow fade-in
                    const f = window.ITF_SHARED.easeInOutCubic(this.exitDoorFade);
                    this.exitDoorMesh.traverse((child) => {
                        if ((child.isMesh || child.isSprite) && child.userData.baseOpacity !== undefined) {
                            child.material.opacity = child.userData.baseOpacity * f;
                        } else if (child.isLight && child.userData.baseIntensity !== undefined) {
                            child.intensity = child.userData.baseIntensity * f;
                        }
                    });
                }
                // Animate glowing light particles floating forward out of the archway
                const fadeMult = window.ITF_SHARED.easeInOutCubic(this.exitDoorFade || 0);
                for (const pp of this.portalParticles) {
                    pp.sprite.position.z += pp.speedZ * dt;
                    pp.sprite.position.x = pp.baseX + Math.sin(totalT * 1.8 + pp.driftPhase) * 0.28;
                    pp.sprite.position.y = pp.baseY + Math.cos(totalT * 1.4 + pp.driftPhase) * 0.22;
                    if (pp.sprite.position.z > pp.maxZ) {
                        pp.sprite.position.z = -0.4;
                    }
                    const lifeRatio = Math.max(0, 1 - (pp.sprite.position.z / pp.maxZ));
                    pp.sprite.material.opacity = (pp.sprite.userData.baseOpacity || 0.78) * lifeRatio * fadeMult;
                }

                if (this.exitDoorMesh.position.x <= 0.5) {
                    this.exitDoorPassed = true;
                }
            }

            for (const q of this.quoteSchedule) {
                if (!this.quotesTriggered.has(q.time) && curLevelTime >= q.time) {
                    this.quotesTriggered.add(q.time);
                    this._spawnTimeQuote(q.text, curAct);
                }
            }
            for (let i = this.activeQuotes.length - 1; i >= 0; i--) {
                const aq = this.activeQuotes[i];
                aq.age = (aq.age || 0) + dt;
                const fi = Math.min(1, aq.age / 1.4);
                aq.sprite.material.opacity = fi * fi * (3 - 2 * fi) * 0.88;
                if (aq.axis === 'X') aq.sprite.position.x -= this.flightSpeed * 0.68 * dt;
                else aq.sprite.position.z += this.flightSpeed * 0.68 * dt;
                const dist = aq.axis === 'X' ? aq.sprite.position.x : -aq.sprite.position.z;
                if (dist < -22) {
                    this.root.remove(aq.sprite);
                    aq.sprite.material.map.dispose();
                    aq.sprite.material.dispose();
                    this.activeQuotes.splice(i, 1);
                }
            }

            for (let i = 0; i < 3; i++) {
                if (!this.spawnGemsState[i] && curLevelTime >= this.gemTimes[i] - 4.5) {
                    this.spawnGemsState[i] = true;
                    this._spawnCheckpointGem(i, curAct);
                }
            }

            const activeAxis = curAct === 2 ? 'Z' : 'X';
            let maxDistAhead = 12.0;

            for (let i = this.obstacles.length - 1; i >= 0; i--) {
                const o = this.obstacles[i];

                const isWaitingForTurn =
                    (o.act === 2 && curLevelTime < this.TURN1_END - 1.2) ||
                    (o.act === 3 && curLevelTime < this.TURN2_END - 1.2);

                if (!isWaitingForTurn) {
                    if (o.axis === 'X') o.group.position.x -= this.flightSpeed * dt;
                    else o.group.position.z += this.flightSpeed * dt;
                }

                this._updateObstacleAnim(o, dt, curLevelTime);

                if (!isWaitingForTurn && invuln <= 0 && window.ITF_SHARED.checkExactOBBCollision(o, playerY)) {
                    hitObstacle = true;
                    break;
                }

                const distAhead = o.axis === 'X' ? o.group.position.x : -o.group.position.z;
                if (distAhead < -16) {
                    this.root.remove(o.group);
                    this.obstacles.splice(i, 1);
                }
            }

            for (let i = this.gems.length - 1; i >= 0; i--) {
                const g = this.gems[i];
                if (g.axis === 'X') g.mesh.position.x -= this.flightSpeed * dt;
                else g.mesh.position.z += this.flightSpeed * dt;

                g.mesh.position.y = g.baseY + Math.sin(totalT * 3.5 + g.index) * 0.25;
                g.mesh.rotation.y += dt * 2.6;

                const dx = g.mesh.position.x;
                const dy = g.mesh.position.y - playerY;
                const dz = g.mesh.position.z;
                if (!g.collected && (dx * dx + dy * dy + dz * dz) < 2.25) {
                    g.collected = true;
                    this.ctx.onGemCollected(g.index);
                    this.root.remove(g.mesh);
                    this.gems.splice(i, 1);
                    continue;
                }
                const distAhead = g.axis === 'X' ? g.mesh.position.x : -g.mesh.position.z;
                if (distAhead < -14) {
                    this.root.remove(g.mesh);
                    this.gems.splice(i, 1);
                }
            }
        }

        let baseFog = curAct === 2 ? this.colorAct2Fog : (curAct === 3 ? this.colorAct3Fog : this.colorAct1Fog);
        if (mode === 'OUTRO' || mode === 'VICTORY') {
            baseFog = this.colorDaylightFog;
        } else if (this.exitDoorMesh && this.exitDoorMesh.position.x < 34.0) {
            const brightP = Math.min(1, (34.0 - this.exitDoorMesh.position.x) / 32.0);
            baseFog = this.colorAct3Fog.clone().lerp(this.colorExitBrightFog, brightP * 0.65);
        }

        this.ctx.scene.fog.color.lerp(baseFog, dt * 1.4);
        this.ctx.scene.background.copy(this.ctx.scene.fog.color);

        return hitObstacle;
    }
}

window.LevelRegistry.register(Level2_Time);