/** INTO THE FANTASY | LEVEL 10: SPACE (levels/level10_space.js) - from Neptune in to Mercury, each with its own challenge, 3:00 */
class Level10_Space {
    static META = { id: 'level_10', number: 10, title: 'Space', duration: 180.0, gemTimes: [32.0, 101.0, 146.0], flightSpeed: 5.0 };

    // Difficulty and "gravity feel": only the travel speed changes, never ship physics
    static GAP   = [3.8, 3.75, 3.7, 3.65, 3.6, 3.55, 3.55, 3.45];
    static SPEED = [5.4, 4.7, 5.2, 4.3, 5.4, 5.3, 3.9, 6.2];  // base pace per planet
    static SURGE = [0.5, 0.3, 0, 0.6, 0.8, 0, 0.2, 0];        // gusts and tidal pulls
    static SWAY  = [0, 0, 0, 0, 0, 0, 0, 0];
    static SPACING = 8.2;
    static AXIS  = [0, 0, 0, 0, 0, 0, 0, 0];

    // name, sky glow, planet base color, detail colors, obstacle
    static SCENES = [
        ['MERCURY  SCORCHED SPRINT', 0x4a2008, '#8a8480', ['#5a5450', '#bab2a8'], 'METEOR'],
        ['VENUS  THICK AIR', 0x5a3808, '#d8a050', ['#f4d490', '#a86428'], 'ACID'],
        ['EARTH  SATELLITE TRAFFIC', 0x06244a, '#1c62b8', ['#3c9a48', '#e8f4ff'], 'SATELLITE'],
        ['MARS  DUST STORM', 0x50160a, '#b8462a', ['#7a2614', '#e0845a'], 'MESA'],
        ['JUPITER  CRUSHING PULL', 0x30200c, '#c89870', ['#f0dcc0', '#8a5030'], 'PISTON'],
        ['SATURN  RING RUN', 0x2c240c, '#d8c080', ['#f4e4b0', '#a88c50'], 'RINGS'],
        ['URANUS  TILTED WORLD', 0x083438, '#78d0d8', ['#a8ecec', '#50a8c0'], 'SHARDS'],
        ['NEPTUNE  SUPERSONIC WINDS', 0x081448, '#2c50d0', ['#5888f0', '#102880'], 'TURBINE']
    ].reverse().map(([name, glow, base, detail, ob], i) => ({ at: i * 22.5, name, glow, base, detail, ob: [ob] }));

    // Small background quotes: [start time, line one, line two]
    static QUOTES = [
        [5, 'Neptune: winds here race', 'faster than 2,000 km an hour.'],
        [27, 'Uranus is tipped over', 'and rolls around on its side.'],
        [50, 'Saturn: its rings are', 'countless pieces of ice and rock.'],
        [72, 'Jupiter outweighs all the other', 'planets together, twice over.'],
        [95, 'Mars has Olympus Mons,', 'a volcano far taller than Everest.'],
        [117, 'Earth: the only world', 'we know that holds life.'],
        [140, 'Venus is the hottest planet,', 'and spins slower than it orbits.'],
        [162, 'Mercury: the smallest planet.', 'Its year lasts just 88 days.']
    ];

    constructor(ctx) {
        this.ctx = ctx;
        this.root = new THREE.Group();
        ctx.scene.add(this.root);
        const M = Level10_Space.META;
        this.duration = M.duration;
        this.gemTimes = M.gemTimes;
        this.flightSpeed = M.flightSpeed;
        this.outroTitleDelay = 14.5;
        this.outroTotalDuration = 22;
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
        this.bgm = new Audio('music/Space.mp3');
        this.bgm.loop = true;
        this.bgm.volume = this.bgmVolume;
        this._initWorld();
        this.resetObstacles(0);
        this._applyTime(0, 0);
    }

