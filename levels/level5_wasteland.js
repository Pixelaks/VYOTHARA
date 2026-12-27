/**
 * ============================================================================
 * INTO THE FANTASY  |  LEVEL 5: THE WASTELAND  (levels/level5_wasteland.js)
 * 135s. High-Difficulty Mud-Brown Ruined City -> Enter a Volumetric Dust Cyclone:
 *   Act 1 (0:00–0:30)  RUINED OUTSKIRTS     2D Long Shot approaching massive dust wall
 *   Breach(0:30–0:34)  ENTERING CYCLONE     Swirling volumetric clouds engulf screen + shake
 *   Act 2 (0:34–1:18)  INSIDE THE CYCLONE   3D Vortex cam, tumbling debris, storm jaws,
 *                                           updraft pillars, spinning beams & dry lightning
 *   Act 3 (1:18–1:46)  EYE OF THE STORM     2D Long Shot eerie calm, tight precision gates
 *   Act 4 (1:46–2:15)  OUTER WALL BREAKOUT  Ultra-Wide 2D Silhouette Long Shot climax
 * 100% deterministic (Mulberry32 + distance-driven) & guaranteed passable.
 * ============================================================================
 */
class Level5_Wasteland {
    static META = {
        id: 'level_5',
        number: 5,
        title: 'The Wasteland',
        duration: 135.0,
        gemTimes: [24.0, 68.0, 108.0],
        flightSpeed: 5.8
    };

    static THEMES = {
        1: { top: 0x241f25, horizon: 0x3d3236, fog: 0x30292d, ground: 0x261f22, fogNear: 22, fogFar: 82 },
        2: { top: 0x292524, horizon: 0x5c534c, fog: 0x47403b, ground: 0x2b2623, fogNear: 10, fogFar: 46 },
        3: { top: 0x1e1b1f, horizon: 0x473f3b, fog: 0x332d2b, ground: 0x241f1e, fogNear: 20, fogFar: 78 },
        4: { top: 0x1a171a, horizon: 0x4f453f, fog: 0x302a28, ground: 0x1f1b1a, fogNear: 24, fogFar: 88 }
    };

    constructor(ctx) {
        this.ctx = ctx; // { scene, audio, lightningLight, onGemCollected, onShake }
        this.root = new THREE.Group();
        this.ctx.scene.add(this.root);

        this.duration = Level5_Wasteland.META.duration;
        this.gemTimes = Level5_Wasteland.META.gemTimes;
        this.flightSpeed = Level5_Wasteland.META.flightSpeed;
        this.obstacleSpacing = 8.6; // Tighter, faster high-difficulty spacing

        // Clean autopilot outro (quote at 1.8s, 6s reading time before popup at 7.8s)
        this.outroTitleDelay = 1.8;
        this.outroTotalDuration = 7.8;
        this._outroEntryStartY = 0;

        this.CYCLONE_ENTER = 30.0;
        this.CYCLONE_INSIDE = 34.0;
        this.EYE_START = 88.0; // Exactly 0:47 remaining on the 2:15 countdown timer
        this.BREAKOUT_START = 106.0;

        this.obstacles = [];
        this.bgRuins = [];
        this.gems = [];
        this.activeQuotes = [];
        this.quotesTriggered = new Set();
        this.spawnGemsState = [false, false, false];
        this.allObstaclesSpawned = false;

        this.cycloneWallGroup = null;
        this.cycloneWallSprites = [];
        this.vortexClouds = [];
        this._breachShook = false;
        this._lightningTimer = 3.5;

        this._bag = [];
        this._bagAct = null;
        this.lastGapY = 0;
        this._rngState = 50505;
        this._theme = 1;
        this._geos = {};

        this.quoteSchedule = [];

        // Cinematic Camera Presets: 2D Long Shot -> Normal 3D -> Cyclone Zoom-In -> Vortex Chase
        const v = (x, y, z) => new THREE.Vector3(x, y, z);
        this.camNormal3D = { pos: v(-9.2, 1.1, 12.6), look: v(11.5, 0.3, 0.0), roll: 0.0 };
        this.camPresets = {
            // Act 1: Crisp 2D Long-Shot Side-Scroller
            1: { pos: v(4.4, 0.3, 22.5),   look: v(4.4, 0.3, 0.0),  roll: 0.0 },
            // Act 2: Tight, violent 3D Vortex Chase-Cam inside the cyclone
            2: { pos: v(-8.4, 0.9, 11.4),  look: v(12.5, 0.2, 0.0), roll: 0.07 },
            // Act 3: Dramatic 2D Long-Shot inside the Eye of the Storm
            3: { pos: v(5.0, 0.4, 24.0),   look: v(5.0, 0.4, 0.0),  roll: 0.0 },
            // Act 4: Ultra-Wide 2D Silhouette Long-Shot Breakout
            4: { pos: v(6.8, 0.6, 28.0),   look: v(6.8, 0.6, 0.0),  roll: 0.0 }
        };
        this.curCamPos = this.camPresets[1].pos.clone();
        this.curCamLook = this.camPresets[1].look.clone();
        this.curCamRoll = 0;
        this._startCamSnapped = false;

        this.bgmVolume = 0.7;
        this.bgm = new Audio('music/The Wasteland.mp3');
        this.bgm.preload = 'auto';
        this.bgm.loop = false;
        this.bgm.volume = this.bgmVolume;
        this._bgmSynced = false;

        // Commercially free procedural Web Audio cyclone & howling wind nodes
        this._sfxReady = false;
        this._roarGain = null;
        this._roarFilter = null;
        this._windGain = null;
        this._windFilter = null;
        this._sfxSources = [];

        this._cloudTex = this._createVolumetricCloudTexture();
        this._dustTex = this._createDustMoteTexture();

        this._initMaterials();
        this._initLights();
        this._initSky();
        this._initGround();
        this._initBackgroundRuins();
        this._initApproachingCycloneWall();
        this._initInsideVortexClouds();
        this._initDustAndWind();
        this._buildDeterministicBlueprint();
        this.resetObstacles(0);
    }

    _travelDistAtTime(t) {
        const t1 = Math.max(0, Math.min(t, this.CYCLONE_INSIDE));
        const t2 = Math.max(0, Math.min(t, this.EYE_START) - this.CYCLONE_INSIDE);
        const t3 = Math.max(0, Math.min(t, this.BREAKOUT_START) - this.EYE_START);
        const t4 = Math.max(0, t - this.BREAKOUT_START);
        return t1 * 5.8 + t2 * 6.1 + t3 * 6.25 + t4 * 6.5;
    }

    _timeAtTravelDist(d) {
        const d1 = this.CYCLONE_INSIDE * 5.8;
        if (d <= d1) return d / 5.8;
        const d2 = d1 + (this.EYE_START - this.CYCLONE_INSIDE) * 6.1;
        if (d <= d2) return this.CYCLONE_INSIDE + (d - d1) / 6.1;
        const d3 = d2 + (this.BREAKOUT_START - this.EYE_START) * 6.25;
        if (d <= d3) return this.EYE_START + (d - d2) / 6.25;
        return this.BREAKOUT_START + (d - d3) / 6.5;
    }

