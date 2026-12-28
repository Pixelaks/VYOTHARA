/**
 * ============================================================================
 * INTO THE FANTASY — LEVEL 1: THE APOCALYPSE (levels/level1_apocalypse.js)
 * Self-contained level module. Registers automatically with LevelRegistry.
 * ============================================================================
 */
class Level1_Apocalypse {
    static META = {
        id: 'level_1',
        number: 1,
        title: 'The Apocalypse',
        duration: 90.0,
        gemTimes: [25.0, 55.0, 80.0],
        flightSpeed: 4.1
    };

    constructor(ctx) {
        this.ctx = ctx; // { scene, audio, lightningLight, onGemCollected, onShake }
        this.root = new THREE.Group();
        this.ctx.scene.add(this.root);

        this.duration = Level1_Apocalypse.META.duration;
        this.gemTimes = Level1_Apocalypse.META.gemTimes;
        this.flightSpeed = Level1_Apocalypse.META.flightSpeed;
        this.obstacleSpacing = 9.6;
        this.gapHeight = 4.75;

        this.colorApocFog = new THREE.Color(0x28303a);
        this.colorStormFog = new THREE.Color(0x1c232c);
        this.colorLightningFog = new THREE.Color(0xc8dcf0);
        this.colorVictoryFog = new THREE.Color(0xd9a864);

        this.buildingStyles = [];
        this.obstacles = [];
        this.allObstaclesSpawned = false;
        this.bgTowers = [];
        this.tumblingRuins = [];
        this.gems = [];
        this.animBag = [];
        this.spawnGemsState = [false, false, false];
        this.floatingTextMesh = null;
        this.floatingTextSpawned = false;
        this.rainPoints = null;
        this.ashPoints = null;
        this.lightningMesh = null;
        this.lightningTimer = 6.5;
        this.lightningFlash = 0;

        // Level Music & Thunder SFX
        this.bgmVolume = 0.65;
        this.bgm = new Audio('music/Storm Shadows.mp3');
        this.bgm.preload = 'auto';
        this.bgm.loop = false;
        this.bgm.volume = this.bgmVolume;
        this._bgmSynced = false;

        this.thunderSfx = [
            new Audio('sfx/thunder.mp3'),
            new Audio('sfx/thunder2.mp3')
        ];
        this.thunderSfx.forEach(s => {
            s.preload = 'auto';
            s.volume = 0.85;
        });
        this.pendingThunders = [];

        this._initSky();
        this._initBuildingStyles();
        this._initBackgroundSkyline();
        this._initTumblingRuins();
        this._initRainSystem();
        this._initAshSystem();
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
        const rng = this._createRng(104729);
        this.levelBlueprint = [];
        this.animBag = [];

        const pickAnim = (t) => {
            if (t < 4.0) return 'STATIC';
            if (this.animBag.length === 0) {
                this.animBag = [
                    'STATIC', 'LEAN_BOT', 'DESCENT_TOP', 'RISE_BOT',
                    'PENDULUM_TOP', 'SHIFT_GATE', 'LATERAL_SLIDE', 'TWIST_TOWER', 'LEAN_TOP'
                ];
                for (let i = this.animBag.length - 1; i > 0; i--) {
                    const j = Math.floor(rng() * (i + 1));
                    [this.animBag[i], this.animBag[j]] = [this.animBag[j], this.animBag[i]];
                }
            }
            return this.animBag.pop();
        };

        let prevGapY = 0;
        let swingDir = 1;
        const maxWorldX = (this.duration - 1.5) * this.flightSpeed;
        for (let i = 0; ; i++) {
            const worldX = 10.5 + i * this.obstacleSpacing;
            if (worldX > maxWorldX) break;

            let gapY;
            if (i < 2) {
                gapY = (rng() * 2 - 1) * 1.1;
            } else {
                // Alternate clearly between upper and lower corridors, with occasional mid-level shifts
                swingDir *= -1;
                const target = rng() < 0.78
                    ? swingDir * (1.7 + rng() * 1.75)
                    : (rng() * 2 - 1) * 2.8;
                const maxStep = 3.1;
                gapY = Math.max(prevGapY - maxStep, Math.min(prevGapY + maxStep, target));
                gapY = Math.max(-3.4, Math.min(3.4, gapY));
            }
            prevGapY = gapY;

            const estTime = worldX / this.flightSpeed;
            const animType = i < 2 ? 'STATIC' : pickAnim(estTime);

            this.levelBlueprint.push({
                worldX,
                gapY,
                animType,
                w: 3.1 + rng() * 0.7,
                d: 3.1 + rng() * 0.7,
                styleTopIdx: Math.floor(rng() * this.buildingStyles.length),
                styleBotIdx: Math.floor(rng() * this.buildingStyles.length),
                phaseOffset: rng() * Math.PI * 2,
                leanDir: rng() < 0.5 ? 1 : -1,
                seed: Math.floor(rng() * 1000000)
            });
        }
    }

