/** INTO THE FANTASY | LEVEL 9: HAPPY HOUR (levels/level9_happyhour.js) - five scenes, 1:47 */
class Level9_HappyHour {
    static META = { id: 'level_9', number: 9, title: 'Happy Hour', duration: 107.0, gemTimes: [30.0, 54.0, 76.0], flightSpeed: 5.3 };

    // Difficulty: tune these. One entry per scene.
    static GAP   = [3.65, 3.5, 3.45, 3.35, 3.4];
    static SPEED = [5.3, 5.5, 5.7, 5.9, 6.0];
    static SWAY  = [0.2, 0.45, 0.55, 0.65, 0.6];
    static SPACING = 7.8;
    static AXIS  = [0, 0, Math.PI / 2, Math.PI / 2, 0]; // a change here is a 90-degree turn
    static SLOW = { 19: 4, 41.25: 3.5, 62: 4, 84.25: 3.5 }; // camera glide seconds at scene changes

    static SCENES = [
        { at: 0,  name: 'GOLDEN TERRACE', top: 0x5a3a86, low: 0xffb36b, fog: 0xd9806a, ink: 0x4a1d48, mote: 0xffe0a0, ob: ['PALM'] },
        { at: 21, name: 'CITRUS SPLASH',  top: 0x1fa6a0, low: 0xfff0b0, fog: 0x9fd9b0, ink: 0x14665c, mote: 0xffffff, ob: ['CITRUS', 'CITRUS', 'STRAW'] },
        { at: 43, name: 'INSIDE THE GLASS', top: 0x7a1248, low: 0xff8a70, fog: 0xc0486a, ink: 0x5a0c38, mote: 0xffd8e0, ob: ['ICE', 'STRAW', 'ICE'] },
        { at: 64, name: 'NEON NIGHTS',    top: 0x07031c, low: 0x5a1a7a, fog: 0x1e0c3c, ink: 0x140630, mote: 0x50f0ff, ob: ['NEON', 'BOTTLE', 'NEON'] },
        { at: 86, name: 'LAST CALL',      top: 0x141c4a, low: 0xf0a070, fog: 0x6a4668, ink: 0x1c1438, mote: 0xffd070, ob: ['BOTTLE', 'CITRUS', 'NEON', 'ICE'] }
    ];

    // [start, camX, camY, camZ, lookX, lookY, lookZ, roll]
    static SHOTS = [
        [0, -8.4, 0.9, 13, 10.8, 0.3, 0, 0], [10, -11, 2.8, 7, 9, 0, -1, 0.05],
        [19, 4, 0, 19, 4, 0, 0, 0], [32, -7, -3.5, 11.5, 8, 1, -1, -0.09],
        [41.25, -9, 2, 12, 9, 0, 0, 0], [53, -12, 2, 5.5, 10, 0, 0, 0],
        [62, -7, 5.5, 12, 8, -1, -1, 0.12], [75, 4.5, 0, 22, 4.5, 0, 0, 0],
        [84.25, -8.4, 0.9, 13, 10.8, 0.3, 0, 0], [96, 4, 0.3, 18, 4, 0.3, 0, 0]
    ];

    // Small background quotes: [start time, line one, line two]
    static QUOTES = [
        [8, 'Sip slowly,', 'the sunset is free.'],
        [50, 'Good company', 'is the best ingredient.'],
        [92, 'Stay a little,', 'the night is kind.']
    ];

    constructor(ctx) {
        this.ctx = ctx;
        this.root = new THREE.Group();
        ctx.scene.add(this.root);
        const M = Level9_HappyHour.META;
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
        this.bgm = new Audio('music/Happy Hour.mp3');
        this.bgm.loop = true;
        this.bgm.volume = this.bgmVolume;
        this._initWorld();
        this.resetObstacles(0);
        this._applyTime(0, 0);
    }