    _buildDeterministicBlueprint() {
        this._seedRng(50505);
        this.levelBlueprint = [];
        const bags = {
            1: ['BROKEN_RUIN', 'BROKEN_RUIN', 'WIND_SHIFT', 'BROKEN_RUIN', 'UPDRAFT_PILLAR', 'BROKEN_RUIN'],
            2: ['TUMBLING_DEBRIS', 'STORM_JAWS', 'UPDRAFT_PILLAR', 'SPIN_BEAM', 'TUMBLING_DEBRIS', 'STORM_JAWS'],
            3: ['WIND_SHIFT', 'BROKEN_RUIN', 'STORM_JAWS', 'WIND_SHIFT', 'SPIN_BEAM', 'BROKEN_RUIN'],
            4: ['STORM_JAWS', 'TUMBLING_DEBRIS', 'WIND_SHIFT', 'UPDRAFT_PILLAR', 'SPIN_BEAM', 'WIND_SHIFT']
        };

        let bag = [];
        let bagAct = null;
        let lastGapY = 0;
        let swingDir = 1;

        const nextGapY = (maxStep) => {
            swingDir *= -1;
            const extreme = swingDir * (1.8 + this._nextRand() * 1.7);
            const step = Math.min(2.85, maxStep + 0.85);
            const y = Math.max(lastGapY - step, Math.min(lastGapY + step, extreme));
            lastGapY = Math.max(-3.4, Math.min(3.4, y));
            return lastGapY;
        };

        const maxWorldX = this._travelDistAtTime(this.duration - 2.5);
        for (let i = 0; ; i++) {
            const worldX = 16.0 + i * this.obstacleSpacing;
            if (worldX >= maxWorldX) break;

            const estTime = this._timeAtTravelDist(worldX);
            if (estTime >= this.CYCLONE_ENTER - 0.8 && estTime < this.CYCLONE_INSIDE + 1.8) continue;

            const act = this._getActForTime(estTime);
            if (bag.length === 0 || bagAct !== act) {
                bagAct = act;
                bag = bags[act].slice();
                for (let j = bag.length - 1; j > 0; j--) {
                    const k = Math.floor(this._nextRand() * (j + 1));
                    [bag[j], bag[k]] = [bag[k], bag[j]];
                }
            }

            let kind = bag.pop();
            let baseY = 0;
            let gapY = 0;
            let amp = act === 4 ? 1.15 : 0.9;
            let dirSign = 1;

            if (kind === 'TUMBLING_DEBRIS') {
                const centerY = (this._nextRand() - 0.5) * 2.2;
                const goUp = lastGapY >= centerY;
                const safeY = goUp ? Math.min(3.5, centerY + 2.8) : Math.max(-3.5, centerY - 2.8);
                if (Math.abs(safeY - lastGapY) > 2.9) {
                    kind = 'STORM_JAWS';
                    gapY = baseY = nextGapY(1.8);
                } else {
                    baseY = centerY;
                    gapY = lastGapY = safeY;
                }
            } else if (kind === 'UPDRAFT_PILLAR') {
                const topY = -0.6 + this._nextRand() * 1.0;
                const safeY = Math.min(3.0, topY + 2.4);
                if (Math.abs(safeY - lastGapY) > 2.4) {
                    kind = 'STORM_JAWS';
                    gapY = baseY = nextGapY(1.8);
                } else {
                    baseY = topY;
                    gapY = lastGapY = safeY;
                }
            } else if (kind === 'SPIN_BEAM') {
                const centerY = (this._nextRand() - 0.5) * 1.2;
                const goUp = lastGapY >= centerY;
                const safeY = goUp ? Math.min(3.0, centerY + 2.8) : Math.max(-3.0, centerY - 2.8);
                if (Math.abs(safeY - lastGapY) > 2.4) {
                    kind = 'STORM_JAWS';
                    gapY = baseY = nextGapY(1.8);
                } else {
                    baseY = centerY;
                    gapY = lastGapY = safeY;
                }
            } else if (kind === 'STORM_JAWS') {
                gapY = baseY = nextGapY(1.8);
            } else if (kind === 'WIND_SHIFT') {
                gapY = baseY = nextGapY(1.6);
                dirSign = this._nextRand() < 0.5 ? -1 : 1;
            } else {
                gapY = baseY = nextGapY(2.0);
            }

            this.levelBlueprint.push({
                worldX, act, kind, baseY, gapY, amp, dirSign,
                phaseOffset: this._nextRand() * Math.PI * 2,
                spawned: false
            });
        }
    }

    _createObstacleFromBlueprint(bp, curX) {
        const obs = this._newObstacle(curX, bp.act, bp.kind);
        obs.phaseOffset = bp.phaseOffset;
        obs.gapY = bp.gapY;
        obs.baseY = bp.baseY;

        if (bp.kind === 'TUMBLING_DEBRIS') {
            const chunk = new THREE.Group();
            chunk.position.y = bp.baseY;
            this._box(chunk, 2.4, 2.1, 2.6, this.matStormStone);
            this._box(chunk, 1.4, 1.2, 2.8, this.matMudCap, 0.6, 0.5, 0);
            for (const rx of [-0.9, 0.8]) this._box(chunk, 0.09, 2.9, 0.09, this.matRebar, rx, 0, 0.5);
            obs.group.add(chunk);
            obs.parts.chunk = chunk;
            obs.colliders.push(this._collider(chunk, 0, 0, 0, 1.2, 1.1, 1.3));
        } else if (bp.kind === 'UPDRAFT_PILLAR') {
            const col = new THREE.Group();
            const h = 11.5;
            this._box(col, 2.5, h, 2.7, this.matStormStone, 0, -h * 0.5 - 0.5, 0);
            this._box(col, 2.7, 1.0, 2.9, this.matMudCap, 0, -0.5, 0);
            obs.group.add(col);
            obs.parts.col = col;
            obs.parts.marker = this._box(obs.group, 2.6, 0.09, 0.09, this.matAmberGlow, 0, bp.baseY, 1.6);
            obs.colliders.push(this._collider(col, 0, -h * 0.5 - 0.5, 0, 1.2, h * 0.5, 1.35));
        } else if (bp.kind === 'SPIN_BEAM') {
            const hub = new THREE.Group();
            hub.position.y = bp.baseY;
            this._box(hub, 0.55, 3.4, 0.55, this.matRustSteel);
            this._box(hub, 3.4, 0.55, 0.55, this.matRustSteel);
            this._box(hub, 0.9, 0.9, 0.9, this.matAmberGlow);
            obs.group.add(hub);
            obs.parts.hub = hub;
            obs.colliders.push(this._collider(hub, 0, 0, 0, 1.15, 1.15, 0.6));
        } else {
            const gap = this._gapSize(bp.act);
            obs.parts.top = this._mudPillarHalf(obs, 1, gap);
            obs.parts.bot = this._mudPillarHalf(obs, -1, gap);
            if (bp.kind === 'WIND_SHIFT') {
                obs.amp = bp.amp;
                obs.dirSign = bp.dirSign;
            }
        }

        this._updateObstacleAnim(obs);
        return obs;
    }

    // =========================================================================
    // HELPERS & DETERMINISTIC PRNG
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

    _collider(parent, x, y, z, hx, hy, hz) {
        const o = new THREE.Object3D();
        o.position.set(x, y, z);
        parent.add(o);
        return { mesh: o, hx, hy, hz };
    }

    _clamp01(v) { return Math.min(1, Math.max(0, v)); }

    _easeOutCubic(t) { return 1 - Math.pow(1 - t, 3); }

    _seedRng(seed) { this._rngState = (seed >>> 0) || 1; }

    _nextRand() {
        let t = (this._rngState += 0x6D2B79F5);
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }

    _getActForTime(t) {
        if (t < this.CYCLONE_INSIDE) return 1;
        if (t < this.EYE_START) return 2;
        if (t < this.BREAKOUT_START) return 3;
        return 4;
    }

