/** INTO THE FANTASY | LEVEL 8: THE CANOPY (levels/level8_canopy.js) - six forest scenes, 2:46 */
class Level8_Canopy {
    static META = { id: 'level_8', number: 8, title: 'The Canopy', duration: 166.0, gemTimes: [40.0, 96.0, 126.0], flightSpeed: 5.0 };

    // Difficulty: tune these four lines. One entry per scene.
    static GAP   = [3.9, 3.75, 3.65, 3.55, 3.45, 3.6];
    static SPEED = [5.0, 5.2, 5.4, 5.5, 5.7, 5.8];
    static SWAY  = [0, 0.3, 0.4, 0.5, 0.6, 0.5];
    static SPACING = 8.0;

    static SCENES = [
        { at: 0,   name: 'MORNING GROVE',   top: 0x9fd0c0, low: 0xf6e7a8, fog: 0xbcd8a0, mote: 0xfff2a0, ob: ['TRUNK'] },
        { at: 28,  name: 'BAMBOO HOLLOW',   top: 0x4f9a78, low: 0xd2ee9c, fog: 0x8fc478, mote: 0xd8ff90, ob: ['BAMBOO', 'BAMBOO', 'TRUNK'] },
        { at: 56,  name: 'THE FALLS',       top: 0x2f7896, low: 0xbdeee2, fog: 0x70b4ac, mote: 0xffffff, ob: ['ROCK', 'ROCK', 'BAMBOO'] },
        { at: 84,  name: 'MUSHROOM DUSK',   top: 0x2a1c4e, low: 0xe0836c, fog: 0x5a4060, mote: 0xffb070, ob: ['MUSHROOM', 'MUSHROOM', 'TRUNK'] },
        { at: 112, name: 'FIREFLY NIGHT',   top: 0x030a18, low: 0x145048, fog: 0x0c2a2a, mote: 0xc8ff50, ob: ['VINE', 'MUSHROOM', 'ROCK'] },
        { at: 138, name: 'ABOVE THE LEAVES', top: 0x5aa8e0, low: 0xffd49a, fog: 0xe8c890, mote: 0xffe080, ob: ['VINE', 'TRUNK', 'BAMBOO'] }
    ];

    // [start, camX, camY, camZ, lookX, lookY, lookZ, roll]
    static SHOTS = [
        [0, -8.4, 0.9, 13, 10.8, 0.3, 0, 0], [14, -11, 2.8, 7, 9, 0, -1, 0],
        [26.75, -7, -3.5, 11.5, 8, 1, -1, -0.06], [42, 4, 0, 19, 4, 0, 0, 0],
        [54.75, -7, 6, 12, 8, -1, -1, 0], [70, 2, 0.5, 15, 5, 0, 0, 0],
        [82.75, -10, 1.5, 8, 10, 0, -2, 0.07], [98, -6, 1, 13, 9, 0, 0, -0.1],
        [110.75, -12, 2, 5.5, 10, 0, 0, 0], [126, 4.5, 0, 22, 4.5, 0, 0, 0],
        [136.75, -9, 6.5, 13, 9, -0.5, 0, 0], [152, 4, 0.5, 20, 4, 0.5, 0, 0]
    ];

    // Small background quotes: [start time, line one, line two]
    static QUOTES = [
        [10, 'Grow slowly.', 'Deep roots take time.'],
        [66, 'Be like water:', 'find your own way through.'],
        [144, 'Every forest began', 'with one brave seed.']
    ];

    constructor(ctx) {
        this.ctx = ctx;
        this.root = new THREE.Group();
        ctx.scene.add(this.root);
        const M = Level8_Canopy.META;
        this.duration = M.duration;
        this.gemTimes = M.gemTimes;
        this.flightSpeed = M.flightSpeed;
        this.outroTitleDelay = 3;
        this.outroTotalDuration = 11;
        this.obstacles = [];
        this.gems = [];
        this.spawnGemsState = [false, false, false];
        this.curCamPos = new THREE.Vector3(-8.4, 0.9, 13);
        this.curCamLook = new THREE.Vector3(10.8, 0.3, 0);
        this.curCamRoll = 0;
        this._geos = {};
        this._snaps = {};
        this._dist = 0;
        this._shake = 0;
        this._crashAt = null;
        this._grace = 0;
        this.bgmVolume = 0.72;
        this.bgm = new Audio('music/The Canopy.mp3');
        this.bgm.loop = true;
        this.bgm.volume = this.bgmVolume;
        this._initWorld();
        this.resetObstacles(0);
        this._applyTime(0, 0);
    }