    _clamp01(v) { return Math.max(0, Math.min(1, v)); }
    _ease(t) { t = this._clamp01(t); return t * t * (3 - 2 * t); }
    _rand() { this._seed = (Math.imul(this._seed, 1664525) + 1013904223) >>> 0; return this._seed / 4294967296; }
    _scene(t) { let i = 0; Level9_HappyHour.SCENES.forEach((s, k) => { if (t >= s.at) i = k; }); return i; }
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
        if (!scene.fog) scene.fog = new THREE.Fog(0xd9806a, 20, 88);
        if (!scene.background || !scene.background.isColor) scene.background = new THREE.Color(0xd9806a);
        this.hemi = new THREE.HemisphereLight(0xfff0e0, 0x301838, 0.9);
        this.key = new THREE.DirectionalLight(0xffd0a0, 0.8);
        this.key.position.set(-6, 14, 9);
        this.root.add(this.hemi, this.key);
        this.sky = { top: { value: new THREE.Color() }, low: { value: new THREE.Color() } };
        this._mesh(this.root, new THREE.SphereGeometry(115, 24, 16), new THREE.ShaderMaterial({
            uniforms: this.sky, side: THREE.BackSide, depthWrite: false,
            vertexShader: 'varying float h; void main(){ h = normalize(position).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
            fragmentShader: 'uniform vec3 top; uniform vec3 low; varying float h; void main(){ gl_FragColor = vec4(mix(low, top, smoothstep(-0.1, 0.55, h)), 1.0); }'
        }));