    // =========================================================================
    // PROCEDURAL VOLUMETRIC CLOUD & DUST TEXTURES
    // =========================================================================
    _createVolumetricCloudTexture() {
        const size = 256;
        const c = document.createElement('canvas');
        c.width = c.height = size;
        const ctx = c.getContext('2d');

        // Multi-puff organic smoke/dust cloud silhouette (no hard edges)
        const puffs = [
            [128, 128, 92, 0.55], [90, 118, 68, 0.42], [166, 124, 72, 0.42],
            [126, 86, 62, 0.35], [132, 168, 64, 0.38], [104, 152, 54, 0.3]
        ];
        for (const [px, py, pr, alpha] of puffs) {
            const g = ctx.createRadialGradient(px, py, 6, px, py, pr);
            g.addColorStop(0.0, `rgba(156, 146, 136, ${alpha})`);
            g.addColorStop(0.5, `rgba(105, 96, 89, ${alpha * 0.6})`);
            g.addColorStop(1.0, 'rgba(56, 51, 48, 0.0)');
            ctx.fillStyle = g;
            ctx.fillRect(0, 0, size, size);
        }
        return new THREE.CanvasTexture(c);
    }

    _createDustMoteTexture() {
        const size = 64;
        const c = document.createElement('canvas');
        c.width = c.height = size;
        const ctx = c.getContext('2d');
        const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
        g.addColorStop(0, 'rgba(255, 192, 112, 1)');
        g.addColorStop(0.5, 'rgba(214, 134, 68, 0.65)');
        g.addColorStop(1, 'rgba(180, 100, 50, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, size, size);
        return new THREE.CanvasTexture(c);
    }

    // =========================================================================
    // SCENE SETUP
    // =========================================================================
    _initMaterials() {
        const std = (color, emissive = 0x000000, extra = {}) => new THREE.MeshStandardMaterial(
            Object.assign({ color, emissive, roughness: 0.85, metalness: 0.08, flatShading: true }, extra));

        this.matMudPillar = std(0x9e7f68, 0x1a120d);
        this.matMudCap = std(0x453731, 0x0d0908);
        this.matDarkRuin = std(0x1f191d, 0x070507);
        this.matRebar = std(0x2a2322, 0x000000, { metalness: 0.65, roughness: 0.45 });
        this.matStormStone = std(0x6e4e39, 0x1f1108);
        this.matRustSteel = std(0x523022, 0x1a0904, { metalness: 0.6, roughness: 0.45 });
        this.matAmberGlow = new THREE.MeshBasicMaterial({ color: 0xffa64d });
    }

    _initLights() {
        this.root.add(new THREE.HemisphereLight(0xd9b391, 0x261c21, 0.55));
        const sun = new THREE.DirectionalLight(0xffcfa0, 0.85);
        sun.position.set(-16, 18, 20);
        this.root.add(sun);
    }

    _initSky() {
        this.skyUniforms = {
            top: { value: new THREE.Color(Level5_Wasteland.THEMES[1].top) },
            horizon: { value: new THREE.Color(Level5_Wasteland.THEMES[1].horizon) }
        };
        const sky = new THREE.Mesh(
            new THREE.SphereGeometry(110, 24, 16),
            new THREE.ShaderMaterial({
                uniforms: this.skyUniforms,
                side: THREE.BackSide,
                depthWrite: false,
                vertexShader: 'varying float h; void main(){ h = normalize(position).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
                fragmentShader: 'uniform vec3 top; uniform vec3 horizon; varying float h; void main(){ gl_FragColor = vec4(mix(horizon, top, smoothstep(-0.15, 0.55, h)), 1.0); }'
            })
        );
        this.root.add(sky);
    }

    _initGround() {
        this.matGround = new THREE.MeshStandardMaterial({
            color: Level5_Wasteland.THEMES[1].ground,
            roughness: 0.95,
            emissive: 0x0c090a
        });
        const ground = new THREE.Mesh(new THREE.PlaneGeometry(240, 240), this.matGround);
        ground.rotation.x = -Math.PI / 2;
        ground.position.y = -8.2;
        this.root.add(ground);
    }

    _initBackgroundRuins() {
        for (let i = 0; i < 22; i++) {
            const g = new THREE.Group();
            const w = 2.6 + (i % 4) * 1.1;
            const h = 14 + (i % 5) * 4.5;
            const z = -9 - (i % 4) * 6.5;
            this._box(g, w, h, w, this.matDarkRuin, 0, h * 0.5, 0);
            this._box(g, w * 0.65, 1.4, w * 0.7, this.matDarkRuin, (i % 2 ? 0.3 : -0.3), h + 0.5, 0);
            g.position.set(-22 + i * 4.6, -9.0, z);
            this.root.add(g);
            this.bgRuins.push({ group: g, parallax: 0.28 + (i % 3) * 0.1 });
        }
    }

    /**
     * REALISTIC APPROACHING VOLUMETRIC DUST CYCLONE WALL
     * Made entirely of swirling soft smoke-cloud sprites (no 3D rings).
     * Looms on the horizon during Act 1 and engulfs the UFO at 0:30–0:34!
     */
    _initApproachingCycloneWall() {
        this.cycloneWallGroup = new THREE.Group();
        this.cycloneWallSprites = [];

        for (let i = 0; i < 58; i++) {
            const t = i / 57; // 0 = base of massive funnel, 1 = towering storm ceiling
            const mat = new THREE.SpriteMaterial({
                map: this._cloudTex,
                color: i % 3 === 0 ? 0xa3978c : 0x6e655e,
                transparent: true,
                opacity: 0.55,
                depthWrite: false
            });
            const sp = new THREE.Sprite(mat);
            const scale = 13.0 + t * 18.0 + (i % 4) * 2.8;
            sp.scale.set(scale, scale * 0.85, 1);

            const y = -9.5 + t * 34.0;
            const radius = 3.5 + t * t * 14.5;
            const angle = i * 1.1;
            sp.position.set(Math.cos(angle) * radius * 0.65, y, Math.sin(angle) * radius);
            this.cycloneWallGroup.add(sp);

            this.cycloneWallSprites.push({
                sprite: sp,
                baseY: y,
                radius,
                angle,
                speed: 2.2 + (1 - t) * 2.6
            });
        }

        this.cycloneWallGroup.position.set(85, 0, 0);
        this.root.add(this.cycloneWallGroup);
    }

    /**
     * VOLUMETRIC SWIRLING CLOUD WALLS SURROUNDING THE PLAYER INSIDE THE CYCLONE (Act 2)
     */
    _initInsideVortexClouds() {
        for (let i = 0; i < 36; i++) {
            const mat = new THREE.SpriteMaterial({
                map: this._cloudTex,
                color: i % 2 === 0 ? 0x948980 : 0x615953,
                transparent: true,
                opacity: 0,
                depthWrite: false
            });
            const sp = new THREE.Sprite(mat);
            const s = 10 + (i % 5) * 3.5;
            sp.scale.set(s, s * 0.8, 1);

            const x = -12 + (i / 36) * 64;
            const angle = i * 0.9;
            const radius = 8.5 + (i % 3) * 3.5;
            sp.position.set(x, Math.sin(angle) * radius * 0.65, -4 - Math.abs(Math.cos(angle)) * radius);
            this.root.add(sp);

            this.vortexClouds.push({
                sprite: sp,
                angle,
                radius,
                spinSpeed: 1.8 + (i % 4) * 0.5,
                xSpeed: 7.5 + (i % 3) * 2.5
            });
        }
    }

    _initDustAndWind() {
        const count = 460;
        const arr = new Float32Array(count * 3);
        for (let i = 0; i < count; i++) {
            arr[i * 3] = (Math.random() - 0.5) * 72;
            arr[i * 3 + 1] = Math.random() * 22 - 9;
            arr[i * 3 + 2] = (Math.random() - 0.5) * 34;
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
        this.dustPoints = new THREE.Points(geo, new THREE.PointsMaterial({
            map: this._dustTex, size: 0.34, transparent: true, opacity: 0.8,
            blending: THREE.AdditiveBlending, depthWrite: false
        }));
        this.dustPoints.frustumCulled = false;
        this.root.add(this.dustPoints);

        // Whipping horizontal dust/wind streaks (intense inside the cyclone)
        const n = 110;
        const lines = new Float32Array(n * 6);
        for (let i = 0; i < n; i++) {
            const x = (Math.random() - 0.5) * 70;
            const y = Math.random() * 18 - 8;
            const z = -Math.random() * 16 + 4;
            lines.set([x, y, z, x + 3.2, y + 0.18, z], i * 6);
        }
        const lgeo = new THREE.BufferGeometry();
        lgeo.setAttribute('position', new THREE.BufferAttribute(lines, 3));
        this.windLines = new THREE.LineSegments(lgeo, new THREE.LineBasicMaterial({
            color: 0xbdb3aa, transparent: true, opacity: 0, depthWrite: false
        }));
        this.windLines.frustumCulled = false;
        this.root.add(this.windLines);
    }

    // =========================================================================
    // HIGH-DIFFICULTY OBSTACLES (OUTSIDE RUINS + INSIDE CYCLONE CHAOS)
    // =========================================================================
    _newObstacle(xPos, act, kind) {
        const group = new THREE.Group();
        group.position.set(xPos, 0, 0);
        this.root.add(group);
        return { group, act, kind, colliders: [], parts: {}, phaseOffset: this._nextRand() * Math.PI * 2 };
    }

    _gapSize(act) {
        // Tighter, harder gaps than previous levels (still cleanly passable)
        return act === 1 ? 4.45 : (act === 2 ? 4.35 : (act === 3 ? 4.25 : 4.2));
    }

    _nextGapY(maxStep) {
        // Alternate aggressively between high climbs (+2.6 to +3.4) and deep dives (-2.6 to -3.4)
        this._heightSwingDir = (this._heightSwingDir || 1) * -1;
        const extreme = this._heightSwingDir * (1.8 + this._nextRand() * 1.7);
        const step = Math.min(2.85, maxStep + 0.85);
        const y = Math.max(this.lastGapY - step, Math.min(this.lastGapY + step, extreme));
        this.lastGapY = Math.max(-3.4, Math.min(3.4, y));
        return this.lastGapY;
    }

    _mudPillarHalf(obs, dir, gap) {
        const half = new THREE.Group();
        const barH = 14.0;
        const edge = gap * 0.5;
        this._box(half, 2.4, barH, 2.6, this.matMudPillar, 0, dir * (edge + barH * 0.5 + 0.55), 0);
        this._box(half, 2.55, 1.05, 2.75, this.matMudCap, -0.1, dir * (edge + 0.52), 0);
        this._box(half, 1.5, 0.65, 2.4, this.matMudCap, 0.45, dir * (edge + 0.25), 0.1);
        for (const rx of [-0.55, 0.35]) {
            this._box(half, 0.07, 0.6, 0.07, this.matRebar, rx, dir * (edge - 0.12), 0.4);
        }
        obs.group.add(half);
        obs.colliders.push(this._collider(half, 0, dir * (edge + barH * 0.5), 0, 1.15, barH * 0.5, 1.3));
        return half;
    }

    /** ACT 1 / 3 / 4: Broken Mud Pillars (tight precision gates) */
    _createBrokenRuin(xPos, act) {
        const obs = this._newObstacle(xPos, act, 'BROKEN_RUIN');
        const gap = this._gapSize(act);
        const gapY = this._nextGapY(2.0);
        obs.gapY = obs.baseY = gapY;
        obs.parts.top = this._mudPillarHalf(obs, 1, gap);
        obs.parts.bot = this._mudPillarHalf(obs, -1, gap);
        return obs;
    }

    /** INSIDE CYCLONE 1: Tumbling Concrete Debris Chunk spinning wildly in the wind (go OVER or UNDER) */
    _createTumblingDebris(xPos, act) {
        const centerY = (this._nextRand() - 0.5) * 2.2;
        const goUp = this.lastGapY >= centerY;
        const safeY = goUp ? Math.min(3.5, centerY + 2.8) : Math.max(-3.5, centerY - 2.8);
        if (Math.abs(safeY - this.lastGapY) > 2.9) return this._createStormJaws(xPos, act);

        const obs = this._newObstacle(xPos, act, 'TUMBLING_DEBRIS');
        const chunk = new THREE.Group();
        chunk.position.y = centerY;

        this._box(chunk, 2.4, 2.1, 2.6, this.matStormStone);
        this._box(chunk, 1.4, 1.2, 2.8, this.matMudCap, 0.6, 0.5, 0);
        for (const rx of [-0.9, 0.8]) this._box(chunk, 0.09, 2.9, 0.09, this.matRebar, rx, 0, 0.5);
        obs.group.add(chunk);

        obs.parts.chunk = chunk;
        obs.colliders.push(this._collider(chunk, 0, 0, 0, 1.2, 1.1, 1.3));
        obs.gapY = this.lastGapY = safeY;
        obs.baseY = centerY;
        return obs;
    }

    /** INSIDE CYCLONE 2: Crushing Storm Jaws — slam shut on approach then snap open */
    _createStormJaws(xPos, act) {
        const obs = this._newObstacle(xPos, act, 'STORM_JAWS');
        const gap = this._gapSize(act);
        const gapY = this._nextGapY(1.8);
        obs.gapY = obs.baseY = gapY;
        obs.parts.top = this._mudPillarHalf(obs, 1, gap);
        obs.parts.bot = this._mudPillarHalf(obs, -1, gap);
        return obs;
    }

    /** INSIDE CYCLONE 3: Updraft Pillar — ripped violently upward from the ground (fly HIGH) */
    _createUpdraftPillar(xPos, act) {
        const topY = -0.6 + this._nextRand() * 1.0;
        const safeY = Math.min(3.0, topY + 2.4);
        if (Math.abs(safeY - this.lastGapY) > 2.4) return this._createStormJaws(xPos, act);

        const obs = this._newObstacle(xPos, act, 'UPDRAFT_PILLAR');
        const col = new THREE.Group();
        const h = 11.5;
        this._box(col, 2.5, h, 2.7, this.matStormStone, 0, -h * 0.5 - 0.5, 0);
        this._box(col, 2.7, 1.0, 2.9, this.matMudCap, 0, -0.5, 0);
        obs.group.add(col);

        const marker = this._box(obs.group, 2.6, 0.09, 0.09, this.matAmberGlow, 0, topY, 1.6);

        obs.parts.col = col;
        obs.parts.marker = marker;
        obs.colliders.push(this._collider(col, 0, -h * 0.5 - 0.5, 0, 1.2, h * 0.5, 1.35));
        obs.gapY = this.lastGapY = safeY;
        obs.baseY = topY;
        return obs;
    }

    /** INSIDE CYCLONE 4: Spinning Steel Cross-Beam — fast rotating X-girder in the vortex */
    _createSpinningBeam(xPos, act) {
        const centerY = (this._nextRand() - 0.5) * 1.2;
        const goUp = this.lastGapY >= centerY;
        const safeY = goUp ? Math.min(3.0, centerY + 2.8) : Math.max(-3.0, centerY - 2.8);
        if (Math.abs(safeY - this.lastGapY) > 2.4) return this._createStormJaws(xPos, act);

        const obs = this._newObstacle(xPos, act, 'SPIN_BEAM');
        const hub = new THREE.Group();
        hub.position.y = centerY;
        this._box(hub, 0.55, 3.4, 0.55, this.matRustSteel);
        this._box(hub, 3.4, 0.55, 0.55, this.matRustSteel);
        this._box(hub, 0.9, 0.9, 0.9, this.matAmberGlow);
        obs.group.add(hub);

        obs.parts.hub = hub;
        obs.colliders.push(this._collider(hub, 0, 0, 0, 1.15, 1.15, 0.6));
        obs.gapY = this.lastGapY = safeY;
        obs.baseY = centerY;
        return obs;
    }

    /** SHIFTING WIND GATE (Act 3 & 4): Fast oscillating precision mud pillars */
    _createWindShiftGate(xPos, act) {
        const obs = this._newObstacle(xPos, act, 'WIND_SHIFT');
        const gap = this._gapSize(act);
        const gapY = this._nextGapY(1.6);
        obs.gapY = obs.baseY = gapY;
        obs.parts.top = this._mudPillarHalf(obs, 1, gap);
        obs.parts.bot = this._mudPillarHalf(obs, -1, gap);
        obs.amp = act === 4 ? 1.15 : 0.9;
        obs.dirSign = this._nextRand() < 0.5 ? -1 : 1;
        return obs;
    }

    _spawnObstacleForAct(xPos, act) {
        if (this._bag.length === 0 || this._bagAct !== act) {
            this._bagAct = act;
            const bags = {
                // Act 1: Classic Ruined City Pillars + occasional Shifting Gate
                1: ['BROKEN_RUIN', 'BROKEN_RUIN', 'WIND_SHIFT', 'BROKEN_RUIN', 'UPDRAFT_PILLAR', 'BROKEN_RUIN'],
                // Act 2: INSIDE THE CYCLONE — full chaos of debris, jaws, updrafts & spinning beams!
                2: ['TUMBLING_DEBRIS', 'STORM_JAWS', 'UPDRAFT_PILLAR', 'SPIN_BEAM', 'TUMBLING_DEBRIS', 'STORM_JAWS'],
                // Act 3: Eye of the Storm — tight precision ruins & fast wind-shift gates
                3: ['WIND_SHIFT', 'BROKEN_RUIN', 'STORM_JAWS', 'WIND_SHIFT', 'SPIN_BEAM', 'BROKEN_RUIN'],
                // Act 4: Breakout Climax — fastest mix of everything
                4: ['STORM_JAWS', 'TUMBLING_DEBRIS', 'WIND_SHIFT', 'UPDRAFT_PILLAR', 'SPIN_BEAM', 'WIND_SHIFT']
            };
            this._bag = bags[act].slice();
            for (let i = this._bag.length - 1; i > 0; i--) {
                const j = Math.floor(this._nextRand() * (i + 1));
                [this._bag[i], this._bag[j]] = [this._bag[j], this._bag[i]];
            }
        }
        const pick = this._bag.pop();
        let obs;
        if (pick === 'TUMBLING_DEBRIS') obs = this._createTumblingDebris(xPos, act);
        else if (pick === 'STORM_JAWS') obs = this._createStormJaws(xPos, act);
        else if (pick === 'UPDRAFT_PILLAR') obs = this._createUpdraftPillar(xPos, act);
        else if (pick === 'SPIN_BEAM') obs = this._createSpinningBeam(xPos, act);
        else if (pick === 'WIND_SHIFT') obs = this._createWindShiftGate(xPos, act);
        else obs = this._createBrokenRuin(xPos, act);

        this._updateObstacleAnim(obs);
        return obs;
    }

    /** Purely distance-driven animations so every retry is 100% identical */
    _updateObstacleAnim(obs) {
        const dist = obs.group.position.x;
        const intro = this._clamp01((38 - dist) / 12);
        const e = this._easeOutCubic(intro);
        const p = obs.parts;
        obs.group.visible = dist < 48;

        if (obs.kind === 'BROKEN_RUIN') {
            p.top.position.y = obs.baseY + 8.5 * (1 - e);
            p.bot.position.y = obs.baseY - 8.5 * (1 - e);
        } else if (obs.kind === 'STORM_JAWS') {
            // Slams twice on approach, snaps open cleanly right before the UFO arrives
            const bite = dist > 6.5 && dist < 24 ? Math.abs(Math.sin((dist - 6.5) * Math.PI / 8.5)) * 1.85 : 0;
            p.top.position.y = obs.baseY - bite + 9.0 * (1 - e);
            p.bot.position.y = obs.baseY + bite - 9.0 * (1 - e);
        } else if (obs.kind === 'TUMBLING_DEBRIS') {
            p.chunk.scale.setScalar(Math.max(0.01, e));
            p.chunk.position.y = obs.baseY + Math.sin(dist * 0.42 + obs.phaseOffset) * 0.55;
            p.chunk.rotation.x = dist * 0.35 + obs.phaseOffset;
            p.chunk.rotation.z = dist * 0.45;
        } else if (obs.kind === 'UPDRAFT_PILLAR') {
            const riseP = this._clamp01((18 - dist) / 7.5);
            const shake = riseP === 0 && dist < 26 ? Math.sin(dist * 16) * 0.12 : 0;
            p.col.position.y = obs.baseY - 8.5 * (1 - riseP * riseP) - 6.0 * (1 - e);
            p.col.position.x = shake;
            p.marker.visible = dist < 28 && riseP < 1 && Math.sin(dist * 3.5) > -0.3;
        } else if (obs.kind === 'SPIN_BEAM') {
            p.hub.scale.setScalar(Math.max(0.01, e));
            p.hub.position.y = obs.baseY + Math.sin(dist * 0.4) * 0.4;
            p.hub.rotation.z = dist * 0.55 + obs.phaseOffset;
        } else if (obs.kind === 'WIND_SHIFT') {
            const y = obs.baseY + obs.dirSign * Math.sin(Math.max(0, dist) * 0.45) * obs.amp;
            p.top.position.y = y + 8.5 * (1 - e);
            p.bot.position.y = y - 8.5 * (1 - e);
        }
    }

    // =========================================================================
    // ENGINE HOOKS & CAMERA
    // =========================================================================
    _initStormSfx() {
        if (this._sfxReady || !this.ctx.audio || !this.ctx.audio.ctx) return;
        const aCtx = this.ctx.audio.ctx;
        const len = aCtx.sampleRate * 4;
        const fadeLen = Math.floor(aCtx.sampleRate * 0.25);

        // Seamless Brown Noise buffer for deep cyclone rumble
        const roarBuf = aCtx.createBuffer(1, len, aCtx.sampleRate);
        const rData = roarBuf.getChannelData(0);
        let lastR = 0;
        for (let i = 0; i < len; i++) {
            const w = Math.random() * 2 - 1;
            lastR = (lastR + 0.03 * w) / 1.03;
            rData[i] = Math.max(-1, Math.min(1, lastR * 3.5));
        }

        // Seamless Pink/White Noise buffer for continuous rushing wind (never drops out)
        const windBuf = aCtx.createBuffer(1, len, aCtx.sampleRate);
        const wData = windBuf.getChannelData(0);
        let b0 = 0, b1 = 0, b2 = 0;
        for (let i = 0; i < len; i++) {
            const w = Math.random() * 2 - 1;
            b0 = 0.997 * b0 + w * 0.029;
            b1 = 0.985 * b1 + w * 0.032;
            b2 = 0.950 * b2 + w * 0.048;
            wData[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + w * 0.12) * 0.55));
        }

        // Crossfade loop seams so neither buffer ever clicks or pauses on repeat
        for (let i = 0; i < fadeLen; i++) {
            const t = i / fadeLen;
            rData[i] = rData[i] * t + rData[len - fadeLen + i] * (1 - t);
            wData[i] = wData[i] * t + wData[len - fadeLen + i] * (1 - t);
        }

        // 1. Deep Cyclone Roar (lowpass rumble)
        const roarSrc = aCtx.createBufferSource();
        roarSrc.buffer = roarBuf;
        roarSrc.loop = true;
        this._roarFilter = aCtx.createBiquadFilter();
        this._roarFilter.type = 'lowpass';
        this._roarFilter.frequency.value = 150;
        this._roarGain = aCtx.createGain();
        this._roarGain.gain.value = 0;
        roarSrc.connect(this._roarFilter);
        this._roarFilter.connect(this._roarGain);
        this._roarGain.connect(aCtx.destination);
        roarSrc.start();

        // 2. Continuous Inside-Cyclone Wind (wide bandpass — steady, never dips)
        const windSrc = aCtx.createBufferSource();
        windSrc.buffer = windBuf;
        windSrc.loop = true;
        this._windFilter = aCtx.createBiquadFilter();
        this._windFilter.type = 'bandpass';
        this._windFilter.frequency.value = 420;
        this._windFilter.Q.value = 1.1;
        this._windGain = aCtx.createGain();
        this._windGain.gain.value = 0;
        windSrc.connect(this._windFilter);
        this._windFilter.connect(this._windGain);
        this._windGain.connect(aCtx.destination);
        windSrc.start();

        this._sfxSources = [roarSrc, windSrc];
        this._sfxReady = true;
    }