    _clamp01(v) { return Math.max(0, Math.min(1, v)); }
    _ease(t) { t = this._clamp01(t); return t * t * (3 - 2 * t); }
    _rand() { this._seed = (Math.imul(this._seed, 1664525) + 1013904223) >>> 0; return this._seed / 4294967296; }
    _scene(t) { let i = 0; Level10_Space.SCENES.forEach((s, k) => { if (t >= s.at) i = k; }); return i; }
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
        if (!scene.fog) scene.fog = new THREE.Fog(0x000000, 30, 110);
        if (!scene.background || !scene.background.isColor) scene.background = new THREE.Color(0);
        this.hemi = new THREE.HemisphereLight(0xc0d0ff, 0x201820, 0.75);
        this.key = new THREE.DirectionalLight(0xfff0d8, 1.0);
        this.key.position.set(-8, 10, 12);
        this.root.add(this.hemi, this.key);
        this.sky = { glow: { value: new THREE.Color() } };
        const skyBall = this._mesh(this.root, new THREE.SphereGeometry(115, 24, 16), new THREE.ShaderMaterial({
            uniforms: this.sky, side: THREE.BackSide, depthWrite: false,
            vertexShader: 'varying vec3 p; void main(){ p = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
            fragmentShader: 'uniform vec3 glow; varying vec3 p; void main(){ float band = pow(max(0.0, 1.0 - abs(p.y * 1.6 + 0.25 * sin(p.x * 4.0 + p.z * 3.0))), 2.0); gl_FragColor = vec4(vec3(0.004,0.006,0.02) + glow * band, 1.0); }'
        }));
        skyBall.renderOrder = -10;
        const points = (n, fill, size, color) => {
            const pos = new Float32Array(n * 3);
            for (let i = 0; i < n; i++) pos.set(fill(), i * 3);
            const geo = new THREE.BufferGeometry();
            geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
            const p = new THREE.Points(geo, new THREE.PointsMaterial({ color, size, transparent: true, depthWrite: false, fog: false }));
            p.frustumCulled = false;
            return p;
        };
        this.stars = points(1400, () => new THREE.Vector3().setFromSphericalCoords(105, Math.acos(2 * Math.random() - 1), Math.random() * 6.283).toArray(), 0.55, 0xffffff);
        this.motes = points(220, () => [Math.random() * 60 - 24, Math.random() * 20 - 9, Math.random() * 18 - 13], 0.09, 0xbfd4ff);
        this.drift = new THREE.Group();
        this.drift.add(this.motes);
        this.root.add(this.stars, this.drift);