    _seekMusic(seconds) {
        const target = Math.max(0, seconds);
        if (this.bgm.readyState >= 1) {
            try {
                this.bgm.currentTime = target;
            } catch (_) {}
        } else {
            const onMeta = () => {
                try {
                    this.bgm.currentTime = target;
                } catch (_) {}
                this.bgm.removeEventListener('loadedmetadata', onMeta);
            };
            this.bgm.addEventListener('loadedmetadata', onMeta);
        }
    }

    _playThunderSfx() {
        if (!this.ctx.audio.enabled) return;
        const clip = this.thunderSfx[Math.floor(Math.random() * this.thunderSfx.length)];
        try {
            const clone = clip.cloneNode();
            clone.volume = clip.volume;
            clone.play().catch(() => {});
        } catch (_) {
            clip.currentTime = 0;
            clip.play().catch(() => {});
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
            // Keep music playing smoothly during the camera sweep and title reveal
            this.bgm.volume = this.bgmVolume;
        } else if (mode === 'VICTORY') {
            // Very slow, gentle fade-out once the rewards panel opens
            if (!this.bgm.paused) {
                this.bgm.volume = Math.max(0, this.bgm.volume - dt * 0.055);
                if (this.bgm.volume <= 0.01) {
                    this.bgm.pause();
                }
            }
        } else {
            if (!this.bgm.paused) {
                this.bgm.pause();
            }
        }
    }

    _createCrackedBuildingTexture(wallHex, winLitHex, winDarkHex, cols, rows) {
        const w = 256, h = 512;
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        const ctx = c.getContext('2d');

        ctx.fillStyle = wallHex;
        ctx.fillRect(0, 0, w, h);

        for (let i = 0; i < 160; i++) {
            ctx.fillStyle = i % 2 === 0 ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.035)';
            ctx.fillRect(Math.random() * w, Math.random() * h, 6 + Math.random() * 24, 3 + Math.random() * 14);
        }

        const padX = 18, padY = 16;
        const cellW = (w - padX * 2) / cols;
        const cellH = (h - padY * 2) / rows;

        for (let r = 0; r < rows; r++) {
            ctx.fillStyle = 'rgba(0,0,0,0.22)';
            ctx.fillRect(0, padY + r * cellH - 2, w, 3);
            for (let col = 0; col < cols; col++) {
                const wx = padX + col * cellW + 5;
                const wy = padY + r * cellH + 5;
                const ww = cellW - 10;
                const wh = cellH - 10;

                ctx.fillStyle = 'rgba(0,0,0,0.45)';
                ctx.fillRect(wx - 2, wy - 2, ww + 4, wh + 4);

                if (Math.random() < 0.56) {
                    ctx.fillStyle = winLitHex;
                    ctx.fillRect(wx, wy, ww, wh);
                    ctx.fillStyle = 'rgba(255,255,255,0.14)';
                    ctx.fillRect(wx, wy, ww, wh * 0.25);
                } else {
                    ctx.fillStyle = winDarkHex;
                    ctx.fillRect(wx, wy, ww, wh);
                }
            }
        }