    _updateStormSfx(mode, curLevelTime, totalT) {
        if (!this.ctx.audio || !this.ctx.audio.enabled) {
            if (this._sfxReady) {
                const now = this.ctx.audio.ctx.currentTime;
                this._roarGain.gain.setTargetAtTime(0, now, 0.12);
                this._windGain.gain.setTargetAtTime(0, now, 0.12);
            }
            return;
        }
        if (mode === 'PLAYING' && !this._sfxReady) this._initStormSfx();
        if (!this._sfxReady) return;

        const now = this.ctx.audio.ctx.currentTime;
        let targetRoar = 0;
        let targetWind = 0;

        if (mode === 'PLAYING') {
            if (curLevelTime >= 20.0 && curLevelTime < this.CYCLONE_ENTER) {
                // Cyclone roar & wind swell as the dust wall closes in
                const p = (curLevelTime - 20.0) / (this.CYCLONE_ENTER - 20.0);
                targetRoar = p * 0.24;
                targetWind = p * 0.14;
            } else if (curLevelTime >= this.CYCLONE_ENTER && curLevelTime < this.CYCLONE_INSIDE) {
                // Peak roar & wind during the breach spin
                targetRoar = 0.34;
                targetWind = 0.28;
            } else if (curLevelTime >= this.CYCLONE_INSIDE && curLevelTime < this.EYE_START) {
                // Steady, continuous howling wind inside the cyclone until 0:47 (EYE_START)
                targetRoar = 0.20;
                targetWind = 0.24;
            } else if (curLevelTime >= this.BREAKOUT_START) {
                // Outer Wall Breakout wind & rumble (stops cleanly when outro begins)
                targetRoar = 0.14;
                targetWind = 0.20;
            }
            // During the Eye of the Storm (EYE_START to BREAKOUT_START), both drop to 0 cleanly
        }

        const fadeSpeed = targetWind === 0 ? 0.15 : 0.25;
        this._roarGain.gain.setTargetAtTime(targetRoar, now, fadeSpeed);
        this._windGain.gain.setTargetAtTime(targetWind, now, fadeSpeed);

        // Gentle pitch sway that keeps the wind rich and continuous
        const howlFreq = 420 + Math.sin(totalT * 0.85) * 110 + Math.sin(totalT * 1.9) * 45;
        this._windFilter.frequency.setTargetAtTime(howlFreq, now, 0.15);
    }

