/**
 * ============================================================================
 * INTO THE FANTASY  |  LEVEL 6: THE END OF THE LINE (levels/level6_endoftheline.js)
 * 120s. Dark Apocalyptic Collapse — Real Multi-Piece Fracturing, 4 Destruction Styles,
 * Camera Impact Jolts, Surprise Split-Walls, Twists & Turns, and ONE 180° Flip:
 *   Act 1 (0:00–0:32)  GOLDEN CALM         Dark-amber haze, INTACT monoliths (no destruction)
 *   Act 2 (0:32–1:06)  VOID COLLAPSE       Pitch-black void, real fracturing begins, ONE 180° flip (42–56s)
 *   Act 3 (1:06–1:34)  EMBER INFERNO       Triggers at 0:54 left! Dark-orange 2D Long Shot + surprise walls
 *   Act 4 (1:34–2:00)  THE END OF THE LINE Dark abyss, banking camera twists, max-chaos destruction
 * 100% deterministic (Mulberry32 + distance-driven) & guaranteed passable.
 * ============================================================================
 */
class Level6_EndOfTheLine {
    static META = {
        id: 'level_6',
        number: 6,
        title: 'The End of the Line',
        duration: 120.0,
        gemTimes: [26.0, 62.0, 96.0],
        flightSpeed: 5.0
    };

    static THEMES = {
        1: { top: 0x0c0a10, horizon: 0x8a5a32, fog: 0x3a2a22, fogNear: 20, fogFar: 78, hemi: 0xb89a7a, key: 0xd89a5a },
        2: { top: 0x010204, horizon: 0x2a3444, fog: 0x10151e, fogNear: 17, fogFar: 70, hemi: 0x6a7890, key: 0x9ab0c8 },
        3: { top: 0x080101, horizon: 0x9a2a08, fog: 0x2a0a05, fogNear: 18, fogFar: 74, hemi: 0xa05a40, key: 0xe0602a },
        4: { top: 0x020001, horizon: 0x52080e, fog: 0x120306, fogNear: 17, fogFar: 72, hemi: 0x80404a, key: 0xc03038 },
        5: { top: 0x1c2230, horizon: 0xc8a080, fog: 0x6a5a58, fogNear: 24, fogFar: 95, hemi: 0xc0b8b0, key: 0xe8c8a0 }
    };

    // In-scene Act quotes: [start time, line one, line two, main color, sub color, glow color]
    static QUOTES = [
        [10,  'EVEN THE STILLEST SKY',    'FEELS THE TREMOR COMING.',          '#f6d49b', '#fff3dc', '#c47a28'], // Act 1: Golden Calm
        [57,  'WHEN EVERYTHING BREAKS,',  'HOLD YOUR COURSE THROUGH THE VOID.', '#b8e4ff', '#eef7ff', '#3a7ca5'], // Act 2: After 180° Flip
        [74,  'FLY THROUGH THE FIRE —',   'ASH ONLY CLEARS THE WAY.',           '#ffb366', '#fff0d9', '#e04810'], // Act 3: Ember Inferno
        [107, 'BEYOND THE FINAL RUIN,',   'THE HORIZON OPENS.',                 '#ffe8b8', '#ffffff', '#d99a4a']  // Act 4: A New Sky
    ];

    constructor(ctx) {
        this.ctx = ctx; // { scene, audio, lightningLight, onGemCollected, onShake }
        this.root = new THREE.Group();
        this.ctx.scene.add(this.root);

        this.duration = Level6_EndOfTheLine.META.duration;
        this.gemTimes = Level6_EndOfTheLine.META.gemTimes;
        this.flightSpeed = Level6_EndOfTheLine.META.flightSpeed;
        this.obstacleSpacing = 8.4;

        this.outroTitleDelay = 5.8;
        this.outroTotalDuration = 12.2;
        this._outroElapsed = 0;

        // ONE 180° upside-down camera inversion window
        this.invertStart = 42.0;
        this.invertEnd = 56.0;

        this.obstacles = [];
        this.bgMonoliths = [];
        this.sunbeams = [];
        this.fallingRubble = [];
        this.gems = [];
        this.spawnGemsState = [false, false, false];
        this.allObstaclesSpawned = false;

        this._bag = [];
        this._bagAct = null;
        this.lastGapY = 0;
        this._heightSwingDir = 1;
        this._stairDir = 1;
        this._rngState = 60606;
        this._theme = 1;
        this._geos = {};

        // Camera presets + impact jolt state
        const v = (x, y, z) => new THREE.Vector3(x, y, z);
        this.camPresets = {
            1: { pos: v(-9.2, 0.5, 13.0),  look: v(11.5, 0.5, 0.0), roll: 0.0 },
            2: { pos: v(-8.8, 1.0, 12.6),  look: v(11.0, 0.2, 0.0), roll: 0.0 },
            3: { pos: v(4.8, 0.3, 23.2),   look: v(4.8, 0.3, 0.0),  roll: 0.0 },   // 2D Long Shot at 0:54 left
            4: { pos: v(-8.2, 1.5, 11.8),  look: v(12.0, 0.0, 0.0), roll: 0.0 }
        };
        this.curCamPos = this.camPresets[1].pos.clone();
        this.curCamLook = this.camPresets[1].look.clone();
        this.curCamRoll = 0;

        // Destruction camera-jolt impulses
        this._camPunchZ = 0;
        this._camKickRoll = 0;
        this._camKickY = 0;

        this.bgmVolume = 0.72;
        this.bgm = new Audio('music/The End of the Line.mp3');
        this.bgm.preload = 'auto';
        this.bgm.loop = false;
        this.bgm.volume = this.bgmVolume;
        this._bgmSynced = false;

        // Procedural deep collapse rumble
        this._sfxReady = false;
        this._rumbleGain = null;
        this._sfxSources = [];

        this._dustTex = this._createGlowMoteTexture();

        this._initMaterials();
        this._initLights();
        this._initSky();
        this._initSunbeams();
        this._initFallingRubbleAndMotes();
        this._initCinematics();
        this._buildDeterministicBlueprint();
        this.resetObstacles(0);
    }

    _travelDistAtTime(t) {
        const t1 = Math.max(0, Math.min(t, 32.0));
        const t2 = Math.max(0, Math.min(t, 66.0) - 32.0);
        const t3 = Math.max(0, Math.min(t, 94.0) - 66.0);
        const t4 = Math.max(0, t - 94.0);
        return t1 * 5.0 + t2 * 5.3 + t3 * 5.85 + t4 * 6.2;
    }

    _timeAtTravelDist(d) {
        const d1 = 32.0 * 5.0;
        if (d <= d1) return d / 5.0;
        const d2 = d1 + 34.0 * 5.3;
        if (d <= d2) return 32.0 + (d - d1) / 5.3;
        const d3 = d2 + 28.0 * 5.85;
        if (d <= d3) return 66.0 + (d - d2) / 5.85;
        return 94.0 + (d - d3) / 6.2;
    }

    _buildDeterministicBlueprint() {
        this._seedRng(60606);
        this.levelBlueprint = [];
        const bags = {
            1: ['COLLAPSING_GATE', 'DOMINO_STAIR', 'FAKEOUT_SLAM', 'COLLAPSING_GATE', 'DOMINO_STAIR'],
            2: ['SURPRISE_WALL', 'COLLAPSING_GATE', 'CRUSHING_PISTONS', 'SPIN_BLADE', 'FAKEOUT_SLAM'],
            3: ['SURPRISE_WALL', 'DOMINO_STAIR', 'DOMINO_STAIR', 'FAKEOUT_SLAM', 'CRUSHING_PISTONS', 'SPIN_BLADE'],
            4: ['SURPRISE_WALL', 'FAKEOUT_SLAM', 'CRUSHING_PISTONS', 'SPIN_BLADE', 'DOMINO_STAIR', 'COLLAPSING_GATE']
        };
        const styles = ['SPLIT_SHEAR', 'DEMOLITION_CRUMBLE', 'SNAP_SLIDE', 'SHATTER_BLAST'];

        let bag = [];
        let bagAct = null;
        let lastGapY = 0;
        let swingDir = 1;
        let stairDir = 1;

        const nextGapY = (maxStep) => {
            swingDir *= -1;
            const extreme = swingDir * (1.5 + this._nextRand() * 1.75);
            const y = Math.max(lastGapY - maxStep, Math.min(lastGapY + maxStep, extreme));
            lastGapY = Math.max(-3.2, Math.min(3.2, y));
            return lastGapY;
        };

        const maxWorldX = this._travelDistAtTime(this.duration - 2.5);
        for (let i = 0; ; i++) {
            const worldX = 16.5 + i * this.obstacleSpacing;
            if (worldX >= maxWorldX) break;

            const estTime = this._timeAtTravelDist(worldX);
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
            const destructStyle = act === 1 ? 'NONE' : styles[Math.floor(this._nextRand() * styles.length)];
            const phaseOffset = this._nextRand() * Math.PI * 2;
            let baseY = 0;
            let gapY = 0;
            let tiltDir = 1;

            if (kind === 'SPIN_BLADE') {
                const centerY = (this._nextRand() - 0.5) * 1.5;
                const goUp = lastGapY >= centerY;
                const safeY = goUp ? Math.min(3.2, centerY + 2.85) : Math.max(-3.2, centerY - 2.85);
                if (Math.abs(safeY - lastGapY) > 2.6) {
                    kind = 'CRUSHING_PISTONS';
                    gapY = baseY = nextGapY(2.0);
                } else {
                    baseY = centerY;
                    gapY = lastGapY = safeY;
                }
            } else if (kind === 'DOMINO_STAIR') {
                if (lastGapY > 2.2) stairDir = -1;
                else if (lastGapY < -2.2) stairDir = 1;
                lastGapY = Math.max(-3.1, Math.min(3.1, lastGapY + stairDir * 1.85));
                gapY = baseY = lastGapY;
            } else if (kind === 'SURPRISE_WALL') {
                gapY = baseY = nextGapY(2.0);
            } else if (kind === 'FAKEOUT_SLAM') {
                gapY = baseY = nextGapY(2.4);
            } else if (kind === 'CRUSHING_PISTONS') {
                gapY = baseY = nextGapY(2.0);
            } else {
                gapY = baseY = nextGapY(2.2);
                tiltDir = this._nextRand() < 0.5 ? -1 : 1;
            }

            this.levelBlueprint.push({
                worldX, act, kind, destructStyle, baseY, gapY, tiltDir, phaseOffset,
                spawned: false
            });
        }
    }