    _clamp01(v) { return Math.max(0, Math.min(1, v)); }
    _ease(t) { t = this._clamp01(t); return t * t * (3 - 2 * t); }
    _rand() { this._seed = (Math.imul(this._seed, 1664525) + 1013904223) >>> 0; return this._seed / 4294967296; }
    _scene(t) { let i = 0; Level8_Canopy.SCENES.forEach((s, k) => { if (t >= s.at) i = k; }); return i; }
    _geo(key, make) { return this._geos[key] || (this._geos[key] = make()); }
    _mat(color, extra) { return new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.85, flatShading: true }, extra)); }

    _mesh(parent, geo, mat, x = 0, y = 0, z = 0, sx = 1, sy = sx, sz = sx) {
        const m = new THREE.Mesh(geo, mat);
        m.position.set(x, y, z);
        m.scale.set(sx, sy, sz);
        parent.add(m);
        return m;
    }

    _paint(w, h, draw) {
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        draw(c.getContext('2d'), w, h);
        const t = new THREE.CanvasTexture(c);
        t.wrapS = THREE.RepeatWrapping;
        return t;
    }

    _initWorld() {
        const scene = this.ctx.scene;
        if (!scene.fog) scene.fog = new THREE.Fog(0xbcd8a0, 22, 90);
        if (!scene.background || !scene.background.isColor) scene.background = new THREE.Color(0xbcd8a0);
        this.hemi = new THREE.HemisphereLight(0xfff6d8, 0x23401e, 0.95);
        this.key = new THREE.DirectionalLight(0xffe6b0, 0.9);
        this.key.position.set(-6, 14, 9);
        this.root.add(this.hemi, this.key);

        this.sky = { top: { value: new THREE.Color() }, low: { value: new THREE.Color() } };
        this._mesh(this.root, new THREE.SphereGeometry(115, 24, 16), new THREE.ShaderMaterial({
            uniforms: this.sky, side: THREE.BackSide, depthWrite: false,
            vertexShader: 'varying float h; void main(){ h = normalize(position).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
            fragmentShader: 'uniform vec3 top; uniform vec3 low; varying float h; void main(){ gl_FragColor = vec4(mix(low, top, smoothstep(-0.1, 0.55, h)), 1.0); }'
        }));

        // Three painted forest layers that scroll seamlessly
        this.layers = [[-15, '#123018', 0.34], [-25, '#2c5a30', 0.18], [-38, '#5c8a58', 0.08]].map(([z, color, speed], k) => {
            const tex = this._paint(1024, 512, (g) => {
                g.fillStyle = g.strokeStyle = color;
                const dot = (x, y, r) => {
                    for (const o of [-1024, 0, 1024]) { g.beginPath(); g.ellipse(x + o, y, r, r * 0.55, Math.random() * 3, 0, 7); g.fill(); }
                };
                for (let i = 0; i < 7; i++) {
                    const x = i * 146 + Math.random() * 60 + 30, w = 12 + Math.random() * 16;
                    g.beginPath();
                    g.moveTo(x - w, 512);
                    g.quadraticCurveTo(x + 8, 300, x - w * 0.3, 60);
                    g.lineTo(x + w * 0.3, 60);
                    g.quadraticCurveTo(x + 24, 300, x + w, 512);
                    g.fill();
                    for (let j = 0; j < 90; j++) dot(x + Math.random() * 170 - 85, 30 + Math.random() * 120, 8 + Math.random() * 14);
                }
                for (let j = 0; j < 420; j++) dot(Math.random() * 1024, 512 - Math.random() * Math.random() * 130, 7 + Math.random() * 16);
            });
            tex.repeat.set(4, 1);
            // One flat wall for each corridor direction
            const walls = [0, Math.PI / 2].map(axis => {
                const holder = new THREE.Group();
                holder.rotation.y = axis;
                const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false });
                this._mesh(holder, new THREE.PlaneGeometry(320, 40), mat, 40, 8 + k, z).renderOrder = -k;
                this.root.add(holder);
                return { holder, mat, axis };
            });
            return { tex, walls, speed };
        });

        const bark = this._paint(256, 256, (g) => {
            g.fillStyle = '#8a6a48';
            g.fillRect(0, 0, 256, 256);
            for (let i = 0; i < 260; i++) {
                g.fillStyle = i % 2 ? 'rgba(40,24,12,0.45)' : 'rgba(225,190,140,0.3)';
                g.fillRect(Math.random() * 256, Math.random() * 256, 2 + Math.random() * 5, 18 + Math.random() * 60);
            }
        });
        this.m = {
            bark: this._mat(0xffffff, { map: bark }), leaf: this._mat(0x3f8a3a), lime: this._mat(0x8cc63f),
            bamboo: this._mat(0x3f6a24, { flatShading: false }), node: this._mat(0x6d7a30), rock: this._mat(0x6a7a72),
            moss: this._mat(0x5a9a2e), stem: this._mat(0x7a6a55), cap: this._mat(0xd8452e, { emissive: 0x3a0800 }),
            spot: this._mat(0xd8c8a0, { emissive: 0x2a2614 }), bloom: this._mat(0xff7ab0, { emissive: 0x501028 }),
            water: new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide })
        };
        this.waterTex = this._paint(128, 256, (g) => {
            for (let i = 0; i < 130; i++) {
                g.fillStyle = `rgba(215,250,255,${0.2 + Math.random() * 0.55})`;
                g.fillRect(8 + Math.random() * 110, Math.random() * 220, 2 + Math.random() * 4, 14 + Math.random() * 36);
            }
        });
        this.waterTex.wrapT = THREE.RepeatWrapping;
        this.m.water.map = this.waterTex;

        this._mesh(this.root, new THREE.PlaneGeometry(320, 320), this._mat(0x1d3a1c), 0, -9, 0).rotation.x = -Math.PI / 2;
        this._initProps();

        // A row of tall trees beside each of the two corridors
        const trunk = this._geo('pole', () => new THREE.CylinderGeometry(1, 1, 1, 8));
        const crown = this._geo('ball', () => new THREE.IcosahedronGeometry(1, 1));
        this.rows = [0, Math.PI / 2].map(axis => {
            const row = new THREE.Group();
            row.rotation.y = axis;
            for (let i = 0; i < 18; i++) {
                const g = new THREE.Group();
                this._mesh(g, trunk, this.m.bark, 0, 11, 0, 0.7, 22, 0.7);
                for (let k = 0; k < 5; k++) {
                    this._mesh(g, crown, k % 2 ? this.m.leaf : this.m.moss, Math.cos(k * 2.2) * 1.8, 16 + k * 1.3, Math.sin(k * 2.2) * 1.2, 2.4, 1.5, 2);
                }
                row.add(g);
            }
            this.root.add(row);
            return row;
        });
        const n = 260, pos = new Float32Array(n * 3);
        for (let i = 0; i < n; i++) pos.set([Math.random() * 60 - 24, Math.random() * 20 - 9, Math.random() * 18 - 13], i * 3);
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        const dotTex = this._paint(32, 32, (g) => { g.fillStyle = '#fff'; g.beginPath(); g.arc(16, 16, 13, 0, 7); g.fill(); });
        this.motes = new THREE.Points(geo, new THREE.PointsMaterial({ map: dotTex, size: 0.16, transparent: true, depthWrite: false }));
        this.motes.frustumCulled = false;
        this.drift = new THREE.Group();
        this.drift.add(this.motes);
        this.root.add(this.drift);

        this.flies = [];
        const wing = this._geo('wing', () => new THREE.CircleGeometry(0.28, 8));
        const colors = [0xffb020, 0x40d0ff, 0xff60a0].map(c => new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide }));
        for (let i = 0; i < 9; i++) {
            const g = new THREE.Group();
            const wings = [-1, 1].map(s => {
                const w = new THREE.Group();
                this._mesh(w, wing, colors[i % 3], 0, 0, s * 0.26).rotation.x = Math.PI / 2;
                g.add(w);
                return w;
            });
            this.drift.add(g);
            this.flies.push({ g, wings });
        }
    }

    /** Path heading like level 4: scenes alternate between the X axis and the Z axis */
    _axis(i) { return i % 2 ? Math.PI / 2 : 0; }

    /** e: progress of the current 90-degree turn, yaw: heading of the camera and path */
    _turn(t) {
        const i = this._scene(t + 1.25);
        const e = i ? this._ease((t - Level8_Canopy.SCENES[i].at + 1.25) / 2.5) : 1;
        const from = this._axis(Math.max(0, i - 1)), to = this._axis(i);
        return { i, e, yaw: from + (to - from) * e, left: to > from };
    }

    /** True while a turn needs a clear stretch of path */
    _turning(t) { return Level8_Canopy.SCENES.some(s => s.at && Math.abs(t - s.at) < 1.7); }

    /** Put an obstacle or gem at distance d along its own corridor */
    _place(group, d, axis) {
        group.position.x = d * Math.cos(axis);
        group.position.z = -d * Math.sin(axis);
        group.rotation.y = axis;
    }

    /** Called by the game: banks and nudges the UFO through a turn */
    getUfoTurnPose(t) {
        const turn = this._turn(t);
        const curve = turn.i ? Math.sin(turn.e * Math.PI) : 0, side = turn.left ? -1 : 1;
        return { bankX: side * 0.45 * curve, offsetZ: side * 1.4 * curve };
    }

    /** One set of 3D scenery per scene, evenly spaced so nothing overlaps */
    _initProps() {
        const ball = this._geo('ball', () => new THREE.IcosahedronGeometry(1, 1));
        const pole = this._geo('pole', () => new THREE.CylinderGeometry(1, 1, 1, 8));
        const dome = this._geo('dome', () => new THREE.SphereGeometry(1, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2));
        const sheet = this._geo('sheet', () => new THREE.PlaneGeometry(1, 1));
        const fern = (g, x, mat) => {
            for (let i = 0; i < 7; i++) {
                const a = (i - 3) * 0.42;
                this._mesh(g, ball, mat, x - Math.sin(a) * 1.6, Math.cos(a) * 1.6, 0, 0.3, 1.7, 0.12).rotation.z = a;
            }
        };
        const make = [
            (g, i) => { fern(g, 0, i % 2 ? this.m.leaf : this.m.lime); for (let k = 0; k < 3; k++) this._mesh(g, ball, this.m.bloom, k - 1, 2.4 + (k % 2) * 0.7, 0.4, 0.25); },
            (g) => { for (let k = 0; k < 3; k++) { this._mesh(g, pole, this.m.bamboo, k - 1, 4.5 + k, 0, 0.18, 9 + k * 2, 0.18); fern(g, k - 1, this.m.lime); } },
            (g, i) => { if (i % 2) { this._mesh(g, sheet, this.m.water, 0, 6, 0, 3.2, 13, 1); for (let k = 0; k < 9; k++) {
                const puff = new THREE.Sprite(this._cloudMat());
                puff.position.set((k - 4) * 0.55, 12.6 + Math.sin(k * 2.1) * 0.5, 0.2);
                puff.scale.set(2.6, 1.9, 1);
                g.add(puff);
            } } this._mesh(g, ball, this.m.rock, 0, 0.6, 0.6, 2.2, 1.3, 1.2); this._mesh(g, ball, this.m.moss, 0, 1.6, 0.8, 1.3, 0.4, 0.8); },
            (g, i) => { const h = 2.5 + (i % 3) * 1.4; this._mesh(g, pole, this.m.stem, 0, h / 2, 0, 0.45, h, 0.45); this._mesh(g, dome, this.m.cap, 0, h, 0, 2, 1.5, 2); for (let k = 0; k < 4; k++) this._mesh(g, ball, this.m.spot, k - 1.5, h + 0.9, 1.3, 0.22); },
            (g, i) => { fern(g, 0, this.m.leaf); for (let k = 0; k < 5; k++) this._mesh(g, ball, this.m.spot, Math.sin(k + i) * 1.6, 2 + k * 1.1, 0.3, 0.12); },
            (g, i) => { for (let k = 0; k < 7; k++) this._mesh(g, ball, k % 2 ? this.m.leaf : this.m.lime, Math.cos(k) * 1.8, 1 + Math.sin(k * 2.3), Math.sin(k), 1.6); if (i % 2) this._mesh(g, ball, this.m.bloom, 0, 3, 1, 0.5); }
        ];
        this.propGroups = [];
        this.props = make.map((fn, k) => {
            const list = [], holder = new THREE.Group();
            holder.rotation.y = this._axis(k);
            this.root.add(holder);
            this.propGroups.push(holder);
            for (let i = 0; i < 14; i++) {
                const g = new THREE.Group();
                fn(g, i);
                (this.propGroups[this.propGroups.length - 1]).add(g);
                list.push(g);
            }
            return list;
        });
    }

    _cloudMat() {
        if (!this._cloud) {
            const tex = this._paint(128, 128, (g) => {
                const r = g.createRadialGradient(64, 64, 4, 64, 64, 62);
                r.addColorStop(0, 'rgba(235,242,248,0.95)');
                r.addColorStop(0.6, 'rgba(190,208,222,0.6)');
                r.addColorStop(1, 'rgba(190,208,222,0)');
                g.fillStyle = r;
                g.fillRect(0, 0, 128, 128);
            });
            this._cloud = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
        }
        return this._cloud;
    }

    /** Driven by the level clock, so a checkpoint retry shows them correctly */
    _quotes(t) {
        if (!this.signs) {
            this.signs = Level8_Canopy.QUOTES.map(([start, one, two]) => {
                const tex = this._paint(1024, 256, (g) => {
                    g.font = 'italic 62px "Dancing Script", Georgia, serif';
                    g.textAlign = 'center';
                    g.textBaseline = 'middle';
                    g.fillStyle = '#fff6d8';
                    g.shadowColor = 'rgba(8, 28, 12, 0.95)';
                    g.shadowBlur = 16;
                    for (let pass = 0; pass < 2; pass++) {
                        g.fillText(one, 512, 88);
                        g.fillText(two, 512, 170);
                    }
                });
                const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, fog: false });
                const holder = new THREE.Group();
                holder.rotation.y = this._axis(this._scene(start));
                const mesh = this._mesh(holder, new THREE.PlaneGeometry(11, 2.75), mat, 0, 3.2, -8);
                this.root.add(holder);
                return { start, holder, mesh, mat };
            });
        }
        for (const q of this.signs) {
            const age = t - q.start;
            q.mat.opacity = this._ease(age / 2) * this._ease((12 - age) / 2);
            q.holder.visible = q.mat.opacity > 0.01;
            q.mesh.position.x = 20 - age * 2.2;
        }
    }

    /** Colors, scenery and camera all follow the same clock, so they change together */
    _applyTime(t, totalT) {
        const S = Level8_Canopy.SCENES, i = this._turn(t).i, a = S[Math.max(0, i - 1)], b = S[i];
        const turn = this._turn(t), u = turn.e;
        const mix = (out, k) => out.setHex(a[k]).lerp((this._tmp || (this._tmp = new THREE.Color())).setHex(b[k]), u);
        const scene = this.ctx.scene;
        mix(this.sky.top.value, 'top');
        mix(this.sky.low.value, 'low');
        mix(scene.fog.color, 'fog');
        scene.fog.near = 20;
        scene.fog.far = 88;
        scene.background.copy(scene.fog.color);
        mix(this.motes.material.color, 'mote');
        this.motes.material.size = i === 4 ? 0.26 : 0.14;
        this.hemi.intensity = i === 4 ? 0.95 - 0.35 * u : 0.95;

        // Flat backdrop: cross-fades to the other corridor during a turn
        for (const l of this.layers) {
            l.tex.offset.x = (this._dist * l.speed / 80) % 1;
            for (const w of l.walls) {
                const now = w.axis === this._axis(i);
                const before = i && w.axis === this._axis(i - 1);
                w.mat.opacity = now ? u : (before ? 1 - u : 0);
                w.holder.visible = w.mat.opacity > 0.01;
            }
        }
        this.rows.forEach((row, k) => {
            const now = this._axis(i) === this._axis(k);
            const size = i ? (now ? u : 1 - u) : (k ? 0 : 1);
            row.visible = size > 0.02;
            row.children.forEach((g, n) => {
                g.position.set(((n * 8 - this._dist * 0.9) % 144 + 144) % 144 - 64, -9 - (1 - size) * 24, -15);
            });
        });
        this.drift.rotation.y = turn.yaw;
        this._quotes(t);
        this.waterTex.offset.y = totalT * 0.9;

        this.props.forEach((list, k) => {
            const show = k === i ? u : (k === i - 1 ? 1 - u : 0);
            list.forEach((g, n) => {
                g.visible = show > 0.01;
                const x = ((n * 9 - this._dist * 0.6) % 126 + 126) % 126 - 60;
                g.position.set(x, -9 - (1 - show) * 6, -10);
                g.scale.setScalar(Math.max(0.01, show));
            });
        });

        this.flies.forEach((f, n) => {
            const x = ((n * 14 - this._dist * 0.3 - totalT) % 126 + 126) % 126 - 60;
            f.g.position.set(x, Math.sin(totalT * 0.9 + n * 2) * 3 + (n % 3) * 2 - 2, -4 - (n % 4));
            f.g.visible = i !== 4;
            const flap = Math.sin(totalT * 14 + n) * 0.9;
            f.wings[0].rotation.x = flap;
            f.wings[1].rotation.x = -flap;
        });
    }

    _buildHalf(half, kind, edge, dir) {
        const ball = this._geo('ball'), pole = this._geo('pole');
        const at = d => dir * (edge + d);
        const clumps = (y, mat) => { for (let k = -1; k <= 1; k++) this._mesh(half, ball, mat, k * 0.55, y, (k ? 0.1 : 0.5), 0.6); };
        if (kind === 'TRUNK') {
            this._mesh(half, pole, this.m.bark, 0, at(6), 0, 1, 12, 1);
            clumps(at(0.6), this.m.leaf);
            clumps(at(4.5), this.m.lime);
        } else if (kind === 'BAMBOO') {
            for (let k = -1; k <= 1; k++) {
                this._mesh(half, pole, this.m.bamboo, k * 0.72, at(6), 0, 0.34, 12, 0.34);
                for (let j = 0; j < 7; j++) this._mesh(half, pole, this.m.node, k * 0.72, at(0.1 + j * 1.7), 0, 0.42, 0.18, 0.42);
            }
        } else if (kind === 'ROCK') {
            for (let j = 0; j < 8; j++) {
                this._mesh(half, ball, this.m.rock, (j % 2 ? 0.15 : -0.15), at(0.7 + j * 1.4), 0, 1.1, 0.8, 1).rotation.y = j;
                if (j % 3 === 0) this._mesh(half, ball, this.m.moss, 0, at(0.4 + j * 1.4), 0.6, 0.8, 0.35, 0.6);
            }
        } else if (kind === 'MUSHROOM') {
            this._mesh(half, pole, this.m.stem, 0, at(6.5), 0, 0.6, 11, 0.6);
            this._mesh(half, ball, this.m.cap, 0, at(0.65), 0, 1.25, 0.65, 1.25);
            for (let k = -1; k <= 1; k++) this._mesh(half, ball, this.m.spot, k * 0.6, at(0.7), 1.1, 0.2);
        } else {
            for (let j = 0; j < 22; j++) {
                const a = j * 0.9;
                this._mesh(half, ball, j % 2 ? this.m.leaf : this.m.moss, Math.sin(a) * 0.45, at(0.5 + j * 0.55), Math.cos(a) * 0.45, 0.65, 0.5, 0.65);
                if (j % 5 === 0) this._mesh(half, ball, this.m.bloom, Math.sin(a) * 0.6, at(0.5 + j * 0.55), 0.9, 0.25);
            }
        }
    }

    _spawn(x, t) {
        const i = this._scene(t), list = Level8_Canopy.SCENES[i].ob;
        const kind = list[Math.floor(this._rand() * list.length)];
        const gap = Level8_Canopy.GAP[i], edge = gap / 2;
        this._swing = -(this._swing || 1);
        const want = this._swing * (1.2 + this._rand() * 1.6);
        const gapY = Math.max(this.lastGapY - 2.5, Math.min(this.lastGapY + 2.5, want));
        this.lastGapY = gapY;

        const group = new THREE.Group();
        const axis = this._axis(i);
        this._place(group, x, axis);
        this.root.add(group);
        const o = { group, d: x, axis, at: Level8_Canopy.SCENES[i].at, gapY, baseY: gapY, sway: Level8_Canopy.SWAY[i], phase: this._rand() * 6.28, colliders: [], parts: {} };
        for (const [name, dir] of [['top', 1], ['bot', -1]]) {
            const half = new THREE.Group();
            this._buildHalf(half, kind, edge, dir);
            const hit = new THREE.Object3D();
            hit.position.y = dir * (edge + 6);
            half.add(hit);
            group.add(half);
            o.colliders.push({ mesh: hit, hx: 1.05, hy: 6, hz: 1.05 });
            o.parts[name] = half;
        }
        this._animate(o);
        return o;
    }

    _animate(o) {
        const x = o.d;
        this._place(o.group, x, o.axis);
        const grow = 1 - this._ease((34 - x) / 18);
        const y = o.baseY + Math.sin(x * 0.42 + o.phase) * o.sway;
        o.parts.top.position.y = y + grow * 8;
        o.parts.bot.position.y = y - grow * 8;
        // The next corridor stays hidden until its turn begins
        o.group.visible = x < 52 && this._now >= o.at - 1.25;
    }

    resetObstacles(startTime = 0) {
        for (const o of this.obstacles) this.root.remove(o.group);
        this.obstacles = [];
        this._seed = (80808 + Math.floor(startTime) * 997) >>> 0;
        this.lastGapY = 0.2;
        this._swing = 1;
        this._done = false;
        this._now = startTime;
        this.flightSpeed = Level8_Canopy.SPEED[this._scene(startTime)];
        const xs = [];
        if (startTime > 0) xs.push(-22, -14, -6); // already passed, safely behind the UFO
        for (let k = 0; k < 6; k++) xs.push(16 + k * Level8_Canopy.SPACING);
        for (const x of xs) {
            const at = Math.max(0, startTime + x / this.flightSpeed);
            if (!this._turning(at)) this.obstacles.push(this._spawn(x, at));
        }
    }

    reset(startTime, lastCpIndex) {
        this._showQuote(false);
        this.clearGems();
        for (let i = 0; i < 3; i++) this.spawnGemsState[i] = i <= lastCpIndex;
        this._crashAt = null;
        this._shake = 0;
        this._grace = 0;
        this._dist = startTime * 5.3;
        this.resetObstacles(startTime);
        const s = this._snaps[lastCpIndex];
        if (s) this._restore(s);
        this._applyTime(startTime, 0);
        this.bgm.pause();
        this.bgm.volume = this.bgmVolume;
        this._seek(startTime);
    }

    _save(index) {
        this._snaps[index] = {
            list: this.obstacles.map(o => [o, o.d]),
            state: [this._seed, this.lastGapY, this._swing, this._done, this._dist]
        };
    }

    _restore(s) {
        for (const o of this.obstacles) this.root.remove(o.group);
        this.obstacles = s.list.map(([o, x]) => {
            o.d = x;
            this.root.add(o.group);
            this._animate(o);
            return o;
        });
        [this._seed, this.lastGapY, this._swing, this._done, this._dist] = s.state;
        this._grace = 1.2;
    }

    clearGems() {
        for (const g of this.gems) this.root.remove(g.mesh);
        this.gems = [];
    }

    _spawnGem(index) {
        const x = 22, axis = this._axis(this._scene(this.gemTimes[index]));
        let near = null;
        for (const o of this.obstacles) {
            if (o.axis === axis && (!near || Math.abs(o.d - x) < Math.abs(near.d - x))) near = o;
        }
        const y = near ? near.gapY : 0, d = near ? near.d : x;
        const mesh = new THREE.Mesh(this._geo('gem', () => new THREE.OctahedronGeometry(0.55)),
            this._gemMat || (this._gemMat = this._mat(0xffd84a, { emissive: 0xaa7000 })));
        this._place(mesh, d, axis);
        mesh.position.y = y;
        this.root.add(mesh);
        this.gems.push({ mesh, index, d, axis });
    }

    update(dt, totalT, mode, curLevelTime, playerY, invuln) {
        this._syncMusic(mode, curLevelTime);
        if (mode !== 'OUTRO') this._showQuote(false);
        this._now = curLevelTime;
        this._mode = mode;
        if (this._crashAt !== null && mode === 'PLAYING' && curLevelTime > this._crashAt + 0.5) this._crashAt = null;
        this.flightSpeed = Level8_Canopy.SPEED[this._scene(curLevelTime)];
        const move = this.flightSpeed * dt;
        let hit = false;

        if (mode === 'PLAYING') {
            this._grace = Math.max(0, this._grace - dt);
            this._dist += move;
            for (let i = 0; i < 3; i++) {
                if (!this.spawnGemsState[i] && curLevelTime >= this.gemTimes[i] - 4.5) {
                    this.spawnGemsState[i] = true;
                    this._spawnGem(i);
                }
            }
            let right = 12;
            for (let i = this.obstacles.length - 1; i >= 0; i--) {
                const o = this.obstacles[i];
                o.d -= move;
                this._animate(o);
                if (!hit && invuln <= 0 && this._grace <= 0 && window.ITF_SHARED.checkExactOBBCollision(o, playerY)) {
                    hit = true;
                    this._crashAt = curLevelTime;
                    this._shake = 1;
                    if (this.ctx.onShake) this.ctx.onShake(0.6);
                }
                right = Math.max(right, o.d);
                if (o.d < -60) {
                    this.root.remove(o.group);
                    this.obstacles.splice(i, 1);
                }
            }
            while (!this._done && right < 52) {
                right += Level8_Canopy.SPACING;
                const at = curLevelTime + right / this.flightSpeed;
                if (at >= this.duration - 3) this._done = true;
                else if (!this._turning(at)) this.obstacles.push(this._spawn(right, at));
            }
            for (let i = this.gems.length - 1; i >= 0; i--) {
                const g = this.gems[i], p = g.mesh.position;
                g.d -= move;
                this._place(g.mesh, g.d, g.axis);
                g.mesh.rotation.y += dt * 2.2;
                const taken = g.d * g.d + (p.y - playerY) * (p.y - playerY) < 2.25;
                if (taken) {
                    this._save(g.index);
                    this.ctx.onGemCollected(g.index);
                }
                if (taken || g.d < -18) {
                    this.root.remove(g.mesh);
                    this.gems.splice(i, 1);
                }
            }
        } else if (mode === 'OUTRO' || mode === 'VICTORY') {
            this._dist += move;
            for (const o of this.obstacles) { o.d -= move; this._animate(o); }
        }

        if (mode !== 'PAUSED') {
            const p = this.motes.geometry.attributes.position.array;
            for (let i = 0; i < p.length; i += 3) {
                p[i] -= move * 0.4;
                p[i + 1] += Math.sin(totalT + i) * dt * 0.5;
                if (p[i] < -24) p[i] += 60;
            }
            this.motes.geometry.attributes.position.needsUpdate = true;
        }
        this._applyTime(curLevelTime, totalT);
        return hit;
    }

    getCameraPose(dt, t) {
        if (this._crashAt === null && this._mode !== 'PAUSED') {
            const S = Level8_Canopy.SHOTS;
            let i = 0;
            S.forEach((s, k) => { if (t >= s[0]) i = k; });
            const a = S[Math.max(0, i - 1)], b = S[i], u = this._ease((t - b[0]) / 2.5);
            const v = k => a[k] + (b[k] - a[k]) * u;
            this.curCamPos.set(v(1), v(2), v(3));
            this.curCamLook.set(v(4), v(5), v(6));
            this.curCamRoll = v(7);


            // Swing the whole view 90 degrees with the path, craning up like level 4
            const turn = this._turn(t), up = new THREE.Vector3(0, 1, 0);
            this.curCamPos.applyAxisAngle(up, turn.yaw);
            this.curCamLook.applyAxisAngle(up, turn.yaw);
            if (turn.i) this.curCamPos.y += Math.sin(turn.e * Math.PI) * 3.6;
        }
        return { pos: this.curCamPos.clone(), look: this.curCamLook, roll: this.curCamRoll };
    }

    _showQuote(show) {
        if (show && !this._quoteEl) {
            const el = document.createElement('div');
            el.textContent = '“The tallest tree once stood in the shade. Keep reaching for your light.”';
            el.style.cssText = 'position:fixed;left:50%;top:72%;transform:translateX(-50%);width:80%;max-width:760px;'
                + 'text-align:center;pointer-events:none;z-index:50;color:#fff4d6;opacity:0;transition:opacity 1.5s;'
                + 'font:italic clamp(15px,2.4vw,26px)/1.5 Georgia,serif;text-shadow:0 2px 10px #000,0 0 4px #000;';
            document.body.appendChild(el);
            this._quoteEl = el;
            requestAnimationFrame(() => requestAnimationFrame(() => { el.style.opacity = '1'; }));
        } else if (!show && this._quoteEl) {
            this._quoteEl.remove();
            this._quoteEl = null;
        }
    }

    updateOutroUfo(ufoGroup, dt, outroTimer) {
        if (outroTimer > 4 && outroTimer < this.outroTotalDuration - 0.2) this._showQuote(true);
        const k = this._clamp01(outroTimer / 6);
        ufoGroup.position.z = -k * k * 30;
        ufoGroup.position.y += dt * (0.5 + k * 3);
        ufoGroup.rotation.z += (0.2 - ufoGroup.rotation.z) * Math.min(1, dt * 3);
    }

    getOutroCameraPose() { return { pos: this.curCamPos.clone(), look: this.curCamLook.clone(), snap: false }; }
    getOutroText() { return { eyebrow: 'Chapter 8', title: 'The Canopy' }; }
    getPhaseName(t) { return Level8_Canopy.SCENES[this._scene(t)].name; }

    hasPassedLastBuilding() {
        return this._done && this._now >= this.duration - 2 && this.obstacles.every(o => o.d < -2);
    }

    _seek(seconds) {
        const d = this.bgm.duration;
        try { this.bgm.currentTime = d ? seconds % d : seconds; } catch (e) { /* not loaded yet */ }
    }

    _syncMusic(mode, t) {
        if (!this.ctx.audio.enabled || mode === 'PAUSED' || mode === 'MENU' || mode === 'CRASHED' || mode === 'GAMEOVER' || mode === 'LEVELS') {
            this.bgm.pause();
        } else if (this.bgm.paused && (mode === 'PLAYING' || mode === 'OUTRO')) {
            this._seek(t);
            const p = this.bgm.play();
            if (p) p.catch(() => {});
        }
    }

    destroy() {
        this._showQuote(false);
        this.bgm.pause();
        this.ctx.scene.remove(this.root);
    }
}

window.LevelRegistry.register(Level8_Canopy);