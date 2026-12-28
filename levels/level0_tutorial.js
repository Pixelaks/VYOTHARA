/**
 * ============================================================================
 * VYOTHARA  |  TUTORIAL: FLIGHT TRAINING (levels/level0_tutorial.js)
 * 20s calm green-morning onboarding level using the continuous Main Menu music.
 * A 3D green valley, mossy gates and continuous-tap gravity prompts.
 * ============================================================================
 */
class Level0_Tutorial {
    static META = {
        id: 'level_0',
        number: 0,
        title: 'Flight Training',
        duration: 20.0,
        gemTimes: [12.5, 99.0, 99.0],
        flightSpeed: 4.3
    };

    constructor(ctx) {
        this.ctx = ctx;
        this.root = new THREE.Group();
        this.ctx.scene.add(this.root);

        this.duration = Level0_Tutorial.META.duration;
        this.gemTimes = Level0_Tutorial.META.gemTimes;
        this.flightSpeed = Level0_Tutorial.META.flightSpeed;
        this.obstacleSpacing = 12.5;

        this.obstacles = [];
        this.gems = [];
        this.allObstaclesSpawned = false;
        this._fallHintShown = false;
        this._geos = {};

        // Scripted freeze-frame tutorial cues (teaches continuous tapping when falling)
        this._cues = [
            { time: 1.6,  done: false, title: 'KEEP TAPPING!',      sub: 'Gravity pulls you down. Keep tapping to stay in the air.' },
            { time: 5.2,  done: false, title: 'TAP IN RHYTHM',      sub: 'Tap again whenever your UFO starts to drop.' },
            { time: 10.6, done: false, title: 'COLLECT THE GEM',    sub: 'Relic Gems save checkpoints and earn bonus stars.' }
        ];

        this.bgmVolume = 0.7;
        this.bgm = new Audio('music/Tutorial.mp3');
        this.bgm.preload = 'auto';
        this.bgm.loop = true;
        this.bgm.volume = this.bgmVolume;

        this._dustTex = this._createGlowTex();
        this._initMaterials();
        this._initSkyAndSun();
        this._initFloatingSanctuary();
        this._initBirdsAndStardust();
        this.resetObstacles();
    }

    _geo(key, make) {
        return this._geos[key] || (this._geos[key] = make());
    }

    _clamp01(v) { return Math.min(1, Math.max(0, v)); }
    _easeOutCubic(t) { return 1 - Math.pow(1 - t, 3); }

    _paint(w, h, draw) {
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        draw(c.getContext('2d'));
        const t = new THREE.CanvasTexture(c);
        t.wrapS = THREE.RepeatWrapping;
        return t;
    }

    _createGlowTex() {
        return this._paint(64, 64, (g) => {
            const grad = g.createRadialGradient(32, 32, 2, 32, 32, 30);
            grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
            grad.addColorStop(0.4, 'rgba(255, 255, 255, 0.6)');
            grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
            g.fillStyle = grad;
            g.fillRect(0, 0, 64, 64);
        });
    }

    _initMaterials() {
        const std = (color, emissive = 0x000000) => new THREE.MeshStandardMaterial({ color, emissive, roughness: 0.85, metalness: 0 });
        this.matStem = std(0x2f7a55, 0x06180f);
        this.matMoss = std(0x6fb84a, 0x122808);
        this.matCream = std(0xf2ead0, 0x2a2616);
        this.matCrystal = new THREE.MeshBasicMaterial({ color: 0xfff6c0 });
    }