        const crackCount = 3 + Math.floor(Math.random() * 4);
        for (let k = 0; k < crackCount; k++) {
            let cx = Math.random() * w;
            let cy = Math.random() * h;
            const segments = 6 + Math.floor(Math.random() * 8);
            ctx.beginPath();
            ctx.moveTo(cx, cy);
            const pts = [[cx, cy]];
            for (let s = 0; s < segments; s++) {
                cx += (Math.random() - 0.5) * 44;
                cy += (Math.random() - 0.2) * 52;
                pts.push([cx, cy]);
                ctx.lineTo(cx, cy);
            }
            ctx.strokeStyle = 'rgba(8, 10, 14, 0.88)';
            ctx.lineWidth = 2.6 + Math.random() * 2.2;
            ctx.stroke();

            ctx.beginPath();
            ctx.moveTo(pts[0][0] + 1.5, pts[0][1] + 1);
            for (let s = 1; s < pts.length; s++) ctx.lineTo(pts[s][0] + 1.5, pts[s][1] + 1);
            ctx.strokeStyle = 'rgba(210, 220, 232, 0.24)';
            ctx.lineWidth = 1.1;
            ctx.stroke();

            for (let s = 1; s < pts.length - 1; s += 2) {
                ctx.beginPath();
                ctx.moveTo(pts[s][0], pts[s][1]);
                ctx.lineTo(pts[s][0] + (Math.random() - 0.5) * 34, pts[s][1] + (Math.random() - 0.5) * 30);
                ctx.strokeStyle = 'rgba(10, 12, 16, 0.72)';
                ctx.lineWidth = 1.3;
                ctx.stroke();
            }
        }

