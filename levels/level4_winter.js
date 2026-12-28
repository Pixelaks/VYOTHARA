/**
 * ============================================================================
 * INTO THE FANTASY  |  LEVEL 4: THE WINTER  (levels/level4_winter.js)
 * 135s. 4 Winter Worlds across 7 Corridors (6 Dynamic 90° Turns):
 *   Seg 0-1 (0:00–0:39)  SNOW VILLAGE    crisp alpine blue, pines & cabins pop up
 *   Seg 2-3 (0:39–1:17)  CRYSTAL CAVERN  ice jaws, spinning flakes, ring tunnels
 *   Seg 4-5 (1:17–1:55)  WHITEOUT        moving gates, falling icicles, wind streaks
 *   Seg 6   (1:55–2:15)  AURORA NIGHT    live aurora, beat-pulsing crystals
 * All obstacle motion depends on distance, so every retry plays the same.
 * ============================================================================
 */
class Level4_Winter {
    static META = {
        id: 'level_4',
        number: 4,
        title: 'The Winter',
        duration: 135.0,
        gemTimes: [28.0, 66.0, 104.0],
        flightSpeed: 5.25,
        bpm: 120 // set this to the real BPM of 'The Winter.mp3'
    };

    // Crisp, high-contrast palettes (Act 1 deepened so nothing washes out to white)
    static THEMES = {
        1: { top: 0x1e4d82, horizon: 0x7db3db, fog: 0x5c90ba, ground: 0xa8c8e0, body: 0x1f4e78, trim: 0xeef7ff, glow: 0xffb347 },
        2: { top: 0x041b33, horizon: 0x1c7f9c, fog: 0x0f4a66, ground: 0x1d5f80, body: 0x49b9e6, trim: 0xd8fbff, glow: 0x6ff7ff },
        3: { top: 0x4b5c70, horizon: 0x9eb0c4, fog: 0x7c8fa6, ground: 0xbac8d6, body: 0x26354a, trim: 0xeaf2fa, glow: 0xff5a5a },
        4: { top: 0x020716, horizon: 0x123b4a, fog: 0x0a2230, ground: 0x7ea5bd, body: 0x24406e, trim: 0xbffff0, glow: 0x5dffc0 }
    };

    // 7 Segments / 6 90-Degree Turns across 135s
    static SEGMENTS = [
        { idx: 0, axis: 'X', theme: 1, turnStart: 0.0,   start: 0.0,   end: 17.5,  speed: 5.25, name: 'SNOW VILLAGE' },
        { idx: 1, axis: 'Z', theme: 1, turnStart: 17.5,  start: 20.0,  end: 36.5,  speed: 5.35, name: 'FROSTED RIDGE' },
        { idx: 2, axis: 'X', theme: 2, turnStart: 36.5,  start: 39.0,  end: 55.5,  speed: 5.50, name: 'CRYSTAL CAVERN' },
        { idx: 3, axis: 'Z', theme: 2, turnStart: 55.5,  start: 58.0,  end: 74.5,  speed: 5.60, name: 'GLACIER DEPTHS' },
        { idx: 4, axis: 'X', theme: 3, turnStart: 74.5,  start: 77.0,  end: 93.5,  speed: 5.75, name: 'WHITEOUT' },
        { idx: 5, axis: 'Z', theme: 3, turnStart: 93.5,  start: 96.0,  end: 112.5, speed: 5.85, name: 'BLIZZARD PASS' },
        { idx: 6, axis: 'X', theme: 4, turnStart: 112.5, start: 115.0, end: 135.0, speed: 5.95, name: 'AURORA NIGHT' }
    ];

    constructor(ctx) {
        this.ctx = ctx;
        this.root = new THREE.Group();
        this.ctx.scene.add(this.root);

        this.duration = Level4_Winter.META.duration;
        this.gemTimes = Level4_Winter.META.gemTimes;
        this.flightSpeed = Level4_Winter.META.flightSpeed;
        this.obstacleSpacing = 9.2;

        this.outroTitleDelay = 1.8;
        this.outroTotalDuration = 7.8;
        this._outroEntryStartY = 0;

        this.obstacles = [];
        this.pathTiles = [];
        this.decor = [];
        this.gems = [];
        this.activeQuotes = [];
        this.quotesTriggered = new Set();
        this.spawnGemsState = [false, false, false];
        this.allObstaclesSpawned = false;
        this._prepop = {};
        this._pathHit = {};
        this._bag = [];
        this._bagAct = null;
        this.lastGapY = 0;
        this._rngState = 40404;
        this._theme = 1;
        this._beat = 0;
        this._geos = {};

        this.quoteSchedule = [
            { time: 11,  text: 'SILENCE FALLS LIKE SNOW' },
            { time: 48,  text: 'THE FROST TESTS EVERY WING' },
            { time: 85,  text: 'THROUGH THE BLIZZARD WE RISE' },
            { time: 121, text: 'BENEATH THE NORTHERN LIGHTS' }
        ];

        const v = (x, y, z) => new THREE.Vector3(x, y, z);
        this.camsByAxis = {
            X: {
                1: { pos: v(-9.0, 2.8, 13.0),  look: v(8.0, -0.6, 0),  roll: 0 },
                2: { pos: v(-9.2, 2.0, 11.4),  look: v(10.5, -0.2, 0), roll: 0.04 },
                3: { pos: v(-10.5, -1.4, 11.8),look: v(10.0, 0.6, 0),  roll: -0.07 },
                4: { pos: v(-8.0, 1.2, 13.2),  look: v(9.0, 0.6, 0),   roll: 0.03 }
            },
            Z: {
                1: { pos: v(13.0, 2.6, 9.0),   look: v(0, -0.6, -8.0),  roll: 0 },
                2: { pos: v(9.4, 2.0, 11.0),   look: v(0, -0.2, -11.0), roll: 0 },
                3: { pos: v(11.8, -1.3, 10.5), look: v(0, 0.6, -10.0),  roll: 0.07 },
                4: { pos: v(12.2, 1.4, 8.8),   look: v(0, 0.4, -9.5),   roll: -0.04 }
            }
        };
        this.curCamPos = this.camsByAxis.X[1].pos.clone();
        this.curCamLook = this.camsByAxis.X[1].look.clone();
        this.curCamRoll = 0;

        this.bgmVolume = 0.7;
        this.bgm = new Audio('music/Winter Playground.mp3');
        this.bgm.preload = 'auto';
        this.bgm.loop = false;
        this.bgm.volume = this.bgmVolume;
        this._bgmSynced = false;

        this._initMaterials();
        this._initLights();
        this._initSky();
        this._initGround();
        this._initMountains();
        this._initAurora();
        this._initSnow();
        this._buildDeterministicBlueprint();
        this.resetObstacles(0);
    }

    _getBlueprintDist(bp, curLevelTime) {
        if (curLevelTime <= bp.moveStart) return bp.spawnDist;
        return bp.spawnDist - (curLevelTime - bp.moveStart) * bp.speed;
    }