        // Poster-style layers painted white, then tinted for each scene
        this.layers = [[-16, 1, 0.3], [-28, 0.6, 0.15], [-40, 0.35, 0.07]].map(([z, alpha, speed], k) => {
            const tex = this._paint(1024, 512, (g) => {
                g.fillStyle = '#fff';
                for (let x = 0; x < 1000; x += 64 + k * 20) {
                    const h = 60 + Math.random() * 130 + k * 50;
                    g.globalAlpha = alpha;
                    g.fillRect(x, 512 - h, 44, h);
                    g.beginPath();
                    g.arc(x + 22, 512 - h, 22, Math.PI, 0);
                    g.fill();
                    g.globalAlpha = 1;
                    g.fillStyle = '#ffe9a0';
                    for (let y = 512 - h + 12; y < 500; y += 26) if (Math.random() < 0.35) g.fillRect(x + 8 + (Math.random() < 0.5 ? 18 : 0), y, 9, 12);
                    g.fillStyle = '#fff';
                }
            });
            tex.repeat.set(4, 1);
            const walls = [0, Math.PI / 2].map(axis => {
                const holder = new THREE.Group();
                holder.rotation.y = axis;
                const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false });
                this._mesh(holder, new THREE.PlaneGeometry(320, 40), mat, 40, 4 + k * 2, z).renderOrder = -k;
                this.root.add(holder);
                return { holder, mat, axis };
            });
            return { tex, walls, speed };
        });

        // Striped retro sun
        const sunTex = this._paint(256, 256, (g) => {
            const grad = g.createLinearGradient(0, 0, 0, 256);
            grad.addColorStop(0, '#fff3a0');
            grad.addColorStop(1, '#ff4f8b');
            g.fillStyle = grad;
            g.beginPath();
            g.arc(128, 128, 124, 0, 7);
            g.fill();
            for (let i = 0; i < 7; i++) g.clearRect(0, 140 + i * 17, 256, 3 + i);
        });
        this.sun = new THREE.Sprite(new THREE.SpriteMaterial({ map: sunTex, transparent: true, fog: false, depthWrite: false }));
        this.sun.scale.set(24, 24, 1);
        this.root.add(this.sun);

        const std = (color, glow = 0, extra = {}) => this._mat(color, Object.assign({ emissive: glow }, extra));
        const glass = { transparent: true, opacity: 0.82 };
        this.m = {
            trunk: std(0x7a4a32), leaf: std(0x1f8a68, 0x06261c), coco: std(0x8a5a28),
            orange: std(0xf08a1c, 0x3a1600), lime: std(0x78b828, 0x142a00), pith: std(0xf4dca0, 0x2a2008),
            red: std(0xd8305a, 0x2a0410), white: std(0xd8d0cc), ice: std(0x9fd8e8, 0x10343c, glass),
            bottle: std(0x1f7a58, 0x043020, glass), gold: std(0xd8a838, 0x3a2400),
            pink: new THREE.MeshBasicMaterial({ color: 0xff3fa4 }), cyan: new THREE.MeshBasicMaterial({ color: 0x30e8f0 })
        };
        this._mesh(this.root, new THREE.PlaneGeometry(320, 320), std(0x2a1430), 0, -9, 0).rotation.x = -Math.PI / 2;
        this._initProps();

        const n = 220, pos = new Float32Array(n * 3);
        for (let i = 0; i < n; i++) pos.set([Math.random() * 60 - 24, Math.random() * 20 - 9, Math.random() * 18 - 13], i * 3);
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        const bubble = this._paint(32, 32, (g) => {
            g.strokeStyle = '#fff';
            g.lineWidth = 3;
            g.beginPath();
            g.arc(16, 16, 12, 0, 7);
            g.stroke();
        });
        this.motes = new THREE.Points(geo, new THREE.PointsMaterial({ map: bubble, size: 0.35, transparent: true, depthWrite: false }));
        this.motes.frustumCulled = false;
        this.drift = new THREE.Group();
        this.drift.add(this.motes);
        this.root.add(this.drift);
    }

    /** Path heading like level 4: scenes alternate between the X axis and the Z axis */
    _axis(i) { return Level9_HappyHour.AXIS[i]; }

    /** e: progress of the current 90-degree turn, yaw: heading of the camera and path */
    _turn(t) {
        const i = this._scene(t + 2);
        const turning = i > 0 && this._axis(i) !== this._axis(i - 1);
        const half = turning ? 1.75 : 2;
        const e = i ? this._ease((t - Level9_HappyHour.SCENES[i].at + half) / (half * 2)) : 1;
        const from = this._axis(turning ? i - 1 : i), to = this._axis(i);
        return { i, e, turning, yaw: from + (to - from) * e, left: to > from };
    }

    /** True while a turn needs a clear stretch of path */
    _turning(t) { return Level9_HappyHour.SCENES.some(s => s.at && Math.abs(t - s.at) < 2.2); }

    /** Put an obstacle or gem at distance d along its own corridor */
    _place(group, d, axis) {
        group.position.x = d * Math.cos(axis);
        group.position.z = -d * Math.sin(axis);
        group.rotation.y = axis;
    }

    /** Called by the game: banks and nudges the UFO through a turn */
    getUfoTurnPose(t) {
        const turn = this._turn(t);
        const curve = turn.turning ? Math.sin(turn.e * Math.PI) : 0, side = turn.left ? -1 : 1;
        return { bankX: side * 0.45 * curve, offsetZ: side * 1.4 * curve };
    }

    /** One set of 3D scenery per scene, evenly spaced so nothing overlaps */
    _initProps() {
        const ball = this._geo('ball', () => new THREE.IcosahedronGeometry(1, 1));
        const pole = this._geo('pole', () => new THREE.CylinderGeometry(1, 1, 1, 14));
        const ring = this._geo('ring', () => new THREE.TorusGeometry(1, 0.08, 8, 32));
        const cube = this._geo('cube', () => new THREE.BoxGeometry(1, 1, 1));
        const slice = (g, x, y, r, mat) => {
            this._mesh(g, pole, this.m.pith, x, y, 0, r, 0.3, r).rotation.x = Math.PI / 2;
            this._mesh(g, pole, mat, x, y, 0.05, r * 0.82, 0.32, r * 0.82).rotation.x = Math.PI / 2;
            for (let k = 0; k < 4; k++) this._mesh(g, cube, this.m.pith, x, y, 0.24, r * 1.6, 0.07, 0.04).rotation.z = k * Math.PI / 4;
        };
        const make = [
            (g, i) => { this._mesh(g, pole, this.m.trunk, 0, 3.5, 0, 0.22, 7, 0.22); for (let k = 0; k < 6; k++) { const a = k * 1.05; this._mesh(g, ball, this.m.leaf, Math.cos(a) * 1.5, 7 + Math.sin(a) * 0.7, 0, 1.6, 0.25, 0.5).rotation.z = Math.sin(a) * 0.5; } },
            (g, i) => slice(g, 0, 2 + (i % 3) * 1.6, 1.8, i % 2 ? this.m.orange : this.m.lime),
            (g, i) => { this._mesh(g, cube, this.m.ice, 0, 2 + (i % 4) * 1.5, 0, 2, 2, 2).rotation.set(i, i * 0.7, 0.4); this._mesh(g, ring, this.m.white, 2.5, 6 - (i % 3), 0, 0.6); },
            (g, i) => { const c = i % 2 ? this.m.pink : this.m.cyan; this._mesh(g, cube, c, -0.9, 5.2, 0, 0.14, 2.6, 0.14).rotation.z = 0.75; this._mesh(g, cube, c, 0.9, 5.2, 0, 0.14, 2.6, 0.14).rotation.z = -0.75; this._mesh(g, cube, c, 0, 6.1, 0, 3.5, 0.14, 0.14); this._mesh(g, cube, c, 0, 2.6, 0, 0.14, 3.4, 0.14); this._mesh(g, ring, i % 2 ? this.m.cyan : this.m.pink, 0, 8, -0.5, 1.2); },
            (g, i) => { this._mesh(g, pole, this.m.trunk, 0, 3, 0, 0.1, 6, 0.1); this._mesh(g, ball, this.m.gold, 0, 6.5, 0, 0.7); for (let k = 0; k < 2; k++) this._mesh(g, ring, this.m.gold, 0, 6.5, 0, 1.3 + k * 0.5); }
        ];
        this.propGroups = [];
        this.props = make.map((fn, k) => {
            const holder = new THREE.Group();
            holder.rotation.y = this._axis(k);
            this.root.add(holder);
            this.propGroups.push(holder);
            return Array.from({ length: 14 }, (_, i) => {
                const g = new THREE.Group();
                fn(g, i);
                holder.add(g);
                return g;
            });
        });
    }

    /** Soft transition: lemon slices or neon bubbles drift past behind the play path */
    _swarm(t, totalT, yaw) {
        if (!this.swarm) {
            const disc = this._geo('pole'), ring = this._geo('ring');
            const lemon = this._mat(0xffd830, { emissive: 0x403000 });
            this.swarm = new THREE.Group();
            this.root.add(this.swarm);
            this.drifters = Array.from({ length: 36 }, (_, i) => {
                const slice = new THREE.Group(), bubble = new THREE.Group();
                this._mesh(slice, disc, this.m.pith, 0, 0, 0, 1, 0.2, 1).rotation.x = Math.PI / 2;
                this._mesh(slice, disc, lemon, 0, 0, 0.03, 0.82, 0.22, 0.82).rotation.x = Math.PI / 2;
                for (let k = 0; k < 4; k++) this._mesh(slice, this._geo('cube'), this.m.pith, 0, 0, 0.17, 1.55, 0.06, 0.03).rotation.z = k * Math.PI / 4;
                this._mesh(bubble, ring, i % 2 ? this.m.cyan : this.m.pink);
                const g = new THREE.Group();
                g.add(slice, bubble);
                this.swarm.add(g);
                return { g, slice, bubble };
            });
        }
        const at = [21, 64].find(a => Math.abs(t - a) < 3.5);
        this.swarm.visible = at !== undefined;
        if (at === undefined) return;
        this.swarm.rotation.y = yaw;
        this.drifters.forEach((d, i) => {
            // Each one has its own delay, so they arrive and leave as a gentle wave
            const p = this._clamp01((t - (at - 3.5) - (i % 12) * 0.15) / 5);
            const size = Math.sin(p * Math.PI) * (0.5 + (i % 4) * 0.25);
            d.slice.visible = at === 21;
            d.bubble.visible = at === 64;
            d.g.visible = size > 0.02;
            d.g.scale.setScalar(Math.max(0.01, size));
            d.g.position.set(38 - p * 62 + (i * 7) % 17, ((i * 5) % 19) - 9 + Math.sin(totalT + i) * 0.6, -3 - (i % 6));
            d.g.rotation.z = totalT * 0.8 + i;
        });
    }

    /** Colors, scenery and camera all follow the same clock, so they change together */
    _quotes(t) {
        if (!this.signs) {
            this.signs = Level9_HappyHour.QUOTES.map(([start, one, two]) => {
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

    /** A giant lemon slice sweeps over the lens, then melts away into the citrus scene */
    _lemonCover(t) {
        if (!this.lemon) {
            const tex = this._paint(1024, 1024, (g) => {
                const disc = (r, color) => { g.fillStyle = color; g.beginPath(); g.arc(512, 512, r, 0, 7); g.fill(); };
                disc(508, '#f6c515');
                disc(476, '#fff3c0');
                disc(440, '#ffdc3c');
                g.strokeStyle = '#fff3c0';
                g.lineWidth = 18;
                g.lineCap = 'round';
                for (let i = 0; i < 10; i++) {
                    const a = i * Math.PI / 5;
                    g.beginPath();
                    g.moveTo(512, 512);
                    g.lineTo(512 + Math.cos(a) * 455, 512 + Math.sin(a) * 455);
                    g.stroke();
                    for (let k = 0; k < 14; k++) {
                        const b = a + 0.1 + Math.random() * 0.42, r = 110 + Math.random() * 290;
                        g.fillStyle = 'rgba(255,250,200,0.55)';
                        g.beginPath();
                        g.ellipse(512 + Math.cos(b) * r, 512 + Math.sin(b) * r, 26, 9, b, 0, 7);
                        g.fill();
                    }
                }
                disc(46, '#fff3c0');
            });
            const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false, fog: false });
            this.lemon = this._mesh(this.root, new THREE.PlaneGeometry(1, 1), mat);
            this.lemon.renderOrder = 999;
        }
        const age = t - 21;
        this.lemon.visible = age > -1.6 && age < 1.7;
        if (!this.lemon.visible) return;
        const grow = this._ease((age + 1.6) / 1.4);   // swells to fill the view
        const fade = this._ease((age - 0.2) / 1.5);   // then dissolves
        const dir = this.curCamLook.clone().sub(this.curCamPos).normalize();
        this.lemon.position.copy(this.curCamPos).addScaledVector(dir, 4);
        this.lemon.lookAt(this.curCamPos);
        this.lemon.rotateZ(age * 0.7);
        this.lemon.scale.setScalar(0.2 + grow * 22 + fade * 8);
        this.lemon.material.opacity = this._ease((age + 1.6) / 0.5) * (1 - fade);
    }

    _applyTime(t, totalT) {
        const S = Level9_HappyHour.SCENES, turn = this._turn(t), i = turn.i, u = turn.e;
        const a = S[Math.max(0, i - 1)], b = S[i];
        const mix = (out, k) => out.setHex(a[k]).lerp((this._tmp || (this._tmp = new THREE.Color())).setHex(b[k]), u);
        const scene = this.ctx.scene;
        mix(this.sky.top.value, 'top');
        mix(this.sky.low.value, 'low');
        mix(scene.fog.color, 'fog');
        scene.fog.near = 20;
        scene.fog.far = 88;
        scene.background.copy(scene.fog.color);
        mix(this.motes.material.color, 'mote');
        this.drift.rotation.y = turn.yaw;
        this._quotes(t);
        this._swarm(t, totalT, turn.yaw);
        this._lemonCover(t);
        for (const l of this.layers) {
            l.tex.offset.x = (this._dist * l.speed / 80) % 1;
            for (const w of l.walls) {
                const now = w.axis === this._axis(i);
                mix(w.mat.color, 'ink');
                w.mat.opacity = now ? (turn.turning ? u : 1) : (turn.turning && w.axis === this._axis(i - 1) ? 1 - u : 0);
                w.holder.visible = w.mat.opacity > 0.01;
            }
        }
        // The sun sits ahead of the current heading and sinks through the evening
        const c = Math.cos(turn.yaw), n = Math.sin(turn.yaw), sink = 9 - this._clamp01(t / 60) * 16 + this._ease((t - 86) / 14) * 12;
        this.sun.position.set(45 * c - 55 * n, sink, -45 * n - 55 * c);
        this.props.forEach((list, k) => {
            // the old scenery sinks first, then the new rises
            const show = k === i ? this._ease(u * 2 - 1) : (k === i - 1 ? 1 - this._ease(u * 2) : 0);
            list.forEach((g, m) => {
                g.visible = show > 0.01;
                g.position.set(((m * 9 - this._dist * 0.6) % 126 + 126) % 126 - 60, -9 - (1 - show) * 10, -10);
                if (k === 1) g.children.forEach(c2 => { if (c2.position.z > 0.2) c2.rotation.z += 0.004; });
            });
        });
    }

    _buildHalf(half, kind, edge, dir) {
        const ball = this._geo('ball'), pole = this._geo('pole'), ring = this._geo('ring'), cube = this._geo('cube'), m = this.m;
        const at = d => dir * (edge + d);
        if (kind === 'PALM') {
            this._mesh(half, pole, m.trunk, 0, at(6), 0, 0.6, 12, 0.6);
            for (let j = 0; j < 10; j++) this._mesh(half, pole, m.coco, 0, at(0.8 + j * 1.15), 0, 0.75, 0.2, 0.75);
            for (let k = 0; k < 5; k++) this._mesh(half, ball, m.leaf, (k - 2) * 0.35, at(0.35), k % 2 ? 0.6 : -0.3, 0.75, 0.35, 0.5);
        } else if (kind === 'CITRUS') {
            for (let j = 0; j < 6; j++) {
                const y = at(1.05 + j * 2.1);
                this._mesh(half, pole, m.pith, 0, y, 0, 1.05, 0.55, 1.05).rotation.x = Math.PI / 2;
                this._mesh(half, pole, j % 2 ? m.lime : m.orange, 0, y, 0.08, 0.86, 0.55, 0.86).rotation.x = Math.PI / 2;
                for (let k = 0; k < 4; k++) this._mesh(half, cube, m.pith, 0, y, 0.38, 1.65, 0.08, 0.04).rotation.z = k * Math.PI / 4;
            }
        } else if (kind === 'STRAW') {
            for (const x of [-0.6, 0.6]) {
                this._mesh(half, pole, m.white, x, at(6), 0, 0.45, 12, 0.45);
                for (let j = 0; j < 8; j++) this._mesh(half, pole, m.red, x, at(0.3 + j * 1.5), 0, 0.48, 0.65, 0.48);
            }
        } else if (kind === 'ICE') {
            for (let j = 0; j < 7; j++) this._mesh(half, cube, m.ice, 0, at(0.9 + j * 1.7), 0, 1.7).rotation.y = j * 0.5;
        } else if (kind === 'BOTTLE') {
            this._mesh(half, pole, m.gold, 0, at(0.25), 0, 0.5, 0.5, 0.5);
            this._mesh(half, pole, m.bottle, 0, at(1.7), 0, 0.42, 2.4, 0.42);
            this._mesh(half, ball, m.bottle, 0, at(3.1), 0, 1.1, 0.8, 1.1);
            this._mesh(half, pole, m.bottle, 0, at(7.5), 0, 1.1, 9, 1.1);
            this._mesh(half, pole, m.white, 0, at(6), 0, 1.13, 3, 1.13);
        } else {
            for (const x of [-0.95, 0.95]) this._mesh(half, cube, m.pink, x, at(6), 0, 0.2, 12, 0.2);
            for (let j = 0; j < 9; j++) this._mesh(half, ring, m.cyan, 0, at(0.1 + j * 1.3), 0, 0.95).rotation.x = Math.PI / 2;
            this._mesh(half, cube, m.pink, 0, at(0.1), 0, 2.1, 0.2, 0.2);
        }
    }

    _spawn(x, t) {
        const i = this._scene(t), list = Level9_HappyHour.SCENES[i].ob;
        const kind = list[Math.floor(this._rand() * list.length)];
        const gap = Level9_HappyHour.GAP[i], edge = gap / 2;
        this._swing = -(this._swing || 1);
        const want = this._swing * (1.2 + this._rand() * 1.6);
        const gapY = Math.max(this.lastGapY - 2.5, Math.min(this.lastGapY + 2.5, want));
        this.lastGapY = gapY;

        const group = new THREE.Group();
        const axis = this._axis(i);
        this._place(group, x, axis);
        this.root.add(group);
        const o = { group, d: x, axis, at: Level9_HappyHour.SCENES[i].at, gapY, baseY: gapY, sway: Level9_HappyHour.SWAY[i], phase: this._rand() * 6.28, colliders: [], parts: {} };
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
        o.group.visible = x < 52 && this._now >= o.at - 2;
    }

    resetObstacles(startTime = 0) {
        for (const o of this.obstacles) this.root.remove(o.group);
        this.obstacles = [];
        this._seed = (80808 + Math.floor(startTime) * 997) >>> 0;
        this.lastGapY = 0.2;
        this._swing = 1;
        this._done = false;
        this._now = startTime;
        this.flightSpeed = Level9_HappyHour.SPEED[this._scene(startTime)];
        const xs = [];
        if (startTime > 0) xs.push(-22, -14, -6); // already passed, safely behind the UFO
        for (let k = 0; k < 6; k++) xs.push(16 + k * Level9_HappyHour.SPACING);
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
        this.flightSpeed = Level9_HappyHour.SPEED[this._scene(curLevelTime)];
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
                right += Level9_HappyHour.SPACING;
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
            const S = Level9_HappyHour.SHOTS;
            let i = 0;
            S.forEach((s, k) => { if (t >= s[0]) i = k; });
            const a = S[Math.max(0, i - 1)], b = S[i], u = this._ease((t - b[0]) / (Level9_HappyHour.SLOW[b[0]] || 2.5));
            const v = k => a[k] + (b[k] - a[k]) * u;
            this.curCamPos.set(v(1), v(2), v(3));
            this.curCamLook.set(v(4), v(5), v(6));
            this.curCamRoll = v(7);


            // Swing the whole view 90 degrees with the path, craning up like level 4
            const turn = this._turn(t), up = new THREE.Vector3(0, 1, 0);
            this.curCamPos.applyAxisAngle(up, turn.yaw);
            this.curCamLook.applyAxisAngle(up, turn.yaw);
            if (turn.turning) this.curCamPos.y += Math.sin(turn.e * Math.PI) * 3.6;
        }
        return { pos: this.curCamPos.clone(), look: this.curCamLook, roll: this.curCamRoll };
    }

    _showQuote(show) {
        if (show && !this._quoteEl) {
            const el = document.createElement('div');
            el.textContent = '“Here’s to the small moments that become the best stories.”';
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
    getOutroText() { return { eyebrow: 'Chapter 9', title: 'Happy Hour' }; }
    getPhaseName(t) { return Level9_HappyHour.SCENES[this._scene(t)].name; }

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

window.LevelRegistry.register(Level9_HappyHour);