        const tex = new THREE.CanvasTexture(c);
        tex.anisotropy = 4;
        return tex;
    }

    _initSky() {
        const c = document.createElement('canvas');
        c.width = 512;
        c.height = 512;
        const ctx = c.getContext('2d');
        const grad = ctx.createLinearGradient(0, 0, 0, 512);
        grad.addColorStop(0.0, '#0a0d12');
        grad.addColorStop(0.38, '#171e28');
        grad.addColorStop(0.62, '#34414f');
        grad.addColorStop(0.78, '#4f5e6e');
        grad.addColorStop(1.0, '#2a333d');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, 512, 512);

        for (let i = 0; i < 140; i++) {
            ctx.fillStyle = `rgba(220, 232, 248, ${0.15 + Math.random() * 0.45})`;
            ctx.fillRect(Math.random() * 512, Math.random() * 190, 1.5, 1.5);
        }

        const tex = new THREE.CanvasTexture(c);
        const skyMat = new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, fog: false });
        const skyMesh = new THREE.Mesh(new THREE.SphereGeometry(92, 24, 16), skyMat);
        this.root.add(skyMesh);
    }

    _initBuildingStyles() {
        const palettes = [
            { wall: '#20262e', lit: '#56398a', dark: '#10141a', top: 0x2f3844, cols: 4, rows: 10 },
            { wall: '#3c292b', lit: '#233b6e', dark: '#171114', top: 0x4e3639, cols: 3, rows: 8 },
            { wall: '#243a34', lit: '#4e3c82', dark: '#111d1a', top: 0x334f47, cols: 4, rows: 11 },
            { wall: '#353e4a', lit: '#254270', dark: '#141920', top: 0x485463, cols: 4, rows: 9 },
            { wall: '#4a3a2f', lit: '#2b476b', dark: '#1b1512', top: 0x5d493c, cols: 3, rows: 10 },
            { wall: '#29303b', lit: '#6d5c3b', dark: '#13171d', top: 0x3b4452, cols: 5, rows: 11 }
        ];
        this.buildingStyles = palettes.map(p => {
            const sideTex = this._createCrackedBuildingTexture(p.wall, p.lit, p.dark, p.cols, p.rows);
            const sideMat = new THREE.MeshStandardMaterial({ map: sideTex, roughness: 0.82, metalness: 0.12 });
            const roofMat = new THREE.MeshStandardMaterial({ color: p.top, roughness: 0.88, metalness: 0.1 });
            return { mats: [sideMat, sideMat, roofMat, roofMat, sideMat, sideMat], roofMat };
        });
    }

    _initBackgroundSkyline() {
        const bgMat = new THREE.MeshStandardMaterial({ color: 0x161c24, roughness: 0.95, metalness: 0.08 });
        for (let i = 0; i < 18; i++) {
            const w = 3.2 + Math.random() * 3.8;
            const h = 16 + Math.random() * 24;
            const d = 3.2 + Math.random() * 3.5;
            const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), bgMat);
            mesh.position.set(-12 + i * 5.2, -10 + Math.random() * 6, -14 - Math.random() * 14);
            mesh.rotation.z = (Math.random() - 0.5) * 0.14;
            this.root.add(mesh);
            this.bgTowers.push({ mesh, speed: 0.9 + Math.random() * 0.5 });
        }
    }

    _initTumblingRuins() {
        const mat = new THREE.MeshStandardMaterial({ color: 0x2a333e, roughness: 0.9, metalness: 0.1 });
        for (let i = 0; i < 10; i++) {
            const mesh = new THREE.Mesh(
                new THREE.BoxGeometry(1.2 + Math.random() * 1.4, 2.0 + Math.random() * 2.5, 1.2 + Math.random() * 1.4),
                mat
            );
            mesh.position.set((Math.random() - 0.2) * 52, (Math.random() - 0.5) * 14, -7.5 - Math.random() * 9.0);
            this.root.add(mesh);
            this.tumblingRuins.push({
                mesh,
                speed: 1.4 + Math.random() * 1.8,
                rx: (Math.random() - 0.5) * 0.65,
                ry: (Math.random() - 0.5) * 0.65,
                rz: (Math.random() - 0.5) * 0.55
            });
        }
    }

    _initRainSystem() {
        const count = 420;
        const positions = new Float32Array(count * 3);
        for (let i = 0; i < count; i++) {
            positions[i * 3] = (Math.random() - 0.15) * 54;
            positions[i * 3 + 1] = (Math.random() - 0.5) * 24;
            positions[i * 3 + 2] = (Math.random() - 0.5) * 20;
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        this.rainPoints = new THREE.Points(geo, new THREE.PointsMaterial({
            color: 0xc2d4e6, size: 0.14, transparent: true, opacity: 0
        }));
        this.root.add(this.rainPoints);
    }

    _initAshSystem() {
        const count = 170;
        const positions = new Float32Array(count * 3);
        for (let i = 0; i < count; i++) {
            positions[i * 3] = (Math.random() - 0.2) * 48;
            positions[i * 3 + 1] = (Math.random() - 0.5) * 18;
            positions[i * 3 + 2] = (Math.random() - 0.5) * 16;
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        this.ashPoints = new THREE.Points(geo, new THREE.PointsMaterial({
            color: 0xb8c2cc, size: 0.14, transparent: true, opacity: 0.45
        }));
        this.root.add(this.ashPoints);
    }

    _createSkyscraperBlock(width, height, depth, isTop, style, rng) {
        const containerGroup = new THREE.Group();
        const colliders = [];

        const mainMesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), style.mats);
        containerGroup.add(mainMesh);
        colliders.push({ mesh: mainMesh, hx: width * 0.5, hy: height * 0.5, hz: depth * 0.5 });

        if (!isTop) {
            const parapet = new THREE.Mesh(new THREE.BoxGeometry(width + 0.14, 0.2, depth + 0.14), style.roofMat);
            parapet.position.y = height * 0.5 + 0.1;
            containerGroup.add(parapet);

            const acCount = 1 + Math.floor(rng() * 2);
            for (let i = 0; i < acCount; i++) {
                const aw = 0.55 + rng() * 0.45;
                const ah = 0.35 + rng() * 0.35;
                const ad = 0.55 + rng() * 0.45;
                const ac = new THREE.Mesh(new THREE.BoxGeometry(aw, ah, ad), style.roofMat);
                ac.position.set(
                    (rng() - 0.5) * (width - 0.9),
                    height * 0.5 + 0.2 + ah * 0.5,
                    (rng() - 0.5) * (depth - 0.9)
                );
                containerGroup.add(ac);
            }
        } else {
            for (let i = 0; i < 2; i++) {
                const sw = width * (0.45 + rng() * 0.3);
                const sh = 0.35 + rng() * 0.35;
                const sd = depth * (0.45 + rng() * 0.3);
                const step = new THREE.Mesh(new THREE.BoxGeometry(sw, sh, sd), style.roofMat);
                step.position.set(
                    (rng() - 0.5) * (width - sw) * 0.7,
                    -height * 0.5 - sh * 0.5 + 0.05,
                    (rng() - 0.5) * (depth - sd) * 0.7
                );
                containerGroup.add(step);
                colliders.push({ mesh: step, hx: sw * 0.5, hy: sh * 0.5, hz: sd * 0.5 });
            }
        }
        return { group: containerGroup, colliders };
    }

    _pickAnimType(t) {
        if (t < 4.0) return 'STATIC';
        if (this.animBag.length === 0) {
            this.animBag = [
                'STATIC', 'LEAN_BOT', 'DESCENT_TOP', 'RISE_BOT',
                'PENDULUM_TOP', 'SHIFT_GATE', 'LATERAL_SLIDE', 'TWIST_TOWER', 'LEAN_TOP'
            ];
            for (let i = this.animBag.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                [this.animBag[i], this.animBag[j]] = [this.animBag[j], this.animBag[i]];
            }
        }
        return this.animBag.pop();
    }

    _createObstacleFromBlueprint(bp, curX) {
        const rng = this._createRng(bp.seed);
        const group = new THREE.Group();
        group.position.set(curX, 0, 0);

        const h = 18.0;
        const styleTop = this.buildingStyles[bp.styleTopIdx];
        const styleBot = this.buildingStyles[bp.styleBotIdx];

        const topObj = this._createSkyscraperBlock(bp.w, h, bp.d, true, styleTop, rng);
        const botObj = this._createSkyscraperBlock(bp.w, h, bp.d, false, styleBot, rng);

        const baseTopY = bp.gapY + this.gapHeight * 0.5 + h * 0.5;
        const baseBotY = bp.gapY - this.gapHeight * 0.5 - h * 0.5;

        topObj.group.position.y = baseTopY;
        botObj.group.position.y = baseBotY;

        if (bp.animType === 'DESCENT_TOP') topObj.group.position.y = baseTopY + 3.2;
        else if (bp.animType === 'RISE_BOT') botObj.group.position.y = baseBotY - 3.2;
        else if (bp.animType === 'LATERAL_SLIDE') botObj.group.position.z = -3.8;

        group.add(topObj.group);
        group.add(botObj.group);
        this.root.add(group);

        return {
            group,
            topGroup: topObj.group,
            botGroup: botObj.group,
            colliders: [...topObj.colliders, ...botObj.colliders],
            gapY: bp.gapY,
            baseTopY,
            baseBotY,
            animType: bp.animType,
            triggered: false,
            animProgress: 0,
            phaseOffset: bp.phaseOffset,
            leanDir: bp.leanDir
        };
    }

    reset(startTime, lastCpIndex) {
        this.clearGems();
        this.pendingThunders = [];
        this.bgm.pause();
        this.bgm.volume = this.bgmVolume;
        this._bgmSynced = false;
        this._seekMusic(startTime);

        if (this.floatingTextMesh) {
            this.root.remove(this.floatingTextMesh);
            this.floatingTextMesh = null;
        }
        this.floatingTextSpawned = startTime > 38;
        for (let i = 0; i < 3; i++) {
            this.spawnGemsState[i] = i <= lastCpIndex;
        }
        this.resetObstacles(startTime);
    }

    resetObstacles(startTime = 0) {
        this.obstacles.forEach(o => this.root.remove(o.group));
        this.obstacles = [];
        this.allObstaclesSpawned = false;

        const travelDist = startTime * this.flightSpeed;
        this.nextBlueprintIdx = 0;

        for (let i = 0; i < this.levelBlueprint.length; i++) {
            const bp = this.levelBlueprint[i];
            const curX = bp.worldX - travelDist;
            if (curX < -16) {
                this.nextBlueprintIdx = i + 1;
                continue;
            }
            if (this.obstacles.length < 8) {
                const obs = this._createObstacleFromBlueprint(bp, curX);
                // Snap animation to the exact state at this checkpoint timestamp
                this._updateObstacleAnim(obs, 0, startTime);
                this.obstacles.push(obs);
                this.nextBlueprintIdx = i + 1;
            } else {
                break;
            }
        }
        if (this.nextBlueprintIdx >= this.levelBlueprint.length) {
            this.allObstaclesSpawned = true;
        }
    }

    clearGems() {
        this.gems.forEach(g => this.root.remove(g.mesh));
        this.gems = [];
    }

    _spawnCheckpointGem(index) {
        const gemGroup = new THREE.Group();
        const core = new THREE.Mesh(
            new THREE.OctahedronGeometry(0.62, 0),
            new THREE.MeshStandardMaterial({
                color: 0xffd84d, emissive: 0xd99b00, emissiveIntensity: 0.65,
                metalness: 0.5, roughness: 0.2
            })
        );
        core.scale.set(0.85, 1.25, 0.85);
        gemGroup.add(core);

        const halo = new THREE.Mesh(
            new THREE.TorusGeometry(0.82, 0.04, 8, 24),
            new THREE.MeshBasicMaterial({ color: 0xfff0a6, transparent: true, opacity: 0.7 })
        );
        gemGroup.add(halo);

        const spawnX = 20.5;
        let safeY = (Math.random() - 0.5) * 2.4;
        for (const o of this.obstacles) {
            if (Math.abs(o.group.position.x - spawnX) < 4.5) {
                safeY = o.gapY;
                break;
            }
        }
        gemGroup.position.set(spawnX, safeY, 0);
        this.root.add(gemGroup);
        this.gems.push({ mesh: gemGroup, baseY: safeY, index, collected: false });
    }

    _spawnFloatingSign() {
        if (this.floatingTextSpawned) return;
        this.floatingTextSpawned = true;
        const c = document.createElement('canvas');
        c.width = 1024;
        c.height = 220;
        const ctx = c.getContext('2d');
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
        ctx.shadowBlur = 14;

        ctx.font = '900 56px Cinzel, serif';
        ctx.fillStyle = 'rgba(244, 236, 220, 0.9)';
        ctx.fillText('PIXELAKS TECHNOLOGIES', 512, 82, 980);

        ctx.font = '600 32px Cinzel, serif';
        ctx.fillStyle = 'rgba(244, 236, 220, 0.78)';
        ctx.fillText('PRESENTS', 512, 150);

        const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
            map: new THREE.CanvasTexture(c), transparent: true, opacity: 0.84
        }));
        sprite.scale.set(10.5, 2.25, 1);
        sprite.position.set(28, 1.0, -3.5);
        this.root.add(sprite);
        this.floatingTextMesh = sprite;
    }

    _triggerLightning(playSound = true) {
        if (this.lightningMesh) {
            this.root.remove(this.lightningMesh);
            this.lightningMesh.geometry.dispose();
            this.lightningMesh = null;
        }
        const pts = [];
        let lx = 6 + Math.random() * 22;
        let ly = 16;
        const lz = -5 - Math.random() * 10;
        pts.push(new THREE.Vector3(lx, ly, lz));
        for (let i = 0; i < 8; i++) {
            lx += (Math.random() - 0.5) * 3.2;
            ly -= 3.2 + Math.random() * 1.4;
            pts.push(new THREE.Vector3(lx, ly, lz + (Math.random() - 0.5) * 1.2));
        }
        this.lightningMesh = new THREE.Line(
            new THREE.BufferGeometry().setFromPoints(pts),
            new THREE.LineBasicMaterial({ color: 0xeaf6ff, transparent: true, opacity: 1 })
        );
        this.root.add(this.lightningMesh);
        this.lightningFlash = 1.0;

        // Realistic lightning: flash first, thunderclap arrives 0.4s–0.85s later
        if (playSound) {
            this.pendingThunders.push({ delay: 0.4 + Math.random() * 0.45 });
        }
    }

    _updateObstacleAnim(obs, dt, curLevelTime) {
        const x = obs.group.position.x;
        if (x >= 24.5) return;

        obs.triggered = true;
        // Exact deterministic progress derived from position (identical on checkpoint respawn)
        obs.animProgress = Math.max(0, Math.min(1, ((24.5 - x) / this.flightSpeed) * 0.45));
        const e = window.ITF_SHARED.easeInOutCubic(obs.animProgress);

        switch (obs.animType) {
            case 'LEAN_BOT':
                obs.botGroup.rotation.z = obs.leanDir * e * 0.24;
                obs.botGroup.position.y = obs.baseBotY - e * 0.55;
                break;
            case 'LEAN_TOP':
                obs.topGroup.rotation.z = -obs.leanDir * e * 0.24;
                obs.topGroup.position.y = obs.baseTopY + e * 0.55;
                break;
            case 'DESCENT_TOP':
                obs.topGroup.position.y = obs.baseTopY + 3.2 * (1 - e);
                break;
            case 'RISE_BOT':
                obs.botGroup.position.y = obs.baseBotY - 3.2 * (1 - e);
                break;
            case 'PENDULUM_TOP':
                obs.topGroup.rotation.z = Math.sin(curLevelTime * 1.15 + obs.phaseOffset) * 0.14 * e;
                break;
            case 'SHIFT_GATE': {
                const shift = Math.sin(curLevelTime * 1.05 + obs.phaseOffset) * 1.05 * e;
                obs.topGroup.position.y = obs.baseTopY + shift;
                obs.botGroup.position.y = obs.baseBotY + shift;
                break;
            }
            case 'LATERAL_SLIDE':
                obs.botGroup.position.z = -3.8 * (1 - e);
                break;
            case 'TWIST_TOWER':
                obs.topGroup.rotation.y = e * 0.52 * obs.leanDir;
                obs.botGroup.rotation.y = -e * 0.52 * obs.leanDir;
                break;
            default: break;
        }
    }

    getPhaseName(t) {
        if (t >= 65) return 'APOCALYPSE CLIMAX';
        if (t >= 40) return 'DOMINO COLLAPSE';
        if (t >= 18) return 'STORM FALLS';
        return 'TREMORS';
    }

    hasPassedLastBuilding(ufoX) {
        if (!this.allObstaclesSpawned) return false;
        for (const o of this.obstacles) {
            if (o.group.position.x >= ufoX - 2.0) return false;
        }
        return true;
    }

    update(dt, totalT, mode, curLevelTime, playerY, invuln) {
        this._syncMusic(dt, mode, curLevelTime);

        if (mode !== 'PAUSED') {
            for (const t of this.bgTowers) {
                t.mesh.position.x -= t.speed * dt;
                if (t.mesh.position.x < -28) t.mesh.position.x = 64;
            }
            for (const r of this.tumblingRuins) {
                r.mesh.position.x -= r.speed * dt;
                r.mesh.rotation.x += r.rx * dt;
                r.mesh.rotation.y += r.ry * dt;
                r.mesh.rotation.z += r.rz * dt;
                if (r.mesh.position.x < -20) {
                    r.mesh.position.x = 36 + Math.random() * 14;
                    r.mesh.position.y = (Math.random() - 0.5) * 14;
                }
            }

            if (mode === 'MENU' || mode === 'LEVELS') {
                this.lightningTimer -= dt;
                if (this.lightningTimer <= 0) {
                    this._triggerLightning(false);
                    this.lightningTimer = 7.5 + Math.random() * 6.0;
                }
            }
        }

        if (mode === 'OUTRO' || mode === 'VICTORY') {
            this.pendingThunders = [];
            for (let i = this.obstacles.length - 1; i >= 0; i--) {
                const o = this.obstacles[i];
                o.group.position.x -= this.flightSpeed * 1.15 * dt;
                if (o.group.position.x < -18) {
                    this.root.remove(o.group);
                    this.obstacles.splice(i, 1);
                }
            }
            this.rainPoints.material.opacity = Math.max(0, this.rainPoints.material.opacity - dt * 0.9);
        }

        let hitObstacle = false;
        if (mode === 'PLAYING') {
            for (let i = this.pendingThunders.length - 1; i >= 0; i--) {
                this.pendingThunders[i].delay -= dt;
                if (this.pendingThunders[i].delay <= 0) {
                    this.pendingThunders.splice(i, 1);
                    this._playThunderSfx();
                    this.ctx.onShake(0.24);
                }
            }

            if (this.floatingTextMesh) {
                this.floatingTextMesh.position.x -= this.flightSpeed * 0.72 * dt;
                if (this.floatingTextMesh.position.x < -18) {
                    this.root.remove(this.floatingTextMesh);
                    this.floatingTextMesh = null;
                }
            }

            if (curLevelTime >= 38 && !this.floatingTextSpawned) {
                this._spawnFloatingSign();
            }

            for (let i = 0; i < 3; i++) {
                if (!this.spawnGemsState[i] && curLevelTime >= this.gemTimes[i] - 4.8) {
                    this.spawnGemsState[i] = true;
                    this._spawnCheckpointGem(i);
                }
            }

            let rightmostX = -Infinity;
            for (const o of this.obstacles) {
                if (o.group.position.x > rightmostX) rightmostX = o.group.position.x;
            }

            for (let i = this.obstacles.length - 1; i >= 0; i--) {
                const o = this.obstacles[i];
                o.group.position.x -= this.flightSpeed * dt;
                this._updateObstacleAnim(o, dt, curLevelTime);

                if (invuln <= 0 && window.ITF_SHARED.checkExactOBBCollision(o, playerY)) {
                    hitObstacle = true;
                    break;
                }

                if (o.group.position.x < -16) {
                    this.root.remove(o.group);
                    this.obstacles.splice(i, 1);

                    if (this.nextBlueprintIdx < this.levelBlueprint.length) {
                        const bp = this.levelBlueprint[this.nextBlueprintIdx++];
                        const curX = bp.worldX - curLevelTime * this.flightSpeed;
                        this.obstacles.push(this._createObstacleFromBlueprint(bp, curX));
                    } else {
                        this.allObstaclesSpawned = true;
                    }
                }
            }

            for (let i = this.gems.length - 1; i >= 0; i--) {
                const g = this.gems[i];
                g.mesh.position.x -= this.flightSpeed * dt;
                g.mesh.position.y = g.baseY + Math.sin(totalT * 3.5 + g.index) * 0.25;
                g.mesh.rotation.y += dt * 2.4;

                const dx = g.mesh.position.x - window.ITF_SHARED.UFO_X;
                const dy = g.mesh.position.y - playerY;
                if (!g.collected && dx * dx + dy * dy < 2.25) {
                    g.collected = true;
                    this.ctx.onGemCollected(g.index);
                    this.root.remove(g.mesh);
                    this.gems.splice(i, 1);
                    continue;
                }
                if (g.mesh.position.x < -14) {
                    this.root.remove(g.mesh);
                    this.gems.splice(i, 1);
                }
            }

            if (curLevelTime >= 18) {
                const rainTarget = curLevelTime >= 50 ? 0.72 : 0.42;
                this.rainPoints.material.opacity += (rainTarget - this.rainPoints.material.opacity) * dt * 0.8;
                this.ctx.audio.setRainVolume(curLevelTime >= 50 ? 0.085 : 0.05);

                this.lightningTimer -= dt;
                if (this.lightningTimer <= 0) {
                    this._triggerLightning(true);
                    this.lightningTimer = (curLevelTime >= 50 ? 4.5 : 8.0) + Math.random() * 5.0;
                }
            } else {
                this.rainPoints.material.opacity = Math.max(0, this.rainPoints.material.opacity - dt);
            }
        } else if (mode === 'MENU') {
            this.rainPoints.material.opacity = Math.max(0, this.rainPoints.material.opacity - dt * 1.5);
        }

        if (this.rainPoints && this.rainPoints.material.opacity > 0.01 && mode !== 'PAUSED') {
            const pos = this.rainPoints.geometry.attributes.position.array;
            for (let i = 0; i < pos.length; i += 3) {
                pos[i] -= 5.2 * dt;
                pos[i + 1] -= 19.0 * dt;
                if (pos[i + 1] < -12) {
                    pos[i] = (Math.random() - 0.1) * 54;
                    pos[i + 1] = 12;
                }
            }
            this.rainPoints.geometry.attributes.position.needsUpdate = true;
        }

        if (this.ashPoints && mode !== 'PAUSED') {
            const pos = this.ashPoints.geometry.attributes.position.array;
            for (let i = 0; i < pos.length; i += 3) {
                pos[i] -= 1.8 * dt;
                pos[i + 1] += Math.sin(totalT + i) * 0.35 * dt;
                if (pos[i] < -18) pos[i] = 30;
            }
            this.ashPoints.geometry.attributes.position.needsUpdate = true;
        }

        if (this.lightningFlash > 0) {
            this.lightningFlash = Math.max(0, this.lightningFlash - dt * 3.8);
            this.ctx.lightningLight.intensity = this.lightningFlash * 4.2;
            if (this.lightningMesh) {
                this.lightningMesh.material.opacity = this.lightningFlash;
                if (this.lightningFlash <= 0.02) {
                    this.root.remove(this.lightningMesh);
                    this.lightningMesh.geometry.dispose();
                    this.lightningMesh = null;
                }
            }
        }

        const baseFog = (mode === 'OUTRO' || mode === 'VICTORY')
            ? this.colorVictoryFog
            : (curLevelTime >= 40 ? this.colorStormFog : this.colorApocFog);
        this.ctx.scene.fog.color.lerp(baseFog, dt * 1.2);
        if (this.lightningFlash > 0.02) {
            this.ctx.scene.fog.color.lerp(this.colorLightningFog, this.lightningFlash * 0.65);
        }
        this.ctx.scene.background.copy(this.ctx.scene.fog.color);

        return hitObstacle;
    }
}

window.LevelRegistry.register(Level1_Apocalypse);