    _buildDeterministicBlueprint() {
        this._seedRng(40404);
        this.levelBlueprint = [];
        const bags = {
            1: ['SLAM', 'SLAM', 'SLAM', 'WHEEL', 'JAWS', 'SLAM'],
            2: ['JAWS', 'WHEEL', 'SLAM', 'JAWS', 'DROP', 'LIFT'],
            3: ['LIFT', 'DROP', 'JAWS', 'LIFT', 'WHEEL', 'DROP'],
            4: ['LIFT', 'JAWS', 'WHEEL', 'LIFT', 'DROP', 'JAWS']
        };

        let bag = [];
        let bagTheme = null;
        let lastGapY = 0;

        const nextGapY = (maxStep) => {
            const raw = (this._nextRand() - 0.5) * 4.6;
            const y = Math.max(lastGapY - maxStep, Math.min(lastGapY + maxStep, raw));
            lastGapY = Math.max(-2.3, Math.min(2.3, y));
            return lastGapY;
        };

        for (const seg of Level4_Winter.SEGMENTS) {
            if (seg.idx > 0) lastGapY = 0;
            const moveStart = seg.idx === 0 ? 0.0 : seg.start - 1.0;
            const firstDist = seg.idx === 0 ? 16.0 : 22.0;
            const endTime = seg.idx === 6 ? this.duration - 2.5 : seg.end;

            for (let i = 0; ; i++) {
                const spawnDist = firstDist + i * this.obstacleSpacing;
                const estTime = moveStart + spawnDist / seg.speed;
                if (estTime >= endTime) break;

                if (bag.length === 0 || bagTheme !== seg.theme) {
                    bagTheme = seg.theme;
                    bag = bags[seg.theme].slice();
                    for (let j = bag.length - 1; j > 0; j--) {
                        const k = Math.floor(this._nextRand() * (j + 1));
                        [bag[j], bag[k]] = [bag[k], bag[j]];
                    }
                }

                let kind = bag.pop();
                let baseY = 0;
                let gapY = 0;
                let dirSign = 1;
                let amp = seg.theme === 4 ? 1.0 : (seg.theme === 3 ? 0.8 : 0.55);

                if (kind === 'WHEEL') {
                    const centerY = (this._nextRand() - 0.5) * 1.2;
                    const goUp = lastGapY >= centerY;
                    const safeY = goUp ? Math.min(3.0, centerY + 2.8) : Math.max(-3.0, centerY - 2.8);
                    if (Math.abs(safeY - lastGapY) > 2.6) {
                        kind = 'SLAM';
                        gapY = baseY = nextGapY(1.9);
                        dirSign = this._nextRand() < 0.5 ? -1 : 1;
                    } else {
                        baseY = centerY;
                        gapY = lastGapY = safeY;
                    }
                } else if (kind === 'DROP') {
                    const tipY = 1.1 - this._nextRand() * 0.8;
                    const safeY = Math.max(-3.0, tipY - 2.5);
                    if (Math.abs(safeY - lastGapY) > 2.6) {
                        kind = 'SLAM';
                        gapY = baseY = nextGapY(1.9);
                        dirSign = this._nextRand() < 0.5 ? -1 : 1;
                    } else {
                        baseY = tipY;
                        gapY = lastGapY = safeY;
                    }
                } else {
                    gapY = baseY = nextGapY(kind === 'LIFT' ? 1.5 : 1.9);
                    dirSign = this._nextRand() < 0.5 ? -1 : 1;
                }

                this.levelBlueprint.push({
                    seg,
                    moveStart,
                    spawnDist,
                    speed: seg.speed,
                    kind,
                    baseY,
                    gapY,
                    amp,
                    dirSign,
                    phaseOffset: this._nextRand() * Math.PI * 2,
                    spawned: false
                });
            }
        }
    }

    _createObstacleFromBlueprint(bp, distAhead) {
        const seg = bp.seg;
        const obs = this._newObstacle(distAhead, seg, bp.kind);
        obs.phaseOffset = bp.phaseOffset;
        obs.gapY = bp.gapY;
        obs.baseY = bp.baseY;

        if (bp.kind === 'WHEEL') {
            const core = new THREE.Group();
            core.position.y = bp.baseY;
            const spin = new THREE.Group();
            this._buildSnowflake(spin, 1.75, this.gateMats[seg.theme].trim);
            const gem = new THREE.Mesh(this._geo('octa', () => new THREE.OctahedronGeometry(1, 0)), this.matIce);
            gem.scale.set(1.1, 1.1, 1.1);
            spin.add(gem);
            const facing = new THREE.Group();
            facing.rotation.y = -0.65;
            facing.add(spin);
            core.add(facing);
            obs.inner.add(core);
            obs.parts.core = core;
            obs.parts.spin = spin;
            obs.colliders.push(this._collider(core, 0, 0, 0, 0.9, 1.15, 1.2));
        } else if (bp.kind === 'DROP') {
            const mats = this.gateMats[seg.theme];
            const fall = new THREE.Group();
            const h = 9;
            const spike = this._cone(fall, 1.25, 3.0, 6, this.matIce, 0, 1.5, 0);
            spike.rotation.x = Math.PI;
            this._box(fall, 1.8, h, 2.4, mats.body, 0, 3.0 + h * 0.5, 0);
            this._box(fall, 2.2, 0.4, 2.8, mats.trim, 0, 3.0, 0);
            for (const z of [-1.1, 1.1]) {
                const side = this._cone(fall, 0.4, 1.8, 5, this.matIce, 0, 2.0, z);
                side.rotation.x = Math.PI;
            }
            obs.inner.add(fall);
            obs.parts.fall = fall;
            obs.parts.marker = this._box(obs.inner, 2.4, 0.09, 0.09, mats.glow, 0, bp.baseY, 1.5);
            obs.colliders.push(this._collider(fall, 0, 3.0 + h * 0.5, 0, 0.9, h * 0.5, 1.2));
            obs.colliders.push(this._collider(fall, 0, 2.0, 0, 0.45, 1.0, 0.6));
        } else {
            const gap = this._gapSize(seg.theme);
            const style = bp.kind === 'JAWS' ? 'teeth' : 'plain';
            obs.parts.top = this._gateHalf(obs, 1, gap, style);
            obs.parts.bot = this._gateHalf(obs, -1, gap, style);
            obs.amp = bp.amp;
            obs.dirSign = bp.dirSign;
        }

        this._updateObstacleAnim(obs, 0, 0);
        return obs;
    }

    // =========================================================================
    // SHARED HELPERS & SEGMENT TIMELINE
    // =========================================================================
    _geo(key, make) {
        return this._geos[key] || (this._geos[key] = make());
    }

    _box(parent, w, h, d, mat, x = 0, y = 0, z = 0) {
        const m = new THREE.Mesh(this._geo('box', () => new THREE.BoxGeometry(1, 1, 1)), mat);
        m.scale.set(w, h, d);
        m.position.set(x, y, z);
        parent.add(m);
        return m;
    }

    _cone(parent, r, h, seg, mat, x = 0, y = 0, z = 0) {
        const m = new THREE.Mesh(this._geo('cone' + seg, () => new THREE.ConeGeometry(1, 1, seg)), mat);
        m.scale.set(r, h, r);
        m.position.set(x, y, z);
        parent.add(m);
        return m;
    }

    _collider(parent, x, y, z, hx, hy, hz) {
        const o = new THREE.Object3D();
        o.position.set(x, y, z);
        parent.add(o);
        return { mesh: o, hx, hy, hz };
    }

    _clamp01(v) { return Math.min(1, Math.max(0, v)); }

