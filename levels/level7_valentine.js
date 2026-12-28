/**
 * ============================================================================
 * INTO THE FANTASY  |  LEVEL 7: THE VALENTINE (levels/level7_valentine.js)
 * 120s. Slow-Paced, High-Contrast Artistic Romantic Journey:
 *   Act 1 (0:00–0:30)  LANTERN LAKE             Twilight water, rising sky lanterns, wrought-iron & gold arches
 *   Act 2 (0:30–1:02)  THE ROSE GALLERY         Dark marble colonnades & luminous floating cursive quotes
 *   Act 3 (1:02–1:32)  CONSTELLATION OF HEARTS  100% Hearts-Only obstacles in a poetic 2D Long Shot
 *   Act 4 (1:32–2:00)  MOONLIT BLOOM            Rising rose-gold moon, petals, lanterns & unhurried outro
 * 100% deterministic (Mulberry32 + distance-driven) & guaranteed passable.
 * ============================================================================
 */
class Level7_Valentine {
    static META = {
        id: 'level_7',
        number: 7,
        title: 'The Valentine',
        duration: 170.0,
        gemTimes: [40.0, 90.0, 140.0],
        flightSpeed: 4.1
    };

    static THEMES = {
        1: { top: 0x9396b4, horizon: 0xe3a0ac, fog: 0xd593a2, fogNear: 22, fogFar: 88, hemi: 0xffe4e8, key: 0xffd0c4 },
        2: { top: 0x8a7ea6, horizon: 0xe88c9c, fog: 0xd07e92, fogNear: 21, fogFar: 84, hemi: 0xffdce4, key: 0xffb8b0 },
        3: { top: 0x5a3a62, horizon: 0xd8607a, fog: 0xa84864, fogNear: 23, fogFar: 90, hemi: 0xffd0dc, key: 0xff98a8 },
        4: { top: 0x7c6c98, horizon: 0xf2b4a8, fog: 0xd9969c, fogNear: 22, fogFar: 92, hemi: 0xffeadc, key: 0xffd4b0 },
        5: { top: 0x4a3c68, horizon: 0xc86890, fog: 0x94557e, fogNear: 22, fogFar: 90, hemi: 0xf4d4ee, key: 0xffa8c8 },
        6: { top: 0xa890b0, horizon: 0xffd0b0, fog: 0xeab0a4, fogNear: 24, fogFar: 96, hemi: 0xfff4e8, key: 0xffe0b8 }
    };

    

    static QUOTES = [
        { time: 33.0, lines: ['You are not a chapter —', 'you are the story I never want to end.'] },
        { time: 47.0, lines: ['In a room full of art,', "I'd still stare at you."] },
        { time: 60.0, lines: ['Every quiet moment with you', 'feels like a masterpiece.'] },
        { time: 100.0, lines: ['Some letters are never sent,', 'every one of mine is yours.'] },
        { time: 122.0, lines: ['I flew alone for so long,', 'until you flew beside me.'] },

    ];

    constructor(ctx) {
        this.ctx = ctx; // { scene, audio, lightningLight, onGemCollected, onShake }
        this.root = new THREE.Group();
        this.ctx.scene.add(this.root);

        this.duration = Level7_Valentine.META.duration;
        this.gemTimes = Level7_Valentine.META.gemTimes;
        this.flightSpeed = Level7_Valentine.META.flightSpeed;
        this.obstacleSpacing = 8.2;
        this.bend = { y: 0, z: 0 };
        this._now = 0;

        this.outroTitleDelay = 15.0;
        this.outroTotalDuration = 15.0;

        this.obstacles = [];
        this.quotePanels = [];
        this.quoteSpawned = Level7_Valentine.QUOTES.map(() => false);
        this.skyLanterns = [];
        this.bgPillars = [];
        this.gems = [];
        this.spawnGemsState = [false, false, false];
        this.allObstaclesSpawned = false;

        this._bag = [];
        this._bagAct = null;
        this.lastGapY = 0.2;
        this._heightSwingDir = 1;
        this._rngState = 70707;
        this._theme = 1;
        this._crashAt = null;
        this._shake = 0;
        this._snaps = {};
        this._geos = {};

        const v = (x, y, z) => new THREE.Vector3(x, y, z);
        this.camPresets = {
            1: { pos: v(-8.4, 0.9, 13.0),  look: v(10.8, 0.3, 0.0), roll: 0.0 },
            2: { pos: v(-7.6, 0.8, 13.4),  look: v(10.4, 0.4, -1.0), roll: 0.0 },
            3: { pos: v(4.8,  0.3, 23.0),  look: v(4.8,  0.3, 0.0), roll: 0.0 }, // Poetic 2D Long Shot (Pure Hearts)
            4: { pos: v(-8.2, 1.0, 13.2),  look: v(11.0, 0.4, 0.0), roll: 0.0 }
        };
        this.curCamPos = this.camPresets[1].pos.clone();
        this.curCamLook = this.camPresets[1].look.clone();
        this.curCamRoll = 0;

        this.bgmVolume = 0.72;
        this.bgm = new Audio('music/The Valentine.mp3');
        this.bgm.preload = 'auto';
        this.bgm.loop = false;
        this.bgm.volume = this.bgmVolume;
        this._bgmSynced = false;

        this._petalTex = this._createPetalTexture();

        this._initMaterials();
        this._initLights();
        this._initSkyAndMoon();
        this._initReflectiveLake();
        this._initSkyLanternsAndPetals();
        this._skip = 0;
        this._buildDeterministicBlueprint();
        this.resetObstacles(0);
    }

    _travelDistAtTime(t) {
        const t1 = Math.max(0, Math.min(t, 30.0));
        const t2 = Math.max(0, Math.min(t, 62.0) - 30.0);
        const t3 = Math.max(0, Math.min(t, 92.0) - 62.0);
        const t4 = Math.max(0, Math.min(t, 120.0) - 92.0);
        const t5 = Math.max(0, Math.min(t, 150.0) - 120.0);
        const t6 = Math.max(0, t - 150.0);
        return t1 * 4.8 + t2 * 5.1 + t3 * 5.3 + t4 * 5.5 + t5 * 5.4 + t6 * 5.6;
    }

    _timeAtTravelDist(d) {
        const segs = [
            [30.0, 4.8], [32.0, 5.1], [30.0, 5.3], [28.0, 5.5], [30.0, 5.4], [20.0, 5.6]
        ];
        let accD = 0, accT = 0;
        for (const [dur, spd] of segs) {
            const segD = dur * spd;
            if (d <= accD + segD) return accT + (d - accD) / spd;
            accD += segD;
            accT += dur;
        }
        return accT + (d - accD) / 5.6;
    }

    _buildDeterministicBlueprint() {
        this._seedRng(70707);
        this.levelBlueprint = [];
        const bags = {
            1: ['LANTERN_GATE', 'LANTERN_GATE', 'ROSE_COLONNADE', 'LANTERN_GATE'],
            2: ['ROSE_COLONNADE', 'LANTERN_GATE', 'ROSE_COLONNADE', 'HEART_CLUSTER'],
            3: ['HEART_STACK', 'SPLIT_HEART', 'HEART_CLUSTER', 'HEART_STACK', 'SPLIT_HEART'],
            4: ['LANTERN_GATE', 'HEART_STACK', 'SPLIT_HEART', 'ROSE_COLONNADE'],
            5: ['SPLIT_HEART', 'ROSE_COLONNADE', 'HEART_CLUSTER', 'HEART_STACK'],
            6: ['LANTERN_GATE', 'SPLIT_HEART', 'HEART_STACK', 'ROSE_COLONNADE', 'HEART_CLUSTER']
        };

        let bag = [];
        let bagAct = null;
        let lastGapY = 0.2;
        let swingDir = 1;

        const nextGapY = (maxStep, climb) => {
            maxStep *= 1.15;
            swingDir *= -1;
            const extreme = swingDir * (1.2 + this._nextRand() * 1.55);
            const y = climb
                ? lastGapY + climb * 1.1
                : Math.max(lastGapY - maxStep, Math.min(lastGapY + maxStep, extreme));
            lastGapY = Math.max(-2.6, Math.min(2.6, y));
            return lastGapY;
        };

        const maxWorldX = this._travelDistAtTime(147.0);
        for (let i = 0; ; i++) {
            const worldX = 15.5 + i * this.obstacleSpacing;
            if (worldX >= maxWorldX) break;

            const estTime = this._timeAtTravelDist(worldX);
            const act = this._getActForTime(estTime);
            const climb = Math.sign(this._section(estTime).y);

            if (bag.length === 0 || bagAct !== act) {
                bagAct = act;
                bag = bags[act].slice();
                for (let j = bag.length - 1; j > 0; j--) {
                    const k = Math.floor(this._nextRand() * (j + 1));
                    [bag[j], bag[k]] = [bag[k], bag[j]];
                }
            }

            let kind = bag.pop();
            if (estTime >= 128 && estTime < 147) kind = 'HEART_WALL';

            const phaseOffset = this._nextRand() * Math.PI * 2;
            let baseY = 0;
            let gapY = 0;

            if (kind === 'HEART_CLUSTER') {
                const centerY = (this._nextRand() - 0.5) * 1.4;
                const goUp = lastGapY >= centerY;
                const safeY = goUp ? Math.min(3.0, centerY + 2.8) : Math.max(-2.8, centerY - 2.8);
                if (Math.abs(safeY - lastGapY) > 2.3) {
                    kind = 'HEART_STACK';
                    gapY = baseY = nextGapY(1.9, climb);
                } else {
                    baseY = centerY;
                    gapY = lastGapY = safeY;
                }
            } else if (kind === 'HEART_WALL') {
                gapY = baseY = nextGapY(1.4, climb);
            } else if (kind === 'ROSE_COLONNADE' || kind === 'HEART_STACK') {
                gapY = baseY = nextGapY(1.9, climb);
            } else if (kind === 'SPLIT_HEART') {
                gapY = baseY = nextGapY(1.7, climb);
            } else {
                gapY = baseY = nextGapY(1.8, climb);
            }

            this.levelBlueprint.push({
                worldX, act, kind, baseY, gapY, phaseOffset,
                spawned: false
            });
        }
    }

