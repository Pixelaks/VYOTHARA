/**
 * ============================================================================
 * VYOTHARA  |  TUTORIAL: FLIGHT TRAINING (levels/level0_tutorial.js)
 * 20s visually rich onboarding level using the continuous Main Menu music.
 * Features floating sky islands, volumetric sunbeams, soaring birds,
 * animated temple gates, and continuous-tap gravity prompts.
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
        this.bgIslands = [];
        this.bgRings = [];
        this.birds = [];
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

    _createGlowTex() {
        const c = document.createElement('canvas');
        c.width = c.height = 64;
        const g = c.getContext('2d');
        const grad = g.createRadialGradient(32, 32, 2, 32, 32, 30);
        grad.addColorStop(0, 'rgba(255, 248, 220, 1)');
        grad.addColorStop(0.45, 'rgba(255, 206, 120, 0.65)');
        grad.addColorStop(1, 'rgba(255, 165, 70, 0)');
        g.fillStyle = grad;
        g.fillRect(0, 0, 64, 64);
        return new THREE.CanvasTexture(c);
    }

    _initMaterials() {
        const std = (color, emissive = 0x000000, extra = {}) => new THREE.MeshStandardMaterial(
            Object.assign({ color, emissive, roughness: 0.42, metalness: 0.25 }, extra));

        this.matMarble = std(0x28364d, 0x0a101c, { roughness: 0.38, metalness: 0.28 });
        this.matDarkRock = std(0x1b2436, 0x070b14, { roughness: 0.68, metalness: 0.12 });
        this.matGold = std(0xebbd63, 0x5c3908, { roughness: 0.24, metalness: 0.78 });
        this.matCrystal = new THREE.MeshBasicMaterial({ color: 0x7ae8ff });
        this.matRuneGlow = new THREE.MeshBasicMaterial({ color: 0xffe08a });
        this.matBird = new THREE.MeshBasicMaterial({ color: 0xfff5e0, side: THREE.DoubleSide });
    }

    _initSkyAndSun() {
        const th = { top: 0x0f1a33, horizon: 0xd98a6c, fog: 0x3b3552 };
        this.ctx.scene.fog.color.setHex(th.fog);
        this.ctx.scene.background.setHex(th.fog);
        this.ctx.scene.fog.near = 20;
        this.ctx.scene.fog.far = 90;

        this.hemi = new THREE.HemisphereLight(0xffe6cc, 0x1d2540, 0.95);
        this.root.add(this.hemi);
        this.key = new THREE.DirectionalLight(0xffd299, 1.2);
        this.key.position.set(14, 20, 16);
        this.root.add(this.key);
        this.rim = new THREE.DirectionalLight(0x7cc8ff, 0.55);
        this.rim.position.set(-14, -8, 12);
        this.root.add(this.rim);

        // Twilight-to-golden-hour gradient sky dome
        const sky = new THREE.Mesh(
            new THREE.SphereGeometry(118, 24, 16),
            new THREE.ShaderMaterial({
                uniforms: {
                    top: { value: new THREE.Color(th.top) },
                    horizon: { value: new THREE.Color(th.horizon) }
                },
                side: THREE.BackSide,
                depthWrite: false,
                vertexShader: 'varying float h; void main(){ h = normalize(position).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
                fragmentShader: 'uniform vec3 top; uniform vec3 horizon; varying float h; void main(){ gl_FragColor = vec4(mix(horizon, top, smoothstep(-0.18, 0.62, h)), 1.0); }'
            })
        );
        this.root.add(sky);

        // Radiant celestial sun & outer halo
        this.sun = new THREE.Mesh(
            new THREE.CircleGeometry(8.5, 48),
            new THREE.MeshBasicMaterial({ color: 0xfff0cc, fog: false })
        );
        this.sun.position.set(34, 8.5, -62);
        this.sun.rotation.y = -0.35;
        this.root.add(this.sun);

        const halo = new THREE.Mesh(
            new THREE.RingGeometry(9.0, 13.5, 48),
            new THREE.MeshBasicMaterial({ color: 0xffc880, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, fog: false, side: THREE.DoubleSide })
        );
        halo.position.copy(this.sun.position);
        halo.rotation.copy(this.sun.rotation);
        this.root.add(halo);

        // Diagonal golden volumetric sunbeams
        const beamMat = new THREE.MeshBasicMaterial({
            color: 0xffd9a0, transparent: true, opacity: 0.08,
            blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false
        });
        for (let i = 0; i < 6; i++) {
            const beam = new THREE.Mesh(new THREE.PlaneGeometry(5.5, 48), beamMat);
            beam.position.set(-14 + i * 12, 4, -18 - (i % 3) * 5);
            beam.rotation.z = -0.32;
            this.root.add(beam);
        }

        // Shimmering mist-sea far below
        const mistSea = new THREE.Mesh(
            new THREE.PlaneGeometry(200, 90),
            new THREE.MeshStandardMaterial({ color: 0x26223b, emissive: 0x1c152b, roughness: 0.22, metalness: 0.72 })
        );
        mistSea.rotation.x = -Math.PI * 0.5;
        mistSea.position.set(16, -8.5, -12);
        this.root.add(mistSea);
    }

    _initFloatingSanctuary() {
        // Floating sky islands with crystal cores & miniature temple arches
        const rockGeo = this._geo('islandRock', () => new THREE.ConeGeometry(2.6, 3.8, 7));
        const topGeo = this._geo('islandTop', () => new THREE.CylinderGeometry(2.6, 2.4, 0.45, 7));
        const archGeo = this._geo('miniArch', () => new THREE.TorusGeometry(1.1, 0.14, 6, 18, Math.PI));

        for (let i = 0; i < 9; i++) {
            const g = new THREE.Group();
            const rock = new THREE.Mesh(rockGeo, this.matDarkRock);
            rock.rotation.x = Math.PI;
            rock.position.y = -2.0;
            g.add(rock);

            const cap = new THREE.Mesh(topGeo, this.matMarble);
            g.add(cap);

            // Glowing crystal tip underneath the island
            const tip = new THREE.Mesh(this._geo('octa', () => new THREE.OctahedronGeometry(0.55, 0)), this.matCrystal);
            tip.position.y = -4.2;
            g.add(tip);

            // Ruined golden arch on top of alternating islands
            if (i % 2 === 0) {
                const arch = new THREE.Mesh(archGeo, this.matGold);
                arch.position.y = 1.4;
                g.add(arch);
                const pGeo = this._geo('miniCol', () => new THREE.BoxGeometry(0.24, 1.4, 0.24));
                const p1 = new THREE.Mesh(pGeo, this.matMarble);
                p1.position.set(-1.1, 0.8, 0);
                const p2 = new THREE.Mesh(pGeo, this.matMarble);
                p2.position.set(1.1, 0.8, 0);
                g.add(p1, p2);
            }

            const sc = 0.65 + (i % 3) * 0.28;
            g.scale.setScalar(sc);
            g.position.set(-18 + i * 13.5, -3.5 + (i % 4) * 2.4, -13 - (i % 3) * 7);
            this.root.add(g);
            this.bgIslands.push({ group: g, baseY: g.position.y, phase: i * 1.1, parallax: 0.22 + (i % 3) * 0.08 });
        }

        // Giant counter-rotating gilded astrolabe rings in the distance
        const ringGeo = this._geo('astroRing', () => new THREE.TorusGeometry(5.2, 0.11, 8, 36));
        const innerRingGeo = this._geo('astroInner', () => new THREE.TorusGeometry(3.8, 0.06, 8, 32));
        for (let i = 0; i < 5; i++) {
            const g = new THREE.Group();
            const r1 = new THREE.Mesh(ringGeo, this.matGold);
            const r2 = new THREE.Mesh(innerRingGeo, this.matRuneGlow);
            r2.rotation.x = 0.8;
            g.add(r1, r2);
            g.position.set(-10 + i * 20, (i % 2 === 0 ? 3.2 : -1.5), -22 - (i % 2) * 8);
            this.root.add(g);
            this.bgRings.push({ group: g, r1, r2, speed: 0.35 + i * 0.08 });
        }
    }

    _initBirdsAndStardust() {
        // Soaring flock of luminous white-gold birds
        const wingGeo = new THREE.PlaneGeometry(0.45, 0.16);
        wingGeo.translate(0.22, 0, 0);
        for (let i = 0; i < 8; i++) {
            const g = new THREE.Group();
            const l = new THREE.Mesh(wingGeo, this.matBird);
            const r = new THREE.Mesh(wingGeo, this.matBird);
            r.scale.x = -1;
            g.add(l, r);
            g.position.set(-14 + i * 7.5, 2.5 + (i % 3) * 1.6, -9 - (i % 4) * 3);
            this.root.add(g);
            this.birds.push({ g, l, r, baseY: g.position.y, phase: i * 0.9, speed: 1.8 + (i % 3) * 0.4 });
        }

        // Drifting golden stardust
        const count = 180;
        const arr = new Float32Array(count * 3);
        for (let i = 0; i < count; i++) {
            arr[i * 3] = (Math.random() - 0.5) * 68;
            arr[i * 3 + 1] = Math.random() * 20 - 8;
            arr[i * 3 + 2] = (Math.random() - 0.5) * 26;
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
        this.stardust = new THREE.Points(geo, new THREE.PointsMaterial({
            map: this._dustTex, size: 0.48, transparent: true, opacity: 0.82,
            blending: THREE.AdditiveBlending, depthWrite: false
        }));
        this.stardust.frustumCulled = false;
        this.root.add(this.stardust);
    }

    /** Ornate sculpted temple gate that assembles smoothly as you approach */
    _createGate(xPos, gapY) {
        const group = new THREE.Group();
        group.position.set(xPos, 0, 0);
        this.root.add(group);

        const gap = 5.4; // Generous training gap
        const barH = 14.0;
        const edge = gap * 0.5;
        const colliders = [];
        const parts = {};
        const colGeo = this._geo('gateCyl', () => new THREE.CylinderGeometry(0.92, 1.02, 1, 12));
        const shardGeo = this._geo('gateShard', () => new THREE.OctahedronGeometry(0.32, 0));

        for (const dir of [1, -1]) {
            const half = new THREE.Group();

            // Fluted marble column
            const body = new THREE.Mesh(colGeo, this.matMarble);
            body.scale.set(1, barH, 1);
            body.position.y = dir * (edge + barH * 0.5 + 0.35);
            half.add(body);

            // Layered gilded lotus capital & glowing rune band
            const cap1 = new THREE.Mesh(this._geo('cap1', () => new THREE.BoxGeometry(2.35, 0.28, 2.35)), this.matGold);
            cap1.position.y = dir * (edge + 0.2);
            half.add(cap1);

            const rune = new THREE.Mesh(this._geo('rune', () => new THREE.BoxGeometry(2.15, 0.14, 2.15)), this.matRuneGlow);
            rune.position.y = dir * (edge + 0.52);
            half.add(rune);

            const cap2 = new THREE.Mesh(this._geo('cap2', () => new THREE.BoxGeometry(2.25, 0.2, 2.25)), this.matGold);
            cap2.position.y = dir * (edge + 1.5);
            half.add(cap2);

            // Orbiting gilded energy ring around each pillar capital
            const orbitRing = new THREE.Mesh(
                this._geo('gateOrbit', () => new THREE.TorusGeometry(1.55, 0.045, 8, 28)),
                this.matGold
            );
            orbitRing.rotation.x = Math.PI * 0.5;
            orbitRing.position.y = dir * (edge + 0.52);
            half.add(orbitRing);
            half.userData.orbitRing = orbitRing;
            half.userData.rune = rune;

            // Hovering glowing crystal tip pointing into the corridor
            const shard = new THREE.Mesh(shardGeo, this.matCrystal);
            shard.position.y = dir * (edge - 0.18);
            half.add(shard);
            half.userData.shard = shard;
            half.userData.shardBaseY = dir * (edge - 0.18);
            half.userData.dir = dir;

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
        const dist = obs.group.position.x;
        const intro = this._clamp01((36 - dist) / 14);
        const e = this._easeOutCubic(intro);
        const breathe = Math.sin(totalT * 2.4 + obs.phase) * 0.22 * e;

        obs.parts.top.position.y = obs.baseY + 6.5 * (1 - e) + breathe;
        obs.parts.bot.position.y = obs.baseY - 6.5 * (1 - e) - breathe;

        for (const half of [obs.parts.top, obs.parts.bot]) {
            const d = half.userData.dir || 1;
            if (half.userData.shard) {
                half.userData.shard.rotation.y = d * totalT * 2.8;
                half.userData.shard.position.y = half.userData.shardBaseY + Math.sin(totalT * 3.6 + obs.phase) * 0.12;
                const s = 0.92 + Math.sin(totalT * 5.0 + obs.phase) * 0.12;
                half.userData.shard.scale.setScalar(s);
            }
            if (half.userData.orbitRing) {
                half.userData.orbitRing.rotation.z = d * totalT * 1.9;
                half.userData.orbitRing.rotation.x = Math.PI * 0.5 + Math.sin(totalT * 1.6 + obs.phase) * 0.24;
            }
            if (half.userData.rune) {
                const rs = 1.0 + Math.sin(totalT * 4.2 + obs.phase) * 0.05;
                half.userData.rune.scale.set(rs, 1, rs);
            }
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

    reset() {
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
        if (mode !== 'PAUSED' && mode !== 'TUTORIAL_FREEZE') {
            for (const isl of this.bgIslands) {
                isl.group.position.x -= this.flightSpeed * isl.parallax * dt;
                isl.group.position.y = isl.baseY + Math.sin(totalT * 0.9 + isl.phase) * 0.45;
                if (isl.group.position.x < -30) isl.group.position.x += 120;
            }
            for (const r of this.bgRings) {
                r.group.position.x -= this.flightSpeed * 0.25 * dt;
                r.r1.rotation.z += r.speed * dt;
                r.r2.rotation.y -= r.speed * 1.4 * dt;
                if (r.group.position.x < -30) r.group.position.x += 100;
            }
            for (const b of this.birds) {
                b.g.position.x += b.speed * dt;
                b.g.position.y = b.baseY + Math.sin(totalT * 2.2 + b.phase) * 0.4;
                const flap = Math.sin(totalT * 10 + b.phase) * 0.65;
                b.l.rotation.z = flap;
                b.r.rotation.z = -flap;
                if (b.g.position.x > 34) b.g.position.x = -26;
            }
            const arr = this.stardust.geometry.attributes.position.array;
            for (let i = 0; i < arr.length; i += 3) {
                arr[i] -= 1.6 * dt;
                arr[i + 1] += 0.25 * dt;
                if (arr[i] < -34) arr[i] += 68;
                if (arr[i + 1] > 12) arr[i + 1] = -8;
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