    _initSkyAndSun() {
        const fog = 0x8fb89a;
        this.ctx.scene.fog.color.setHex(fog);
        this.ctx.scene.background.setHex(fog);
        this.ctx.scene.fog.near = 34;
        this.ctx.scene.fog.far = 135;

        this.root.add(new THREE.HemisphereLight(0xdfeee0, 0x1f4028, 0.5));
        const key = new THREE.DirectionalLight(0xffe6b0, 0.4);
        key.position.set(-8, 16, 14);
        this.root.add(key);

        const sky = new THREE.Mesh(
            new THREE.SphereGeometry(118, 24, 16),
            new THREE.ShaderMaterial({
                uniforms: {
                    top: { value: new THREE.Color(0x3f8f9a) },
                    horizon: { value: new THREE.Color(0xb4d4a4) }
                },
                side: THREE.BackSide,
                depthWrite: false,
                vertexShader: 'varying float h; void main(){ h = normalize(position).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
                fragmentShader: 'uniform vec3 top; uniform vec3 horizon; varying float h; void main(){ gl_FragColor = vec4(mix(horizon, top, smoothstep(-0.05, 0.5, h)), 1.0); }'
            })
        );
        sky.renderOrder = -10;
        this.root.add(sky);

        this.sun = new THREE.Sprite(new THREE.SpriteMaterial({ map: this._dustTex, color: 0xffe9a0, transparent: true, opacity: 0.6, depthWrite: false, fog: false }));
        this.sun.position.set(30, 12, -55);
        this.sun.scale.set(24, 24, 1);
        this.root.add(this.sun);
    }