    _createObstacleFromBlueprint(bp, curX) {
        const group = new THREE.Group();
        group.position.set(curX, 0, 0);
        this.root.add(group);

        const parts = {};
        const [m1, m2, mTrim] = this._monolithMatsForAct(bp.act);
        if (bp.act >= 2) {
            const striker = new THREE.Group();
            this._rock(striker, 2.5, 2.8, 2.5, m1);
            this._box(striker, 2.6, 0.22, 2.6, mTrim, 0, -1.35, 0);
            striker.visible = false;
            group.add(striker);
            parts.striker = striker;
        }

        const obs = {
            group,
            act: bp.act,
            kind: bp.kind,
            destructStyle: bp.destructStyle,
            colliders: [],
            parts,
            gapY: bp.gapY,
            baseY: bp.baseY,
            tiltDir: bp.tiltDir,
            phaseOffset: bp.phaseOffset,
            _shattered: curX < -0.8
        };

        if (bp.kind === 'SPIN_BLADE') {
            const hub = new THREE.Group();
            hub.position.y = bp.baseY;
            this._box(hub, 0.55, 3.6, 0.55, m1);
            this._box(hub, 3.6, 0.55, 0.55, m1);
            this._box(hub, 0.9, 0.9, 0.9, mTrim);
            obs.group.add(hub);
            obs.parts.hub = hub;
            obs.colliders.push(this._collider(hub, 0, 0, 0, 1.15, 1.15, 0.6));
        } else {
            const gap = this._gapSize(bp.act) + (bp.kind === 'SURPRISE_WALL' ? 0.25 : 0);
            const swap = bp.kind === 'SURPRISE_WALL' || bp.kind === 'FAKEOUT_SLAM' || bp.kind === 'CRUSHING_PISTONS';
            obs.parts.top = this._monolithHalf(obs, 1, gap, swap ? m2 : m1, mTrim);
            obs.parts.bot = this._monolithHalf(obs, -1, gap, swap ? m1 : m2, mTrim);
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
        const geo = this._geo(`b_${w}_${h}_${d}`, () => {
            const g = new THREE.BoxGeometry(1, 1, 1), uv = g.attributes.uv;
            const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
            for (let i = 0; i < uv.count; i++) {
                const [a, b] = dims[Math.floor(i / 4)];
                uv.setXY(i, uv.getX(i) * a / 3, uv.getY(i) * b / 3);
            }
            return g;
        });
        const m = new THREE.Mesh(geo, mat);
        m.scale.set(w, h, d);
        m.position.set(x, y, z);
        parent.add(m);
        return m;
    }

    _rock(parent, w, h, d, mat, x = 0, y = 0, z = 0) {
        const geo = this._geo(`r_${w}_${h}_${d}`, () => {
            const g = new THREE.BoxGeometry(1, 1, 1, 4, 6, 4), p = g.attributes.position;
            const noise = (a, b, c) => Math.abs(Math.sin(a * 91.7 + b * 47.3 + c * 63.1) * 43758.5) % 1;
            for (let i = 0; i < p.count; i++) {
                const a = p.getX(i), b = p.getY(i), c = p.getZ(i);
                const inner = Math.abs(b) < 0.49;
                p.setXYZ(i, a * (1 - noise(a, b, c) * 0.2), inner ? b + (noise(b, c, a) - 0.5) * 0.09 : b, c * (1 - noise(c, a, b) * 0.2));
            }
            g.computeVertexNormals();
            return g;
        });
        const m = this._box(parent, w, h, d, mat, x, y, z);
        m.geometry = geo;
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
    _easeInOutCubic(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }

    _seedRng(seed) { this._rngState = (seed >>> 0) || 1; }

    _nextRand() {
        let t = (this._rngState += 0x6D2B79F5);
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }

    _getActForTime(t) {
        if (t < 32.0) return 1;      // Yellow/Golden Calm (No destruction)
        if (t < 66.0) return 2;      // Dark Void Collapse + 180° flip (42–56s)
        if (t < 94.0) return 3;      // Exactly 0:54 left (66s) -> Dark Orange Inferno
        return 4;                    // Final Abyss Twists & Destruction
    }

    _speedForAct(act) {
        return act === 4 ? 6.2 : (act === 3 ? 5.85 : (act === 2 ? 5.3 : 5.0));
    }

    _paint(w, h, draw) {
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        draw(c.getContext('2d'));
        const t = new THREE.CanvasTexture(c);
        t.wrapS = t.wrapT = THREE.RepeatWrapping;
        return t;
    }

    _createGlowMoteTexture() {
        const size = 64;
        const c = document.createElement('canvas');
        c.width = c.height = size;
        const ctx = c.getContext('2d');
        const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
        g.addColorStop(0, 'rgba(255, 210, 110, 1)');
        g.addColorStop(0.5, 'rgba(255, 110, 30, 0.55)');
        g.addColorStop(1, 'rgba(200, 40, 10, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, size, size);
        return new THREE.CanvasTexture(c);
    }

    // =========================================================================
    // SCENE SETUP
    // =========================================================================
    _initMaterials() {
        const std = (color, emissive = 0x000000, extra = {}) => new THREE.MeshStandardMaterial(
            Object.assign({ color, emissive, roughness: 0.72, metalness: 0.24, flatShading: true }, extra));

        this.matTealMonolith = std(0x343a3c, 0x050607);
        this.matCrimsonMonolith = std(0x46302a, 0x0a0403);
        this.matGoldTrim = std(0x9a6a34, 0x5a2a06, { metalness: 0.5, roughness: 0.45 });

        this.matMagentaMonolith = std(0x36283a, 0x07040a);
        this.matVoidSlate = std(0x262c38, 0x040508, { metalness: 0.3, roughness: 0.6 });
        this.matObsidian = std(0x1c1618, 0x060304, { metalness: 0.45, roughness: 0.45 });
        this.matCyanRim = new THREE.MeshBasicMaterial({ color: 0x6a9ab0 });
        this.matEmberGlow = new THREE.MeshBasicMaterial({ color: 0xff5a1f });

        this.texStone = this._paint(256, 256, (g) => {
            g.fillStyle = '#4a4440';
            g.fillRect(0, 0, 256, 256);
            g.fillStyle = '#b0a8a0';
            g.fillRect(0, 0, 256, 256);
            for (let i = 0; i < 420; i++) {
                const v = 90 + Math.random() * 150;
                g.fillStyle = `rgba(${v},${v - 4},${v - 8},0.22)`;
                g.beginPath();
                g.ellipse(Math.random() * 256, Math.random() * 256, 4 + Math.random() * 26, 3 + Math.random() * 12, Math.random() * 3, 0, 7);
                g.fill();
            }
            for (let i = 0; i < 2500; i++) {
                g.fillStyle = Math.random() < 0.5 ? 'rgba(0,0,0,0.18)' : 'rgba(255,255,255,0.15)';
                g.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
            }
            g.strokeStyle = 'rgba(40,25,20,0.6)';
            for (let i = 0; i < 6; i++) {
                let x = Math.random() * 256, y = Math.random() * 256;
                g.beginPath();
                g.moveTo(x, y);
                for (let j = 0; j < 5; j++) g.lineTo(x += Math.random() * 30 - 15, y += Math.random() * 22);
                g.stroke();
            }
        });
        for (const m of [this.matTealMonolith, this.matCrimsonMonolith, this.matMagentaMonolith,
            this.matVoidSlate, this.matObsidian, this.matGoldTrim]) {
            m.map = m.bumpMap = this.texStone;
            m.bumpScale = 0.08;
            if (m !== this.matGoldTrim) m.color.offsetHSL(0, 0, 0.07);
        }
    }

    _initLights() {
        this.hemiLight = new THREE.HemisphereLight(0xd9b36c, 0x0f0a14, 0.62);
        this.root.add(this.hemiLight);

        this.keyLight = new THREE.DirectionalLight(0xffbe55, 0.95);
        this.keyLight.position.set(12, 24, 18);
        this.root.add(this.keyLight);

        this.rimLight = new THREE.DirectionalLight(0x942488, 0.55);
        this.rimLight.position.set(-16, -10, -12);
        this.root.add(this.rimLight);
    }

    _initSky() {
        this.skyUniforms = {
            top: { value: new THREE.Color(Level6_EndOfTheLine.THEMES[1].top) },
            horizon: { value: new THREE.Color(Level6_EndOfTheLine.THEMES[1].horizon) },
            flash: { value: 0 }
        };
        const sky = new THREE.Mesh(
            new THREE.SphereGeometry(115, 24, 16),
            new THREE.ShaderMaterial({
                uniforms: this.skyUniforms,
                side: THREE.BackSide,
                depthWrite: false,
                vertexShader: 'varying float h; void main(){ h = normalize(position).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
                fragmentShader: 'uniform vec3 top; uniform vec3 horizon; uniform float flash; varying float h; void main(){ gl_FragColor = vec4(mix(mix(horizon, top, smoothstep(-0.2, 0.65, h)), vec3(1.0, 0.93, 0.75), flash), 1.0); }'
            })
        );
        this.root.add(sky);
    }

    _initSunbeams() {
        this.beamMat = new THREE.MeshBasicMaterial({
            color: 0xffb83b, transparent: true, opacity: 0.10,
            blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false
        });
        for (let i = 0; i < 7; i++) {
            const m = new THREE.Mesh(new THREE.PlaneGeometry(5.5 + (i % 3) * 2.2, 46), this.beamMat);
            m.position.set(-14 + i * 9.5, 4, -14 - (i % 3) * 5);
            m.rotation.z = -0.32;
            this.root.add(m);
            this.sunbeams.push(m);
        }
    }

    _initBackgroundMonoliths() {
        for (let i = 0; i < 18; i++) {
            const g = new THREE.Group();
            const w = 3.2 + (i % 4) * 1.4;
            const h = 16 + (i % 5) * 4.2;
            const mat = i % 2 === 0 ? this.matTealMonolith : this.matVoidSlate;
            const col = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.34, w * 0.42, h, 12), mat);
            g.add(col);
            for (const end of [-1, 1]) {
                this._box(g, w * 0.95, 0.7, w * 0.95, mat, 0, end * h / 2, 0);
                this._box(g, w * 1.15, 0.45, w * 1.15, this.matGoldTrim, 0, end * (h / 2 + 0.55), 0);
            }
            g.position.set(-24 + i * 5.6, (i % 2 === 0 ? -4 : 6), -12 - (i % 4) * 5.5);
            g.rotation.z = (i % 2 === 0 ? 1 : -1) * (0.06 + (i % 3) * 0.05);
            this.root.add(g);
            this.bgMonoliths.push({
                group: g,
                parallax: 0.25 + (i % 3) * 0.09,
                sinkSpeed: 0.24 + (i % 4) * 0.1,
                tiltSpeed: (i % 2 === 0 ? 1 : -1) * 0.05
            });
        }
    }

    _initFallingRubbleAndMotes() {
        for (let i = 0; i < 24; i++) {
            const s = 0.35 + (i % 4) * 0.22;
            const m = new THREE.Mesh(
                this._geo('shard', () => new THREE.DodecahedronGeometry(0.6, 0)),
                i % 2 === 0 ? this.matCrimsonMonolith : this.matMagentaMonolith
            );
            m.scale.set(s * 1.4, s, s * 1.2);
            m.position.set(-20 + Math.random() * 64, -10 + Math.random() * 24, -4 - Math.random() * 14);
            m.visible = false; // Hidden during intact Act 1
            this.root.add(m);
            this.fallingRubble.push({
                mesh: m,
                vy: 1.5 + Math.random() * 2.0,
                rx: (Math.random() - 0.5) * 1.8,
                rz: (Math.random() - 0.5) * 1.8
            });
        }

        const count = 380;
        const arr = new Float32Array(count * 3);
        for (let i = 0; i < count; i++) {
            arr[i * 3] = (Math.random() - 0.5) * 70;
            arr[i * 3 + 1] = Math.random() * 22 - 10;
            arr[i * 3 + 2] = (Math.random() - 0.5) * 32;
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
        this.dustPoints = new THREE.Points(geo, new THREE.PointsMaterial({
            map: this._dustTex, size: 0.34, transparent: true, opacity: 0.72,
            blending: THREE.AdditiveBlending, depthWrite: false
        }));
        this.dustPoints.frustumCulled = false;
        this.root.add(this.dustPoints);
    }

    // =========================================================================
    // MULTI-PIECE FRACTURED MONOLITH BUILDER (REAL CRACKS + 4 DESTRUCTION STYLES)
    // =========================================================================
    _newObstacle(xPos, act, kind) {
        const group = new THREE.Group();
        group.position.set(xPos, 0, 0);
        this.root.add(group);
        // 4 distinct destruction styles for Acts 2–4 (Act 1 has NONE)
        const styles = ['SPLIT_SHEAR', 'DEMOLITION_CRUMBLE', 'SNAP_SLIDE', 'SHATTER_BLAST'];
        const destructStyle = act === 1 ? 'NONE' : styles[Math.floor(this._nextRand() * styles.length)];
        const parts = {};

        // Heavy falling striker block that drops & hits the monolith to cause destruction (visual only)
        if (act >= 2) {
            const [m1, , mTrim] = this._monolithMatsForAct(act);
            const striker = new THREE.Group();
            this._rock(striker, 2.5, 2.8, 2.5, m1);
            this._box(striker, 2.6, 0.22, 2.6, mTrim, 0, -1.35, 0);
            striker.visible = false;
            group.add(striker);
            parts.striker = striker;
        }

        return {
            group, act, kind, destructStyle,
            colliders: [], parts,
            phaseOffset: this._nextRand() * Math.PI * 2,
            _shattered: false
        };
    }

    _gapSize(act) {
        return act === 1 ? 4.45 : (act === 2 ? 4.65 : (act === 3 ? 4.25 : 4.15));
    }

    _nextGapY(maxStep) {
        this._heightSwingDir = (this._heightSwingDir || 1) * -1;
        const extreme = this._heightSwingDir * (1.5 + this._nextRand() * 1.75);
        const y = Math.max(this.lastGapY - maxStep, Math.min(this.lastGapY + maxStep, extreme));
        this.lastGapY = Math.max(-3.2, Math.min(3.2, y));
        return this.lastGapY;
    }

    _monolithMatsForAct(act) {
        if (act === 1) return [this.matTealMonolith, this.matCrimsonMonolith, this.matGoldTrim];
        if (act === 2) return [this.matVoidSlate, this.matMagentaMonolith, this.matCyanRim];
        if (act === 3) return [this.matObsidian, this.matCrimsonMonolith, this.matEmberGlow];
        return [this.matMagentaMonolith, this.matObsidian, this.matEmberGlow];
    }

    /**
     * Builds a monolith half out of 5 REAL interlocking stone pieces + glowing crack seams.
     * In Act 1 they stay solid & fused; in Acts 2–4 the cracks glow and the pieces physically break apart!
     */
    _monolithHalf(obs, dir, gap, matBody, matTrim) {
        const half = new THREE.Group();
        const barH = 14.0;
        const edge = gap * 0.5;
        const pieces = [];
        const cracks = [];

        // Piece 1 & 2: Split left/right lower head blocks right next to the gap
        const headH = 3.2;
        const headY = dir * (edge + headH * 0.5 + 0.25);
        const leftHead = this._rock(half, 1.44, headH, 2.9, matBody, -0.74, headY, 0);
        const rightHead = this._rock(half, 1.44, headH, 2.9, matBody, 0.74, headY, 0);
        pieces.push(
            { mesh: leftHead,  bx: -0.74, by: headY, bz: 0, sx: -1, sy: dir, sz: 0.4 },
            { mesh: rightHead, bx:  0.74, by: headY, bz: 0, sx:  1, sy: dir, sz: -0.4 }
        );

        // Piece 3 & 4: Mid fractured slabs
        const midH = 3.8;
        const midY = dir * (edge + headH + midH * 0.5 + 0.28);
        const midFront = this._rock(half, 2.9, midH, 1.44, matBody, 0, midY, 0.74);
        const midBack = this._rock(half, 2.9, midH, 1.44, matBody, 0, midY, -0.74);
        pieces.push(
            { mesh: midFront, bx: 0, by: midY, bz:  0.74, sx: -0.6, sy: dir * 0.5, sz:  1.1 },
            { mesh: midBack,  bx: 0, by: midY, bz: -0.74, sx:  0.6, sy: dir * 0.5, sz: -1.1 }
        );

        // Piece 5: Upper/outer massive shaft
        const tailH = 7.0;
        const tailY = dir * (edge + headH + midH + tailH * 0.5 + 0.3);
        const tail = this._rock(half, 2.9, tailH, 2.9, matBody, 0, tailY, 0);
        pieces.push({ mesh: tail, bx: 0, by: tailY, bz: 0, sx: 0.3, sy: -dir, sz: 0.2 });

        // Split edge trim into left/right pieces so they fall apart with the monolith (never stays floating!)
        const trimY = dir * (edge + 0.13);
        const trimL = this._box(half, 1.5, 0.26, 3.05, matTrim, -0.76, trimY, 0);
        const trimR = this._box(half, 1.5, 0.26, 3.05, matTrim,  0.76, trimY, 0);
        pieces.push(
            { mesh: trimL, bx: -0.76, by: trimY, bz: 0, sx: -1.1, sy: dir, sz: 0.5 },
            { mesh: trimR, bx:  0.76, by: trimY, bz: 0, sx:  1.1, sy: dir, sz: -0.5 }
        );

        // Fracture crack seams (visible as part of the monolith from spawn until it shatters)
        if (obs.act >= 2) {
            const cVert = this._box(half, 0.12, headH + 0.2, 3.02, matTrim, 0, headY, 0);
            const cHoriz = this._box(half, 3.02, 0.14, 3.02, matTrim, 0, dir * (edge + headH + 0.26), 0);
            const cDiag = this._box(half, 3.02, 0.12, 3.02, matTrim, 0, dir * (edge + headH + midH + 0.29), 0);
            cDiag.rotation.z = 0.18 * dir;
            cracks.push(cVert, cHoriz, cDiag);
        }

        half.userData.pieces = pieces;
        half.userData.cracks = cracks;
        obs.group.add(half);
        obs.colliders.push(this._collider(half, 0, dir * (edge + barH * 0.5), 0, 1.4, barH * 0.5, 1.4));
        return half;
    }

    /** 1. COLLAPSING GATE */
    _createCollapsingGate(xPos, act) {
        const obs = this._newObstacle(xPos, act, 'COLLAPSING_GATE');
        const gap = this._gapSize(act);
        const gapY = this._nextGapY(2.2);
        const [m1, m2, mTrim] = this._monolithMatsForAct(act);
        obs.gapY = obs.baseY = gapY;
        obs.tiltDir = this._nextRand() < 0.5 ? -1 : 1;
        obs.parts.top = this._monolithHalf(obs, 1, gap, m1, mTrim);
        obs.parts.bot = this._monolithHalf(obs, -1, gap, m2, mTrim);
        return obs;
    }

    /** 2. SURPRISE SPLIT WALL — looks like a solid closed wall, then cracks glow & it rips open! */
    _createSurpriseWall(xPos, act) {
        const obs = this._newObstacle(xPos, act, 'SURPRISE_WALL');
        const gap = this._gapSize(act) + 0.25;
        const gapY = this._nextGapY(2.0);
        const [m1, m2, mTrim] = this._monolithMatsForAct(act);
        obs.gapY = obs.baseY = gapY;
        obs.parts.top = this._monolithHalf(obs, 1, gap, m2, mTrim);
        obs.parts.bot = this._monolithHalf(obs, -1, gap, m1, mTrim);
        return obs;
    }

    /** 3. LATE-SLAM FAKE-OUT GATE */
    _createFakeOutSlam(xPos, act) {
        const obs = this._newObstacle(xPos, act, 'FAKEOUT_SLAM');
        const gap = this._gapSize(act);
        const gapY = this._nextGapY(2.4);
        const [m1, m2, mTrim] = this._monolithMatsForAct(act);
        obs.gapY = obs.baseY = gapY;
        obs.parts.top = this._monolithHalf(obs, 1, gap, m2, mTrim);
        obs.parts.bot = this._monolithHalf(obs, -1, gap, m1, mTrim);
        return obs;
    }

    /** 4. DOMINO STAIR */
    _createDominoStair(xPos, act) {
        const obs = this._newObstacle(xPos, act, 'DOMINO_STAIR');
        const gap = this._gapSize(act);
        if (this.lastGapY > 2.2) this._stairDir = -1;
        else if (this.lastGapY < -2.2) this._stairDir = 1;
        else if (!this._stairDir) this._stairDir = 1;

        this.lastGapY = Math.max(-3.1, Math.min(3.1, this.lastGapY + this._stairDir * 1.85));
        const [m1, m2, mTrim] = this._monolithMatsForAct(act);
        obs.gapY = obs.baseY = this.lastGapY;
        obs.parts.top = this._monolithHalf(obs, 1, gap, m1, mTrim);
        obs.parts.bot = this._monolithHalf(obs, -1, gap, m2, mTrim);
        return obs;
    }

    /** 5. CRUSHING PISTONS */
    _createCrushingPistons(xPos, act) {
        const obs = this._newObstacle(xPos, act, 'CRUSHING_PISTONS');
        const gap = this._gapSize(act);
        const gapY = this._nextGapY(2.0);
        const [m1, m2, mTrim] = this._monolithMatsForAct(act);
        obs.gapY = obs.baseY = gapY;
        obs.parts.top = this._monolithHalf(obs, 1, gap, m2, mTrim);
        obs.parts.bot = this._monolithHalf(obs, -1, gap, m1, mTrim);
        return obs;
    }

    /** 6. SPINNING VOID BLADE */
    _createSpinningBlade(xPos, act) {
        const centerY = (this._nextRand() - 0.5) * 1.5;
        const goUp = this.lastGapY >= centerY;
        const safeY = goUp ? Math.min(3.2, centerY + 2.85) : Math.max(-3.2, centerY - 2.85);
        if (Math.abs(safeY - this.lastGapY) > 2.6) return this._createCrushingPistons(xPos, act);

        const obs = this._newObstacle(xPos, act, 'SPIN_BLADE');
        const [m1, , mTrim] = this._monolithMatsForAct(act);
        const hub = new THREE.Group();
        hub.position.y = centerY;
        this._box(hub, 0.55, 3.6, 0.55, m1);
        this._box(hub, 3.6, 0.55, 0.55, m1);
        this._box(hub, 0.9, 0.9, 0.9, mTrim);
        obs.group.add(hub);

        obs.parts.hub = hub;
        obs.colliders.push(this._collider(hub, 0, 0, 0, 1.15, 1.15, 0.6));
        obs.gapY = this.lastGapY = safeY;
        obs.baseY = centerY;
        return obs;
    }

    _spawnObstacleForAct(xPos, act) {
        if (this._bag.length === 0 || this._bagAct !== act) {
            this._bagAct = act;
            const bags = {
                // Act 1: Intact classic monoliths & stairs
                1: ['COLLAPSING_GATE', 'DOMINO_STAIR', 'FAKEOUT_SLAM', 'COLLAPSING_GATE', 'DOMINO_STAIR'],
                // Act 2–4: Full surprises, split-walls, pistons & blades
                2: ['SURPRISE_WALL', 'COLLAPSING_GATE', 'CRUSHING_PISTONS', 'SPIN_BLADE', 'FAKEOUT_SLAM'],
                3: ['SURPRISE_WALL', 'DOMINO_STAIR', 'DOMINO_STAIR', 'FAKEOUT_SLAM', 'CRUSHING_PISTONS', 'SPIN_BLADE'],
                4: ['SURPRISE_WALL', 'FAKEOUT_SLAM', 'CRUSHING_PISTONS', 'SPIN_BLADE', 'DOMINO_STAIR', 'COLLAPSING_GATE']
            };
            this._bag = bags[act].slice();
            for (let i = this._bag.length - 1; i > 0; i--) {
                const j = Math.floor(this._nextRand() * (i + 1));
                [this._bag[i], this._bag[j]] = [this._bag[j], this._bag[i]];
            }
        }
        const pick = this._bag.pop();
        let obs;
        if (pick === 'SURPRISE_WALL') obs = this._createSurpriseWall(xPos, act);
        else if (pick === 'FAKEOUT_SLAM') obs = this._createFakeOutSlam(xPos, act);
        else if (pick === 'DOMINO_STAIR') obs = this._createDominoStair(xPos, act);
        else if (pick === 'CRUSHING_PISTONS') obs = this._createCrushingPistons(xPos, act);
        else if (pick === 'SPIN_BLADE') obs = this._createSpinningBlade(xPos, act);
        else obs = this._createCollapsingGate(xPos, act);

        this._updateObstacleAnim(obs);
        return obs;
    }

    /** Animates the 5 interlocking pieces + glowing cracks according to the obstacle's unique destruction style */
    _applyRealFracture(half, style, crackGlow, breakT) {
        if (!half || !half.userData || !half.userData.pieces) return;
        const pieces = half.userData.pieces;
        const cracks = half.userData.cracks;

        // Keep crack seams part of the monolith until the pieces actually separate
        for (const c of cracks) {
            c.visible = breakT < 0.08;
        }

        if (breakT <= 0.001) {
            for (const pc of pieces) {
                pc.mesh.position.set(pc.bx, pc.by, pc.bz);
                pc.mesh.rotation.set(0, 0, 0);
            }
            return;
        }

        // Unclamped slow space-gravity drift & tumble so pieces NEVER freeze in mid-air
        const t = breakT;
        const slowG = t * t * 0.45 + t * 0.65;
        for (let i = 0; i < pieces.length; i++) {
            const pc = pieces[i];
            if (style === 'SPLIT_SHEAR') {
                pc.mesh.position.set(
                    pc.bx + pc.sx * t * 3.2,
                    pc.by - slowG * 3.8,
                    pc.bz + pc.sz * t * 2.2
                );
                pc.mesh.rotation.set(pc.sz * t * 0.9, t * 0.4, -pc.sx * t * 1.1);
            } else if (style === 'DEMOLITION_CRUMBLE') {
                const lag = Math.max(0, t - i * 0.08);
                const lagG = lag * lag * 0.55 + lag * 0.6;
                pc.mesh.position.set(
                    pc.bx + pc.sx * lag * 1.3,
                    pc.by - lagG * 4.8,
                    pc.bz + pc.sz * lag * 1.4
                );
                pc.mesh.rotation.set(lag * 1.2 * (i % 2 === 0 ? 1 : -1), lag * 0.65, pc.sx * lag * 0.85);
            } else if (style === 'SNAP_SLIDE') {
                const slide = i < 3 ? t : t * 0.5;
                const slideG = slide * slide * 0.45 + slide * 0.65;
                pc.mesh.position.set(
                    pc.bx - slide * 3.6,
                    pc.by - slideG * 4.2,
                    pc.bz + (i % 2 === 0 ? 1 : -1) * slide * 1.9
                );
                pc.mesh.rotation.set(slide * 0.35, slide * 0.55, slide * 1.15);
            } else {
                pc.mesh.position.set(
                    pc.bx + pc.sx * t * 4.4,
                    pc.by + pc.sy * t * 1.4 - slowG * 4.6,
                    pc.bz + pc.sz * t * 3.6
                );
                pc.mesh.rotation.set(pc.sz * t * 1.6, pc.sx * t * 1.3, pc.sy * t * 1.5);
            }
        }
    }

    /** Purely distance-driven animations (Act 1 = intact, Acts 2–4 = real varied fracturing) */
    _updateObstacleAnim(obs) {
        const dist = obs.group.position.x;
        const intro = this._clamp01((40 - dist) / 13);
        const e = this._easeOutCubic(intro);
        const p = obs.parts;
        obs.group.visible = dist < 50;

        const canDestruct = obs.act >= 2;
        const impactDist = -0.8; // Exact moment the falling striker block hits the monolith
        const crackGlow = canDestruct ? this._clamp01((4.5 - dist) / 5.3) : 0;
        // Unclamped continuous progress so pieces keep drifting down in space gravity until off-screen
        const breakT = canDestruct ? Math.max(0, (impactDist - dist) / 9.5) : 0;

        if (canDestruct && !obs._shattered && dist < impactDist) {
            obs._shattered = true;
            this._impact(obs);
        }

        // Animate the falling striker block dropping from above, hitting the monolith, and tumbling down
        if (p.striker) {
            if (dist < 5.5 && dist > -22) {
                p.striker.visible = true;
                const hitY = obs.baseY + 2.6;
                if (dist > impactDist) {
                    // Accelerating drop from above toward the monolith
                    const dropT = this._clamp01((5.5 - dist) / (5.5 - impactDist));
                    p.striker.position.set(0.3 * (1 - dropT), hitY + 15.5 * (1 - dropT * dropT), 0);
                    p.striker.rotation.set(0.15 * dropT, 0, -0.25 * dropT);
                } else {
                    // Post-impact: slow space-gravity recoil & continuous drift downward
                    const slowS = breakT * breakT * 0.5 + breakT * 0.7;
                    p.striker.position.set(
                        -breakT * 2.4,
                        hitY + breakT * 0.9 - slowS * 4.8,
                        breakT * 1.8
                    );
                    p.striker.rotation.set(breakT * 1.3, breakT * 0.9, -0.25 - breakT * 1.6);
                }
            } else {
                p.striker.visible = false;
            }
        }

        if (obs.kind === 'SURPRISE_WALL') {
            // Looks like a solid closed wall until dist < 17, then cracks flare & it rips open!
            const ripOpen = this._easeOutCubic(this._clamp01((17 - dist) / 8.5));
            const closedOffset = (1 - ripOpen) * 2.35;
            p.top.position.y = obs.baseY - closedOffset;
            p.bot.position.y = obs.baseY + closedOffset;
            this._applyRealFracture(p.top, obs.destructStyle, Math.max(crackGlow, 1 - ripOpen), breakT);
            this._applyRealFracture(p.bot, obs.destructStyle, Math.max(crackGlow, 1 - ripOpen), breakT);
        } else if (obs.kind === 'COLLAPSING_GATE' || obs.kind === 'DOMINO_STAIR') {
            p.top.position.y = obs.baseY + 7.5 * (1 - e);
            p.bot.position.y = obs.baseY - 7.5 * (1 - e);
            this._applyRealFracture(p.top, obs.destructStyle, crackGlow, breakT);
            this._applyRealFracture(p.bot, obs.destructStyle, crackGlow, breakT);
        } else if (obs.kind === 'FAKEOUT_SLAM') {
            const snap = this._easeOutCubic(this._clamp01((21 - dist) / 10));
            p.top.position.y = obs.baseY + 11.5 * (1 - snap);
            p.bot.position.y = obs.baseY - 11.5 * (1 - snap);
            this._applyRealFracture(p.top, obs.destructStyle, crackGlow, breakT);
            this._applyRealFracture(p.bot, obs.destructStyle, crackGlow, breakT);
        } else if (obs.kind === 'CRUSHING_PISTONS') {
            const bite = dist > 6.5 && dist < 24 ? Math.abs(Math.sin((dist - 6.5) * Math.PI / 8.5)) * 1.9 : 0;
            p.top.position.y = obs.baseY - bite + 8.5 * (1 - e);
            p.bot.position.y = obs.baseY + bite - 8.5 * (1 - e);
            this._applyRealFracture(p.top, obs.destructStyle, crackGlow, breakT);
            this._applyRealFracture(p.bot, obs.destructStyle, crackGlow, breakT);
        } else if (obs.kind === 'SPIN_BLADE') {
            p.hub.scale.setScalar(Math.max(0.01, e * (1 - breakT * 0.4)));
            p.hub.position.y = obs.baseY + Math.sin(dist * 0.42) * 0.45 - breakT * breakT * 10.0;
            p.hub.rotation.z = dist * 0.58 + obs.phaseOffset;
        }
    }

    // =========================================================================
    // CINEMATICS: village, toppling towers, debris, blast, sunrise, doves
    // =========================================================================
    _initCinematics() {
        const basic = (color, extra = {}) => new THREE.MeshBasicMaterial(Object.assign({ color }, extra));
        const mesh = (parent, geo, mat, x = 0, y = 0, z = 0) => {
            const m = new THREE.Mesh(geo, mat);
            m.position.set(x, y, z);
            parent.add(m);
            return m;
        };
        const ball = this._geo('ball', () => new THREE.IcosahedronGeometry(1, 1));
        const ink = basic(0x07050a, { side: THREE.DoubleSide });

        const ruin = (w, h) => {
            const s = new THREE.Shape();
            s.moveTo(-w / 2, 0);
            for (const [x, y] of [[-0.5, 0.8], [-0.38, 1], [-0.27, 0.72], [-0.12, 0.84], [0.02, 0.55], [0.2, 0.68], [0.34, 0.45], [0.5, 0.52], [0.5, 0]]) s.lineTo(x * w, y * h);
            for (const x of [-0.27, 0.14]) {
                const hole = new THREE.Path();
                hole.moveTo((x - 0.09) * w, h * 0.14);
                hole.lineTo((x - 0.09) * w, h * 0.34);
                hole.quadraticCurveTo((x - 0.08) * w, h * 0.45, x * w, h * 0.5);
                hole.quadraticCurveTo((x + 0.08) * w, h * 0.45, (x + 0.09) * w, h * 0.34);
                hole.lineTo((x + 0.09) * w, h * 0.14);
                s.holes.push(hole);
            }
            return new THREE.ShapeGeometry(s);
        };

        const limb = new THREE.CylinderGeometry(0.45, 1, 1, 5);
        limb.translate(0, 0.5, 0);
        const branch = (parent, len, thick, angle, y, depth) => {
            const joint = new THREE.Group();
            joint.position.y = y;
            joint.rotation.z = angle;
            parent.add(joint);
            mesh(joint, limb, ink).scale.set(thick, len, thick);
            if (depth > 0) {
                branch(joint, len * 0.68, thick * 0.45, 0.65, len * 0.95, depth - 1);
                branch(joint, len * 0.6, thick * 0.45, -0.8, len * 0.75, depth - 1);
            }
        };

        this.village = [];
        for (let i = 0; i < 8; i++) {
            const g = new THREE.Group(), body = new THREE.Group();
            if (i % 2) branch(body, 3, 0.28, (i % 3 - 1) * 0.12, 0, 3);
            else mesh(body, ruin(3.6 + (i % 3) * 0.5, 5 + (i % 4)), ink);
            body.rotation.y = -0.5;
            g.add(body);
            g.position.set(-24 + i * 9, -10, -11);
            this.root.add(g);
            this.village.push({ g, body, x0: g.position.x });
        }
        this._ground = this._box(this.root, 140, 1, 22, ink, 10, -10.5, -15);

        const skyline = this._paint(1024, 256, (g) => {
            g.fillStyle = 'rgba(14,8,16,0.85)';
            for (let x = 0; x < 1024; x += 64) {
                const h = 50 + Math.random() * 110, w = 26 + Math.random() * 26;
                g.beginPath();
                g.moveTo(x, 256);
                g.lineTo(x, 256 - h);
                g.lineTo(x + w * 0.3, 256 - h - Math.random() * 34);
                g.lineTo(x + w * 0.5, 256 - h + 14);
                g.lineTo(x + w, 256 - h * 0.8);
                g.lineTo(x + w, 256);
                g.fill();
            }
            g.fillRect(0, 225, 1024, 31);
        });
        mesh(this.root, new THREE.PlaneGeometry(220, 22), new THREE.MeshBasicMaterial({ map: skyline, transparent: true }), 30, -7, -42);

        this.debris = [];
        for (let i = 0; i < 70; i++) {
            const m = this._box(this.root, 0.3, 0.3, 0.3, i % 3 ? this.matEmberGlow : this.matGoldTrim);
            m.visible = false;
            this.debris.push({ m, vx: 0, vy: 0, vz: 0, life: 0 });
        }
        this._debrisNext = 0;

        this.ringMat = basic(0xffd9a0, { transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
        this.ring = mesh(this.root, new THREE.RingGeometry(0.85, 1, 48), this.ringMat);
        this._ringT = 1;

        // Mushroom cloud
        this.cloudMat = basic(0xff7a1f, { fog: false, transparent: true });
        this.cloud = new THREE.Group();
        const puff = (x, y, s) => mesh(this.cloud, ball, this.cloudMat, x, y, 0).scale.setScalar(s);
        for (let i = 0; i < 6; i++) puff(0, i * 2.2, 2.2);
        for (let i = 0; i < 9; i++) puff(Math.cos(i * 0.7) * 6, 14 + Math.sin(i * 1.4) * 1.6, 3.6);
        puff(0, 16, 5.5);
        this.cloud.position.set(34, -12, -34);
        this.root.add(this.cloud);

        this.sun = mesh(this.root, new THREE.CircleGeometry(9, 48), basic(0xfff0b0, { fog: false }), 45, -22, -60);
        this.sun.rotation.y = -0.6;

        this.doves = [];
        const white = basic(0x0b080d, { side: THREE.DoubleSide, fog: false });
        const beak = basic(0x2a2024, { fog: false });
        const wing = new THREE.Shape();
        wing.moveTo(0.35, 0);
        wing.quadraticCurveTo(0.3, 1.0, -0.5, 1.7);
        for (const [x, y] of [[-0.45, 1.25], [-0.6, 0.9], [-0.45, 0.6], [-0.55, 0.3]]) wing.quadraticCurveTo(x - 0.15, y + 0.2, x, y);
        wing.lineTo(-0.3, 0);
        const wingGeo = new THREE.ShapeGeometry(wing);
        wingGeo.rotateX(Math.PI / 2);
        const tail = new THREE.Shape();
        tail.moveTo(0, 0);
        tail.lineTo(-0.7, 0.35);
        tail.quadraticCurveTo(-0.95, 0, -0.7, -0.35);
        const tailGeo = new THREE.ShapeGeometry(tail);
        for (let i = 0; i < 14; i++) {
            const g = new THREE.Group(), l = new THREE.Group(), r = new THREE.Group();
            mesh(g, ball, white).scale.set(0.55, 0.22, 0.2);
            mesh(g, ball, white, 0.55, 0.18, 0).scale.setScalar(0.17);
            const tip = mesh(g, new THREE.ConeGeometry(0.06, 0.2, 6), beak, 0.78, 0.16, 0);
            tip.rotation.z = -Math.PI / 2;
            mesh(g, tailGeo, white, -0.45, 0, 0);
            mesh(r, wingGeo, white);
            mesh(l, wingGeo, white).scale.z = -1;
            g.add(l, r);
            g.rotation.set(0.25, -0.2, 0.2);
            g.visible = false;
            this.root.add(g);
            this.doves.push({ g, l, r });
        }
    }

    _impact(obs) {
        const x = obs.group.position.x, y = obs.baseY;
        for (let i = 0; i < 22; i++) {
            const d = this.debris[this._debrisNext++ % this.debris.length];
            const a = i * 2.4;
            d.m.position.set(x, y + (i % 2 ? 2.6 : -2.6), 0);
            d.m.visible = true;
            d.vx = Math.cos(a) * (3 + i % 5);
            d.vy = Math.sin(a) * 6 + 2;
            d.vz = (i % 7) - 3;
            d.life = 1.2;
        }
        this.ring.position.set(x, y, -1.5);
        this._ringT = 0;
        this._camPunchZ = 0.9;
        this._camKickRoll = (x % 2 ? 1 : -1) * 0.045;
    }

    _updateCinematics(dt, t, totalT, mode) {
        const dawn = this._clamp01((t - 105) / 7);
        const blast = t - 100;

        for (const v of this.village) {
            const x = ((v.x0 + 24 - t * this.flightSpeed * 0.7) % 72 + 72) % 72 - 24;
            v.g.position.x = x;
            const fall = t < 32 ? 0 : this._easeInOutCubic(this._clamp01((16 - x) / 12));
            v.body.rotation.z = -fall * 0.16;
            v.body.position.y = -fall * 2.4;
        }

        for (const d of this.debris) {
            if (d.life <= 0) continue;
            d.life -= dt;
            d.vy -= 16 * dt;
            d.m.position.x += (d.vx - this.flightSpeed) * dt;
            d.m.position.y += d.vy * dt;
            d.m.position.z += d.vz * dt;
            d.m.rotation.x += 7 * dt;
            d.m.rotation.z += 5 * dt;
            d.m.scale.setScalar(Math.max(0.01, 0.35 * d.life));
            d.m.visible = d.life > 0;
        }

        this._ringT = Math.min(1, this._ringT + dt * 2.2);
        this.ring.position.x -= this.flightSpeed * dt;
        this.ring.scale.setScalar(1 + this._ringT * 7);
        this.ringMat.opacity = (1 - this._ringT) * 0.7;

        const grow = this._easeOutCubic(this._clamp01(blast / 5));
        this.cloud.visible = blast > 0 && dawn < 1;
        this.cloud.scale.set(0.3 + grow, Math.max(0.01, grow * 1.2), 0.3 + grow);
        this.cloudMat.opacity = 1 - dawn;

        const flash = blast > 0 ? Math.max(0, 1 - blast / 2) * Math.min(1, blast * 8) * 0.8 : 0;
        this.skyUniforms.flash.value = flash;
        if (flash > 0) this.ctx.scene.fog.color.lerp(this._tmpColor.set(0xffe2b0), flash * 0.6);
        this.ctx.scene.background.copy(this.ctx.scene.fog.color);

        this.sun.visible = dawn > 0;
        this.sun.position.y = -22 + this._easeOutCubic(this._clamp01((t - 105) / 14)) * 24;

        // Keep advancing time during OUTRO & VICTORY so the birds never freeze in place
        if (mode === 'OUTRO' || mode === 'VICTORY') {
            this._outroElapsed += dt;
        }
        const age = t - 106 + this._outroElapsed;
        this.doves.forEach((b, i) => {
            const a = age - i * 0.35;
            b.g.visible = a > 0;
            if (a > 0) {
                b.g.position.set(
                    -4 + (i % 5) * 4 + a * 1.35,
                    -9 + a * (0.95 + (i % 3) * 0.22) + Math.sin(totalT * 2.2 + i) * 0.35,
                    -5 - (i % 4) * 2
                );
            }
            const flap = Math.sin(totalT * 11 + i) * 0.7;
            b.l.rotation.x = 0.2 + flap;
            b.r.rotation.x = -0.2 - flap;
        });
    }

    // =========================================================================
    // PROCEDURAL COLLAPSE RUMBLE & ENGINE HOOKS
    // =========================================================================
    _initRumbleSfx() {
        if (this._sfxReady || !this.ctx.audio || !this.ctx.audio.ctx) return;
        const aCtx = this.ctx.audio.ctx;
        const len = aCtx.sampleRate * 4;
        const buf = aCtx.createBuffer(1, len, aCtx.sampleRate);
        const data = buf.getChannelData(0);
        let last = 0;
        for (let i = 0; i < len; i++) {
            const w = Math.random() * 2 - 1;
            last = (last + 0.025 * w) / 1.025;
            data[i] = Math.max(-1, Math.min(1, last * 3.2));
        }

        const src = aCtx.createBufferSource();
        src.buffer = buf;
        src.loop = true;

        const filter = aCtx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 115;

        this._rumbleGain = aCtx.createGain();
        this._rumbleGain.gain.value = 0;

        src.connect(filter);
        filter.connect(this._rumbleGain);
        this._rumbleGain.connect(aCtx.destination);
        src.start();

        this._sfxSources = [src];
        this._sfxReady = true;
    }

    _updateRumbleSfx(mode, curLevelTime) {
        if (!this.ctx.audio || !this.ctx.audio.enabled) {
            if (this._sfxReady) this._rumbleGain.gain.setTargetAtTime(0, this.ctx.audio.ctx.currentTime, 0.15);
            return;
        }
        if (mode === 'PLAYING' && !this._sfxReady) this._initRumbleSfx();
        if (!this._sfxReady) return;

        // Quiet during intact Act 1; deep rumble once destruction starts in Acts 2–4
        const inDestruction = this._getActForTime(curLevelTime) >= 2;
        const target = (mode === 'PLAYING' && inDestruction) ? (this._isInverted(curLevelTime) ? 0.20 : 0.13) : 0;
        this._rumbleGain.gain.setTargetAtTime(target, this.ctx.audio.ctx.currentTime, 0.3);
    }

    _isInverted(t) {
        return t >= this.invertStart && t <= this.invertEnd;
    }

    _quotes(t, mode) {
        if (!this.signs) {
            this.signs = Level6_EndOfTheLine.QUOTES.map(([start, one, two, main, sub, glow]) => {
                const tex = this._paint(1024, 220, (g) => {
                    g.textAlign = 'center';
                    g.textBaseline = 'middle';
                    g.shadowColor = glow;
                    g.shadowBlur = 22;

                    g.font = '700 44px "Cinzel", serif';
                    g.fillStyle = main;
                    g.fillText(one, 512, 78, 960);

                    g.shadowBlur = 14;
                    g.font = '600 32px "Marcellus", "Cinzel", serif';
                    g.fillStyle = sub;
                    g.fillText(two, 512, 146, 960);
                });
                const mat = new THREE.SpriteMaterial({
                    map: tex, transparent: true, opacity: 0, depthWrite: false, fog: false
                });
                const sprite = new THREE.Sprite(mat);
                sprite.scale.set(11.5, 2.45, 1);
                sprite.position.set(22, 0.9, -3.8);
                sprite.visible = false;
                this.root.add(sprite);
                return { start, sprite, mat, tex };
            });
        }
        const hideAll = mode === 'OUTRO' || mode === 'VICTORY';
        for (const q of this.signs) {
            const age = t - q.start;
            const x = 22 - age * 3.1;
            q.mat.opacity = this._easeOutCubic(this._clamp01(age / 1.5)) * 0.92;
            q.sprite.visible = !hideAll && age >= 0 && x > -28;
            q.sprite.position.x = x;
        }
    }

    destroy() {
        if (this.signs) {
            this.signs.forEach(q => { if (q.tex) q.tex.dispose(); });
            this.signs = null;
        }
        this.bgm.pause();
        this._sfxSources.forEach(s => { try { s.stop(); } catch (_) {} });
        this._sfxSources = [];
        this._sfxReady = false;
        this.ctx.scene.fog.near = 16;
        this.ctx.scene.fog.far = 66;
        this.ctx.scene.remove(this.root);
    }

    getOutroText() {
        return {
            eyebrow: 'CHAPTER VI  •  THE END OF THE LINE',
            title: '"EVERY COLLAPSE REVEALS A NEW SKY."',
            fontSize: 'clamp(22px, 3.6vw, 36px)'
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

    updateOutroUfo(ufoGroup, dt, outroTimer) {
        // Let the UFO fly ahead first for 2.2s, THEN bring in the cinematic letterbox bars
        const lbTop = document.getElementById('letterbox-top');
        const lbBot = document.getElementById('letterbox-bottom');
        if (lbTop && lbBot) {
            const showBars = outroTimer >= 2.2;
            lbTop.classList.toggle('active', showBars);
            lbBot.classList.toggle('active', showBars);
        }

        ufoGroup.position.x = outroTimer * 4.6;
        const targetY = 0.6 + Math.sin(outroTimer * 1.0) * 0.22;
        ufoGroup.position.y += (targetY - ufoGroup.position.y) * Math.min(1, dt * 2.5);
        ufoGroup.position.z += (0 - ufoGroup.position.z) * Math.min(1, dt * 3.5);
        ufoGroup.rotation.z += (0.03 - ufoGroup.rotation.z) * Math.min(1, dt * 3.5);
        ufoGroup.rotation.x += (0 - ufoGroup.rotation.x) * Math.min(1, dt * 3.5);
    }

    getOutroCameraPose(dt, outroTimer) {
        // Follow UFO at matching speed for 2.2s, then smoothly brake to a complete stop by 5.0s
        const v = 4.6;
        const holdDur = 2.2;
        const brakeDur = 2.8;
        let followX;
        if (outroTimer <= holdDur) {
            followX = v * outroTimer;
        } else {
            const u = this._clamp01((outroTimer - holdDur) / brakeDur);
            followX = v * holdDur + v * brakeDur * (u - 0.5 * u * u);
        }

        // Shift both pos.x and look.x equally so the camera NEVER turns—just follows, stops, and lets the UFO fly away
        const pos = this.curCamPos.clone();
        const look = this.curCamLook.clone();
        pos.x += followX;
        look.x += followX;
        return { pos, look, snap: false };
    }

    /**
     * 4 Act Camera Styles + ONE 180° Flip (42s–56s) + Banking Twists + Destruction Impact Jolts
     */
    getCameraPose(dt, curLevelTime) {
        const act = this._getActForTime(curLevelTime);
        const preset = this.camPresets[act];
        const targetPos = preset.pos.clone();
        const targetLook = preset.look.clone();
        let targetRoll = preset.roll;

        // Single 180° Upside-Down Inversion (42s–56s)
        const trans = 2.4;
        if (curLevelTime >= this.invertStart && curLevelTime <= this.invertEnd) {
            if (curLevelTime < this.invertStart + trans) {
                targetRoll = Math.PI * this._easeInOutCubic((curLevelTime - this.invertStart) / trans);
            } else if (curLevelTime > this.invertEnd - trans) {
                targetRoll = Math.PI * (1 - this._easeInOutCubic((curLevelTime - (this.invertEnd - trans)) / trans));
            } else {
                targetRoll = Math.PI;
            }
        }

        if (curLevelTime >= 99 && curLevelTime < 114) {
            targetPos.z += 4.5;
            targetPos.y += 1.2;
        }

        if (dt <= 0) {
            this.curCamPos.copy(targetPos);
            this.curCamLook.copy(targetLook);
            this.curCamRoll = targetRoll;
            return { pos: this.curCamPos.clone(), look: this.curCamLook, roll: this.curCamRoll };
        }

        const k = Math.min(1, dt * 2.8);
        this.curCamPos.lerp(targetPos, k);
        this.curCamLook.lerp(targetLook, k);
        this.curCamRoll += (targetRoll - this.curCamRoll) * Math.min(1, dt * 5.5);

        const decay = Math.exp(-dt * 7);
        this._camPunchZ *= decay;
        this._camKickRoll *= decay;
        const pos = this.curCamPos.clone();
        pos.z += this._camPunchZ;
        pos.y += Math.sin(curLevelTime * 55) * this._camPunchZ * 0.25;
        return { pos, look: this.curCamLook, roll: this.curCamRoll + this._camKickRoll };
    }

    reset(startTime, lastCpIndex) {
        this.clearGems();
        this._outroElapsed = 0;
        this._camPunchZ = 0;
        this._camKickRoll = 0;
        this._camKickY = 0;
        this._ringT = 1;
        for (const d of this.debris) { d.life = 0; d.m.visible = false; }

        this.bgm.pause();
        this.bgm.volume = this.bgmVolume;
        this._bgmSynced = false;
        this._seekMusic(startTime);

        const act = this._getActForTime(startTime);
        this.curCamPos.copy(this.camPresets[act].pos);
        this.curCamLook.copy(this.camPresets[act].look);
        this.curCamRoll = this._isInverted(startTime) ? Math.PI : this.camPresets[act].roll;

        for (let i = 0; i < 3; i++) this.spawnGemsState[i] = i <= lastCpIndex;
        this.resetObstacles(startTime);
    }

    resetObstacles(startTime = 0) {
        this.allObstaclesSpawned = false;

        const startAct = this._getActForTime(startTime);
        this.flightSpeed = this._speedForAct(startAct);

        for (const o of this.obstacles) this.root.remove(o.group);
        this.obstacles = [];

        this._theme = startTime >= 105 ? 5 : startAct;
        this._applyThemeColors(this._theme, 1);

        const travelDist = this._travelDistAtTime(startTime);
        for (const bp of this.levelBlueprint) {
            bp.spawned = false;
            const curX = bp.worldX - travelDist;
            if (curX < -24) {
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

    _spawnCheckpointGem(index) {
        let target = null;
        let best = Infinity;
        for (const o of this.obstacles) {
            const delta = Math.abs(o.group.position.x - 22);
            if (delta < best) { best = delta; target = o; }
        }

        const gemGroup = new THREE.Group();
        const core = new THREE.Mesh(
            new THREE.OctahedronGeometry(0.62, 0),
            new THREE.MeshStandardMaterial({ color: 0xffd24d, emissive: 0xb86d0a, emissiveIntensity: 0.9, metalness: 0.5, roughness: 0.2 })
        );
        core.scale.set(0.85, 1.25, 0.85);
        gemGroup.add(core);
        gemGroup.add(new THREE.Mesh(
            new THREE.TorusGeometry(0.88, 0.05, 8, 24),
            new THREE.MeshBasicMaterial({ color: 0x55f0ff })
        ));

        const xPos = target && best < 8 ? target.group.position.x : 22;
        const baseY = target ? target.gapY : 0;
        gemGroup.position.set(xPos, baseY, 0);
        this.root.add(gemGroup);
        this.gems.push({ mesh: gemGroup, baseY, index, collected: false });
    }

    _applyThemeColors(theme, k) {
        const th = Level6_EndOfTheLine.THEMES[theme];
        const c = this._tmpColor || (this._tmpColor = new THREE.Color());
        this.ctx.scene.fog.color.lerp(c.set(th.fog), k);
        this.ctx.scene.background.copy(this.ctx.scene.fog.color);
        this.ctx.scene.fog.near += (th.fogNear - this.ctx.scene.fog.near) * k;
        this.ctx.scene.fog.far += (th.fogFar - this.ctx.scene.fog.far) * k;
        this.skyUniforms.top.value.lerp(c.set(th.top), k);
        this.skyUniforms.horizon.value.lerp(c.set(th.horizon), k);

        this.hemiLight.color.lerp(c.set(th.hemi), k);
        this.keyLight.color.lerp(c.set(th.key), k);
        const targetBeamOp = (theme === 1 || theme === 5 ? 0.14 : (theme === 3 ? 0.14 : 0.0));
        this.beamMat.opacity += (targetBeamOp - this.beamMat.opacity) * k;
        this.beamMat.color.lerp(c.set(theme === 3 ? 0xff6a14 : 0xffb83b), k);
    }

    getPhaseName(t) {
        if (this._isInverted(t)) return 'GRAVITY INVERTED';
        if (t >= 105) return 'A NEW SKY';
        const act = this._getActForTime(t);
        if (act === 1) return 'GOLDEN CALM';
        if (act === 2) return 'VOID COLLAPSE';
        if (act === 3) return 'EMBER INFERNO';
        return 'THE END OF THE LINE';
    }

    hasPassedLastBuilding() {
        if (!this.allObstaclesSpawned) return false;
        return this.obstacles.every(o => o.group.position.x < -2.0);
    }

    update(dt, totalT, mode, curLevelTime, playerY, invuln) {
        this._syncMusic(dt, mode, curLevelTime);
        this._updateRumbleSfx(mode, curLevelTime);

        const curAct = this._getActForTime(curLevelTime);
        this._theme = curLevelTime >= 105 ? 5 : curAct;
        this.flightSpeed = this._speedForAct(curAct);
        const isDestructing = curAct >= 2;

        if (mode !== 'PAUSED') {
            for (const m of this.bgMonoliths) {
                m.group.position.x -= this.flightSpeed * m.parallax * dt;
                // Only sink & tilt background monoliths after Act 1
                if (isDestructing) {
                    m.group.position.y -= m.sinkSpeed * dt;
                    m.group.rotation.z += m.tiltSpeed * dt;
                }
                if (m.group.position.x < -34) {
                    m.group.position.x += 100;
                    m.group.position.y = (Math.random() > 0.5 ? 5 : -2);
                    m.group.rotation.z = (Math.random() - 0.5) * 0.18;
                }
            }

            // Falling rubble only appears once destruction starts (Acts 2–4)
            for (const r of this.fallingRubble) {
                r.mesh.visible = isDestructing;
                if (!isDestructing) continue;
                r.mesh.position.x -= this.flightSpeed * 0.55 * dt;
                r.mesh.position.y -= r.vy * dt;
                r.mesh.rotation.x += r.rx * dt;
                r.mesh.rotation.z += r.rz * dt;
                if (r.mesh.position.y < -14 || r.mesh.position.x < -26) {
                    r.mesh.position.set(22 + Math.random() * 26, 12 + Math.random() * 6, -4 - Math.random() * 14);
                }
            }

            const pos = this.dustPoints.geometry.attributes.position.array;
            for (let i = 0; i < pos.length; i += 3) {
                pos[i] -= (curAct >= 3 ? 5.2 : 2.6) * dt;
                pos[i + 1] += Math.sin(totalT * 1.3 + i) * 0.45 * dt;
                if (pos[i] < -35) pos[i] += 70;
            }
            this.dustPoints.geometry.attributes.position.needsUpdate = true;
        }

        if (mode === 'OUTRO' || mode === 'VICTORY') {
            for (let i = this.obstacles.length - 1; i >= 0; i--) {
                const o = this.obstacles[i];
                o.group.position.x -= this.flightSpeed * 1.15 * dt;
                if (o.group.position.x < -24) {
                    this.root.remove(o.group);
                    this.obstacles.splice(i, 1);
                }
            }
        }

        let hitObstacle = false;
        if (mode === 'PLAYING') {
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

            for (let i = this.obstacles.length - 1; i >= 0; i--) {
                const o = this.obstacles[i];
                o.group.position.x -= this.flightSpeed * dt;
                this._updateObstacleAnim(o);

                if (invuln <= 0 && window.ITF_SHARED.checkExactOBBCollision(o, playerY)) {
                    hitObstacle = true;
                    break;
                }
                if (o.group.position.x < -24) {
                    this.root.remove(o.group);
                    this.obstacles.splice(i, 1);
                }
            }

            for (let i = this.gems.length - 1; i >= 0; i--) {
                const g = this.gems[i];
                g.mesh.position.x -= this.flightSpeed * dt;
                g.mesh.position.y = g.baseY + Math.sin(totalT * 3.2 + g.index) * 0.2;
                g.mesh.rotation.y += dt * 2.6;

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

        this._applyThemeColors(this._theme, Math.min(1, dt * 1.4));
        if (mode !== 'PAUSED') {
            this._updateCinematics(dt, curLevelTime, totalT, mode);
            this._quotes(curLevelTime, mode);
        }
        return hitObstacle;
    }
}

window.LevelRegistry.register(Level6_EndOfTheLine);