    _createObstacleFromBlueprint(bp, curX) {
        this.lastGapY = bp.gapY;
        const obs = this._newObstacle(curX, bp.act, bp.kind);
        obs.phaseOffset = bp.phaseOffset;
        obs.gapY = bp.gapY;
        obs.baseY = bp.baseY;

        const gap = this._gapSize(bp.act);
        const barH = 14.0;
        const edge = gap * 0.5;

        if (bp.kind === 'HEART_WALL') {
            const geo = this._flatHeart();
            const mat = this._wallMat || (this._wallMat = new THREE.MeshStandardMaterial({ color: 0xc4101c, emissive: 0x3a0206, roughness: 0.3 }));
            const d = new THREE.Object3D();
            d.scale.setScalar(0.72);
            for (const [key, dir] of [['top', 1], ['bot', -1]]) {
                const half = new THREE.Group();
                const hearts = new THREE.InstancedMesh(geo, mat, 3 * 8 * 3);
                let n = 0;
                for (let x = -1; x <= 1; x++) {
                    for (let y = 0; y < 8; y++) {
                        for (let z = 0; z < 3; z++) {
                            d.position.set(x * 0.95, dir * (edge + 0.4 + y * 1.4), -z * 2.2);
                            d.updateMatrix();
                            hearts.setMatrixAt(n++, d.matrix);
                        }
                    }
                }
                hearts.frustumCulled = false;
                half.add(hearts);
                obs.group.add(half);
                obs.colliders.push(this._collider(half, 0, dir * (edge + 5.25), 0, 1.25, 5.25, 0.95));
                obs.parts[key] = half;
            }
        } else if (bp.kind === 'ROSE_COLONNADE') {
            const cylGeo = this._geo('colCyl', () => new THREE.CylinderGeometry(0.95, 1.05, 1, 14));
            for (const [key, dir] of [['top', 1], ['bot', -1]]) {
                const half = new THREE.Group();
                const col = new THREE.Mesh(cylGeo, this.matVelvetWine);
                col.scale.set(1, barH, 1);
                col.position.y = dir * (edge + barH * 0.5 + 0.3);
                half.add(col);
                this._box(half, 2.5, 0.35, 2.5, this.matRoseGold, 0, dir * (edge + 0.18), 0);
                this._adorn(half, dir, edge);
                obs.group.add(half);
                obs.colliders.push(this._collider(half, 0, dir * (edge + barH * 0.5), 0, 1.1, barH * 0.5, 1.1));
                obs.parts[key] = half;
            }
        } else if (bp.kind === 'HEART_STACK' || bp.kind === 'SPLIT_HEART') {
            const g = bp.kind === 'SPLIT_HEART' ? gap + 0.25 : gap;
            obs.parts.top = this._buildHeartColumnHalf(obs, 1, g);
            obs.parts.bot = this._buildHeartColumnHalf(obs, -1, g);
        } else if (bp.kind === 'HEART_CLUSTER') {
            const cluster = new THREE.Group();
            cluster.position.y = bp.baseY;
            const hGeo = this._heartGeo();
            const mainH = new THREE.Mesh(hGeo, this.matHeartRuby);
            mainH.scale.setScalar(1.38);
            cluster.add(mainH);
            const ring = new THREE.Group();
            for (let i = 0; i < 6; i++) {
                const a = (i / 6) * Math.PI * 2;
                const mini = new THREE.Mesh(hGeo, i % 2 === 0 ? this.matRoseGold : this.matHeartPearl);
                mini.scale.setScalar(0.45);
                mini.position.set(Math.cos(a) * 1.45, Math.sin(a) * 1.45, 0);
                ring.add(mini);
            }
            cluster.add(ring);
            obs.group.add(cluster);
            obs.parts.cluster = cluster;
            obs.parts.ring = ring;
            obs.colliders.push(this._collider(cluster, 0, 0, 0, 1.3, 1.3, 0.75));
        } else {
            for (const [key, dir] of [['top', 1], ['bot', -1]]) {
                const half = new THREE.Group();
                this._box(half, 2.2, barH, 2.2, this.matDarkMarble, 0, dir * (edge + barH * 0.5 + 0.3), 0);
                this._box(half, 2.55, 0.24, 2.55, this.matRoseGold, 0, dir * (edge + 0.2), 0);
                this._box(half, 2.45, 0.16, 2.45, this.matRoseGold, 0, dir * (edge + 1.8), 0);
                const lantern = new THREE.Mesh(this._geo('octa', () => new THREE.OctahedronGeometry(0.48, 0)), this.matLanternGlow);
                lantern.position.set(0, dir * (edge + 0.85), 1.2);
                half.add(lantern);
                this._adorn(half, dir, edge);
                obs.group.add(half);
                obs.colliders.push(this._collider(half, 0, dir * (edge + barH * 0.5), 0, 1.15, barH * 0.5, 1.15));
                obs.parts[key] = half;
            }
        }

        return obs;
    }

    // =========================================================================
    // HELPERS & DETERMINISTIC PRNG
    // =========================================================================
    _geo(key, make) {
        return this._geos[key] || (this._geos[key] = make());
    }