    /** A real 3D valley: meadow, river, forest, rolling hills, peaks and morning mist */
    _initFloatingSanctuary() {
        const matCache = {};
        const smooth = color => matCache[color] || (matCache[color] = new THREE.MeshLambertMaterial({ color: new THREE.Color(color).multiplyScalar(0.62) }));
        const flat = (parent, w, d, color, y, z) => {
            const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), smooth(color));
            m.rotation.x = -Math.PI / 2;
            m.position.set(60, y, z);
            parent.add(m);
        };
        flat(this.root, 600, 320, 0x7dba55, -7.6, -60);   // meadow
        flat(this.root, 600, 6.4, 0xd9d3a4, -7.56, -9);   // sandy bank
        flat(this.root, 600, 5, 0x68c4cc, -7.52, -9);     // river

        const ball = new THREE.IcosahedronGeometry(1, 2);
        const smallBall = new THREE.IcosahedronGeometry(1, 1);
        const cone = new THREE.ConeGeometry(1, 1, 7);
        const trunk = new THREE.CylinderGeometry(0.6, 1, 1, 7);
        const dummy = new THREE.Object3D();

        // The same seeded chunk is built three times, so scrolling never shows a seam
        this.chunks = [-1, 0, 1].map(n => {
            const chunk = new THREE.Group();
            chunk.position.x = n * 90;
            let seed = 41;
            const rand = (a, b) => {
                seed = (seed * 16807) % 2147483647;
                return a + (seed / 2147483647) * (b - a);
            };
            const scatter = (geo, color, items) => {
                const mesh = new THREE.InstancedMesh(geo, smooth(color), items.length);
                items.forEach(([x, y, z, sx, sy, sz], i) => {
                    dummy.position.set(x, y, z);
                    dummy.scale.set(sx, sy, sz);
                    dummy.updateMatrix();
                    mesh.setMatrixAt(i, dummy.matrix);
                });
                mesh.frustumCulled = false;
                chunk.add(mesh);
            };
            const many = (count, make) => Array.from({ length: count }, (_, i) => make(i));

            const peaks = many(5, i => [i * 18 + rand(-4, 4), rand(14, 26), rand(-105, -85), rand(13, 20)]);
            scatter(cone, 0x6f9ea6, peaks.map(([x, h, z, r]) => [x, -8 + h / 2, z, r, h, r]));
            scatter(cone, 0xf6fbf4, peaks.map(([x, h, z, r]) => [x, -8 + h * 0.86, z, r * 0.29, h * 0.29, r * 0.29]));
            for (const [color, z] of [[0x5fa45c, -52], [0x72b650, -37]]) {
                scatter(ball, color, many(6, i => [i * 15 + rand(-4, 4), -9, z + rand(-5, 5), rand(10, 16), rand(3.5, 7), rand(7, 10)]));
            }

            // round trees and pines, in front of the hills
            const trees = many(34, () => [rand(0, 90), rand(-30, -13), rand(0.8, 1.5)]);
            scatter(trunk, 0x8a5c38, trees.map(([x, z, k]) => [x, -7.6 + k, z, 0.3 * k, 2 * k, 0.3 * k]));
            const crown = (dx, dy, r) => trees.map(([x, z, k]) => [x + dx * k, -7.6 + dy * k, z, r * k, r * 1.05 * k, r * k]);
            scatter(ball, 0x3f9a4c, crown(0, 2.6, 1.25));
            scatter(ball, 0x55b052, crown(-0.7, 2.1, 0.85));
            scatter(ball, 0x8fce55, crown(0.45, 3.2, 0.8));
            scatter(cone, 0x2c7a52, many(40, () => {
                const h = rand(2.5, 5);
                return [rand(0, 90), -7.6 + h / 2, rand(-48, -27), h * 0.3, h, h * 0.3];
            }));

            // bushes, stones, grass and flowers close to the path
            scatter(smallBall, 0x4fa348, many(26, () => [rand(0, 90), -7.6, rand(-5, 8), rand(0.5, 1.2), rand(0.4, 0.9), rand(0.5, 1)]));
            scatter(smallBall, 0xcfccba, many(22, () => [rand(0, 90), -7.55, rand(-12.8, -5.4), rand(0.2, 0.6), rand(0.15, 0.4), 0.4]));
            const clear = () => (rand(0, 1) < 0.65 ? rand(-4.5, 11) : rand(-24, -13)); // keeps off the river
            scatter(cone, 0x5da83e, many(650, () => [rand(0, 90), -7.3, clear(), 0.09, rand(0.3, 0.75), 0.09]));
            for (const color of [0xffffff, 0xffd94a, 0xff9fb8]) {
                scatter(smallBall, color, many(75, () => [rand(0, 90), -7.2, clear(), 0.11, 0.09, 0.11]));
            }

            // soft ground mist between the layers
            const mist = new THREE.SpriteMaterial({ map: this._dustTex, color: 0xb8d8bc, transparent: true, opacity: 0.18, depthWrite: false });
            for (let i = 0; i < 9; i++) {
                const puff = new THREE.Sprite(mist);
                puff.position.set(i * 10 + rand(-3, 3), rand(-6.8, -5.2), i % 2 ? rand(-46, -32) : rand(-24, -12));
                puff.scale.set(rand(18, 26), rand(3, 5), 1);
                chunk.add(puff);
            }
            this.root.add(chunk);
            return chunk;
        });
    }

    /** Just three slow clouds and a few drifting specks: calm on purpose */
    _initBirdsAndStardust() {
        const cloudMat = new THREE.SpriteMaterial({ map: this._dustTex, transparent: true, opacity: 0.75, depthWrite: false, fog: false });
        this.clouds = [0, 1, 2].map(i => {
            const cloud = new THREE.Sprite(cloudMat);
            cloud.position.set(-12 + i * 26, 8 + (i % 2) * 3, -44);
            cloud.scale.set(20, 6, 1);
            this.root.add(cloud);
            return cloud;
        });

        const count = 35;
        const arr = new Float32Array(count * 3);
        for (let i = 0; i < count; i++) {
            arr[i * 3] = Math.random() * 68 - 34;
            arr[i * 3 + 1] = Math.random() * 16 - 7;
            arr[i * 3 + 2] = -3 - Math.random() * 10;
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
        this.stardust = new THREE.Points(geo, new THREE.PointsMaterial({
            map: this._dustTex, color: 0xfffbd0, size: 0.24, transparent: true, opacity: 0.8, depthWrite: false
        }));
        this.stardust.frustumCulled = false;
        this.root.add(this.stardust);

        const wing = new THREE.CircleGeometry(0.24, 12);
        const colors = [0xffffff, 0xffd84a, 0xff9ab8];
        this.butterflies = [0, 1, 2, 3, 4].map(i => {
            const g = new THREE.Group();
            const mat = new THREE.MeshBasicMaterial({ color: colors[i % 3], side: THREE.DoubleSide });
            const wings = [-1, 1].map(side => {
                const hinge = new THREE.Group();
                const w = new THREE.Mesh(wing, mat);
                w.rotation.x = Math.PI / 2;
                w.position.z = side * 0.23;
                hinge.add(w);
                g.add(hinge);
                return hinge;
            });
            this.root.add(g);
            return { g, wings, x: -14 + i * 9, y: -3 + (i % 3) * 2.6, z: -4 - (i % 3) * 2 };
        });

    }

    /** Living pillars: turning vines, swaying buds and a flower that blooms as you near */
    _createGate(xPos, gapY) {
        const group = new THREE.Group();
        group.position.set(xPos, 0, 0);
        this.root.add(group);

        const gap = 5.4; // Generous training gap
        const barH = 14.0;
        const edge = gap * 0.5;
        const colliders = [];
        const parts = {};
        const stem = this._geo('stem', () => new THREE.CylinderGeometry(0.85, 0.85, 1, 24));
        const lip = this._geo('lip', () => new THREE.CylinderGeometry(1.08, 1.08, 0.55, 24));
        const ball = this._geo('ball', () => new THREE.SphereGeometry(1, 14, 10));
        const hoop = this._geo('hoop', () => new THREE.TorusGeometry(1.45, 0.05, 8, 40));
        const matHeart = this.matHeart || (this.matHeart = new THREE.MeshBasicMaterial({ color: 0xffc830 }));
        const matPetal = this.matPetal || (this.matPetal = new THREE.MeshBasicMaterial({ color: 0xfffaf0 }));

        const tuft = this._geo('tuft', () => new THREE.IcosahedronGeometry(1, 2));
        for (const [dx, dz, r] of [[-1, 0.6, 0.85], [0.9, 0.9, 0.7], [0.3, -0.9, 0.9]]) {
            const bush = new THREE.Mesh(tuft, this.matMoss);
            bush.position.set(dx, -7.4, dz);
            bush.scale.set(r, r * 0.75, r);
            group.add(bush);
        }

        for (const dir of [1, -1]) {
            const half = new THREE.Group();
            const add = (parent, geo, mat, x, y, z, sx = 1, sy = sx, sz = sx) => {
                const m = new THREE.Mesh(geo, mat);
                m.position.set(x, y, z);
                m.scale.set(sx, sy, sz);
                parent.add(m);
                return m;
            };
            add(half, stem, this.matStem, 0, dir * (edge + 0.5 + barH * 0.5), 0, 1, barH, 1);
            add(half, lip, this.matMoss, 0, dir * (edge + 0.28), 0);
            add(half, lip, this.matCream, 0, dir * (edge + 0.72), 0, 0.9, 0.3, 0.9);

            const vine = new THREE.Group();
            half.add(vine);
            const leafDummy = new THREE.Object3D();
            const mossLeaves = new THREE.InstancedMesh(ball, this.matMoss, 11);
            const creamBuds = new THREE.InstancedMesh(ball, this.matCream, 11);
            let mIdx = 0, cIdx = 0;
            for (let j = 0; j < 22; j++) {
                const a = j * 0.85;
                const s = j % 2 === 0 ? 1 : 0.55;
                leafDummy.position.set(Math.cos(a) * 0.95, dir * (edge + 1.2 + j * 0.42), Math.sin(a) * 0.95);
                leafDummy.rotation.set(0, -a, 0.5 * dir);
                leafDummy.scale.set(0.34 * s, 0.11 * s, 0.2 * s);
                leafDummy.updateMatrix();
                if (j % 2 === 0) mossLeaves.setMatrixAt(mIdx++, leafDummy.matrix);
                else creamBuds.setMatrixAt(cIdx++, leafDummy.matrix);
            }
            vine.add(mossLeaves, creamBuds);

            const hoopRing = add(half, hoop, this.matCrystal, 0, dir * (edge + 0.75), 0);

            const flower = new THREE.Group();
            flower.position.set(0, dir * (edge + 0.62), 1.2);
            half.add(flower);
            for (let p = 0; p < 7; p++) {
                const a = p / 7 * Math.PI * 2;
                add(flower, ball, matPetal, Math.cos(a) * 0.36, Math.sin(a) * 0.36, 0, 0.28, 0.16, 0.08).rotation.z = a;
            }
            add(flower, ball, matHeart, 0, 0, 0.08, 0.2);

            Object.assign(half.userData, { dir, vine, flower, hoopRing });
            group.add(half);
            const col = new THREE.Object3D();
            col.position.set(0, dir * (edge + barH * 0.5), 0);
            half.add(col);
            colliders.push({ mesh: col, hx: 1.05, hy: barH * 0.5, hz: 1.05 });

            if (dir > 0) parts.top = half;
            else parts.bot = half;
        }

        const obs = { group, gapY, baseY: gapY, colliders, parts, phase: xPos * 0.25 };
        this._animateGate(obs, 0);
        return obs;
    }

    _animateGate(obs, totalT) {
        const x = obs.group.position.x;
        obs.group.visible = x < 46 && x > -16;
        if (!obs.group.visible) return;
        const intro = this._clamp01((36 - x) / 14);
        // glide in with a small springy overshoot
        const u = intro - 1;
        const e = 1 + 2.2 * u * u * u + 1.2 * u * u;
        const breathe = Math.sin(totalT * 1.8 + obs.phase) * 0.18 * intro;

        obs.parts.top.position.y = obs.baseY + 6.5 * (1 - e) + breathe;
        obs.parts.bot.position.y = obs.baseY - 6.5 * (1 - e) - breathe;

        const bloom = this._easeOutCubic(this._clamp01((22 - x) / 10));
        for (const half of [obs.parts.top, obs.parts.bot]) {
            const d = half.userData;
            d.vine.rotation.y = d.dir * totalT * 0.7;
            d.flower.rotation.z = d.dir * totalT * 0.6;
            d.flower.scale.setScalar(0.25 + bloom * (0.85 + Math.sin(totalT * 4 + obs.phase) * 0.06));
            d.hoopRing.rotation.set(Math.PI / 2 + Math.sin(totalT * 1.7 + obs.phase) * 0.14, Math.cos(totalT * 1.3) * 0.1, 0);
            d.hoopRing.scale.setScalar(1 + Math.sin(totalT * 3 + obs.phase) * 0.04);
        }

    }

    _spawnTrainingGem(xPos, yPos) {
        const g = new THREE.Group();
        const core = new THREE.Mesh(
            new THREE.OctahedronGeometry(0.65, 0),
            new THREE.MeshStandardMaterial({ color: 0xffd24d, emissive: 0xb86d0a, emissiveIntensity: 0.9, metalness: 0.5, roughness: 0.2 })
        );
        core.scale.set(0.85, 1.25, 0.85);
        g.add(core);
        g.add(new THREE.Mesh(new THREE.TorusGeometry(0.92, 0.05, 8, 24), this.matCrystal));
        g.position.set(xPos, yPos, 0);
        this.root.add(g);
        this.gems.push({ mesh: g, baseY: yPos, index: 0 });
    }

    _syncMusic(mode) {
        if (!this.ctx.audio || !this.ctx.audio.enabled) {
            if (!this.bgm.paused) this.bgm.pause();
            return;
        }
        if (mode === 'PLAYING' || mode === 'READY' || mode === 'TUTORIAL_FREEZE') {
            this.bgm.volume = this.bgmVolume;
            if (this.bgm.paused) this.bgm.play().catch(() => {});
        } else if (!this.bgm.paused) {
            this.bgm.pause();
        }
    }

    reset() {
        this.bgm.pause();
        try { this.bgm.currentTime = 0; } catch (_) {}
        this._cues.forEach(c => { c.done = false; });
        this._fallHintShown = false;
        this.gems.forEach(g => this.root.remove(g.mesh));
        this.gems = [];
        this.resetObstacles();
    }

    resetObstacles() {
        for (const o of this.obstacles) this.root.remove(o.group);
        this.obstacles = [];
        this.allObstaclesSpawned = true;

        const layout = [
            { x: 20.0, y: 0.7 },
            { x: 33.0, y: -0.6 },
            { x: 46.0, y: 1.0 },
            { x: 59.0, y: 0.0 },
            { x: 72.0, y: 0.6 }
        ];
        for (const item of layout) {
            this.obstacles.push(this._createGate(item.x, item.y));
        }
        this._spawnTrainingGem(46.0, 1.0);
    }

    destroy() {
        this.bgm.pause();
        this.ctx.scene.fog.near = 16;
        this.ctx.scene.fog.far = 66;
        this.ctx.scene.remove(this.root);
    }

    getPhaseName(t) {
        if (t < 7.5) return 'FLIGHT BASICS';
        if (t < 14.0) return 'RELIC GEMS';
        return 'FREE FLIGHT';
    }

    hasPassedLastBuilding() {
        return this.obstacles.length > 0 && this.obstacles.every(o => o.group.position.x < -3.0);
    }

    update(dt, totalT, mode, curLevelTime, playerY, invuln) {
        this._syncMusic(mode);
        if (mode !== 'PAUSED' && mode !== 'TUTORIAL_FREEZE') {
            for (const chunk of this.chunks) {
                chunk.position.x -= this.flightSpeed * 0.45 * dt;
                if (chunk.position.x < -135) chunk.position.x += 270;
                chunk.visible = chunk.position.x > -115 && chunk.position.x < 120;
            }
            for (const cloud of this.clouds) {
                cloud.position.x -= 0.5 * dt;
                if (cloud.position.x < -45) cloud.position.x += 105;
            }
            for (const b of this.butterflies) {
                b.x -= 1.1 * dt;
                if (b.x < -18) b.x += 48;
                b.g.position.set(b.x, b.y + Math.sin(totalT * 1.8 + b.z) * 0.7, b.z);
                const flap = Math.sin(totalT * 13 + b.z) * 0.9;
                b.wings[0].rotation.x = flap;
                b.wings[1].rotation.x = -flap;
            }
            const arr = this.stardust.geometry.attributes.position.array;
            for (let i = 0; i < arr.length; i += 3) {
                arr[i] -= 0.8 * dt;
                arr[i + 1] += Math.sin(totalT + i) * 0.25 * dt;
                if (arr[i] < -34) arr[i] += 68;
            }
            this.stardust.geometry.attributes.position.needsUpdate = true;
        }

        let hitObstacle = false;
        if (mode === 'PLAYING') {
            // 1. Scripted freeze-frame cues
            for (const cue of this._cues) {
                if (!cue.done && curLevelTime >= cue.time) {
                    cue.done = true;
                    if (typeof window.triggerTutorialFreeze === 'function') {
                        window.triggerTutorialFreeze(cue.title, cue.sub);
                    }
                    break;
                }
            }

            // 2. Dynamic fall-recovery cue if the player lets the UFO drop low
            if (!this._fallHintShown && curLevelTime > 2.4 && curLevelTime < 16.5 && playerY < -2.6) {
                this._fallHintShown = true;
                if (typeof window.triggerTutorialFreeze === 'function') {
                    window.triggerTutorialFreeze(
                        'TAP REPEATEDLY!',
                        'Keep tapping whenever your UFO falls to climb back up'
                    );
                }
            }

            for (let i = this.obstacles.length - 1; i >= 0; i--) {
                const o = this.obstacles[i];
                o.group.position.x -= this.flightSpeed * dt;
                this._animateGate(o, totalT);
                if (invuln <= 0 && window.ITF_SHARED.checkExactOBBCollision(o, playerY)) {
                    hitObstacle = true;
                    break;
                }
            }

            for (let i = this.gems.length - 1; i >= 0; i--) {
                const g = this.gems[i];
                g.mesh.position.x -= this.flightSpeed * dt;
                g.mesh.position.y = g.baseY + Math.sin(totalT * 3.0) * 0.18;
                g.mesh.rotation.y += dt * 2.5;

                const p = g.mesh.position;
                const dy = p.y - playerY;
                if (p.x * p.x + dy * dy + p.z * p.z < 2.6) {
                    this.ctx.onGemCollected(g.index);
                    this.root.remove(g.mesh);
                    this.gems.splice(i, 1);
                }
            }
        }
        return hitObstacle;
    }
}

window.LevelRegistry.register(Level0_Tutorial);