    _easeOutBack(t) {
        const c = 1.9;
        return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2);
    }

    _seedRng(seed) { this._rngState = (seed >>> 0) || 1; }

    _nextRand() {
        let t = (this._rngState += 0x6D2B79F5);
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }

    /** Returns { seg, inTurn, turnSeg } for any timestamp t */
    _getStateForTime(t) {
        const segs = Level4_Winter.SEGMENTS;
        for (let i = 0; i < segs.length; i++) {
            const s = segs[i];
            if (i > 0 && t >= s.turnStart && t < s.start) {
                return { seg: segs[i - 1], inTurn: true, nextSeg: s };
            }
            if (t >= s.start && t < s.end) {
                return { seg: s, inTurn: false, nextSeg: segs[i + 1] || null };
            }
        }
        return { seg: segs[segs.length - 1], inTurn: false, nextSeg: null };
    }

    _camForSeg(seg) {
        return this.camsByAxis[seg.axis][seg.theme];
    }

    _distOf(obj, axis) {
        return axis === 'X' ? obj.position.x : -obj.position.z;
    }

    // =========================================================================
    // SCENE SETUP
    // =========================================================================
    _initMaterials() {
        const std = (color, emissive = 0x000000, extra = {}) => new THREE.MeshStandardMaterial(
            Object.assign({ color, emissive, roughness: 0.72, metalness: 0.05, flatShading: true }, extra));

        // Toned-down emissive on snow so Act 1 stays crisp and readable
        this.matSnow = std(0xe8f3fc, 0x162436);
        this.matPine = std(0x185c4e, 0x051a16);
        this.matTrunk = std(0x523426);
        this.matWood = std(0x8c3f30, 0x170604);
        this.matWindow = new THREE.MeshBasicMaterial({ color: 0xffc45c });
        this.matCoal = std(0x1f2530);
        this.matCarrot = std(0xff8a2a, 0x401a00);
        this.matRock = std(0x324d6b);
        this.matIce = std(0x9fe8ff, 0x1a6d8c, { roughness: 0.15, metalness: 0.35 });
        this.matCrystal = std(0x8ffff0, 0x2bd6b0, { emissiveIntensity: 0.5, transparent: true, opacity: 0.9 });

        this.gateMats = {};
        for (const theme of [1, 2, 3, 4]) {
            const th = Level4_Winter.THEMES[theme];
            this.gateMats[theme] = {
                body: std(th.body, new THREE.Color(th.body).multiplyScalar(0.22).getHex(), { roughness: 0.35, metalness: 0.25 }),
                trim: std(th.trim, 0x2a3a4a),
                glow: new THREE.MeshBasicMaterial({ color: th.glow })
            };
        }
    }

    _initLights() {
        this.root.add(new THREE.HemisphereLight(0xc2e0f7, 0x284366, 0.2));
    }

    _initSky() {
        this.skyUniforms = {
            top: { value: new THREE.Color(Level4_Winter.THEMES[1].top) },
            horizon: { value: new THREE.Color(Level4_Winter.THEMES[1].horizon) }
        };
        const sky = new THREE.Mesh(
            new THREE.SphereGeometry(98, 24, 16),
            new THREE.ShaderMaterial({
                uniforms: this.skyUniforms,
                side: THREE.BackSide,
                depthWrite: false,
                vertexShader: 'varying float h; void main(){ h = normalize(position).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
                fragmentShader: 'uniform vec3 top; uniform vec3 horizon; varying float h; void main(){ gl_FragColor = vec4(mix(horizon, top, smoothstep(0.0, 0.55, h)), 1.0); }'
            })
        );
        this.root.add(sky);
    }

    _initGround() {
        this.matGround = new THREE.MeshStandardMaterial({
            color: Level4_Winter.THEMES[1].ground,
            roughness: 0.92,
            emissive: 0x0c1622
        });
        const ground = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), this.matGround);
        ground.rotation.x = -Math.PI / 2;
        ground.position.y = -7.4;
        this.root.add(ground);
    }

    _initMountains() {
        const slots = [
            [22, -34, 10, 22], [44, -38, 13, 28], [66, -30, 11, 24], [6, -52, 14, 30],
            [-34, -22, 10, 23], [-38, -46, 13, 29], [-32, -68, 11, 24], [-12, -70, 14, 30]
        ];
        for (const [x, z, r, h] of slots) {
            const g = new THREE.Group();
            this._cone(g, r, h, 6, this.matRock, 0, h * 0.5, 0);
            this._cone(g, r * 0.43, h * 0.43, 6, this.matSnow, 0, h * 0.79, 0);
            g.position.set(x, -10, z);
            this.root.add(g);
        }
    }

    _initAurora() {
        this.auroras = [];
        const colors = [0x3dffb0, 0x49d8ff, 0xa77bff];
        colors.forEach((color, i) => {
            const geo = new THREE.PlaneGeometry(90, 9, 60, 1);
            const col = [];
            const base = new THREE.Color(color);
            const count = geo.attributes.position.count;
            for (let k = 0; k < count; k++) {
                const bright = geo.attributes.position.getY(k) < 0 ? 1.0 : 0.0;
                col.push(base.r * bright, base.g * bright, base.b * bright);
            }
            geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
            const mat = new THREE.MeshBasicMaterial({
                vertexColors: true, transparent: true, opacity: 0, fog: false,
                blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
            });
            const mesh = new THREE.Mesh(geo, mat);
            mesh.position.set(20, 8 + i * 5, -62 - i * 6);
            this.root.add(mesh);
            this.auroras.push({ mesh, phase: i * 2.1 });
        });
    }

    _initSnow() {
        const c = document.createElement('canvas');
        c.width = c.height = 64;
        const g = c.getContext('2d');
        const grad = g.createRadialGradient(32, 32, 2, 32, 32, 31);
        grad.addColorStop(0, 'rgba(255,255,255,1)');
        grad.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = grad;
        g.fillRect(0, 0, 64, 64);
        const tex = new THREE.CanvasTexture(c);

        const count = 900;
        const arr = new Float32Array(count * 3);
        for (let i = 0; i < count; i++) {
            arr[i * 3] = (Math.random() - 0.5) * 60;
            arr[i * 3 + 1] = Math.random() * 24 - 8;
            arr[i * 3 + 2] = (Math.random() - 0.5) * 50;
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
        this.snowSystem = new THREE.Points(geo, new THREE.PointsMaterial({
            map: tex, size: 0.22, transparent: true, opacity: 0.9, depthWrite: false
        }));
        this.snowSystem.frustumCulled = false;
        this.root.add(this.snowSystem);

        const n = 90;
        const lines = new Float32Array(n * 6);
        for (let i = 0; i < n; i++) {
            const x = (Math.random() - 0.5) * 60;
            const y = Math.random() * 18 - 7;
            const z = -Math.random() * 22 + 4;
            lines.set([x, y, z, x + 2.2, y + 0.25, z], i * 6);
        }
        const lgeo = new THREE.BufferGeometry();
        lgeo.setAttribute('position', new THREE.BufferAttribute(lines, 3));
        this.windLines = new THREE.LineSegments(lgeo, new THREE.LineBasicMaterial({
            color: 0xffffff, transparent: true, opacity: 0, depthWrite: false
        }));
        this.windLines.frustumCulled = false;
        this.root.add(this.windLines);
    }

    // =========================================================================
    // PATH
    // =========================================================================
    _createPathTile(distAhead, seg) {
        const axis = seg.axis;
        const mats = this.gateMats[seg.theme];
        const group = new THREE.Group();
        const targetY = -6.2;
        const slats = [];
        for (let i = 0; i < 3; i++) {
            const slat = new THREE.Group();
            this._box(slat, 2.8, 0.5, 4.2, mats.body);
            this._box(slat, 2.7, 0.18, 4.0, mats.trim, 0, 0.32, 0);
            this._box(slat, 2.8, 0.1, 0.14, mats.glow, 0, 0.3, 2.18);
            this._box(slat, 2.8, 0.1, 0.14, mats.glow, 0, 0.3, -2.18);
            slat.position.x = (i - 1) * 3.0;
            group.add(slat);
            slats.push(slat);
        }
        if (axis === 'Z') group.rotation.y = Math.PI / 2;
        const tile = { group, axis, segIdx: seg.idx, theme: seg.theme, targetY, slats, unfold: 0 };
        if (axis === 'X') group.position.set(distAhead, targetY, 0);
        else group.position.set(0, targetY, -distAhead);
        this._poseTile(tile);
        this.root.add(group);
        return tile;
    }

    _poseTile(t) {
        t.slats.forEach((s, i) => {
            const p = this._clamp01(t.unfold * 1.6 - i * 0.3);
            const e = this._easeOutBack(p);
            s.visible = p > 0;
            s.position.y = -6 * (1 - e);
            s.position.z = (i % 2 ? -1 : 1) * 5 * (1 - e);
            s.rotation.x = (i % 2 ? -1 : 1) * Math.PI * (1 - p);
        });
    }

    // =========================================================================
    // OBSTACLES
    // =========================================================================
    _newObstacle(distAhead, seg, kind) {
        const axis = seg.axis;
        const group = new THREE.Group();
        if (axis === 'X') group.position.set(distAhead, 0, 0);
        else group.position.set(0, 0, -distAhead);
        const inner = new THREE.Group();
        if (axis === 'Z') inner.rotation.y = Math.PI / 2;
        group.add(inner);
        this.root.add(group);
        return {
            group, inner, axis, segIdx: seg.idx, theme: seg.theme, kind,
            colliders: [], parts: {}, phaseOffset: this._nextRand() * Math.PI * 2
        };
    }

    _gapSize(theme) {
        return theme === 1 ? 5.0 : (theme === 2 ? 4.75 : (theme === 3 ? 4.6 : 4.5));
    }

    _nextGapY(maxStep) {
        const raw = (this._nextRand() - 0.5) * 4.6;
        const y = Math.max(this.lastGapY - maxStep, Math.min(this.lastGapY + maxStep, raw));
        this.lastGapY = Math.max(-2.3, Math.min(2.3, y));
        return this.lastGapY;
    }

    _gateHalf(obs, dir, gap, style) {
        const mats = this.gateMats[obs.theme];
        const half = new THREE.Group();
        const barH = 12;
        const edge = gap * 0.5;
        this._box(half, 1.7, barH, 3.6, mats.body, 0, dir * (edge + barH * 0.5), 0);
        this._box(half, 2.1, 0.45, 4.0, mats.trim, 0, dir * (edge + 0.22), 0);
        this._box(half, 2.14, 0.12, 4.04, mats.glow, 0, dir * (edge + 0.52), 0);
        for (let i = 1; i <= 4; i++) {
            this._box(half, 1.85, 0.14, 3.75, mats.trim, 0, dir * (edge + 0.5 + i * 2.1), 0);
        }
        if (style === 'teeth') {
            for (let i = 0; i < 5; i++) {
                const tooth = this._cone(half, 0.28, 0.55, 5, this.matIce, 0, dir * (edge - 0.2), -1.5 + i * 0.75);
                if (dir > 0) tooth.rotation.x = Math.PI;
            }
        }
        obs.inner.add(half);
        obs.colliders.push(this._collider(half, 0, dir * (edge + barH * 0.5), 0, 0.85, barH * 0.5, 1.8));
        return half;
    }

    _createGate(distAhead, seg, kind) {
        const obs = this._newObstacle(distAhead, seg, kind);
        const gap = this._gapSize(seg.theme);
        const gapY = this._nextGapY(kind === 'LIFT' ? 1.5 : 1.9);
        obs.gapY = obs.baseY = gapY;
        obs.parts.top = this._gateHalf(obs, 1, gap, kind === 'JAWS' ? 'teeth' : 'plain');
        obs.parts.bot = this._gateHalf(obs, -1, gap, kind === 'JAWS' ? 'teeth' : 'plain');
        obs.amp = seg.theme === 4 ? 1.0 : (seg.theme === 3 ? 0.8 : 0.55);
        obs.dirSign = this._nextRand() < 0.5 ? -1 : 1;
        return obs;
    }

    _buildSnowflake(parent, r, mat) {
        for (let i = 0; i < 6; i++) {
            const arm = new THREE.Group();
            this._box(arm, 0.2, r, 0.2, mat, 0, r * 0.5, 0);
            for (const side of [-1, 1]) {
                const twig = this._box(arm, 0.14, r * 0.34, 0.14, mat, side * r * 0.11, r * 0.66, 0);
                twig.rotation.z = -side * 0.8;
            }
            arm.rotation.z = i * Math.PI / 3;
            parent.add(arm);
        }
    }

    _createWheel(distAhead, seg) {
        const centerY = (this._nextRand() - 0.5) * 1.2;
        const goUp = this.lastGapY >= centerY;
        const safeY = goUp ? Math.min(3.0, centerY + 2.8) : Math.max(-3.0, centerY - 2.8);
        if (Math.abs(safeY - this.lastGapY) > 2.6) return this._createGate(distAhead, seg, 'SLAM');

        const obs = this._newObstacle(distAhead, seg, 'WHEEL');
        const core = new THREE.Group();
        core.position.y = centerY;
        const spin = new THREE.Group();
        this._buildSnowflake(spin, 1.75, this.gateMats[seg.theme].trim);
        const gem = new THREE.Mesh(this._geo('octa', () => new THREE.OctahedronGeometry(1, 0)), this.matIce);
        gem.scale.set(1.1, 1.1, 1.1);
        spin.add(gem);
        const facing = new THREE.Group();
        facing.rotation.y = -0.65;
        facing.add(spin);
        core.add(facing);
        obs.inner.add(core);

        obs.parts.core = core;
        obs.parts.spin = spin;
        obs.colliders.push(this._collider(core, 0, 0, 0, 0.9, 1.15, 1.2));
        obs.gapY = this.lastGapY = safeY;
        obs.baseY = centerY;
        return obs;
    }

    _createDrop(distAhead, seg) {
        const tipY = 1.1 - this._nextRand() * 0.8;
        const safeY = Math.max(-3.0, tipY - 2.5);
        if (Math.abs(safeY - this.lastGapY) > 2.6) return this._createGate(distAhead, seg, 'SLAM');

        const obs = this._newObstacle(distAhead, seg, 'DROP');
        const mats = this.gateMats[seg.theme];
        const fall = new THREE.Group();
        const h = 9;
        const spike = this._cone(fall, 1.25, 3.0, 6, this.matIce, 0, 1.5, 0);
        spike.rotation.x = Math.PI;
        this._box(fall, 1.8, h, 2.4, mats.body, 0, 3.0 + h * 0.5, 0);
        this._box(fall, 2.2, 0.4, 2.8, mats.trim, 0, 3.0, 0);
        for (const z of [-1.1, 1.1]) {
            const side = this._cone(fall, 0.4, 1.8, 5, this.matIce, 0, 2.0, z);
            side.rotation.x = Math.PI;
        }
        obs.inner.add(fall);

        const marker = this._box(obs.inner, 2.4, 0.09, 0.09, mats.glow, 0, tipY, 1.5);

        obs.parts.fall = fall;
        obs.parts.marker = marker;
        obs.colliders.push(this._collider(fall, 0, 3.0 + h * 0.5, 0, 0.9, h * 0.5, 1.2));
        obs.colliders.push(this._collider(fall, 0, 2.0, 0, 0.45, 1.0, 0.6));
        obs.gapY = this.lastGapY = safeY;
        obs.baseY = tipY;
        return obs;
    }

    _spawnObstacleForSeg(distAhead, seg) {
        if (this._bag.length === 0 || this._bagAct !== seg.theme) {
            this._bagAct = seg.theme;
            const bags = {
                1: ['SLAM', 'SLAM', 'SLAM', 'WHEEL', 'JAWS', 'SLAM'],
                2: ['JAWS', 'WHEEL', 'SLAM', 'JAWS', 'DROP', 'LIFT'],
                3: ['LIFT', 'DROP', 'JAWS', 'LIFT', 'WHEEL', 'DROP'],
                4: ['LIFT', 'JAWS', 'WHEEL', 'LIFT', 'DROP', 'JAWS']
            };
            this._bag = bags[seg.theme].slice();
            for (let i = this._bag.length - 1; i > 0; i--) {
                const j = Math.floor(this._nextRand() * (i + 1));
                [this._bag[i], this._bag[j]] = [this._bag[j], this._bag[i]];
            }
        }
        const pick = this._bag.pop();
        const obs = pick === 'WHEEL' ? this._createWheel(distAhead, seg)
            : (pick === 'DROP' ? this._createDrop(distAhead, seg) : this._createGate(distAhead, seg, pick));
        this._updateObstacleAnim(obs, 0, 0);
        return obs;
    }

    _updateObstacleAnim(obs, dt, totalT) {
        const dist = this._distOf(obs.group, obs.axis);
        const intro = this._clamp01((32 - dist) / 12);
        const e = this._easeOutBack(intro);
        const p = obs.parts;
        obs.group.visible = dist < 44;

        if (obs.kind === 'SLAM') {
            p.top.position.y = obs.baseY + 11 * (1 - e);
            p.bot.position.y = obs.baseY - 11 * (1 - e);
            p.top.rotation.y = (1 - intro) * Math.PI;
            p.bot.rotation.y = -(1 - intro) * Math.PI;
        } else if (obs.kind === 'JAWS') {
            const bite = dist > 7 && dist < 24 ? Math.abs(Math.sin((dist - 7) * Math.PI / 8.5)) * 1.7 : 0;
            p.top.position.y = obs.baseY - bite + 10 * (1 - e);
            p.bot.position.y = obs.baseY + bite - 10 * (1 - e);
        } else if (obs.kind === 'LIFT') {
            const y = obs.baseY + obs.dirSign * Math.sin(Math.max(0, dist) * 0.42) * obs.amp;
            p.top.position.y = y + 11 * (1 - e);
            p.bot.position.y = y - 11 * (1 - e);
        } else if (obs.kind === 'WHEEL') {
            p.core.scale.setScalar(Math.max(0.01, e));
            p.core.position.y = obs.baseY + Math.sin(dist * 0.5) * 0.3;
            p.spin.rotation.z = dist * 0.35 + obs.phaseOffset;
        } else if (obs.kind === 'DROP') {
            const fallP = this._clamp01((17 - dist) / 7);
            const shiver = fallP === 0 && dist < 26 ? Math.sin(dist * 14) * 0.12 : 0;
            p.fall.position.y = obs.baseY + 7.5 * (1 - fallP * fallP) + 8 * (1 - e);
            p.fall.position.x = shiver;
            p.marker.visible = dist < 28 && fallP < 1 && Math.sin(dist * 3) > -0.3;
        }
    }

    // =========================================================================
    // SCENERY
    // =========================================================================
    _buildPine(g, s) {
        this._box(g, 0.4 * s, 1.2 * s, 0.4 * s, this.matTrunk, 0, 0.6 * s, 0);
        for (let i = 0; i < 3; i++) {
            const r = (1.7 - i * 0.38) * s;
            const y = (1.8 + i * 1.15) * s;
            this._cone(g, r, 1.9 * s, 7, this.matPine, 0, y, 0);
            this._cone(g, r * 0.55, 0.85 * s, 7, this.matSnow, 0, y + 0.55 * s, 0);
        }
    }

    _buildCabin(g) {
        this._box(g, 3.2, 2.2, 2.6, this.matWood, 0, 1.1, 0);
        const roof = this._cone(g, 2.7, 1.9, 4, this.matSnow, 0, 3.15, 0);
        roof.rotation.y = Math.PI / 4;
        this._box(g, 0.45, 1.2, 0.45, this.matTrunk, 0.9, 3.5, 0);
        for (const x of [-0.8, 0.8]) this._box(g, 0.6, 0.7, 0.1, this.matWindow, x, 1.2, 1.33);
    }

    _buildSnowman(g) {
        const ball = this._geo('ball', () => new THREE.IcosahedronGeometry(1, 1));
        [[1.0, 0.9], [0.72, 2.3], [0.5, 3.35]].forEach(([r, y]) => {
            const m = new THREE.Mesh(ball, this.matSnow);
            m.scale.setScalar(r);
            m.position.y = y;
            g.add(m);
        });
        const nose = this._cone(g, 0.12, 0.7, 5, this.matCarrot, 0, 3.35, 0.7);
        nose.rotation.x = Math.PI / 2;
        this._box(g, 0.75, 0.55, 0.75, this.matCoal, 0, 3.95, 0);
        this._box(g, 1.15, 0.1, 1.15, this.matCoal, 0, 3.7, 0);
    }

    _buildCrystals(g, mat, s) {
        for (let i = 0; i < 4; i++) {
            const h = (6 - i * 1.1) * s;
            const c = this._cone(g, 0.7 * s, h, 5, mat, (i - 1.5) * 0.8 * s, h * 0.45, (i % 2) * 0.8);
            c.rotation.z = (1.5 - i) * 0.2;
        }
    }

    _createDecor(distAhead, theme, axis, delay) {
        const holder = new THREE.Group();
        const body = new THREE.Group();
        holder.add(body);
        const r = Math.random();
        const side = -(6.5 + Math.random() * 10);
        const s = 0.8 + Math.random() * 0.6;
        let ring = false;

        if (theme === 1) {
            if (r < 0.66) this._buildPine(body, s);
            else if (r < 0.83) this._buildCabin(body);
            else this._buildSnowman(body);
        } else if (theme === 2) {
            if (r < 0.7) this._buildCrystals(body, this.matIce, s);
            else ring = true;
        } else if (theme === 3) {
            if (r < 0.6) {
                this._buildPine(body, s);
                body.rotation.z = 0.28;
            } else {
                this._box(body, 0.2, 5, 0.2, this.matCoal, 0, 2.5, 0);
                this._box(body, 1.6, 0.8, 0.08, this.gateMats[3].glow, -0.8, 4.6, 0);
            }
        } else {
            if (r < 0.5) this._buildCrystals(body, this.matCrystal, s);
            else this._buildPine(body, s);
        }

        const y = ring ? 0 : -7.4;
        if (ring) {
            const torus = new THREE.Mesh(this._geo('ring', () => new THREE.TorusGeometry(13, 0.18, 6, 6)), this.gateMats[2].glow);
            torus.rotation.y = Math.PI / 2;
            body.add(torus);
        }
        const offset = ring ? 0 : side;
        if (axis === 'X') holder.position.set(distAhead, y, offset);
        else holder.position.set(offset, y, -distAhead);
        if (ring && axis === 'Z') body.rotation.y = Math.PI / 2;

        const d = { group: holder, body, axis, theme, ring, grow: 0, delay, dying: false, pulse: theme === 4 };
        body.scale.setScalar(0.01);
        this.root.add(holder);
        this.decor.push(d);
        return d;
    }

    _fillDecor(theme, axis) {
        for (let i = 0; i < 20; i++) {
            this._createDecor(-10 + i * 3.4, theme, axis, i * 0.05);
        }
    }

    _updateDecor(dt, mode) {
        const moving = mode === 'PLAYING' || mode === 'OUTRO' || mode === 'VICTORY';
        for (let i = this.decor.length - 1; i >= 0; i--) {
            const d = this.decor[i];
            if (moving) {
                if (d.axis === 'X') d.group.position.x -= this.flightSpeed * dt;
                else d.group.position.z += this.flightSpeed * dt;
            }
            if (d.delay > 0) d.delay -= dt;
            else d.grow = this._clamp01(d.grow + (d.dying ? -2.4 : 1.7) * dt);

            const e = d.dying ? d.grow : this._easeOutBack(d.grow);
            d.body.scale.setScalar(Math.max(0.01, e));
            if (d.ring) d.body.rotation.x += dt * 0.5;

            let dist = this._distOf(d.group, d.axis);
            if (d.dying && d.grow <= 0) {
                this.root.remove(d.group);
                this.decor.splice(i, 1);
                continue;
            }
            if (dist < -18 && !d.dying) {
                dist += 68;
                if (d.axis === 'X') d.group.position.x = dist;
                else d.group.position.z = -dist;
                d.grow = 0;
            }
        }
    }

    _syncDecorForSeg(seg) {
        if (this._decorSegIdx === seg.idx) return;
        this._decorSegIdx = seg.idx;
        this._theme = seg.theme;
        for (const d of this.decor) {
            d.dying = true;
            d.delay = 0;
        }
        this._fillDecor(seg.theme, seg.axis);
    }

    _applyThemeColors(theme, k) {
        const th = Level4_Winter.THEMES[theme];
        const c = this._tmpColor || (this._tmpColor = new THREE.Color());
        this.ctx.scene.fog.color.lerp(c.set(th.fog), k);
        this.ctx.scene.background.copy(this.ctx.scene.fog.color);
        this.skyUniforms.top.value.lerp(c.set(th.top), k);
        this.skyUniforms.horizon.value.lerp(c.set(th.horizon), k);
        this.matGround.color.lerp(c.set(th.ground), k);
    }

    // =========================================================================
    // ENGINE HOOKS
    // =========================================================================
    destroy() {
        this.bgm.pause();
        this.ctx.scene.fog.near = 16;
        this.ctx.scene.fog.far = 66;
        this.ctx.scene.remove(this.root);
    }

    getOutroText() {
        return {
            eyebrow: 'CHAPTER IV  •  THE WINTER',
            title: '"IN THE DEPTH OF WINTER, LIGHT ENDURES."',
            fontSize: 'clamp(20px, 3.6vw, 36px)'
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
        } else if (!this.bgm.paused) {
            this.bgm.pause();
        }
    }

    onOutroStart(playerY) {
        this._outroEntryStartY = playerY;
    }

    updateOutroUfo(ufoGroup, dt, outroTimer) {
        ufoGroup.position.x = outroTimer * 5.0;
        const targetY = 0.6 + Math.sin(outroTimer * 1.2) * 0.25;
        ufoGroup.position.y += (targetY - ufoGroup.position.y) * Math.min(1, dt * 3.0);
        ufoGroup.position.z += (0 - ufoGroup.position.z) * Math.min(1, dt * 4.0);
        ufoGroup.rotation.z += (0.04 - ufoGroup.rotation.z) * Math.min(1, dt * 4.0);
        ufoGroup.rotation.x += (0 - ufoGroup.rotation.x) * Math.min(1, dt * 4.0);
    }

    getOutroCameraPose(dt, outroTimer) {
        const pos = this.curCamPos.clone();
        const look = this.curCamLook.clone();
        pos.x += outroTimer * 0.25;
        pos.y += Math.sin(outroTimer * 0.4) * 0.15;
        return { pos, look, snap: false };
    }

    getUfoTurnPose(curLevelTime) {
        const st = this._getStateForTime(curLevelTime);
        if (st.inTurn && st.nextSeg) {
            const p = (curLevelTime - st.nextSeg.turnStart) / (st.nextSeg.start - st.nextSeg.turnStart);
            const curve = Math.sin(p * Math.PI);
            const isLeft = st.nextSeg.axis === 'Z';
            return { bankX: (isLeft ? -0.45 : 0.45) * curve, offsetZ: (isLeft ? -1.4 : 1.4) * curve };
        }
        return { bankX: 0, offsetZ: 0 };
    }

    getCameraPose(dt, curLevelTime) {
        const st = this._getStateForTime(curLevelTime);
        const ease = window.ITF_SHARED.easeInOutCubic;
        const pos = this._camPos || (this._camPos = new THREE.Vector3());
        const look = this._camLook || (this._camLook = new THREE.Vector3());
        let roll = 0;

        if (st.inTurn && st.nextSeg) {
            const from = this._camForSeg(st.seg);
            const to = this._camForSeg(st.nextSeg);
            const dur = st.nextSeg.start - st.nextSeg.turnStart;
            const e = ease(this._clamp01((curLevelTime - st.nextSeg.turnStart - 0.15) / (dur - 0.15)));
            pos.lerpVectors(from.pos, to.pos, e);
            look.lerpVectors(from.look, to.look, e);
            pos.y += Math.sin(e * Math.PI) * 3.6; // crane up cleanly through each turn
        } else {
            const cam = this._camForSeg(st.seg);
            pos.copy(cam.pos);
            look.copy(cam.look);
            roll = cam.roll;
            if (st.seg.theme === 1) {
                pos.y += Math.sin(curLevelTime * 0.35) * 1.1;
            } else if (st.seg.theme === 2) {
                roll += Math.sin(curLevelTime * 0.5) * 0.08;
            } else if (st.seg.theme === 3) {
                roll += Math.sin(curLevelTime * 1.3) * 0.05;
            } else {
                pos.y += Math.sin(curLevelTime * 0.45) * 2.2;
                roll = Math.sin(curLevelTime * 0.3) * 0.11;
            }
        }
        pos.z -= this._beat * 0.2;

        if (dt <= 0) {
            this.curCamPos.copy(pos);
            this.curCamLook.copy(look);
            this.curCamRoll = roll;
        } else {
            const k = Math.min(1, dt * 3.4);
            this.curCamPos.lerp(pos, k);
            this.curCamLook.lerp(look, k);
            this.curCamRoll += (roll - this.curCamRoll) * k;
        }
        return { pos: this.curCamPos, look: this.curCamLook, roll: this.curCamRoll };
    }

    reset(startTime, lastCpIndex) {
        this.clearGems();
        this.clearQuotes();
        this.ctx.scene.fog.near = 16;
        this.ctx.scene.fog.far = 66;

        this._prepop = {};
        this._pathHit = {};
        for (const s of Level4_Winter.SEGMENTS) {
            if (startTime >= s.start) {
                this._prepop[s.idx] = true;
                this._pathHit[s.idx] = true;
            }
        }

        this.quotesTriggered.clear();
        for (const q of this.quoteSchedule) {
            if (q.time < startTime) this.quotesTriggered.add(q.time);
        }

        this.bgm.pause();
        this.bgm.volume = this.bgmVolume;
        this._bgmSynced = false;
        this._seekMusic(startTime);

        const st = this._getStateForTime(startTime);
        const cam = this._camForSeg(st.seg);
        this.curCamPos.copy(cam.pos);
        this.curCamLook.copy(cam.look);
        this.curCamRoll = 0;

        for (let i = 0; i < 3; i++) this.spawnGemsState[i] = i <= lastCpIndex;
        this.resetObstacles(startTime);
    }

    resetObstacles(startTime = 0) {
        this._seedRng(40404 + Math.floor(startTime) * 997);
        this.lastGapY = 0;
        this._bag = [];
        this._bagAct = null;
        this._beat = 0;
        this.allObstaclesSpawned = false;

        for (const list of [this.obstacles, this.pathTiles, this.decor]) {
            for (const item of list) this.root.remove(item.group);
        }
        this.obstacles = [];
        this.pathTiles = [];
        this.decor = [];

        const st = this._getStateForTime(startTime);
        const initSeg = st.seg;
        this._theme = initSeg.theme;
        this._decorSegIdx = initSeg.idx;
        this._fillDecor(initSeg.theme, initSeg.axis);
        this._applyThemeColors(initSeg.theme, 1);

        for (let i = 0; i < 7; i++) {
            const tile = this._createPathTile(-4.0 + i * 9.0, initSeg);
            if (i < 3) {
                tile.unfold = 1;
                this._poseTile(tile);
            }
            this.pathTiles.push(tile);
        }

        for (const bp of this.levelBlueprint) {
            bp.spawned = false;
            const curDist = this._getBlueprintDist(bp, startTime);
            if (curDist < -16) {
                bp.spawned = true;
                continue;
            }
            const segIdx = bp.seg.idx;
            const shouldSpawnNow =
                (segIdx === initSeg.idx && curDist <= 68) ||
                (segIdx === initSeg.idx + 1 && startTime >= bp.seg.turnStart - 2.0 && curDist <= 74);

            if (shouldSpawnNow) {
                bp.spawned = true;
                this.obstacles.push(this._createObstacleFromBlueprint(bp, curDist));
            }
        }
    }

    clearGems() {
        this.gems.forEach(g => this.root.remove(g.mesh));
        this.gems = [];
    }

    clearQuotes() {
        this.activeQuotes.forEach(q => this._disposeQuote(q));
        this.activeQuotes = [];
    }

    _disposeQuote(q) {
        this.root.remove(q.sprite);
        q.sprite.material.map.dispose();
        q.sprite.material.dispose();
    }

    _spawnWinterQuote(text, axis) {
        const palettes = {
            1: { fill: '#f2f9ff', glow: '#1b4f82' }, // Snow Village — frost white + alpine blue
            2: { fill: '#ccf7ff', glow: '#14a3c7' }, // Crystal Cavern — ice crystal + cyan glow
            3: { fill: '#ffffff', glow: '#2b3e54' }, // Whiteout — crisp snow + storm slate
            4: { fill: '#c4ffe8', glow: '#2be09e' }  // Aurora Night — northern lights mint glow
        };
        const pal = palettes[this._theme] || palettes[1];

        const c = document.createElement('canvas');
        c.width = 1024;
        c.height = 180;
        const ctx = c.getContext('2d');
        ctx.font = '700 48px "Cinzel", serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.shadowColor = pal.glow;
        ctx.shadowBlur = 22;
        ctx.fillStyle = pal.fill;
        ctx.fillText(text, 512, 90, 960);

        const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
            map: new THREE.CanvasTexture(c),
            transparent: true,
            opacity: 0,
            depthWrite: false,
            fog: false
        }));
        sprite.scale.set(12.5, 2.2, 1);
        if (axis === 'X') sprite.position.set(24, 1.4, -4.5);
        else sprite.position.set(-4.5, 1.4, -24);
        this.root.add(sprite);
        this.activeQuotes.push({ sprite, axis, age: 0 });
    }

    _spawnCheckpointGem(index, axis) {
        let target = null;
        let best = Infinity;
        for (const o of this.obstacles) {
            if (o.axis !== axis) continue;
            const delta = Math.abs(this._distOf(o.group, axis) - 22);
            if (delta < best) {
                best = delta;
                target = o;
            }
        }

        const gemGroup = new THREE.Group();
        const core = new THREE.Mesh(
            new THREE.OctahedronGeometry(0.6, 0),
            new THREE.MeshStandardMaterial({ color: 0xffd45c, emissive: 0xc98a10, emissiveIntensity: 0.8, metalness: 0.4, roughness: 0.2 })
        );
        core.scale.set(0.85, 1.25, 0.85);
        gemGroup.add(core);
        gemGroup.add(new THREE.Mesh(
            new THREE.TorusGeometry(0.86, 0.05, 8, 24),
            new THREE.MeshBasicMaterial({ color: 0xffffff })
        ));

        const dist = target && best < 8 ? this._distOf(target.group, axis) : 22;
        const baseY = target ? target.gapY : 0;
        if (axis === 'X') gemGroup.position.set(dist, baseY, 0);
        else gemGroup.position.set(0, baseY, -dist);

        this.root.add(gemGroup);
        this.gems.push({ mesh: gemGroup, axis, baseY, index, collected: false });
    }

    getPhaseName(t) {
        const st = this._getStateForTime(t);
        if (st.inTurn) return st.nextSeg.axis === 'Z' ? 'TURNING LEFT' : 'TURNING RIGHT';
        return st.seg.name;
    }

    hasPassedLastBuilding(ufoX) {
        if (!this.allObstaclesSpawned) return false;
        return this.obstacles.every(o => this._distOf(o.group, o.axis) < -2.0);
    }

    _updateAtmosphere(dt, totalT) {
        const theme = this._theme;
        const windX = theme === 3 ? 13 : 1.6;
        const fallY = theme === 3 ? 4.0 : 1.7;

        const pos = this.snowSystem.geometry.attributes.position.array;
        for (let i = 0; i < pos.length; i += 3) {
            pos[i] -= windX * dt;
            pos[i + 1] -= fallY * dt;
            pos[i + 2] += Math.sin(totalT + i) * 0.3 * dt;
            if (pos[i] < -30) pos[i] += 60;
            if (pos[i + 1] < -8) pos[i + 1] += 24;
        }
        this.snowSystem.geometry.attributes.position.needsUpdate = true;

        const wind = this.windLines.material;
        wind.opacity += ((theme === 3 ? 0.72 : 0) - wind.opacity) * Math.min(1, dt * 2);
        const w = this.windLines.geometry.attributes.position.array;
        for (let i = 0; i < w.length; i += 6) {
            w[i] -= 30 * dt;
            w[i + 3] -= 30 * dt;
            if (w[i] < -30) {
                w[i] += 60;
                w[i + 3] += 60;
            }
        }
        this.windLines.geometry.attributes.position.needsUpdate = true;

        for (const a of this.auroras) {
            const m = a.mesh.material;
            m.opacity += ((theme === 4 ? 0.7 + this._beat * 0.3 : 0) - m.opacity) * Math.min(1, dt * 2);
            const attr = a.mesh.geometry.attributes.position;
            for (let k = 0; k < attr.count; k++) {
                const x = attr.getX(k);
                const top = k < attr.count / 2;
                const wave = Math.sin(x * 0.14 + totalT * 0.9 + a.phase) * 2.6
                    + Math.sin(x * 0.33 - totalT * 1.4) * 1.1;
                attr.setY(k, (top ? 4.5 : -4.5) + wave);
            }
            attr.needsUpdate = true;
        }
    }

    update(dt, totalT, mode, curLevelTime, playerY, invuln) {
        this._syncMusic(dt, mode, curLevelTime);

        const st = this._getStateForTime(curLevelTime);
        this.flightSpeed = st.seg.speed;

        const beatLen = 60 / Level4_Winter.META.bpm;
        this._beat = mode === 'PLAYING' ? Math.pow(1 - (curLevelTime % beatLen) / beatLen, 4) : 0;

        if (mode !== 'PAUSED') {
            if (mode === 'PLAYING' && !st.inTurn) this._syncDecorForSeg(st.seg);
            this._updateDecor(dt, mode);
            this._updateAtmosphere(dt, totalT);
        }

        if (mode === 'OUTRO' || mode === 'VICTORY') {
            for (let i = this.obstacles.length - 1; i >= 0; i--) {
                const o = this.obstacles[i];
                if (o.axis === 'X') o.group.position.x -= this.flightSpeed * 1.2 * dt;
                else o.group.position.z += this.flightSpeed * 1.2 * dt;
                if (this._distOf(o.group, o.axis) < -18) {
                    this.root.remove(o.group);
                    this.obstacles.splice(i, 1);
                }
            }
        }

        const hit = mode === 'PLAYING' ? this._updatePlaying(dt, totalT, curLevelTime, st, playerY, invuln) : false;
        this._applyThemeColors(this._theme, Math.min(1, dt * 1.8));
        return hit;
    }

    _updatePlaying(dt, totalT, curLevelTime, st, playerY, invuln) {
        let hitObstacle = false;
        const curSeg = st.seg;
        const activeAxis = curSeg.axis;
        const segs = Level4_Winter.SEGMENTS;

        const isSegWaiting = (segIdx) => segIdx > 0 && curLevelTime < segs[segIdx].start - 1.0;

        // Pre-populate the upcoming corridor's path tiles 2 seconds before each of the 6 turns
        for (let sIdx = 1; sIdx < segs.length; sIdx++) {
            const nextS = segs[sIdx];
            if (!this._prepop[sIdx] && curLevelTime >= nextS.turnStart - 2.0) {
                this._prepop[sIdx] = true;
                for (let k = 0; k < 5; k++) {
                    this.pathTiles.push(this._createPathTile(14.0 + k * 9.0, nextS));
                }
            }

            // Detect exact flush corner hit & trigger camera shake
            if (!this._pathHit[sIdx] && curLevelTime >= nextS.start - 1.0) {
                const hit = this.pathTiles.some(t =>
                    t.segIdx === sIdx && (nextS.axis === 'Z' ? t.group.position.z >= -6.6 : t.group.position.x <= 6.6)
                );
                if (hit) {
                    this._pathHit[sIdx] = true;
                    if (this.ctx.onShake) this.ctx.onShake(0.26);
                }
            }
        }

        // Path tiles (stop previous segment flush on impact — zero overlap on all 6 turns)
        let maxTileDist = 10.0;
        for (let i = this.pathTiles.length - 1; i >= 0; i--) {
            const t = this.pathTiles[i];
            const waiting = isSegWaiting(t.segIdx);
            const stoppedByNext = this._pathHit[t.segIdx + 1] === true;

            if (!waiting) {
                if (stoppedByNext) {
                    if (activeAxis === 'Z') t.group.position.z += this.flightSpeed * dt;
                    else t.group.position.x -= this.flightSpeed * dt;
                } else {
                    if (t.axis === 'X') t.group.position.x -= this.flightSpeed * dt;
                    else t.group.position.z += this.flightSpeed * dt;
                }
            }

            const dist = this._distOf(t.group, t.axis);
            if (dist < 36.0 && t.unfold < 1) {
                t.unfold = Math.min(1, t.unfold + dt * 1.35);
                this._poseTile(t);
            }
            if (t.segIdx === curSeg.idx && !waiting && !stoppedByNext && dist > maxTileDist) {
                maxTileDist = dist;
            }
            if (dist < -18 || this._distOf(t.group, activeAxis) < -18) {
                this.root.remove(t.group);
                this.pathTiles.splice(i, 1);
            }
        }
        while (maxTileDist < 54.0 && !st.inTurn && !this.allObstaclesSpawned) {
            maxTileDist += 9.0;
            this.pathTiles.push(this._createPathTile(maxTileDist, curSeg));
        }

        // Quotes
        for (const q of this.quoteSchedule) {
            if (!this.quotesTriggered.has(q.time) && curLevelTime >= q.time) {
                this.quotesTriggered.add(q.time);
                this._spawnWinterQuote(q.text, activeAxis);
            }
        }
        for (let i = this.activeQuotes.length - 1; i >= 0; i--) {
            const q = this.activeQuotes[i];
            q.age = (q.age || 0) + dt;
            const fi = this._clamp01(q.age / 1.4);
            const fo = this._clamp01((9.5 - q.age) / 2.0);
            const easeIn = fi * fi * (3 - 2 * fi);
            const easeOut = fo * fo * (3 - 2 * fo);
            q.sprite.material.opacity = easeIn * easeOut * 0.92;
            if (q.axis === 'X') q.sprite.position.x -= this.flightSpeed * 0.72 * dt;
            else q.sprite.position.z += this.flightSpeed * 0.72 * dt;
            if (q.age >= 9.5 || this._distOf(q.sprite, q.axis) < -26) {
                this._disposeQuote(q);
                this.activeQuotes.splice(i, 1);
            }
        }

        // Checkpoint gems
        for (let i = 0; i < 3; i++) {
            if (!this.spawnGemsState[i] && curLevelTime >= this.gemTimes[i] - 4.5) {
                this.spawnGemsState[i] = true;
                this._spawnCheckpointGem(i, activeAxis);
            }
        }

        // Stream deterministic blueprint obstacles as they come within range
        let anyRemaining = false;
        for (const bp of this.levelBlueprint) {
            if (bp.spawned) continue;
            anyRemaining = true;
            const curDist = this._getBlueprintDist(bp, curLevelTime);
            const ready =
                (bp.seg.idx === curSeg.idx && curDist <= 68) ||
                (bp.seg.idx === curSeg.idx + 1 && curLevelTime >= bp.seg.turnStart - 2.0 && curDist <= 74);
            if (ready) {
                bp.spawned = true;
                this.obstacles.push(this._createObstacleFromBlueprint(bp, curDist));
            }
        }
        if (!anyRemaining) this.allObstaclesSpawned = true;

        // Obstacles
        for (let i = this.obstacles.length - 1; i >= 0; i--) {
            const o = this.obstacles[i];
            const waiting = isSegWaiting(o.segIdx);
            if (!waiting) {
                if (o.axis === 'X') o.group.position.x -= this.flightSpeed * dt;
                else o.group.position.z += this.flightSpeed * dt;
            }
            this._updateObstacleAnim(o, dt, totalT);

            const distAhead = this._distOf(o.group, o.axis);
            if (!waiting && invuln <= 0 && window.ITF_SHARED.checkExactOBBCollision(o, playerY)) {
                hitObstacle = true;
                break;
            }
            if (distAhead < -16) {
                this.root.remove(o.group);
                this.obstacles.splice(i, 1);
            }
        }

        // Gems
        for (let i = this.gems.length - 1; i >= 0; i--) {
            const g = this.gems[i];
            if (g.axis === 'X') g.mesh.position.x -= this.flightSpeed * dt;
            else g.mesh.position.z += this.flightSpeed * dt;
            g.mesh.position.y = g.baseY + Math.sin(totalT * 3.5 + g.index) * 0.2;
            g.mesh.rotation.y += dt * 2.8;

            const p = g.mesh.position;
            const dy = p.y - playerY;
            if (p.x * p.x + dy * dy + p.z * p.z < 2.25) {
                g.collected = true;
                this.ctx.onGemCollected(g.index);
                this.root.remove(g.mesh);
                this.gems.splice(i, 1);
                continue;
            }
            if (this._distOf(g.mesh, g.axis) < -14) {
                this.root.remove(g.mesh);
                this.gems.splice(i, 1);
            }
        }

        return hitObstacle;
    }
}

window.LevelRegistry.register(Level4_Winter);