    _heartGeo() {
        return this._geo('heart3d', () => {
            const s = new THREE.Shape();
            s.moveTo(0, -0.85);
            s.bezierCurveTo(0.95, -0.25, 1.15, 0.65, 0.52, 0.92);
            s.bezierCurveTo(0.18, 1.05, 0, 0.72, 0, 0.52);
            s.bezierCurveTo(0, 0.72, -0.18, 1.05, -0.52, 0.92);
            s.bezierCurveTo(-1.15, 0.65, -0.95, -0.25, 0, -0.85);
            const g = new THREE.ExtrudeGeometry(s, {
                depth: 0.34,
                bevelEnabled: true,
                bevelThickness: 0.13,
                bevelSize: 0.09,
                bevelSegments: 3,
                curveSegments: 16
            });
            g.center();
            return g;
        });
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
    _easeInOutCubic(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }

    _seedRng(seed) { this._rngState = (seed >>> 0) || 1; }

    _nextRand() {
        let t = (this._rngState += 0x6D2B79F5);
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }

    _getActForTime(t) {
        if (t < 30.0) return 1;      // Lantern Lake
        if (t < 62.0) return 2;      // The Rose Gallery (Floating Quotes)
        if (t < 92.0) return 3;      // Constellation of Hearts (100% Hearts Only)
        if (t < 120.0) return 4;     // Moonlit Bloom
        if (t < 150.0) return 5;     // Two Hearts
        return 6;                    // Forever
    }

    _speedForAct(act) {
        return [4.8, 5.1, 5.3, 5.5, 5.4, 5.6][act - 1];
    }

    _createPetalTexture() {
        const c = document.createElement('canvas');
        c.width = c.height = 64;
        const g = c.getContext('2d');
        const grad = g.createRadialGradient(32, 30, 3, 32, 32, 26);
        grad.addColorStop(0, 'rgba(255, 210, 222, 1)');
        grad.addColorStop(0.6, 'rgba(230, 72, 108, 0.85)');
        grad.addColorStop(1, 'rgba(180, 20, 50, 0)');
        g.fillStyle = grad;
        g.beginPath();
        g.ellipse(32, 32, 15, 24, 0.4, 0, Math.PI * 2);
        g.fill();
        return new THREE.CanvasTexture(c);
    }

    // =========================================================================
    // MATERIALS, LIGHTS, MOONLIT LAKE & FLOATING LANTERNS
    // =========================================================================
    _initMaterials() {
        const std = (color, emissive = 0x000000, extra = {}) => new THREE.MeshStandardMaterial(
            Object.assign({ color, emissive, roughness: 0.45, metalness: 0.25 }, extra));

        // Sleek dark-obsidian & rose-gold architecture (high contrast!)
        this.matDarkMarble = std(0x5a1830, 0x14040a, { roughness: 0.6, metalness: 0.15 });
        this.matVelvetWine = std(0xb3222c, 0x2a0406, { roughness: 0.55, metalness: 0.15 });
        this.matInk = new THREE.MeshBasicMaterial({ color: 0x431027, side: THREE.DoubleSide });
        this.matRoseGold = std(0xe8b282, 0x542c12, { roughness: 0.24, metalness: 0.78 });

        // Warm glowing lantern & jewel heart materials
        this.matLanternGlow = new THREE.MeshBasicMaterial({ color: 0xffd28a });
        this.matHeartRuby = std(0xd91848, 0x4a0518, { roughness: 0.18, metalness: 0.35 });
        this.matHeartRose = std(0xf56e96, 0x450d20, { roughness: 0.22, metalness: 0.25 });
        this.matHeartPearl = std(0xfff0f5, 0x3b1f2a, { roughness: 0.26, metalness: 0.18 });
        this.matHeartWire = new THREE.MeshBasicMaterial({ color: 0xffcfa3, wireframe: true });
    }

    _initLights() {
        this.hemiLight = new THREE.HemisphereLight(0xffc4b8, 0x160c1f, 0.85);
        this.root.add(this.hemiLight);

        this.keyLight = new THREE.DirectionalLight(0xffa885, 1.1);
        this.keyLight.position.set(-10, 20, 18);
        this.root.add(this.keyLight);

        this.rimLight = new THREE.DirectionalLight(0xff7aa8, 0.65);
        this.rimLight.position.set(16, -8, 12);
        this.root.add(this.rimLight);
    }

    _initSkyAndMoon() {
        this.skyUniforms = {
            top: { value: new THREE.Color(Level7_Valentine.THEMES[1].top) },
            horizon: { value: new THREE.Color(Level7_Valentine.THEMES[1].horizon) }
        };
        const sky = new THREE.Mesh(
            new THREE.SphereGeometry(115, 24, 16),
            new THREE.ShaderMaterial({
                uniforms: this.skyUniforms,
                side: THREE.BackSide,
                depthWrite: false,
                vertexShader: 'varying float h; void main(){ h = normalize(position).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
                fragmentShader: 'uniform vec3 top; uniform vec3 horizon; varying float h; void main(){ gl_FragColor = vec4(mix(horizon, top, smoothstep(-0.18, 0.62, h)), 1.0); }'
            })
        );
        this.root.add(sky);

        // Giant glowing rose-gold full moon (rises into view in Act 4)
        this.moon = new THREE.Mesh(
            new THREE.CircleGeometry(10.5, 48),
            new THREE.MeshBasicMaterial({ color: 0xffe4cc, fog: false })
        );
        this.moon.position.set(36, -16, -64);
        this.moon.rotation.y = -0.45;
        this.root.add(this.moon);
    }

    /** Dark glossy reflective lake below the flight path + distant silhouette arches */
    _initReflectiveLake() {
        const ground = new THREE.Mesh(new THREE.PlaneGeometry(200, 90), this.matInk);
        ground.rotation.x = -Math.PI * 0.5;
        ground.position.set(15, -7.8, -10);
        this.root.add(ground);

        const mesh = (parent, geo, x, y, z, mat = this.matInk) => {
            const m = new THREE.Mesh(geo, mat);
            m.position.set(x, y, z);
            parent.add(m);
            return m;
        };
        const limb = new THREE.CylinderGeometry(0.5, 1, 1, 6);
        limb.translate(0, 0.5, 0);
        const branch = (parent, len, thick, angle, y, depth) => {
            const j = new THREE.Group();
            j.position.y = y;
            j.rotation.z = angle;
            parent.add(j);
            mesh(j, limb, 0, 0, 0).scale.set(thick, len, thick);
            if (depth > 0) {
                branch(j, len * 0.7, thick * 0.5, 0.7, len * 0.95, depth - 1);
                branch(j, len * 0.65, thick * 0.5, -0.75, len * 0.8, depth - 1);
            } else {
                for (let k = 0; k < 3; k++) {
                    const h = mesh(j, this._heartGeo(), (k - 1) * 0.45, len * (0.7 + (k % 2) * 0.4), 0,
                        k % 2 ? this.matHeartRose : this.matHeartRuby);
                    h.scale.setScalar(0.3);
                }
            }
        };

        const c = document.createElement('canvas');
        c.width = c.height = 256;
        const g = c.getContext('2d');
        g.fillStyle = g.strokeStyle = '#431027';
        const dot = (x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
        dot(108, 122, 20);
        dot(144, 128, 18);
        g.beginPath(); g.moveTo(108, 138); g.quadraticCurveTo(60, 160, 76, 214); g.lineTo(126, 214); g.fill();
        g.beginPath(); g.moveTo(144, 142); g.quadraticCurveTo(196, 172, 184, 214); g.lineTo(126, 214); g.fill();
        g.fillRect(48, 210, 160, 10);
        g.fillRect(62, 216, 8, 40);
        g.fillRect(186, 216, 8, 40);
        const lovers = new THREE.MeshBasicMaterial({
            map: new THREE.CanvasTexture(c), transparent: true, alphaTest: 0.4, side: THREE.DoubleSide
        });
        const loverGeo = new THREE.PlaneGeometry(6, 6);
        const archGeo = new THREE.TorusGeometry(2.6, 0.16, 8, 24, Math.PI);

        // One row, one speed, fixed spacing: nothing ever overlaps
        for (let i = 0; i < 10; i++) {
            const item = new THREE.Group();
            if (i % 3 === 0) {
                branch(item, 3.2, 0.3, 0.05, 0, 3);
            } else if (i % 3 === 1) {
                mesh(item, loverGeo, 0, 3, 0, lovers);
            } else {
                mesh(item, archGeo, 0, 5, 0);
                this._box(item, 0.32, 5, 0.32, this.matInk, -2.6, 2.5, 0);
                this._box(item, 0.32, 5, 0.32, this.matInk, 2.6, 2.5, 0);
                mesh(item, this._heartGeo(), 0, 5.6, 0, this.matHeartRuby).scale.setScalar(0.8);
            }
            item.rotation.y = -0.45;
            item.position.set(-34 + i * 12.2, -7.8, -14);
            this.root.add(item);
            this.bgPillars.push({ group: item, parallax: 0.25 });
        }
    }

    /** Warm floating sky lanterns drifting gently upward + rose petals */
    _initSkyLanternsAndPetals() {
        for (let i = 0; i < 10; i++) {
            const g = new THREE.Group();
            const body = new THREE.Mesh(this._heartGeo(), i % 2 ? this.matHeartRose : this.matHeartRuby);
            body.scale.setScalar(0.6);
            g.add(body);
            this._box(g, 0.03, 1.4, 0.03, this.matInk, 0, -1.2, 0);
            g.position.set(-22 + i * 7.4, -5 + ((i * 7) % 10) * 1.6, -19);
            this.root.add(g);
            this.skyLanterns.push({ group: g, vy: 0.4, phase: i, speed: 0.3 });
        }

        const count = 200;
        const arr = new Float32Array(count * 3);
        for (let i = 0; i < count; i++) {
            arr[i * 3] = (Math.random() - 0.5) * 68;
            arr[i * 3 + 1] = Math.random() * 20 - 8;
            arr[i * 3 + 2] = (Math.random() - 0.5) * 26;
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
        this.petals = new THREE.Points(geo, new THREE.PointsMaterial({
            map: this._petalTex, size: 0.46, transparent: true, opacity: 0.8,
            depthWrite: false
        }));
        this.petals.frustumCulled = false;
        this.root.add(this.petals);
    }

    // =========================================================================
    // FLOATING LUMINOUS CURSIVE QUOTES (NO BRICK WALLS — PURE POETRY IN THE SKY)
    // =========================================================================
    _createFloatingQuoteTexture(lines) {
        const c = document.createElement('canvas');
        c.width = 1024;
        c.height = 384;
        const g = c.getContext('2d');
        const tex = new THREE.CanvasTexture(c);
        tex.anisotropy = 4;
        const total = lines.join('').length;
        const draw = (n) => {
            g.clearRect(0, 0, 1024, 384);
            g.font = '600 58px "Dancing Script", "Brush Script MT", "Segoe Script", cursive';
            g.textBaseline = 'middle';
            g.shadowColor = 'rgba(255, 230, 235, 0.95)';
            g.shadowBlur = 18;
            let left = n;
            lines.forEach((line, i) => {
                const part = line.slice(0, Math.max(0, left));
                const x = 512 - g.measureText(line).width / 2, y = 154 + i * 76;
                g.fillStyle = '#2e0612';
                g.fillText(part, x, y);
                if (left > 0 && left < line.length) {
                    g.fillStyle = '#ffd27a';
                    g.beginPath();
                    g.arc(x + g.measureText(part).width + 8, y, 8, 0, 7);
                    g.fill();
                }
                left -= line.length;
            });
            tex.needsUpdate = true;
        };
        draw(0);
        return { tex, draw, total };
    }

    _spawnFloatingQuote(lines) {
        const { tex, draw, total } = this._createFloatingQuoteTexture(lines);
        const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: 0, depthWrite: false, fog: false });
        const sprite = new THREE.Sprite(mat);
        sprite.position.set(24, 1.8, -6.5);
        sprite.scale.set(0.01, 0.01, 1);
        this.root.add(sprite);
        this.quotePanels.push({ mesh: sprite, tex, age: 0, y: 1.8, isSprite: true, w: 20, h: 7.5, draw, total, shown: 0 });
        this._burst();
    }

    _addPanel(tex, w, h, x, y, z, extra = {}) {
        const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0, depthWrite: false, fog: false });
        const panel = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
        panel.position.set(x, y, z);
        panel.scale.setScalar(0.01);
        this.root.add(panel);
        this.quotePanels.push(Object.assign({ mesh: panel, tex, age: 0, y }, extra));
    }

    /** Romantic silhouette medallions: proposal, first dance, shared umbrella */
    _spawnScene(kind) {
        const c = document.createElement('canvas');
        c.width = c.height = 512;
        const g = c.getContext('2d');
        const sky = g.createLinearGradient(0, 0, 0, 512);
        sky.addColorStop(0, '#8a5a86');
        sky.addColorStop(1, '#ffc2a8');
        g.fillStyle = sky;
        g.beginPath();
        g.arc(256, 256, 244, 0, 7);
        g.fill();
        g.save();
        g.clip();
        const dot = (x, y, r, color) => { g.fillStyle = color; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
        const ink = '#3a0b20';
        const line = (pts, w) => {
            g.strokeStyle = ink;
            g.lineWidth = w;
            g.lineCap = g.lineJoin = 'round';
            g.beginPath();
            pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
            g.stroke();
        };
        const dress = (x, y, spread) => {
            g.fillStyle = ink;
            g.beginPath();
            g.moveTo(x, y);
            g.lineTo(x + spread, 430);
            g.lineTo(x - spread, 430);
            g.fill();
        };
        dot(256, 250, 120, '#fff0d8');
        g.fillStyle = ink;
        g.fillRect(0, 425, 512, 90);
        dot(320, 210, 30, ink);
        line([[320, 240], [320, 320]], 34);
        dress(320, 250, 62);
        if (kind === 0) {
            dot(178, 270, 30, ink);
            line([[178, 298], [180, 360]], 38);
            line([[180, 360], [228, 372], [226, 425]], 24);
            line([[180, 360], [150, 420], [100, 424]], 24);
            line([[186, 312], [262, 290]], 16);
            dot(272, 282, 12, '#ff2f55');
        } else {
            dot(228, 186, 32, ink);
            line([[232, 220], [236, 330]], 42);
            line([[236, 330], [200, 428]], 24);
            line([[236, 330], [264, 428]], 24);
            line([[236, 250], [312, 280]], 18);
            if (kind === 2) {
                line([[272, 270], [272, 110]], 8);
                g.fillStyle = '#b3222c';
                g.beginPath();
                g.arc(272, 160, 120, Math.PI, 0);
                g.fill();
            } else {
                line([[240, 245], [300, 170], [340, 150]], 16);
            }
        }
        g.restore();
        g.strokeStyle = '#f0c08a';
        g.lineWidth = 12;
        g.beginPath();
        g.arc(256, 256, 244, 0, 7);
        g.stroke();
        this._addPanel(new THREE.CanvasTexture(c), 10, 10, 24, 1.5, -9);
        this._burst();
    }

    _burst() {
        if (!this.hearts) {
            this.hearts = [];
            for (let i = 0; i < 36; i++) {
                const m = new THREE.Mesh(this._heartGeo(), i % 2 ? this.matHeartRose : this.matHeartPearl);
                m.visible = false;
                this.root.add(m);
                this.hearts.push({ m, life: 0 });
            }
        }
        this.hearts.forEach((h, i) => {
            h.life = 2.6;
            h.vx = -1 - (i % 5);
            h.vy = 2 + (i % 7) * 0.5;
            h.m.position.set(-6 + (i * 17) % 30, -8 - (i % 4), -3 - (i % 6));
        });
    }

    _animateRomance(dt, totalT, t) {
        [16, 40, 74, 108].forEach((at, i) => {
            if (t >= at && t < at + dt + 0.05 && this._lastScene !== at) {
                this._lastScene = at;
                this._spawnScene(i % 3);
            }
        });
        const act = this._getActForTime(t);
        if (act !== this._lastAct) {
            if (this._lastAct) this._burst();
            this._lastAct = act;
        }
        for (const q of this.quotePanels) {
            q.age += dt;
            const u = this._clamp01(q.age / 1.1) - 1;
            const s = Math.max(0.01, 1 + 2.7 * u * u * u + 1.7 * u * u);
            if (q.isSprite) {
                q.mesh.scale.set(q.w * s, q.h * s, 1);
            } else {
                q.mesh.scale.setScalar(s);
            }
            q.mesh.material.opacity = this._clamp01(q.age) * this._clamp01((q.mesh.position.x + 24) / 10);
            q.mesh.position.y = q.y + Math.sin(totalT * 1.3 + q.y) * 0.3;
            if (!q.isSprite) q.mesh.rotation.z = Math.sin(totalT * 0.8) * 0.025;
            if (q.draw) {
                const n = Math.min(q.total, Math.floor(q.age * 24));
                if (n !== q.shown) { q.shown = n; q.draw(n); }
            }
        }
        for (const h of this.hearts || []) {
            h.life -= dt;
            h.m.visible = h.life > 0;
            if (!h.m.visible) continue;
            h.m.position.x += h.vx * dt;
            h.m.position.y += h.vy * 2 * dt;
            h.m.rotation.y += dt * 3;
            h.m.scale.setScalar(Math.max(0.01, 0.3 * Math.min(1, h.life)));
        }
    }

    // =========================================================================
    // SCULPTED ARTISTIC OBSTACLES
    // =========================================================================
    _newObstacle(xPos, act, kind) {
        const group = new THREE.Group();
        group.position.set(xPos, 0, 0);
        this.root.add(group);
        return { group, act, kind, colliders: [], parts: {}, phaseOffset: this._nextRand() * Math.PI * 2 };
    }

    _gapSize(act) {
        return [4.1, 3.95, 3.9, 3.8, 3.85, 3.8][act - 1];
    }

    _nextGapY(maxStep) {
        maxStep *= 1.15;
        this._heightSwingDir = (this._heightSwingDir || 1) * -1;
        const extreme = this._heightSwingDir * (1.2 + this._nextRand() * 1.55);
        const y = this._climb
            ? this.lastGapY + this._climb * 1.1
            : Math.max(this.lastGapY - maxStep, Math.min(this.lastGapY + maxStep, extreme));
        this.lastGapY = Math.max(-2.6, Math.min(2.6, y));
        return this.lastGapY;
    }

    _adorn(half, dir, edge) {
        const vine = this._geo('vine', () => {
            const pts = [];
            for (let i = 0; i <= 60; i++) {
                const a = i * 0.55;
                pts.push(new THREE.Vector3(Math.cos(a) * 1.16, i * 0.22, Math.sin(a) * 1.16));
            }
            return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 180, 0.07, 5);
        });
        const v = new THREE.Mesh(vine, this.matInk);
        v.scale.y = dir;
        v.position.y = dir * (edge + 0.4);
        half.add(v);
        const rose = this._geo('rose', () => new THREE.TorusKnotGeometry(0.3, 0.14, 64, 8, 2, 5));
        const r = new THREE.Mesh(rose, this.matHeartRuby);
        r.position.set(-0.5, dir * (edge + 0.75), 1.25);
        half.add(r);
    }

    /** 1. LANTERN TRELLIS GATE (Act 1 & 4) — Dark-marble pillar framed in rose-gold with hanging lantern */
    _createLanternGate(xPos, act) {
        const obs = this._newObstacle(xPos, act, 'LANTERN_GATE');
        const gap = this._gapSize(act);
        const gapY = this._nextGapY(1.8);
        const barH = 14.0;
        const edge = gap * 0.5;

        const makeHalf = (dir) => {
            const half = new THREE.Group();
            this._box(half, 2.2, barH, 2.2, this.matDarkMarble, 0, dir * (edge + barH * 0.5 + 0.3), 0);
            // Rose-gold architectural trim rings
            this._box(half, 2.55, 0.24, 2.55, this.matRoseGold, 0, dir * (edge + 0.2), 0);
            this._box(half, 2.45, 0.16, 2.45, this.matRoseGold, 0, dir * (edge + 1.8), 0);
            // Glowing lantern jewel embedded at the tip
            const lantern = new THREE.Mesh(this._geo('octa', () => new THREE.OctahedronGeometry(0.48, 0)), this.matLanternGlow);
            lantern.position.set(0, dir * (edge + 0.85), 1.2);
            half.add(lantern);
            this._adorn(half, dir, edge);

            obs.group.add(half);
            obs.colliders.push(this._collider(half, 0, dir * (edge + barH * 0.5), 0, 1.15, barH * 0.5, 1.15));
            return half;
        };

        obs.gapY = obs.baseY = gapY;
        obs.parts.top = makeHalf(1);
        obs.parts.bot = makeHalf(-1);
        return obs;
    }

    /** 2. ROSE-GOLD COLONNADE (Act 2 & 4) — Sculpted fluted wine-marble pillar with gold halo */
    _createRoseColonnade(xPos, act) {
        const obs = this._newObstacle(xPos, act, 'ROSE_COLONNADE');
        const gap = this._gapSize(act);
        const gapY = this._nextGapY(1.9);
        const barH = 14.0;
        const edge = gap * 0.5;
        const cylGeo = this._geo('colCyl', () => new THREE.CylinderGeometry(0.95, 1.05, 1, 14));

        const makeHalf = (dir) => {
            const half = new THREE.Group();
            const col = new THREE.Mesh(cylGeo, this.matVelvetWine);
            col.scale.set(1, barH, 1);
            col.position.y = dir * (edge + barH * 0.5 + 0.3);
            half.add(col);
            this._box(half, 2.5, 0.35, 2.5, this.matRoseGold, 0, dir * (edge + 0.18), 0);
            this._adorn(half, dir, edge);
            obs.group.add(half);
            obs.colliders.push(this._collider(half, 0, dir * (edge + barH * 0.5), 0, 1.1, barH * 0.5, 1.1));
            return half;
        };

        obs.gapY = obs.baseY = gapY;
        obs.parts.top = makeHalf(1);
        obs.parts.bot = makeHalf(-1);
        return obs;
    }

    /** Helper: Column built 100% from sculpted ruby & rose-gold 3D Hearts */
    _buildHeartColumnHalf(obs, dir, gap) {
        const half = new THREE.Group();
        const barH = 14.0;
        const edge = gap * 0.5;
        const hGeo = this._heartGeo();
        const mats = [this.matHeartRuby, this.matRoseGold, this.matHeartRose, this.matHeartPearl];
        const hearts = [];

        for (let i = 0; i < 7; i++) {
            const m = new THREE.Mesh(hGeo, mats[(i + (dir > 0 ? 0 : 1)) % mats.length]);
            m.scale.setScalar(i === 0 ? 1.25 : 0.98);
            m.position.y = dir * (edge + 0.95 + i * 1.85);
            m.rotation.z = (i % 2 === 0 ? 1 : -1) * 0.14;
            half.add(m);
            hearts.push(m);
        }
        half.userData.hearts = hearts;
        obs.group.add(half);
        obs.colliders.push(this._collider(half, 0, dir * (edge + barH * 0.5), 0, 1.2, barH * 0.5, 0.95));
        return half;
    }

    /** Walls of red hearts: the UFO flies through the middle */
    _createHeartWall(xPos, act) {
        const obs = this._newObstacle(xPos, act, 'HEART_WALL');
        const gap = this._gapSize(act), edge = gap * 0.5;
        obs.gapY = obs.baseY = this._nextGapY(1.4);
        const geo = this._flatHeart();
        const mat = this._wallMat || (this._wallMat = new THREE.MeshStandardMaterial({ color: 0xc4101c, emissive: 0x3a0206, roughness: 0.3 }));
        const d = new THREE.Object3D();
        d.scale.setScalar(0.72);
        for (const [key, dir] of [['top', 1], ['bot', -1]]) {
            const half = new THREE.Group();
            const hearts = new THREE.InstancedMesh(geo, mat, 3 * 8 * 3);
            let n = 0;
            for (let x = -1; x <= 1; x++) {
                for (let y = 0; y < 8; y++) {
                    for (let z = 0; z < 3; z++) {
                        d.position.set(x * 0.95, dir * (edge + 0.4 + y * 1.4), -z * 2.2);
                        d.updateMatrix();
                        hearts.setMatrixAt(n++, d.matrix);
                    }
                }
            }
            hearts.frustumCulled = false;
            half.add(hearts);
            obs.group.add(half);
            obs.colliders.push(this._collider(half, 0, dir * (edge + 5.25), 0, 1.25, 5.25, 0.95));
            obs.parts[key] = half;
        }
        return obs;
    }

    _flatHeart() {
        return this._geo('flatHeart', () => {
            const h = new THREE.Shape();
            h.moveTo(0, -0.5);
            h.bezierCurveTo(-0.9, 0.05, -0.45, 0.65, 0, 0.25);
            h.bezierCurveTo(0.45, 0.65, 0.9, 0.05, 0, -0.5);
            return new THREE.ExtrudeGeometry(h, { depth: 0.18, bevelEnabled: false, curveSegments: 6 });
        });
    }

    /** 3. PURE-HEART STACK GATE (Act 3 — 100% Hearts Only) */
    _createHeartStackGate(xPos, act) {
        const obs = this._newObstacle(xPos, act, 'HEART_STACK');
        const gap = this._gapSize(act);
        const gapY = this._nextGapY(1.9);
        obs.gapY = obs.baseY = gapY;
        obs.parts.top = this._buildHeartColumnHalf(obs, 1, gap);
        obs.parts.bot = this._buildHeartColumnHalf(obs, -1, gap);
        return obs;
    }

    /** 4. PARTING SPLIT-HEART GATE (Act 3 — opens gracefully as you approach) */
    _createSplitHeartGate(xPos, act) {
        const obs = this._newObstacle(xPos, act, 'SPLIT_HEART');
        const gap = this._gapSize(act) + 0.25;
        const gapY = this._nextGapY(1.7);
        obs.gapY = obs.baseY = gapY;
        obs.parts.top = this._buildHeartColumnHalf(obs, 1, gap);
        obs.parts.bot = this._buildHeartColumnHalf(obs, -1, gap);
        return obs;
    }

    /** 5. HEART CONSTELLATION ORB (Act 3 — ruby heart + orbiting gold hearts, fly OVER or UNDER) */
    _createHeartCluster(xPos, act) {
        const centerY = (this._nextRand() - 0.5) * 1.4;
        const goUp = this.lastGapY >= centerY;
        const safeY = goUp ? Math.min(3.0, centerY + 2.8) : Math.max(-2.8, centerY - 2.8);
        if (Math.abs(safeY - this.lastGapY) > 2.3) return this._createHeartStackGate(xPos, act);

        const obs = this._newObstacle(xPos, act, 'HEART_CLUSTER');
        const cluster = new THREE.Group();
        cluster.position.y = centerY;

        const hGeo = this._heartGeo();
        const mainH = new THREE.Mesh(hGeo, this.matHeartRuby);
        mainH.scale.setScalar(1.38);
        cluster.add(mainH);

        const ring = new THREE.Group();
        for (let i = 0; i < 6; i++) {
            const a = (i / 6) * Math.PI * 2;
            const mini = new THREE.Mesh(hGeo, i % 2 === 0 ? this.matRoseGold : this.matHeartPearl);
            mini.scale.setScalar(0.45);
            mini.position.set(Math.cos(a) * 1.45, Math.sin(a) * 1.45, 0);
            ring.add(mini);
        }
        cluster.add(ring);
        obs.group.add(cluster);

        obs.parts.cluster = cluster;
        obs.parts.ring = ring;
        obs.colliders.push(this._collider(cluster, 0, 0, 0, 1.3, 1.3, 0.75));
        obs.gapY = this.lastGapY = safeY;
        obs.baseY = centerY;
        return obs;
    }

    /** Path sections, 12s each: straight, left, climb, right, dive */
    _section(t) {
        const list = [{ y: 0, z: 0 }, { y: 0, z: -0.8 }, { y: 0.65, z: 0 }, { y: 0, z: 0.8 }, { y: -0.55, z: 0 }];
        if (t >= 126) return list[0];
        return list[Math.floor(Math.max(0, t) / 12) % list.length];
    }

    _spawnObstacleForAct(xPos, act) {
        this._climb = Math.sign(this._section(this._now + xPos / this.flightSpeed).y);
        if (this._bag.length === 0 || this._bagAct !== act) {
            this._bagAct = act;
            const bags = {
                1: ['LANTERN_GATE', 'LANTERN_GATE', 'ROSE_COLONNADE', 'LANTERN_GATE'],
                2: ['ROSE_COLONNADE', 'LANTERN_GATE', 'ROSE_COLONNADE', 'HEART_CLUSTER'],
                // Act 3: 100% HEARTS ONLY!
                3: ['HEART_STACK', 'SPLIT_HEART', 'HEART_CLUSTER', 'HEART_STACK', 'SPLIT_HEART'],
                4: ['LANTERN_GATE', 'HEART_STACK', 'SPLIT_HEART', 'ROSE_COLONNADE'],
                5: ['SPLIT_HEART', 'ROSE_COLONNADE', 'HEART_CLUSTER', 'HEART_STACK'],
                6: ['LANTERN_GATE', 'SPLIT_HEART', 'HEART_STACK', 'ROSE_COLONNADE', 'HEART_CLUSTER']
            };
            this._bag = bags[act].slice();
            for (let i = this._bag.length - 1; i > 0; i--) {
                const j = Math.floor(this._nextRand() * (i + 1));
                [this._bag[i], this._bag[j]] = [this._bag[j], this._bag[i]];
            }
        }
        let pick = this._bag.pop();
        const at = this._now + xPos / this.flightSpeed;
        if (at >= 128 && at < 147) {
            pick = 'HEART_WALL';
            if (at + this.obstacleSpacing / this.flightSpeed >= 147) this.allObstaclesSpawned = true;
        }
        let obs;
        if (pick === 'HEART_WALL') obs = this._createHeartWall(xPos, act);
        else if (pick === 'ROSE_COLONNADE') obs = this._createRoseColonnade(xPos, act);
        else if (pick === 'HEART_STACK') obs = this._createHeartStackGate(xPos, act);
        else if (pick === 'SPLIT_HEART') obs = this._createSplitHeartGate(xPos, act);
        else if (pick === 'HEART_CLUSTER') obs = this._createHeartCluster(xPos, act);
        else obs = this._createLanternGate(xPos, act);

        this._updateObstacleAnim(obs, 0);
        return obs;
    }

    _updateObstacleAnim(obs, totalT) {
        const dist = obs.group.position.x;
        const intro = this._clamp01((38 - dist) / 14);
        const e = this._easeOutCubic(intro);
        const p = obs.parts;
        obs.group.visible = dist < 50;
        const far = Math.pow(Math.max(0, dist - 9) / 10, 2);
        obs.group.position.y = this.bend.y * far;
        obs.group.position.z = this.bend.z * far;

        const pulse = 1.0 + Math.sin(totalT * 4.2 + obs.phaseOffset) * 0.05;

        if (obs.kind === 'HEART_WALL') {
            p.top.position.y = obs.baseY + 7 * (1 - e);
            p.bot.position.y = obs.baseY - 7 * (1 - e);
        } else if (obs.kind === 'LANTERN_GATE' || obs.kind === 'ROSE_COLONNADE') {
            const sway = obs.act > 1 ? Math.sin(dist * 0.42 + obs.phaseOffset) * 0.5 : 0;
            p.top.position.y = obs.baseY + sway + 6.0 * (1 - e);
            p.bot.position.y = obs.baseY + sway - 6.0 * (1 - e);
        } else if (obs.kind === 'HEART_STACK') {
            p.top.position.y = obs.baseY + 6.5 * (1 - e);
            p.bot.position.y = obs.baseY - 6.5 * (1 - e);
            for (const half of [p.top, p.bot]) {
                if (half.userData.hearts) {
                    half.userData.hearts.forEach((h, idx) => {
                        h.rotation.y = Math.sin(totalT * 1.8 + idx * 0.5 + obs.phaseOffset) * 0.45;
                        h.scale.setScalar((idx === 0 ? 1.25 : 0.98) * pulse);
                    });
                }
            }
        } else if (obs.kind === 'SPLIT_HEART') {
            const partOpen = this._easeInOutCubic(this._clamp01((18 - dist) / 9.5));
            const closedOff = (1 - partOpen) * 2.35;
            p.top.position.y = obs.baseY - closedOff;
            p.bot.position.y = obs.baseY + closedOff;
        } else if (obs.kind === 'HEART_CLUSTER') {
            p.cluster.scale.setScalar(Math.max(0.01, e * pulse));
            p.cluster.position.y = obs.baseY + Math.sin(dist * 0.3 + obs.phaseOffset) * 0.4;
            p.ring.rotation.z = totalT * 1.5 + obs.phaseOffset;
        }
    }

    // =========================================================================
    // ENGINE HOOKS & UNHURRIED OUTRO
    // =========================================================================
    destroy() {
        this.bgm.pause();
        this.quotePanels.forEach(q => { if (q.tex) q.tex.dispose(); });
        this.ctx.scene.fog.near = 16;
        this.ctx.scene.fog.far = 66;
        this.ctx.scene.remove(this.root);
    }

    getOutroText() {
        return { eyebrow: '', title: '', fontSize: '0px' };
    }

    _seekMusic(seconds) {
        this.bgm.loop = true;
        const d = this.bgm.duration;
        const target = d ? Math.max(0, seconds) % d : Math.max(0, seconds);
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
        const lbTop = document.getElementById('letterbox-top');
        const lbBot = document.getElementById('letterbox-bottom');
        if (lbTop && lbBot) {
            const showBars = outroTimer >= 2.2;
            lbTop.classList.toggle('active', showBars);
            lbBot.classList.toggle('active', showBars);
        }
        // 0-2.5s glide under the text, 2-11s writing, 12s onward fly away
        if (this._ufoStart === undefined) this._ufoStart = ufoGroup.position.y;
        const arrive = this._easeInOutCubic(this._clamp01(outroTimer / 2.5));
        const leave = this._clamp01((outroTimer - 12) / 3);
        ufoGroup.position.x = arrive * 4 + leave * leave * leave * 40;
        ufoGroup.position.y = this._ufoStart + (-4.2 - this._ufoStart) * arrive + Math.sin(outroTimer * 1.6) * 0.2 + leave * leave * 3;
        ufoGroup.position.z += (0 - ufoGroup.position.z) * Math.min(1, dt * 3.5);
        ufoGroup.rotation.z += (0.03 + leave * 0.25 - ufoGroup.rotation.z) * Math.min(1, dt * 3.5);
        ufoGroup.rotation.x += (0 - ufoGroup.rotation.x) * Math.min(1, dt * 3.5);
        this._outroAt = { x: ufoGroup.position.x, y: ufoGroup.position.y };
        this._writeFinal((outroTimer - 2) / 9);
    }

    _writeFinal(progress) {
        if (!this.finalQuote) {
            const lines = ['You are my light and my fire,', 'my calm, my home, my dream.', 'You are my reason,', 'my always.'];
            const font = '600 66px "Dancing Script", "Brush Script MT", "Segoe Script", cursive';

            // Pre-render the full poem + glow ONCE onto an offscreen canvas (zero shadowBlur cost per frame)
            const src = document.createElement('canvas');
            src.width = 1024;
            src.height = 512;
            const sg = src.getContext('2d');
            sg.font = font;
            sg.textBaseline = 'middle';
            sg.shadowColor = 'rgba(255, 228, 235, 0.95)';
            sg.shadowBlur = 18;
            sg.fillStyle = '#2e0612';

            const widths = lines.map((line, i) => {
                const w = sg.measureText(line).width + 24;
                const x = (1024 - w) / 2 + 12;
                const y = 100 + i * 104;
                sg.fillText(line, x, y);
                return w;
            });

            const c = document.createElement('canvas');
            c.width = 1024;
            c.height = 512;
            const g = c.getContext('2d');
            const tex = new THREE.CanvasTexture(c);
            const mesh = new THREE.Mesh(new THREE.PlaneGeometry(22, 11),
                new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, fog: false }));
            mesh.position.set(4, 1.8, -2);
            this.root.add(mesh);
            this.finalQuote = { lines, widths, src, g, tex, mesh, total: widths.reduce((a, b) => a + b), lastP: -1 };
        }

        const q = this.finalQuote, g = q.g;
        const p = this._clamp01(progress);
        q.mesh.visible = p > 0;
        if (p <= 0 || (q.lastP >= 1 && p >= 1)) return;
        q.lastP = p;

        // Gentle ease so the writing starts and finishes gracefully
        const smoothP = p * 0.75 + this._easeInOutCubic(p) * 0.25;
        let ink = smoothP * q.total;

        g.clearRect(0, 0, 1024, 512);
        q.lines.forEach((line, i) => {
            const w = q.widths[i];
            const x = (1024 - w) / 2;
            const y = 100 + i * 104;
            const rowTop = y - 52;
            const rowH = 104;
            const done = Math.max(0, Math.min(w, ink));

            if (done >= w) {
                g.drawImage(q.src, 0, rowTop, 1024, rowH, 0, rowTop, 1024, rowH);
            } else if (done > 0) {
                const feather = 44;
                const revealX = x + done;
                const drawW = Math.min(1024, revealX + feather);
                g.drawImage(q.src, 0, rowTop, drawW, rowH, 0, rowTop, drawW, rowH);

                // Silky feathered fade at the leading edge of the ink
                g.save();
                g.globalCompositeOperation = 'destination-out';
                const grad = g.createLinearGradient(revealX - feather * 0.5, 0, revealX + feather, 0);
                grad.addColorStop(0, 'rgba(0,0,0,0)');
                grad.addColorStop(1, 'rgba(0,0,0,1)');
                g.fillStyle = grad;
                g.fillRect(revealX - feather * 0.5, rowTop, 1024 - (revealX - feather * 0.5), rowH);
                g.restore();

                // Subtle warm rose-gold pen-tip glow gliding along the stroke
                const tipY = y + Math.sin(done * 0.08) * 10;
                const glow = g.createRadialGradient(revealX, tipY, 1, revealX, tipY, 18);
                glow.addColorStop(0, 'rgba(255, 240, 210, 0.95)');
                glow.addColorStop(0.4, 'rgba(255, 195, 165, 0.45)');
                glow.addColorStop(1, 'rgba(255, 195, 165, 0)');
                g.fillStyle = glow;
                g.beginPath();
                g.arc(revealX, tipY, 18, 0, Math.PI * 2);
                g.fill();
            }
            ink -= w;
        });
        q.tex.needsUpdate = true;
    }

    getOutroCameraPose(dt, outroTimer) {
        return { pos: this.curCamPos.clone(), look: this.curCamLook.clone(), snap: false };
    }

    /** [start, camX, camY, camZ, lookX, lookY, lookZ, roll] */
    _shotAt(t) {
        const shots = [
            [0, -8.4, 0.9, 13, 10.8, 0.3, 0, 0],        // opening side view
            [10, -12, 2.6, 5.5, 9, 0, 0, 0],            // chase from behind
            [20, 4, 0, 19, 4, 0, 0, 0],                 // flat 2D
            [30, -7, -3.5, 11.5, 8, 1, -1, -0.05],      // low hero angle
            [40, -7, 7.5, 11.5, 8, -1, 0, 0],           // high angle
            [50, -11, 1.5, 7, 10, 0, -3, 0.07],         // banking chase
            [62, 4.8, 0.3, 23, 4.8, 0.3, 0, 0],         // long shot of hearts
            [74, -6, 1, 12.5, 9, 0, 0, 0.13],           // dutch tilt
            [84, -12, 3.5, 6, 9, -0.5, 0, 0],           // chase again
            [92, 3, -1.5, 15, 4, 0.5, 0, 0],            // close side
            [104, -9, 6, 13, 9, 0, 0, -0.08],           // rising sweep
            [112, -9, 1.5, 16, 10, 0.5, 0, 0],
            [120, -8.4, 0.9, 13, 10.8, 0.3, 0, 0],      // angled view: heart walls
            [150, 4, 0, 22, 4, 0, 0, 0]                 // 2D: final quotes, never changes
        ];
        let shot = shots[0];
        for (const s of shots) if (t >= s[0]) shot = s;
        return shot;
    }

    getCameraPose(dt, curLevelTime) {
        if (this._crashAt !== null || this._mode === 'PAUSED') {
            return { pos: this.curCamPos.clone(), look: this.curCamLook, roll: this.curCamRoll };
        }
        // Blend from the previous shot over 2.8s: no drift, no snapping
        const s = this._shotAt(curLevelTime);
        const from = this._shotAt(Math.max(0, s[0] - 0.01));
        const u = this._easeInOutCubic(this._clamp01((curLevelTime - s[0]) / 2.8));
        const mix = i => from[i] + (s[i] - from[i]) * u;
        this.curCamPos.set(mix(1), mix(2), mix(3));
        this.curCamLook.set(mix(4), mix(5) + this.bend.y * 3, mix(6) + this.bend.z * 4);
        this.curCamRoll = mix(7) + this.bend.z * 0.1;
        return { pos: this.curCamPos.clone(), look: this.curCamLook, roll: this.curCamRoll };
    }

    reset(startTime, lastCpIndex) {
        this._skip = 0;
        this.clearGems();
        this.quotePanels.forEach(q => {
            this.root.remove(q.mesh);
            if (q.tex) q.tex.dispose();
        });
        this.quotePanels = [];
        this.quoteSpawned = Level7_Valentine.QUOTES.map(q => startTime > q.time + 4);

        this.bgm.pause();
        this.bgm.volume = this.bgmVolume;
        this._bgmSynced = false;
        this._seekMusic(startTime);

        const act = this._getActForTime(startTime);
        const s = this._shotAt(startTime);
        const bend = this._section(startTime + 3);
        this.bend.y = bend.y;
        this.bend.z = bend.z;
        this.curCamPos.set(s[1], s[2], s[3]);
        this.curCamLook.set(s[4], s[5] + bend.y * 3, s[6] + bend.z * 4);
        this.curCamRoll = s[7] + bend.z * 0.1;
        this._lastScene = null;
        this._lastAct = act;
        for (const h of this.hearts || []) { h.life = 0; h.m.visible = false; }

        for (let i = 0; i < 3; i++) this.spawnGemsState[i] = i <= lastCpIndex || (this._skip > 0 && this.gemTimes[i] - 4.5 < startTime);
        this.resetObstacles(startTime);
        this._crashAt = null;
        this._shake = 0;
        this._grace = 0;
        this._outroAt = this._ufoStart = undefined;
        if (this.finalQuote) this.finalQuote.mesh.visible = false;
        }

    _save(index) {
        this._snaps[index] = {
            obstacles: this.obstacles.map(o => [o, o.group.position.x]),
            state: [this._rngState, this.lastGapY, this._heightSwingDir, this._bagAct, this.allObstaclesSpawned, this._lastScene, this._lastAct],
            bag: this._bag.slice(),
            bend: [this.bend.y, this.bend.z],
            cam: [this.curCamPos.clone(), this.curCamLook.clone(), this.curCamRoll],
            back: this.bgPillars.concat(this.skyLanterns).map(b => [b.group, b.group.position.clone()]),
            petals: this.petals.geometry.attributes.position.array.slice(),
            quotes: this.quotePanels.map(q => [q, q.mesh.position.x, q.age, q.shown]),
            spawned: this.quoteSpawned.slice()
        };
    }

    _restore(n) {
        for (const o of this.obstacles) this.root.remove(o.group);
        this.obstacles = n.obstacles.map(([o, x]) => {
            o.group.position.x = x;
            this.root.add(o.group);
            return o;
        });
        [this._rngState, this.lastGapY, this._heightSwingDir, this._bagAct, this.allObstaclesSpawned, this._lastScene, this._lastAct] = n.state;
        this._bag = n.bag.slice();
        [this.bend.y, this.bend.z] = n.bend;
        this.curCamPos.copy(n.cam[0]);
        this.curCamLook.copy(n.cam[1]);
        this.curCamRoll = n.cam[2];
        for (const [g, p] of n.back) g.position.copy(p);
        this.petals.geometry.attributes.position.array.set(n.petals);
        this.petals.geometry.attributes.position.needsUpdate = true;
        this.quotePanels = n.quotes.map(([q, x, age, shown]) => {
            q.mesh.position.x = x;
            q.age = age;
            q.shown = shown;
            if (q.draw) q.draw(shown);
            this.root.add(q.mesh);
            return q;
        });
        this.quoteSpawned = n.spawned.slice();
        for (const o of this.obstacles) this._updateObstacleAnim(o, 0);
        this._grace = 1.2;
    }

    /** Partner saucer, heart Ferris wheel, love letters and fireworks */
    _finale(dt, totalT, t, playerY) {
        if (!this.partner) {
            const part = (parent, geo, mat, x = 0, y = 0, z = 0) => {
                const m = new THREE.Mesh(geo, mat);
                m.position.set(x, y, z);
                parent.add(m);
                return m;
            };
            const ball = new THREE.SphereGeometry(1, 20, 12);
            this.partner = new THREE.Group();
            part(this.partner, ball, this.matHeartRose).scale.set(1.2, 0.28, 1.2);
            part(this.partner, ball, this.matHeartPearl, 0, 0.25, 0).scale.setScalar(0.45);
            part(this.partner, this._heartGeo(), this.matHeartRuby, 0, 1.1, 0).scale.setScalar(0.3);

            this.wheel = new THREE.Group();
            part(this.wheel, new THREE.TorusGeometry(8, 0.18, 8, 48), this.matInk);
            for (let i = 0; i < 10; i++) {
                const a = i * Math.PI / 5;
                this._box(this.wheel, 8, 0.1, 0.1, this.matInk, Math.cos(a) * 4, Math.sin(a) * 4, 0).rotation.z = a;
                part(this.wheel, this._heartGeo(), this.matHeartRuby, Math.cos(a) * 8, Math.sin(a) * 8, 0);
            }

            const paper = new THREE.PlaneGeometry(1.1, 0.75);
            this.letters = [];
            for (let i = 0; i < 14; i++) {
                const l = new THREE.Group();
                part(l, paper, new THREE.MeshBasicMaterial({ color: 0xfff2e4, side: THREE.DoubleSide }));
                part(l, this._heartGeo(), this.matHeartRuby, 0, 0, 0.08).scale.setScalar(0.16);
                this.letters.push(l);
                this.root.add(l);
            }
            this.root.add(this.partner, this.wheel);
        }

        const arrive = this._easeOutCubic(this._clamp01((t - 150) / 6));
        this.partner.visible = t >= 150 || this._outroAt !== undefined;
        this.partner.rotation.y = totalT * 1.5;
        if (this._outroAt !== undefined) {
            const k = Math.min(1, dt * 2.2);
            this.partner.position.x += ((this._outroAt.x - 3) - this.partner.position.x) * k;
            this.partner.position.y += ((this._outroAt.y + 0.9 + Math.sin(totalT * 1.6) * 0.2) - this.partner.position.y) * k;
            this.partner.position.z += (-3.5 - this.partner.position.z) * k;
        } else {
            this.partner.position.set(1.5 + (1 - arrive) * 25, playerY + 1.4 + Math.sin(totalT * 2) * 0.4, -3.5);
        }

        this.wheel.visible = t >= 108 && t < 125;
        this.wheel.scale.setScalar(Math.max(0.001, this._easeInOutCubic(
            this._clamp01((t - 108) / 3) * this._clamp01((125 - t) / 4))));
        this.wheel.position.set(30 - (t - 108) * 1.6, 2, -24);
        this.wheel.rotation.z = totalT * 0.25;

        this.letters.forEach((l, i) => {
            l.visible = t >= 96 && t < 124;
            const x = 30 - ((t * 3 + i * 5.3) % 50);
            l.position.set(x, -4 + (i * 3) % 11 + Math.sin(totalT + i), -5 - (i % 5) * 2);
            const soft = this._clamp01((t - 96 - i * 0.2) / 1.5) * this._clamp01((124 - t) / 2.5)
                * this._clamp01((30 - x) / 7) * this._clamp01((x + 20) / 7);
            l.scale.setScalar(Math.max(0.001, this._easeInOutCubic(soft)));
            l.rotation.set(Math.sin(totalT * 1.3 + i) * 0.4, Math.sin(totalT + i), Math.sin(totalT * 0.8 + i) * 0.3);
        });

        this._lastShot(dt, totalT, t);
    }

    _lastShot(dt, totalT, t) {
        if (!this.lattice) {
            const h = new THREE.Shape();
            h.moveTo(0, -0.5);
            h.bezierCurveTo(-0.9, 0.05, -0.45, 0.65, 0, 0.25);
            h.bezierCurveTo(0.45, 0.65, 0.9, 0.05, 0, -0.5);
            const geo = new THREE.ExtrudeGeometry(h, { depth: 0.18, bevelEnabled: false, curveSegments: 6 });
            const mat = new THREE.MeshStandardMaterial({ color: 0xc4101c, emissive: 0x3a0206, roughness: 0.3 });
            this.lattice = new THREE.InstancedMesh(geo, mat, 32 * 8 * 6);
            const m = new THREE.Matrix4();
            let n = 0;
            for (let x = 0; x < 32; x++) {
                for (let y = 0; y < 8; y++) {
                    for (let z = 0; z < 6; z++) {
                        m.makeTranslation(-68 + x * 4.5, -12.25 + y * 3.5, -12 - z * 6);
                        this.lattice.setMatrixAt(n++, m);
                    }
                }
            }
            this.lattice.frustumCulled = false;
            this.root.add(this.lattice);

            this.gifts = [];
            const ribbon = new THREE.MeshStandardMaterial({ color: 0xf2c14e, roughness: 0.4 });
            for (let i = 0; i < 7; i++) {
                const g = new THREE.Group();
                this._box(g, 1.3, 1.3, 1.3, this.matHeartPearl);
                this._box(g, 1.36, 1.36, 0.22, ribbon);
                this._box(g, 0.22, 1.36, 1.36, ribbon);
                this.root.add(g);
                this.gifts.push(g);
            }
            this.bigQuote = null;
        }

        const show = t >= 124;
        const gone = this._easeInOutCubic(this._clamp01((t - 120) / 4));
        for (const b of this.bgPillars.concat(this.skyLanterns)) {
            b.group.visible = gone < 1;
            b.group.scale.setScalar(Math.max(0.001, 1 - gone));
        }

        this.lattice.visible = show;
        this.lattice.position.x = -((t * 1.5) % 4.5);
        this.lattice.scale.setScalar(1);
        this.lattice.visible = show && t < 152;
        this.lattice.material.transparent = true;
        this.lattice.material.opacity = 0.22 * this._clamp01((t - 124) / 3) * (1 - this._clamp01((t - 149) / 3));

        this.gifts.forEach((g, i) => {
            g.visible = t >= 151 && t < 168;
            g.scale.setScalar(Math.max(0.001, this._clamp01((t - 151) / 1.5) * this._clamp01((168 - t) / 2)));
            const a = totalT * 0.35 + i * 0.9;
            g.position.set(12 + Math.cos(a) * 6 - this._clamp01((t - 162) / 6) * 40, Math.sin(a) * 6.5, -4);
            g.rotation.set(a, a * 0.7, 0);
        });

        if (t >= 148) this.allObstaclesSpawned = true;

        if (!this.balloons) {
            const words = ['The Light', 'The Fire', 'The Calm', 'The Home', 'The Laugh', 'The Dream', 'The Reason', 'My Always'];
            this.balloons = words.map((word) => {
                const c = document.createElement('canvas');
                c.width = c.height = 256;
                const g = c.getContext('2d');
                g.fillStyle = '#ffe6ea';
                g.strokeStyle = '#c4101c';
                g.lineWidth = 8;
                g.beginPath();
                g.moveTo(128, 214);
                g.bezierCurveTo(-52, 100, 56, -26, 128, 62);
                g.bezierCurveTo(200, -26, 308, 100, 128, 214);
                g.fill();
                g.stroke();
                g.beginPath();
                g.moveTo(128, 214);
                g.quadraticCurveTo(108, 232, 132, 254);
                g.lineWidth = 3;
                g.stroke();
                g.font = '600 42px "Dancing Script", "Brush Script MT", "Segoe Script", cursive';
                g.textAlign = 'center';
                g.textBaseline = 'middle';
                g.fillStyle = '#3a0612';
                g.fillText(word, 128, 104);
                const m = new THREE.Mesh(new THREE.PlaneGeometry(5.5, 5.5), new THREE.MeshBasicMaterial({
                    map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, fog: false
                }));
                this.root.add(m);
                return m;
            });
        }
        this.balloons.forEach((m, i) => {
            const age = t - (150.5 + i * 1.35);
            m.visible = age > 0 && t < 167;
            m.material.opacity = this._clamp01(age / 0.8) * this._clamp01((167 - t) / 2);
            m.position.set(24 - age * 5, (i % 2 ? -3.8 : 3.8) + Math.sin(totalT * 2 + i) * 0.5, -2);
            m.rotation.z = Math.sin(totalT * 1.5 + i) * 0.1;
        });

    }

    _textPanel(lines, w, h, size, fill) {
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        const g = c.getContext('2d');
        const tex = new THREE.CanvasTexture(c);
        const draw = (n) => {
            g.clearRect(0, 0, w, h);
            if (fill) {
                g.fillStyle = fill;
                g.fillRect(0, 0, w, h);
            }
            g.font = `italic ${size}px "Dancing Script", "Brush Script MT", "Segoe Script", cursive`;
            g.textBaseline = 'middle';
            g.fillStyle = '#1c0308';
            g.shadowColor = 'rgba(255, 225, 232, 0.95)';
            g.shadowBlur = fill ? 0 : 20;
            let left = n;
            lines.forEach((line, i) => {
                const x = (w - g.measureText(line).width) / 2;
                g.fillText(line.slice(0, Math.max(0, left)), x, h / 2 + (i - (lines.length - 1) / 2) * size * 1.5);
                left -= line.length;
            });
            tex.needsUpdate = true;
        };
        return { tex, draw };
    }

    resetObstacles(startTime = 0) {
        this._now = startTime;
        this.allObstaclesSpawned = false;

        const startAct = this._getActForTime(startTime);
        this.flightSpeed = this._speedForAct(startAct);

        for (const o of this.obstacles) this.root.remove(o.group);
        this.obstacles = [];

        this._theme = startAct;
        this._applyThemeColors(this._theme, 1);

        const travelDist = this._travelDistAtTime(startTime);
        for (const bp of this.levelBlueprint) {
            bp.spawned = false;
            const curX = bp.worldX - travelDist;
            if (curX < -24) {
                bp.spawned = true;
                continue;
            }
            if (curX <= 64) {
                bp.spawned = true;
                const obs = this._createObstacleFromBlueprint(bp, curX);
                this._updateObstacleAnim(obs, startTime);
                this.obstacles.push(obs);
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
        const core = new THREE.Mesh(this._heartGeo(), this.matHeartRuby);
        core.scale.setScalar(0.62);
        gemGroup.add(core);
        gemGroup.add(new THREE.Mesh(
            new THREE.TorusGeometry(0.88, 0.05, 8, 24),
            this.matRoseGold
        ));

        const xPos = target && best < 8 ? target.group.position.x : 22;
        const baseY = target ? target.gapY : 0.4;
        gemGroup.position.set(xPos, baseY, 0);
        this.root.add(gemGroup);
        this.gems.push({ mesh: gemGroup, baseY, index, collected: false });
    }

    _applyThemeColors(theme, k) {
        const th = Level7_Valentine.THEMES[theme];
        const c = this._tmpColor || (this._tmpColor = new THREE.Color());
        this.ctx.scene.fog.color.lerp(c.set(th.fog), k);
        this.ctx.scene.background.copy(this.ctx.scene.fog.color);
        this.ctx.scene.fog.near += (th.fogNear - this.ctx.scene.fog.near) * k;
        this.ctx.scene.fog.far += (th.fogFar - this.ctx.scene.fog.far) * k;
        this.skyUniforms.top.value.lerp(c.set(th.top), k);
        this.skyUniforms.horizon.value.lerp(c.set(th.horizon), k);
        this.hemiLight.color.lerp(c.set(th.hemi), k);
        this.keyLight.color.lerp(c.set(th.key), k);
    }

    getPhaseName(t) {
        t += this._skip;
        const act = this._getActForTime(t);
        if (act === 1) return 'LANTERN LAKE';
        if (act === 2) return 'THE ROSE GALLERY';
        if (act === 3) return 'CONSTELLATION OF HEARTS';
        if (act === 4) return 'MOONLIT BLOOM';
        return act === 5 ? 'TWO HEARTS' : 'FOREVER';
    }

    hasPassedLastBuilding() {
        if (!this.allObstaclesSpawned || this._now < 168) return false;
        return this.obstacles.every(o => o.group.position.x < -2.0);
    }

    update(dt, totalT, mode, curLevelTime, playerY, invuln) {
        this._syncMusic(dt, mode, curLevelTime);

        const curAct = this._getActForTime(curLevelTime);
        this._theme = curAct;
        this.flightSpeed = this._speedForAct(curAct);
        this._now = curLevelTime;
        this._mode = mode;
        if (this._crashAt !== null && mode === 'PLAYING' && curLevelTime > this._crashAt + 0.5) this._crashAt = null;
        this._grace = Math.max(0, (this._grace || 0) - (mode === 'PLAYING' ? dt : 0));
        if (mode !== 'PAUSED') this._finale(dt, totalT, curLevelTime, playerY);
        if (mode !== 'PAUSED') {
            const target = this._section(curLevelTime + 3);
            const k = Math.min(1, dt * 0.9);
            this.bend.y += (target.y - this.bend.y) * k;
            this.bend.z += (target.z - this.bend.z) * k;
            this._animateRomance(dt, totalT, curLevelTime);
        }

        // Smoothly rise the giant rose-gold moon during Act 4
        const moonRise = this._easeOutCubic(this._clamp01((curLevelTime - 92.0) / 16.0));
        this.moon.position.y = -16 + moonRise * 24;

        if (mode !== 'PAUSED') {
            for (const b of this.bgPillars) {
                b.group.position.x -= this.flightSpeed * b.parallax * dt;
                if (b.group.position.x < -34) b.group.position.x += 122;
            }

            // Rising glowing sky lanterns
            for (const l of this.skyLanterns) {
                l.group.position.x -= this.flightSpeed * l.speed * dt;
                l.group.position.y += l.vy * dt;
                l.group.rotation.z = Math.sin(totalT * 1.4 + l.phase) * 0.08;
                if (l.group.position.y > 14 || l.group.position.x < -26) {
                    l.group.position.x += l.group.position.x < -26 ? 74 : 0;
                    l.group.position.y = -7.2;
                }
            }

            // Drifting rose petals
            const pArr = this.petals.geometry.attributes.position.array;
            for (let i = 0; i < pArr.length; i += 3) {
                pArr[i] -= 1.8 * dt;
                pArr[i + 1] -= 0.4 * dt;
                if (pArr[i] < -34) pArr[i] += 68;
                if (pArr[i + 1] < -8) pArr[i + 1] = 11;
            }
            this.petals.geometry.attributes.position.needsUpdate = true;

            // Glide floating luminous cursive quotes across the sky
            for (let i = this.quotePanels.length - 1; i >= 0; i--) {
                const q = this.quotePanels[i];
                q.mesh.position.x -= this.flightSpeed * 0.55 * dt;
                if (q.mesh.position.x < -38) {
                    this.root.remove(q.mesh);
                    if (q.tex) q.tex.dispose();
                    this.quotePanels.splice(i, 1);
                }
            }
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
            Level7_Valentine.QUOTES.forEach((q, idx) => {
                if (!this.quoteSpawned[idx] && curLevelTime >= q.time) {
                    this.quoteSpawned[idx] = true;
                    this._spawnFloatingQuote(q.lines);
                }
            });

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
                if (curX <= 64) {
                    bp.spawned = true;
                    const obs = this._createObstacleFromBlueprint(bp, curX);
                    this._updateObstacleAnim(obs, curLevelTime);
                    this.obstacles.push(obs);
                }
            }
            if (!anyRemaining) this.allObstaclesSpawned = true;

            for (let i = this.obstacles.length - 1; i >= 0; i--) {
                const o = this.obstacles[i];
                o.group.position.x -= this.flightSpeed * dt;
                this._updateObstacleAnim(o, curLevelTime);

                if (invuln <= 0 && this._grace <= 0 && window.ITF_SHARED.checkExactOBBCollision(o, playerY)) {
                    hitObstacle = true;
                    this._crashAt = curLevelTime;
                    this._shake = 1;
                    if (this.ctx.onShake) this.ctx.onShake(0.6);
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
                g.mesh.position.y = g.baseY + Math.sin(totalT * 2.8 + g.index) * 0.2;
                g.mesh.rotation.y += dt * 2.2;

                const p = g.mesh.position;
                const dy = p.y - playerY;
                if (p.x * p.x + dy * dy + p.z * p.z < 2.25) {
                    g.collected = true;
                    this._save(g.index);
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
        return hitObstacle;
    }
}

window.LevelRegistry.register(Level7_Valentine);