        const std = (color, glow) => this._mat(color, { emissive: glow });
        this.m = {
            metal: std(0x8a92a0, 0x101418), panel: std(0x2450a8, 0x081438),
            lamp: new THREE.MeshBasicMaterial({ color: 0x60e8ff }),
            fire: new THREE.MeshBasicMaterial({ color: 0xff7a18 }), ember: new THREE.MeshBasicMaterial({ color: 0xc02a08 }),
            cloud: this._mat(0xc8a838, { transparent: true, opacity: 0.82, emissive: 0x2a2000 })
        };
        this.rockMats = Level10_Space.SCENES.map(sc => this._mat(new THREE.Color(sc.base).multiplyScalar(0.8).getHex()));
        this.iceMats = Level10_Space.SCENES.map(sc => this._mat(new THREE.Color(sc.detail[0]).getHex(), { emissive: new THREE.Color(sc.base).multiplyScalar(0.35).getHex() }));
        this._initProps();
    }

    /** Path heading like level 4: scenes alternate between the X axis and the Z axis */
    _axis(i) { return Level10_Space.AXIS[i]; }

    _speed(t) {
        const i = this._scene(t);
        return Level10_Space.SPEED[i] + Level10_Space.SURGE[i] * Math.sin((t - Level10_Space.SCENES[i].at) * 1.4);
    }

    /** When an obstacle 'distance' ahead will reach the UFO, following every speed change */
    _arrive(t, distance) {
        while (distance > 0) {
            distance -= this._speed(t) * 0.05;
            t += 0.05;
        }
        return t;
    }

    _turn(t) { return { i: this._scene(t), e: 1, turning: false, yaw: 0, left: false }; }

    /** True while a turn needs a clear stretch of path */
    _turning(t) { return Level10_Space.SCENES.some(s => s.at && Math.abs(t - s.at) < 2.5); }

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
    /** Hand-painted planets: banded giants, cratered or cloudy worlds */
    _initProps() {
        const sphere = new THREE.SphereGeometry(1, 48, 32);
        this.planets = Level10_Space.SCENES.map((sc, i) => {
            const n = 7 - i, banded = n === 1 || n >= 4;
            const map = this._paint(1024, 512, (g) => {
                g.fillStyle = sc.base;
                g.fillRect(0, 0, 1024, 512);
                for (let k = 0; k < (banded ? 46 : 520); k++) {
                    g.fillStyle = sc.detail[k % 2];
                    g.globalAlpha = 0.25 + Math.random() * 0.45;
                    const y = Math.random() * 512;
                    if (banded) {
                        g.beginPath();
                        g.moveTo(0, y);
                        for (let x = 0; x <= 1024; x += 64) g.lineTo(x, y + Math.sin(x * 0.0184 + k) * 7);
                        g.lineTo(1024, y + 5 + Math.random() * 24);
                        g.lineTo(0, y + 5 + Math.random() * 24);
                        g.fill();
                    } else {
                        const r = Math.random() < 0.05 ? 30 + Math.random() * 45 : 3 + Math.random() * 15;
                        g.beginPath();
                        g.ellipse(Math.random() * 1024, y, r * 1.5, r, Math.random() * 3, 0, 7);
                        g.fill();
                    }
                }
                g.globalAlpha = 1;
                if (n === 4) {
                    g.fillStyle = '#b84a28';
                    g.beginPath();
                    g.ellipse(620, 320, 70, 38, 0, 0, 7);
                    g.fill();
                }
            });
            const group = new THREE.Group();
            const mat = this._mat(0xffffff, { map, flatShading: false, fog: false });
            const ball = this._mesh(group, sphere, mat, 0, 0, 0, n === 4 || n === 5 ? 15 : 11);
            if (n === 5 || n === 6) {
                const ringMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(sc.detail[0]), transparent: true, opacity: 0.5, side: THREE.DoubleSide, fog: false });
                for (let k = 0; k < 4; k++) {
                    const ring = this._mesh(group, new THREE.RingGeometry(1.25 + k * 0.2, 1.4 + k * 0.2, 80), ringMat, 0, 0, 0, n === 5 ? 15 : 11);
                    ring.rotation.set(n === 5 ? -1.25 : 0.25, n === 5 ? 0.2 : 1.2, 0);
                }
            }
            this.root.add(group);
            return { group, ball };
        });
        const glowTex = this._paint(256, 256, (g) => {
            const r = g.createRadialGradient(128, 128, 10, 128, 128, 126);
            r.addColorStop(0, 'rgba(255,220,110,0.95)');
            r.addColorStop(0.45, 'rgba(255,170,40,0.8)');
            r.addColorStop(1, 'rgba(255,90,0,0)');
            g.fillStyle = r;
            g.fillRect(0, 0, 256, 256);
        });
        const skin = this._paint(1024, 512, (g) => {
            g.fillStyle = '#ff9a12';
            g.fillRect(0, 0, 1024, 512);
            const blob = (color, n, min, max) => {
                g.fillStyle = color;
                for (let k = 0; k < n; k++) {
                    g.beginPath();
                    g.ellipse(Math.random() * 1024, Math.random() * 512, min + Math.random() * max, min + Math.random() * max * 0.6, Math.random() * 3, 0, 7);
                    g.fill();
                }
            };
            blob('rgba(255,225,90,0.5)', 1800, 3, 9);
            blob('rgba(215,60,0,0.4)', 1100, 3, 11);
            blob('rgba(255,250,200,0.55)', 250, 2, 6);
            blob('rgba(120,30,0,0.85)', 14, 6, 18);
        });
        this.sunMat = new THREE.MeshBasicMaterial({ map: skin, fog: false });
        this.coronaMat = new THREE.SpriteMaterial({ map: glowTex, transparent: true, depthWrite: false, fog: false });
        this.sun = new THREE.Group();
        this.sunBall = this._mesh(this.sun, sphere, this.sunMat, 0, 0, 0, 0.36);
        const corona = new THREE.Sprite(this.coronaMat);
        corona.scale.setScalar(1.5);
        this.sun.add(corona);
        this.root.add(this.sun);
    }

    /** One continuous ending: the same Sun, the same Mercury, seen from farther and farther away */
    static ORBITS = [ // Mercury first: [orbit radius, visible size, orbit speed]
        [8, 0.6, 0.5], [11, 0.95, 0.38], [14.5, 1, 0.3], [18, 0.75, 0.24],
        [22.5, 2.4, 0.15], [27.5, 2, 0.11], [32, 1.5, 0.08], [36.5, 1.45, 0.06]
    ];

    _centre(T) {
        return new THREE.Vector3(62, 15, -62).multiplyScalar(1 - this._ease((T - 0.5) / 6.5));
    }

    _orbit(k, T) {
        const [radius, , speed] = Level10_Space.ORBITS[k], a = 2 + k * 2.3 + T * speed;
        return this._centre(T).add(new THREE.Vector3(Math.cos(a) * radius, 0, -Math.sin(a) * radius));
    }

    /** Mercury glides from where you passed it into its own orbit */
    _mercury(T) {
        const from = this._mercuryStart || new THREE.Vector3(21, 2, -52);
        return from.clone().lerp(this._orbit(0, T), this._ease((T - 0.5) / 6.5));
    }

    /** A planet travels in from far outside the picture and settles into its orbit */
    _arrive_planet(k, T) {
        const e = this._ease((T - 6 - (k - 1) * 0.55) / 4);
        const side = k % 2 ? 1 : -1, depth = ((k * 3) % 8) * 7 - 24;
        const start = new THREE.Vector3(side * 170, 6, depth);
        const pos = start.lerp(this._orbit(k, T), e);
        pos.y += Math.sin(e * Math.PI) * 6;
        return { pos, e };
    }

    _buildLines() {
        this.lines2 = Level10_Space.ORBITS.map(([radius]) => {
            const mat = new THREE.MeshBasicMaterial({ color: 0x8aa8e0, transparent: true, side: THREE.DoubleSide, fog: false, depthWrite: false });
            const ring = this._mesh(this.root, new THREE.RingGeometry(radius - 0.06, radius + 0.06, 160), mat);
            ring.rotation.x = -Math.PI / 2;
            return ring;
        });
    }

    _system(totalT) {
        const T = this._outroT || 0;
        if (!this.lines2) {
            if (!T) return;
            this._buildLines();
        }
        if (!T) {
            for (const m of this.lines2) m.visible = false;
            return;
        }
        const scene = this.ctx.scene, pull = this._ease((T - 0.5) / 6.5);
        scene.fog.near = 200;
        scene.fog.far = 400;

        // The very same Sun shrinks into the middle of the picture
        this.sun.position.copy(this._centre(T));
        this.sun.scale.setScalar(70 - 58.3 * pull);

        this.dust.material.opacity *= 1 - this._ease(T / 3);
        for (const m of this.belt.concat(this.comets)) m.visible = false;
        for (const q of this.signs) q.holder.visible = false;
        this.tunnel.visible = false;
        for (const obstacle of this.obstacles) {
            obstacle.group.position.y = -this._ease(T / 2) * 40;
            obstacle.group.visible = T < 2;
        }

        Level10_Space.ORBITS.forEach(([, size, speed], k) => {
            const planet = this.planets[7 - k], radius = k === 4 || k === 5 ? 15 : 11;
            // Full size in flight, like the worlds you visited, shrinking into orbit
            const flight = k ? this._arrive_planet(k, T) : null;
            planet.group.visible = !k || T > 6 + (k - 1) * 0.55;
            planet.group.position.copy(k ? flight.pos : this._mercury(T));
            const settle = k ? flight.e : pull;
            const from = k ? size / radius * 3 : 1;
            planet.group.scale.setScalar(from + (size / radius - from) * settle);
            planet.ball.rotation.y = totalT * (0.4 + speed);

            const line = this.lines2[k];
            line.position.copy(this._centre(T));
            line.material.opacity = 0.4 * this._ease((T - 11 - k * 0.2) / 2);
            line.visible = line.material.opacity > 0.01;
        });
    }

    /** Mars storm: soft rolling clouds of red dust with fine grit inside */
    _marsDust(t, totalT) {
        if (!this.haze) {
            const tex = this._paint(256, 256, (g) => {
                // many faint overlapping blots make a ragged, cloudy puff
                for (let k = 0; k < 260; k++) {
                    const a = Math.random() * 6.283, d = Math.pow(Math.random(), 0.7) * 88;
                    const x = 128 + Math.cos(a) * d, y = 128 + Math.sin(a) * d * 0.7, r = 10 + Math.random() * 30;
                    const blot = g.createRadialGradient(x, y, 0, x, y, r);
                    blot.addColorStop(0, 'rgba(255,255,255,0.11)');
                    blot.addColorStop(1, 'rgba(255,255,255,0)');
                    g.fillStyle = blot;
                    g.fillRect(x - r, y - r, r * 2, r * 2);
                }
            });
            const colors = [0xc8663a, 0xa84a28, 0xe09060];
            this.haze = Array.from({ length: 80 }, (_, k) => {
                const mat = new THREE.SpriteMaterial({ map: tex, color: colors[k % 3], transparent: true, depthWrite: false, fog: false });
                const puff = new THREE.Sprite(mat);
                this.root.add(puff);
                return puff;
            });
            const pos = new Float32Array(1500 * 3);
            for (let k = 0; k < 1500; k++) pos.set([Math.random() * 70 - 25, Math.random() * 24 - 12, Math.random() * 16 - 12], k * 3);
            const geo = new THREE.BufferGeometry();
            geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
            this.grit = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xe8a070, size: 0.09, transparent: true, depthWrite: false }));
            this.grit.frustumCulled = false;
            this.gritBase = pos.slice();
            this.root.add(this.grit);
        }
        const mars = Level10_Space.SCENES[4].at;
        const storm = this._ease((t - mars + 2) / 4) * this._ease((mars + 24 - t) / 4);
        this.haze.forEach((puff, k) => {
            puff.visible = storm > 0.01;
            const front = k % 8 === 0;   // only a few, very thin, pass in front of the path
            const x = ((k * 7.9 - totalT * (6 + (k % 5) * 2)) % 76 + 76) % 76 - 30;
            const low = k % 3 === 0;
            const y = (low ? -7 : ((k * 5.3) % 20) - 10) + Math.sin(totalT * 0.7 + k) * 1.2;
            puff.position.set(x, y, front ? 2 + (k % 3) : -3 - (k % 13));
            const size = 7 + (k % 6) * 2.2;
            puff.scale.set(size * 1.5, size, 1);
            puff.material.rotation = Math.sin(totalT * 0.3 + k) * 0.5;
            puff.material.opacity = storm * (front ? 0.14 : (low ? 0.7 : 0.45));
        });
        this.grit.visible = storm > 0.01;
        this.grit.material.opacity = storm * 0.8;
        const p = this.grit.geometry.attributes.position.array, base = this.gritBase;
        for (let k = 0; k < p.length; k += 3) {
            p[k] = ((base[k] + 25 - totalT * (14 + (k % 5) * 2)) % 70 + 70) % 70 - 25;
            p[k + 1] = base[k + 1] + Math.sin(totalT * 3 + k) * 0.4;
        }
        this.grit.geometry.attributes.position.needsUpdate = true;
    }

    /** Solar dust, the asteroid belt and passing comets */
    _space(t, totalT) {
        if (!this.dust) {
            const pos = new Float32Array(900 * 3);
            for (let k = 0; k < 900; k++) pos.set([Math.random() * 80 - 30, Math.random() * 40 - 20, Math.random() * 30 - 24], k * 3);
            const geo = new THREE.BufferGeometry();
            geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
            this.dust = new THREE.Points(geo, new THREE.PointsMaterial({
                color: 0xffc468, size: 0.16, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
            }));
            this.dust.frustumCulled = false;
            this.root.add(this.dust);
            this.dustBase = pos.slice();
            const rock = this._geo('rock', () => new THREE.DodecahedronGeometry(1, 0));
            const stone = this._mat(0x7a6a5a);
            this.belt = Array.from({ length: 110 }, (_, k) => this._mesh(this.root, rock, stone, 0, 0, 0, 0.15 + (k % 7) * 0.14));
            const head = new THREE.MeshBasicMaterial({ color: 0xe8f8ff, fog: false });
            const tail = new THREE.MeshBasicMaterial({ color: 0x70c0ff, transparent: true, opacity: 0.45, depthWrite: false, fog: false, blending: THREE.AdditiveBlending });
            const cone = new THREE.ConeGeometry(0.7, 12, 10, 1, true);
            this.comets = [0, 1].map(() => {
                const g = new THREE.Group();
                this._mesh(g, rock, head, 0, 0, 0, 0.55);
                this._mesh(g, cone, tail, 6, 0, 0).rotation.z = -Math.PI / 2;
                this.root.add(g);
                return g;
            });
        }
        // Dust blows outward from the Sun and thickens as you get closer
        const near = this._clamp01(t / this.duration), p = this.dust.geometry.attributes.position.array, base = this.dustBase;
        for (let k = 0; k < p.length; k += 3) {
            const x = ((base[k] + 30 - totalT * (4 + near * 10) - this._dist * 0.2) % 80 + 80) % 80 - 30;
            p[k] = x;
            p[k + 1] = base[k + 1] + x * 0.12;
        }
        this.dust.geometry.attributes.position.needsUpdate = true;
        this.dust.material.opacity = 0.2 + near * 0.7;

        // Icy debris beyond Neptune, then the belt between Jupiter and Mars
        const thick = Math.max(this._ease((14 - t) / 6), this._ease((14 - Math.abs(t - 90)) / 7));
        this.belt.forEach((m, k) => {
            m.visible = thick > 0.01;
            const x = ((k * 2.9 - this._dist * (0.6 + (k % 4) * 0.2)) % 100 + 100) % 100 - 40;
            const y = k % 3 === 0 ? -9 + (k % 5) * 0.6 : (k % 3 === 1 ? 8 + (k % 5) : (k % 17) - 8);
            m.position.set(x, y, -6 - (k % 11) * 2);
            m.scale.setScalar(Math.max(0.01, (0.15 + (k % 7) * 0.14) * thick));
            m.rotation.set(totalT * 0.5 + k, totalT * 0.3, k);
        });
        this.comets.forEach((c, k) => {
            const age = (t + k * 14) % 29;
            c.visible = age < 9;
            c.position.set(55 - age * 9, 16 - age * 1.3 - k * 4, -28 - k * 12);
            c.rotation.z = -0.14;
        });
    }

    /** Jump between planets: a wormhole of rings and stretched starlight */
    _jump(t) {
        if (!this.tunnel) {
            const ring = new THREE.TorusGeometry(10, 0.1, 6, 64), line = new THREE.BoxGeometry(1, 0.035, 0.035);
            const mat = () => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, fog: false });
            this.tunnelMat = mat();
            this.tunnel = new THREE.Group();
            this.root.add(this.tunnel);
            this.hoops = Array.from({ length: 12 }, () => {
                const h = this._mesh(this.tunnel, ring, this.tunnelMat);
                h.rotation.y = Math.PI / 2;
                return h;
            });
            this.lines = Array.from({ length: 90 }, () => this._mesh(this.tunnel, line, this.tunnelMat));
        }
        const i = Level10_Space.SCENES.findIndex((s, k) => k && Math.abs(t - s.at) < 3);
        this.tunnel.visible = i > 0;
        if (i < 0) return;
        const power = this._ease(1 - Math.abs(t - Level10_Space.SCENES[i].at) / 3);
        this.tunnelMat.opacity = power * 0.85;
        this.tunnelMat.color.set(Level10_Space.SCENES[i].detail[0]);
        this.hoops.forEach((h, k) => {
            h.position.x = 66 - ((t * 30 + k * 7) % 84);
            h.scale.setScalar(1 + Math.sin(k + t * 3) * 0.15);
            h.rotation.x = t * 2 + k * 0.4;
        });
        this.lines.forEach((l, k) => {
            const a = k * 2.4, r = 8 + (k % 7);
            l.position.set(50 - ((t * 60 + k * 13.7) % 80), Math.sin(a) * r, Math.cos(a) * r - 4);
            l.scale.x = 0.2 + power * (5 + k % 6);
        });
    }

    _quotes(t) {
        if (!this.signs) {
            this.signs = Level10_Space.QUOTES.map(([start, one, two]) => {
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
            q.mesh.position.x = 15 - age * 1.7;
        }
    }


    _applyTime(t, totalT) {
        const S = Level10_Space.SCENES, i = this._scene(t), prev = Math.max(0, i - 1);
        const u = i ? this._ease((t - S[i].at + 0.5) / 2.5) : 1;
        const glow = this.sky.glow.value.setHex(S[prev].glow).lerp((this._tmp || (this._tmp = new THREE.Color())).setHex(S[i].glow), u);
        const scene = this.ctx.scene;
        scene.fog.color.copy(glow).multiplyScalar(0.3);
        scene.fog.near = i === 4 ? 18 : 30;   // Mars dust closes in
        scene.fog.far = i === 4 ? 75 : 110;
        scene.background.copy(scene.fog.color);
        this.stars.rotation.y = this._dist * 0.0012;
        this._quotes(t);
        this.planets.forEach((p, k) => {
            const next = S[k + 1] ? S[k + 1].at : this.duration + 20;
            const come = this._ease((t - S[k].at + 0.5) / 4);   // grows out of the distance
            const go = this._ease((t - next + 3) / 3);          // falls away behind
            p.group.visible = come > 0.01 && go < 0.99;
            p.group.position.set(48 - (t - S[k].at) * 1.2 - go * 110, 2 - go * 12, -52 - (1 - come) * 40);
            p.group.scale.setScalar(Math.max(0.01, come * (1 - go * 0.6)));
            p.ball.rotation.y = totalT * 0.06;
        });
        // The Sun grows as you travel inward
        this.sun.position.set(62, 15, -62);
        this.sun.scale.setScalar(8 + 62 * Math.pow(this._clamp01(t / this.duration), 1.6));
        this._space(t, totalT);
        this._jump(t);
        this.sunBall.rotation.y = totalT * 0.04;
        this._marsDust(t, totalT);
        this._system(totalT);
    }

    _buildHalf(half, kind, edge, dir) {
        const rock = this._geo('rock', () => new THREE.DodecahedronGeometry(1, 0));
        const pole = this._geo('pole', () => new THREE.CylinderGeometry(1, 1, 1, 14));
        const ring = this._geo('ring', () => new THREE.TorusGeometry(1, 0.14, 8, 32));
        const cube = this._geo('cube', () => new THREE.BoxGeometry(1, 1, 1));
        const gem = this._geo('spike', () => new THREE.OctahedronGeometry(1));
        const puff = this._geo('puff', () => new THREE.IcosahedronGeometry(1, 2));
        const m = this.m, main = this.rockMats[this._tint], lit = this.iceMats[this._tint];
        const at = d => dir * (edge + d);
        const add = (...a) => this._mesh(half, ...a);
        half.userData.spin = [];
        if (kind === 'METEOR') {        // burning meteor with a hot core trail
            add(rock, main, 0, at(1.2), 0, 1.25, 1.2, 1.1);
            for (let j = 0; j < 9; j++) add(rock, j % 2 ? m.fire : m.ember, Math.sin(j) * 0.2, at(2.6 + j * 1.1), 0, 0.95 - j * 0.07);
        } else if (kind === 'ACID') {   // soft toxic cloud columns
            for (let j = 0; j < 10; j++) add(puff, j % 3 ? m.cloud : lit, Math.sin(j * 2.4) * 0.3, at(1 + j * 1.15), 0, 1.15, 0.95, 1);
        } else if (kind === 'SATELLITE') {
            add(cube, m.metal, 0, at(0.8), 0, 1.6, 1.6, 1.4);
            add(puff, m.lamp, 0, at(0.35), 0.6, 0.3);
            add(pole, m.metal, 0, at(6.5), 0, 0.14, 10, 0.14);
            for (let j = 0; j < 3; j++) for (const x of [-0.8, 0.8]) add(cube, m.panel, x, at(2.8 + j * 2.6), 0, 1.3, 2.2, 0.1);
        } else if (kind === 'MESA') {   // layered red canyon stacks
            for (let j = 0; j < 9; j++) add(pole, j % 2 ? main : lit, 0, at(0.6 + j * 1.2), 0, j ? 0.8 + (j % 3) * 0.25 : 1.15, 1.2, 1);
        } else if (kind === 'PISTON') { // heavy hammers
            add(cube, m.metal, 0, at(0.7), 0, 2.3, 1.4, 2);
            add(cube, m.fire, 0, at(0.1), 0, 2.32, 0.2, 2.02);
            add(pole, main, 0, at(7.5), 0, 0.55, 12, 0.55);
        } else if (kind === 'RINGS') {  // a tunnel of tilted ice hoops
            for (let j = 0; j < 6; j++) add(ring, j % 2 ? lit : main, 0, at(1.2 + j * 1.9), 0, 1.05).rotation.x = Math.PI / 2 + (j % 3 - 1) * 0.3;
            add(puff, lit, 0, at(0.4), 0, 0.4);
        } else if (kind === 'SHARDS') { // spinning crystal spears
            const spinner = new THREE.Group();
            half.add(spinner);
            half.userData.spin.push(spinner);
            this._mesh(spinner, gem, lit, 0, at(2), 0, 0.9, 2, 0.9);
            for (let j = 0; j < 8; j++) this._mesh(spinner, gem, j % 2 ? lit : main, Math.cos(j * 1.6) * 0.6, at(3.4 + j), Math.sin(j * 1.6) * 0.6, 0.45, 1.4, 0.45);
        } else {                        // wind turbines
            add(pole, m.metal, 0, at(6.2), 0, 0.3, 11.6, 0.3);
            for (let j = 0; j < 3; j++) {
                const rotor = new THREE.Group();
                rotor.position.y = at(0.7 + j * 3.4);
                half.add(rotor);
                half.userData.spin.push(rotor);
                for (let k = 0; k < 3; k++) this._mesh(rotor, cube, k ? lit : m.lamp, Math.cos(k * 2.09) * 0.6, 0, Math.sin(k * 2.09) * 0.6, 1.3, 0.22, 0.35).rotation.y = -k * 2.09;
                this._mesh(rotor, puff, main, 0, 0, 0, 0.45);
            }
        }
    }

    _spawn(x, t) {
        const i = this._scene(t), list = Level10_Space.SCENES[i].ob;
        const kind = list[Math.floor(this._rand() * list.length)];
        const gap = Level10_Space.GAP[i], edge = gap / 2;
        this._swing = -(this._swing || 1);
        const want = this._swing * (1.2 + this._rand() * 1.6);
        const gapY = Math.max(this.lastGapY - 2.5, Math.min(this.lastGapY + 2.5, want));
        this.lastGapY = gapY;

        this._tint = i;
        const group = new THREE.Group();
        const axis = this._axis(i);
        this._place(group, x, axis);
        this.root.add(group);
        const o = { group, kind, d: x, axis, at: Level10_Space.SCENES[i].at, gapY, baseY: gapY, sway: Level10_Space.SWAY[i], phase: this._rand() * 6.28, colliders: [], parts: {} };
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

    /** Each planet moves its obstacles differently. Gaps only ever widen, never shrink */
    _animate(o) {
        const x = o.d, t = this._now || 0;
        this._place(o.group, x, o.axis);
        // New planet: halves sweep in from off screen, nearest first
        const arrive = o.at ? 1 - this._ease((t - o.at + 0.5 - Math.max(0, x - 12) * 0.04) / 2) : 0;
        const grow = 1 - this._ease((34 - x) / 18);
        let y = o.baseY, open = 0, spin = 0;
        if (o.kind === 'ACID') open = 0.7 * (1 + Math.sin(x * 0.7 + o.phase));           // clouds breathe
        if (o.kind === 'SATELLITE') y += Math.sin(x * 0.5 + o.phase) * 0.8;              // orbiting traffic
        if (o.kind === 'PISTON') open = 2.6 * Math.pow(Math.max(0, Math.sin(x * 0.55)), 2); // slams shut
        if (o.kind === 'RINGS') y += Math.sin(x * 0.26) * 0.7;                            // one long wave
        if (o.kind === 'SHARDS') spin = x * 0.35 + o.phase;
        if (o.kind === 'TURBINE') spin = t * 3 + o.phase;
        for (const [half, dir] of [[o.parts.top, 1], [o.parts.bot, -1]]) {
            half.position.y = y + dir * (open + grow * 8 + arrive * 22);
            for (const part of half.userData.spin || []) part.rotation.y = spin * dir;
        }
        o.group.visible = x < 52 && t >= o.at - 0.5;
    }

    resetObstacles(startTime = 0) {
        for (const o of this.obstacles) this.root.remove(o.group);
        this.obstacles = [];
        this._seed = (80808 + Math.floor(startTime) * 997) >>> 0;
        this.lastGapY = 0.2;
        this._swing = 1;
        this._done = false;
        this._now = startTime;
        this.flightSpeed = this._speed(startTime);
        const xs = [];
        if (startTime > 0) xs.push(-22, -14, -6); // already passed, safely behind the UFO
        for (let k = 0; k < 6; k++) xs.push(16 + k * Level10_Space.SPACING);
        for (const x of xs) {
            const at = x > 0 ? this._arrive(startTime, x) : Math.max(0, startTime + x / this.flightSpeed);
            if (!this._turning(at)) this.obstacles.push(this._spawn(x, at));
        }
    }

    reset(startTime, lastCpIndex) {
        this._outroT = 0;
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
        this.flightSpeed = this._speed(curLevelTime);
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
                }
                right = Math.max(right, o.d);
                if (o.d < -60) {
                    this.root.remove(o.group);
                    this.obstacles.splice(i, 1);
                }
            }
            while (!this._done && right < 52) {
                right += Level10_Space.SPACING;
                const at = this._arrive(curLevelTime, right);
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

    /** Every planet has its own moving camera: [x, y, z, lookX, lookY, roll] */
    _shot(i, a) {
        const w = Math.sin(a * 0.45), c = Math.cos(a * 0.45), p = this._clamp01(a / 22.5);
        return [
            [-12 + p * 5, -2.5, 8 + p * 5, 10, 0.5, -0.05],                         // low skim, pushing out
            [-3 + w * 7, 1 + c * 2, 16 - w * w * 4, 6, 0, 0],                       // slow floating orbit
            [4 - p * 11, p * 2, 23 - p * 11, 4 + p * 5, 0, 0],                      // orbital view diving in
            [-9 + w, -3.5 + Math.sin(a * 9) * 0.08, 10, 9, 1, Math.sin(a * 2.3) * 0.06], // shaky storm cam
            [-6, -5 + p * 3, 14 - p * 3, 7, 1.5, 0.04],                             // looking up at the giant
            [-10, 8 - w * 2, 10 + w * 2, 8, -1.5, w * 0.08],                        // high glide over the rings
            [-5, 1, 15, 7, 0, 0.3 * Math.sin(a * 0.3)],                             // the world tips over
            [-13 + w * 2, 2 + w, 4.5 + c, 10, 0, w * 0.14]                          // close chase in the wind
        ][7 - i];
    }

    getCameraPose(dt, t) {
        if (this._crashAt === null && this._mode !== 'PAUSED') {
            const S = Level10_Space.SCENES, i = this._scene(t), a = t - S[i].at;
            let v = this._shot(i, a);
            const u = i ? this._ease(a / 3.5) : 1;
            if (u < 1) {
                const from = this._shot(i - 1, S[i].at - S[i - 1].at);
                v = v.map((n, k) => from[k] + (n - from[k]) * u);
            }
            this.curCamPos.set(v[0], v[1], v[2]);
            this.curCamLook.set(v[3], v[4], 0);
            this.curCamRoll = v[5];
        }
        return { pos: this.curCamPos.clone(), look: this.curCamLook, roll: this.curCamRoll };
    }

    _showQuote(show) {
        if (show && !this._quoteEl) {
            const el = document.createElement('div');
            el.textContent = '“Every world you crossed circles one small star. Keep exploring.”';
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
        if (!this._outroT) {
            this._ufoStart = ufoGroup.position.clone();
            this._mercuryStart = this.planets[7].group.position.clone();
        }
        this._outroT = Math.max(0.001, outroTimer);
        // The UFO leaves Mercury behind and flies off on its own way
        const k = Math.max(0, outroTimer);
        ufoGroup.position.copy(this._ufoStart).add(new THREE.Vector3(k * 3 + k * k * 4, k * k * 0.9, k * k * 0.8));
        ufoGroup.rotation.z += (0.05 - ufoGroup.rotation.z) * Math.min(1, dt * 3);
        if (outroTimer > 15.5 && outroTimer < this.outroTotalDuration - 0.2) this._showQuote(true);
    }

    getOutroCameraPose(dt, outroTimer) {
        const T = outroTimer || 0, turn = this._ease(T / 2.5), rise = this._ease((T - 0.5) / 8);
        const pos = this.curCamPos.clone().lerp(new THREE.Vector3(0, 62, 44), rise);
        // Look at the Sun first, then stay on it while pulling away
        const target = this._centre(T).add(new THREE.Vector3(0, 0, 8 * rise));
        const look = this.curCamLook.clone().lerp(target, turn);
        return { pos, look, roll: 0, snap: false };
    }

    getOutroText() { return { eyebrow: 'Chapter 10', title: 'Space' }; }
    getPhaseName(t) { return Level10_Space.SCENES[this._scene(t)].name; }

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

window.LevelRegistry.register(Level10_Space);