    destroy() {
        this.bgm.pause();
        this._sfxSources.forEach(s => { try { s.stop(); } catch (_) {} });
        this._sfxSources = [];
        this._sfxReady = false;
        if (this.ctx.lightningLight) this.ctx.lightningLight.intensity = 0;
        this.ctx.scene.fog.near = 16;
        this.ctx.scene.fog.far = 66;
        this.ctx.scene.remove(this.root);
    }

    getOutroText() {
        return {
            eyebrow: '',
            title: '',
            fontSize: 'clamp(22px, 3.8vw, 38px)'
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
        ufoGroup.position.x = outroTimer * 5.6;
        const targetY = 0.5 + Math.sin(outroTimer * 1.1) * 0.25;
        ufoGroup.position.y += (targetY - ufoGroup.position.y) * Math.min(1, dt * 3.0);
        ufoGroup.position.z += (0 - ufoGroup.position.z) * Math.min(1, dt * 4.0);
        ufoGroup.rotation.z += (0.04 - ufoGroup.rotation.z) * Math.min(1, dt * 4.0);
        ufoGroup.rotation.x += (0 - ufoGroup.rotation.x) * Math.min(1, dt * 4.0);
    }

    getOutroCameraPose(dt, outroTimer) {
        const pos = this.curCamPos.clone();
        const look = this.curCamLook.clone();
        pos.x += outroTimer * 0.35;
        pos.z += outroTimer * 0.25;
        return { pos, look, snap: false };
    }

    isSafeTransition(curLevelTime) {
        return curLevelTime >= this.CYCLONE_ENTER - 0.2 && curLevelTime < this.CYCLONE_INSIDE + 0.6;
    }

    getUfoTurnPose(curLevelTime) {
        // Inside the cyclone entry (30s–34s): UFO spins violently and spirals in the funnel
        if (curLevelTime >= this.CYCLONE_ENTER && curLevelTime < this.CYCLONE_INSIDE) {
            const p = (curLevelTime - this.CYCLONE_ENTER) / (this.CYCLONE_INSIDE - this.CYCLONE_ENTER);
            const env = Math.sin(p * Math.PI); // Smooth ramp in and out
            const spinAngle = p * Math.PI * 6.0; // 3 full rapid vortex spins
            return {
                bankX: Math.sin(spinAngle) * 1.35 * env,
                offsetZ: Math.cos(spinAngle) * 2.1 * env
            };
        }
        return { bankX: 0, offsetZ: 0 };
    }

    getCameraPose(dt, curLevelTime) {
        const act = this._getActForTime(curLevelTime);
        let targetPos, targetLook, targetRoll = 0;

        if (curLevelTime >= this.CYCLONE_ENTER - 3.5 && curLevelTime < this.CYCLONE_ENTER) {
            // 26.5s–30.0s: Shift from 2D Long Shot into Normal 3D perspective before entering!
            targetPos = this.camNormal3D.pos.clone();
            targetLook = this.camNormal3D.look.clone();
            targetRoll = 0.0;
        } else if (curLevelTime >= this.CYCLONE_ENTER && curLevelTime < this.CYCLONE_INSIDE) {
            // 30.0s–34.0s: Camera zooms in close on the UFO & pulls upward as it spins up the funnel!
            const p = (curLevelTime - this.CYCLONE_ENTER) / (this.CYCLONE_INSIDE - this.CYCLONE_ENTER);
            const lift = window.ITF_SHARED.easeInOutCubic(p);
            targetPos = new THREE.Vector3(-4.2 + lift * 1.2, 0.2 + lift * 6.5, 6.2 - Math.sin(p * Math.PI) * 1.6);
            targetLook = new THREE.Vector3(2.5, 1.4 + lift * 7.2, 0.0);
            targetRoll = Math.sin(p * Math.PI * 3.0) * 0.24;
        } else if (curLevelTime >= this.CYCLONE_INSIDE && curLevelTime < (this.duration - 47.0)) {
            // Stay in 3D Vortex Chase-Cam until the countdown timer hits 0:47 (88s elapsed)
            const preset = this.camPresets[2];
            targetPos = preset.pos.clone();
            targetLook = preset.look.clone();
            targetRoll = preset.roll + Math.sin(curLevelTime * 2.1) * 0.05;
            targetPos.y += Math.sin(curLevelTime * 2.8) * 0.22;
        } else {
            const preset = this.camPresets[act];
            targetPos = preset.pos.clone();
            targetLook = preset.look.clone();
            targetRoll = preset.roll;
        }

        if (!this._startCamSnapped || dt <= 0) {
            this._startCamSnapped = true;
            this.curCamPos.copy(targetPos);
            this.curCamLook.copy(targetLook);
            this.curCamRoll = targetRoll;
            return { pos: this.curCamPos, look: this.curCamLook, roll: this.curCamRoll, snap: true };
        }

        const k = Math.min(1, dt * (curLevelTime >= this.CYCLONE_ENTER && curLevelTime < this.CYCLONE_INSIDE ? 4.2 : 2.2));
        this.curCamPos.lerp(targetPos, k);
        this.curCamLook.lerp(targetLook, k);
        this.curCamRoll += (targetRoll - this.curCamRoll) * k;
        return { pos: this.curCamPos, look: this.curCamLook, roll: this.curCamRoll, snap: false };
    }

    reset(startTime, lastCpIndex) {
        this.clearGems();
        this.clearQuotes();

        this._breachShook = startTime >= this.CYCLONE_INSIDE;
        this._lightningTimer = 3.0;
        if (this.ctx.lightningLight) this.ctx.lightningLight.intensity = 0;

        this.quotesTriggered.clear();
        for (const q of this.quoteSchedule) {
            if (q.time < startTime) this.quotesTriggered.add(q.time);
        }

        this.bgm.pause();
        this.bgm.volume = this.bgmVolume;
        this._bgmSynced = false;
        this._seekMusic(startTime);

        const act = this._getActForTime(startTime);
        const preset = this.camPresets[act];
        this.curCamPos.copy(preset.pos);
        this.curCamLook.copy(preset.look);
        this.curCamRoll = preset.roll;
        this._startCamSnapped = false;

        for (let i = 0; i < 3; i++) this.spawnGemsState[i] = i <= lastCpIndex;
        this.resetObstacles(startTime);
    }

    resetObstacles(startTime = 0) {
        this.allObstaclesSpawned = false;

        const startAct = this._getActForTime(startTime);
        this.flightSpeed = startAct === 4 ? 6.5 : (startAct === 3 ? 6.25 : (startAct === 2 ? 6.1 : 5.8));

        for (const o of this.obstacles) this.root.remove(o.group);
        this.obstacles = [];

        this._theme = startAct;
        this._applyThemeColors(this._theme, 1);

        const travelDist = this._travelDistAtTime(startTime);
        for (const bp of this.levelBlueprint) {
            bp.spawned = false;
            const curX = bp.worldX - travelDist;
            if (curX < -22) {
                bp.spawned = true;
                continue;
            }
            if (curX <= 68) {
                bp.spawned = true;
                this.obstacles.push(this._createObstacleFromBlueprint(bp, curX));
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

    _spawnWastelandQuote(text) {
        const c = document.createElement('canvas');
        c.width = 1024;
        c.height = 160;
        const ctx = c.getContext('2d');
        ctx.font = '700 48px Cinzel, serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = 8;
        ctx.strokeStyle = 'rgba(20, 14, 16, 0.92)';
        ctx.strokeText(text, 512, 80, 1000);
        ctx.fillStyle = '#f2d3b1';
        ctx.fillText(text, 512, 80, 1000);

        const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
            map: new THREE.CanvasTexture(c), transparent: true, depthTest: false
        }));
        sprite.scale.set(15, 2.35, 1);
        sprite.position.set(28, 4.6, -2.5);
        this.root.add(sprite);
        this.activeQuotes.push({ sprite });
    }

    _spawnCheckpointGem(index) {
        let target = null;
        let best = Infinity;
        for (const o of this.obstacles) {
            const delta = Math.abs(o.group.position.x - 22);
            if (delta < best) {
                best = delta;
                target = o;
            }
        }

        const gemGroup = new THREE.Group();
        const core = new THREE.Mesh(
            new THREE.OctahedronGeometry(0.6, 0),
            new THREE.MeshStandardMaterial({ color: 0xffb347, emissive: 0xb85c10, emissiveIntensity: 0.85, metalness: 0.45, roughness: 0.2 })
        );
        core.scale.set(0.85, 1.25, 0.85);
        gemGroup.add(core);
        gemGroup.add(new THREE.Mesh(
            new THREE.TorusGeometry(0.86, 0.05, 8, 24),
            new THREE.MeshBasicMaterial({ color: 0xffe4b8 })
        ));

        const xPos = target && best < 8 ? target.group.position.x : 22;
        const baseY = target ? target.gapY : 0;
        gemGroup.position.set(xPos, baseY, 0);

        this.root.add(gemGroup);
        this.gems.push({ mesh: gemGroup, baseY, index, collected: false });
    }

    _applyThemeColors(theme, k) {
        const th = Level5_Wasteland.THEMES[theme];
        const c = this._tmpColor || (this._tmpColor = new THREE.Color());
        this.ctx.scene.fog.color.lerp(c.set(th.fog), k);
        this.ctx.scene.background.copy(this.ctx.scene.fog.color);
        this.ctx.scene.fog.near += (th.fogNear - this.ctx.scene.fog.near) * k;
        this.ctx.scene.fog.far += (th.fogFar - this.ctx.scene.fog.far) * k;
        this.skyUniforms.top.value.lerp(c.set(th.top), k);
        this.skyUniforms.horizon.value.lerp(c.set(th.horizon), k);
        this.matGround.color.lerp(c.set(th.ground), k);
    }

    getPhaseName(t) {
        if (t >= this.CYCLONE_ENTER && t < this.CYCLONE_INSIDE) return 'ENTERING THE CYCLONE';
        const act = this._getActForTime(t);
        if (act === 1) return 'RUINED OUTSKIRTS';
        if (act === 2) return 'INSIDE THE CYCLONE';
        if (act === 3) return 'EYE OF THE STORM';
        return 'OUTER WALL BREAKOUT';
    }

    hasPassedLastBuilding(ufoX) {
        if (!this.allObstaclesSpawned) return false;
        return this.obstacles.every(o => o.group.position.x < -2.0);
    }

    update(dt, totalT, mode, curLevelTime, playerY, invuln) {
        this._syncMusic(dt, mode, curLevelTime);
        this._updateStormSfx(mode, curLevelTime, totalT);

        const curAct = this._getActForTime(curLevelTime);
        this._theme = curAct;
        // High-difficulty escalating speed
        this.flightSpeed = curAct === 4 ? 6.5 : (curAct === 3 ? 6.25 : (curAct === 2 ? 6.1 : 5.8));

        if (mode !== 'PAUSED') {
            // Parallax ruined silhouettes
            for (const r of this.bgRuins) {
                r.group.position.x -= this.flightSpeed * r.parallax * dt;
                if (r.group.position.x < -36) r.group.position.x += 102;
            }

            // Approaching Giant Volumetric Cyclone -> locks around UFO at 30s and pulls it upward!
            if (curLevelTime < this.CYCLONE_INSIDE + 2.5) {
                this.cycloneWallGroup.visible = true;
                const inBreach = curLevelTime >= this.CYCLONE_ENTER && curLevelTime < this.CYCLONE_INSIDE;
                if (curLevelTime < this.CYCLONE_ENTER) {
                    // Looms closer along +X until it reaches the UFO at 30.0s
                    this.cycloneWallGroup.position.x = (this.CYCLONE_ENTER - curLevelTime) * 4.8;
                    this.cycloneWallGroup.position.y = 0;
                } else if (inBreach) {
                    // Stays locked around the UFO (x = 0) while the funnel rushes downward (making the UFO rise up!)
                    const p = (curLevelTime - this.CYCLONE_ENTER) / (this.CYCLONE_INSIDE - this.CYCLONE_ENTER);
                    this.cycloneWallGroup.position.x = 0;
                    this.cycloneWallGroup.position.y = -p * 11.0;
                } else {
                    // Smoothly fades into Act 2's inside-the-cyclone vortex clouds
                    const fade = Math.max(0, 1 - (curLevelTime - this.CYCLONE_INSIDE) / 2.5);
                    this.cycloneWallGroup.position.x = 0;
                    for (const s of this.cycloneWallSprites) s.sprite.material.opacity = 0.58 * fade;
                }

                const spinBoost = inBreach ? 2.4 : 1.0;
                for (const s of this.cycloneWallSprites) {
                    s.angle += s.speed * spinBoost * dt;
                    s.sprite.position.x = Math.cos(s.angle) * s.radius * 0.65;
                    s.sprite.position.z = Math.sin(s.angle) * s.radius;
                    s.sprite.position.y = s.baseY + Math.sin(totalT * 2.4 + s.angle) * 0.6;
                    if (curLevelTime < this.CYCLONE_INSIDE) s.sprite.material.opacity = 0.58;
                }
            } else {
                this.cycloneWallGroup.visible = false;
            }

            // Swirling Volumetric Clouds INSIDE the Cyclone (Act 2)
            const inCyclone = curAct === 2;
            for (const vc of this.vortexClouds) {
                const targetOp = inCyclone ? 0.36 : 0.0;
                vc.sprite.material.opacity += (targetOp - vc.sprite.material.opacity) * Math.min(1, dt * 1.8);
                vc.sprite.position.x -= vc.xSpeed * dt;
                if (vc.sprite.position.x < -16) vc.sprite.position.x += 64;
                vc.angle += vc.spinSpeed * dt;
                vc.sprite.position.y = Math.sin(vc.angle) * vc.radius * 0.65;
            }

            // Dry lightning flashes inside the cyclone (smoothly fade back to 0)
            if (this.ctx.lightningLight && this.ctx.lightningLight.intensity > 0) {
                this.ctx.lightningLight.intensity = Math.max(0, this.ctx.lightningLight.intensity - dt * 6.5);
            }
            if (mode === 'PLAYING' && inCyclone && this.ctx.lightningLight) {
                this._lightningTimer -= dt;
                if (this._lightningTimer <= 0) {
                    this._lightningTimer = 4.2 + (Math.sin(curLevelTime * 3.1) * 1.5);
                    this.ctx.lightningLight.intensity = 3.2;
                    if (this.ctx.onShake) this.ctx.onShake(0.18);
                }
            }

            // Amber dust motes & whipping storm wind streaks
            const windX = inCyclone ? 16.0 : (curAct === 4 ? 8.5 : 3.2);
            const pos = this.dustPoints.geometry.attributes.position.array;
            for (let i = 0; i < pos.length; i += 3) {
                pos[i] -= windX * dt;
                pos[i + 1] += (inCyclone ? Math.sin(totalT * 4.0 + i) * 2.2 : Math.sin(totalT * 1.4 + i) * 0.5) * dt;
                if (pos[i] < -36) pos[i] += 72;
            }
            this.dustPoints.geometry.attributes.position.needsUpdate = true;

            const targetWindOp = inCyclone ? 0.78 : (curAct === 4 ? 0.35 : 0.0);
            this.windLines.material.opacity += (targetWindOp - this.windLines.material.opacity) * Math.min(1, dt * 2.2);
            const w = this.windLines.geometry.attributes.position.array;
            for (let i = 0; i < w.length; i += 6) {
                w[i] -= 38 * dt;
                w[i + 3] -= 38 * dt;
                if (w[i] < -35) {
                    w[i] += 70;
                    w[i + 3] += 70;
                }
            }
            this.windLines.geometry.attributes.position.needsUpdate = true;
        }

        if (mode === 'OUTRO' || mode === 'VICTORY') {
            for (let i = this.obstacles.length - 1; i >= 0; i--) {
                const o = this.obstacles[i];
                o.group.position.x -= this.flightSpeed * 1.2 * dt;
                if (o.group.position.x < -22) {
                    this.root.remove(o.group);
                    this.obstacles.splice(i, 1);
                }
            }
        }

        let hitObstacle = false;
        if (mode === 'PLAYING') {
            // Heavy camera shake right as the UFO breaches the cyclone wall!
            if (!this._breachShook && curLevelTime >= this.CYCLONE_ENTER + 0.8) {
                this._breachShook = true;
                if (this.ctx.onShake) this.ctx.onShake(0.45);
            }

            // Quotes
            for (const q of this.quoteSchedule) {
                if (!this.quotesTriggered.has(q.time) && curLevelTime >= q.time) {
                    this.quotesTriggered.add(q.time);
                    this._spawnWastelandQuote(q.text);
                }
            }
            for (let i = this.activeQuotes.length - 1; i >= 0; i--) {
                const q = this.activeQuotes[i];
                q.sprite.position.x -= this.flightSpeed * 0.68 * dt;
                if (q.sprite.position.x < -28) {
                    this._disposeQuote(q);
                    this.activeQuotes.splice(i, 1);
                }
            }

            // Checkpoint gems
            for (let i = 0; i < 3; i++) {
                if (!this.spawnGemsState[i] && curLevelTime >= this.gemTimes[i] - 4.5) {
                    this.spawnGemsState[i] = true;
                    this._spawnCheckpointGem(i);
                }
            }

            // Stream deterministic blueprint obstacles as they come within range
            const travelDist = this._travelDistAtTime(curLevelTime);
            let anyRemaining = false;
            for (const bp of this.levelBlueprint) {
                if (bp.spawned) continue;
                anyRemaining = true;
                const curX = bp.worldX - travelDist;
                if (curX <= 68) {
                    bp.spawned = true;
                    this.obstacles.push(this._createObstacleFromBlueprint(bp, curX));
                }
            }
            if (!anyRemaining) this.allObstaclesSpawned = true;

            // Obstacles
            for (let i = this.obstacles.length - 1; i >= 0; i--) {
                const o = this.obstacles[i];
                o.group.position.x -= this.flightSpeed * dt;
                this._updateObstacleAnim(o);

                const inCycloneBreach = curLevelTime >= this.CYCLONE_ENTER - 0.2 && curLevelTime < this.CYCLONE_INSIDE + 0.3;
                if (!inCycloneBreach && invuln <= 0 && window.ITF_SHARED.checkExactOBBCollision(o, playerY)) {
                    hitObstacle = true;
                    break;
                }
                if (o.group.position.x < -22) {
                    this.root.remove(o.group);
                    this.obstacles.splice(i, 1);
                }
            }

            // Gems
            for (let i = this.gems.length - 1; i >= 0; i--) {
                const g = this.gems[i];
                g.mesh.position.x -= this.flightSpeed * dt;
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
                if (g.mesh.position.x < -18) {
                    this.root.remove(g.mesh);
                    this.gems.splice(i, 1);
                }
            }
        }

        this._applyThemeColors(this._theme, Math.min(1, dt * 1.6));
        return hitObstacle;
    }
}

window.LevelRegistry.register(Level5_Wasteland);