/**
 * ============================================================================
 * INTO THE FANTASY — LEVEL 3: THE IMAGINATION (levels/level3_imagination.js)
 * 2:15 (135s) Serious, Dancing-Line-Inspired Surreal Path Level:
 *   - Living 3D pathway tiles & side monoliths that unfold ahead of the UFO
 *   - 4 distinct obstacle archetypes: Center Monoliths (go over/under),
 *     Floor Eruptions, Ceiling Slabs, and Rotating Hollow Frame Gates
 *   - 4 Serious Acts with 90° turns, chase-cam tunnel, & isometric path views
 *   - Outro: White Flash -> Colossal Solar Eclipse Monument + Quote
 * ============================================================================
 */
class Level3_Imagination {
    static META = {
        id: 'level_3',
        number: 3,
        title: 'The Imagination',
        duration: 135.0,
        gemTimes: [28.0, 62.0, 92.0],
        flightSpeed: 5.0
    };

    constructor(ctx) {
        this.ctx = ctx; // { scene, audio, lightningLight, onGemCollected, onShake }
        this.root = new THREE.Group();
        this.ctx.scene.add(this.root);

        this.duration = Level3_Imagination.META.duration;
        this.gemTimes = Level3_Imagination.META.gemTimes;
        this.flightSpeed = Level3_Imagination.META.flightSpeed;
        this.obstacleSpacing = 9.4;

        // Outro timing: quote appears at 1.8s, holds 6s to read before rewards popup at 7.8s
        this.outroTitleDelay = 1.8;
        this.outroTotalDuration = 7.8;
        this._outroEntryStartY = 0;

        // 4-Act Timeline with 90° Turns
        this.TURN1_START = 36.0;
        this.TURN1_END = 40.0;
        this.TURN2_START = 74.0;
        this.TURN2_END = 78.0;
        this.CLIMAX_START = 106.0;

        // Serious, High-Contrast Mood Fog Palettes
        this.colorAct1Fog = new THREE.Color(0x0d111a); // Deep Obsidian Slate
        this.colorAct2Fog = new THREE.Color(0x0c1322); // Cold Abyssal Indigo
        this.colorAct3Fog = new THREE.Color(0x1f0c12); // Crimson Storm
        this.colorAct4Fog = new THREE.Color(0x17141c); // Eclipse Gold-Black
        this.colorExitBrightFog = new THREE.Color(0xf0e8d8);
        this.colorExteriorFog = new THREE.Color(0x141722);

        this.obstacles = [];
        this.pathTiles = [];
        this.allObstaclesSpawned = false;
        this.act3Prepopulated = false;
        this._path1Hit = false;
        this._path2Hit = false;
        this.exitDoorMesh = null;
        this.exitDoorPassed = false;
        this.exitDoorFade = 0;
        this.portalParticles = [];
        this.portalRings = [];

        this.bgGroup = new THREE.Group();
        this.root.add(this.bgGroup);
        this.bgMonoliths = [];
        this.emberParticles = null;
        this.burstParticles = [];

        this.gems = [];
        this.animBag = [];
        this._lastAnimAct = null;
        this.spawnGemsState = [false, false, false];
        this.activeQuotes = [];
        this.quotesTriggered = new Set();

        this.outroGroup = null;
        this._outroRings = [];

        // Deterministic Route Director (same layout on every retry)
        this.lastGapY = 0;
        this.zigzagSign = 1;
        this._lastPhaseKey = '';
        this._rngState = 30303;

        // Serious Imagination Quotes
        this.quoteSchedule = [
            { time: 14, text: 'THE PATH ONLY EXISTS WHEN YOU MOVE' },
            { time: 54, text: 'SHATTER THE BOUNDARIES OF REALITY' },
            { time: 92, text: 'EVERY SHADOW IS SHAPED BY LIGHT' },
            { time: 118, text: 'IMAGINATION IS THE ONLY INFINITY' }
        ];

        // Camera Presets
        // Act 1 (+X): Elevated Dancing-Line Isometric 3/4 view
        this.camPosX = new THREE.Vector3(-9.8, 3.8, 12.2);
        this.camLookX = new THREE.Vector3(11.0, -0.4, 0.0);
        // Act 2 (-Z): Dramatic Tunnel Chase-Cam (closer, tighter, intense!)
        this.camPosZ = new THREE.Vector3(8.8, 1.4, 11.2);
        this.camLookZ = new THREE.Vector3(0.0, 0.2, -13.5);
        // Act 3 (+X): Low-Angle Stormy Crimson View
        this.camPosAct3 = new THREE.Vector3(-10.2, -1.6, 12.0);
        this.camLookAct3 = new THREE.Vector3(12.0, 0.9, 0.0);
        // Act 4 (+X): High-Speed Climax Sweep
        this.camPosAct4 = new THREE.Vector3(-8.4, 1.6, 11.4);
        this.camLookAct4 = new THREE.Vector3(13.5, 0.3, 0.0);

        this._yAxis = new THREE.Vector3(0, 1, 0);
        this.curCamPos = this.camPosX.clone();
        this.curCamLook = this.camLookX.clone();
        this.curCamRoll = 0;

        // Level Music (drop 'The Imagination.mp3' into music/ folder)
        this.bgmVolume = 0.7;
        this.bgm = new Audio('music/The Imagination.mp3');
        this.bgm.preload = 'auto';
        this.bgm.loop = false;
        this.bgm.volume = this.bgmVolume;
        this._bgmSynced = false;

        this._glowTex = this._createRadialGlowTexture();
        this._obsidianTex = this._createCarvedObsidianTexture();

        // Shared Materials
        this.matObsidian = new THREE.MeshStandardMaterial({
            map: this._obsidianTex,
            roughness: 0.35,
            metalness: 0.55
        });
        this.matGold = new THREE.MeshStandardMaterial({
            color: 0xe0b458,
            emissive: 0x5c3e0c,
            emissiveIntensity: 0.4,
            roughness: 0.24,
            metalness: 0.9
        });
        this.matCrimson = new THREE.MeshStandardMaterial({
            color: 0xb8293d,
            emissive: 0x6e0e1d,
            emissiveIntensity: 0.65,
            roughness: 0.3,
            metalness: 0.6
        });
        this.matCyanEnergy = new THREE.MeshBasicMaterial({ color: 0x72e8ff });
        this.matGoldGlow = new THREE.MeshBasicMaterial({ color: 0xffe49e });

        this._initSeriousSky();
        this._initDistantMonoliths();
        this._initEmberParticles();
        this._buildDeterministicBlueprint();
        this.resetObstacles(0);
    }

    _getBlueprintDist(bp, curLevelTime) {
        if (curLevelTime <= bp.moveStart) return bp.spawnDist;
        if (bp.act === 1) return bp.spawnDist - curLevelTime * 5.0;
        if (bp.act === 2) return bp.spawnDist - (curLevelTime - bp.moveStart) * 5.25;
        const t3 = Math.max(0, Math.min(curLevelTime, this.CLIMAX_START) - bp.moveStart);
        const t4 = Math.max(0, curLevelTime - this.CLIMAX_START);
        return bp.spawnDist - (t3 * 5.4 + t4 * 5.65);
    }

    _buildDeterministicBlueprint() {
        this._seedRng(30303);
        this.levelBlueprint = [];
        let animBag = [];
        let lastBagAct = null;
        let lastGapY = 0;

        const pickKind = (act) => {
            if (animBag.length === 0 || lastBagAct !== act) {
                lastBagAct = act;
                animBag = ['HOLLOW_FRAME', 'CENTER_MONOLITH', 'FLOOR_ERUPTION', 'HOLLOW_FRAME', 'CEILING_DROP', 'CENTER_MONOLITH'];
                for (let i = animBag.length - 1; i > 0; i--) {
                    const j = Math.floor(this._nextRand() * (i + 1));
                    [animBag[i], animBag[j]] = [animBag[j], animBag[i]];
                }
            }
            let pick = animBag.pop();
            if (pick === 'FLOOR_ERUPTION' && lastGapY < -1.0) pick = 'HOLLOW_FRAME';
            if (pick === 'CEILING_DROP' && lastGapY > 1.0) pick = 'HOLLOW_FRAME';
            return pick;
        };

        const addEntry = (act, axis, moveStart, spawnDist) => {
            const kind = pickKind(act);
            const bp = {
                act, axis, moveStart, spawnDist, kind,
                baseY: 0, safeY: 0, initRotX: 0,
                phaseOffset: 0, spawned: false
            };

            if (kind === 'CENTER_MONOLITH') {
                const centerY = (this._nextRand() - 0.5) * 0.9;
                const safeY = lastGapY >= centerY ? Math.min(3.0, centerY + 2.75) : Math.max(-3.0, centerY - 2.75);
                lastGapY = safeY;
                bp.baseY = centerY;
                bp.safeY = safeY;
                bp.phaseOffset = this._nextRand() * Math.PI * 2;
            } else if (kind === 'FLOOR_ERUPTION') {
                const targetY = -6.2 + (this._nextRand() * 1.2);
                const safeY = Math.min(3.0, targetY + 11.0 * 0.5 + 2.3);
                lastGapY = safeY;
                bp.baseY = targetY;
                bp.safeY = safeY;
                bp.phaseOffset = this._nextRand() * Math.PI * 2;
            } else if (kind === 'CEILING_DROP') {
                const targetY = 6.2 - (this._nextRand() * 1.2);
                const safeY = Math.max(-3.0, targetY - 11.0 * 0.5 - 2.3);
                lastGapY = safeY;
                bp.baseY = targetY;
                bp.safeY = safeY;
                bp.phaseOffset = this._nextRand() * Math.PI * 2;
            } else {
                const rawGapY = (this._nextRand() - 0.5) * 4.4;
                const gapY = Math.max(-2.3, Math.min(2.3, Math.max(lastGapY - 2.0, Math.min(lastGapY + 2.0, rawGapY))));
                lastGapY = gapY;
                bp.baseY = gapY;
                bp.safeY = gapY;
                bp.initRotX = (this._nextRand() < 0.5 ? 1 : -1) * 0.55;
                bp.phaseOffset = this._nextRand() * Math.PI * 2;
            }
            this.levelBlueprint.push(bp);
        };

        // Act 1 (+X)
        for (let i = 0; ; i++) {
            const dist = 14.0 + i * this.obstacleSpacing;
            if (dist / 5.0 >= this.TURN1_START) break;
            addEntry(1, 'X', 0.0, dist);
        }
        // Act 2 (-Z)
        for (let i = 0; ; i++) {
            const dist = 22.0 + i * this.obstacleSpacing;
            if ((this.TURN1_END - 1.2) + dist / 5.25 >= this.TURN2_START) break;
            addEntry(2, 'Z', this.TURN1_END - 1.2, dist);
        }
        // Act 3 & Act 4 (+X)
        const act3Start = this.TURN2_END - 1.2;
        const maxAct3Dist = (this.CLIMAX_START - act3Start) * 5.4;
        const maxTotalDist = maxAct3Dist + (this.duration - 2.5 - this.CLIMAX_START) * 5.65;
        for (let i = 0; ; i++) {
            const dist = 22.0 + i * this.obstacleSpacing;
            if (dist >= maxTotalDist) break;
            const act = dist < maxAct3Dist ? 3 : 4;
            addEntry(act, 'X', act3Start, dist);
        }
    }

    _createObstacleFromBlueprint(bp, distAhead) {
        const group = new THREE.Group();
        if (bp.axis === 'X') group.position.set(distAhead, 0, 0);
        else group.position.set(0, 0, -distAhead);

        if (bp.kind === 'CENTER_MONOLITH') {
            const coreGroup = new THREE.Group();
            coreGroup.position.y = bp.baseY;
            const core = new THREE.Mesh(new THREE.OctahedronGeometry(1.9, 0), this.matObsidian);
            core.scale.set(0.9, 0.95, 1.3);
            coreGroup.add(core);

            const trimRing = new THREE.Mesh(
                new THREE.TorusGeometry(2.05, 0.12, 10, 32),
                bp.act === 3 ? this.matCrimson : this.matGold
            );
            if (bp.axis === 'X') trimRing.rotation.y = Math.PI / 2;
            coreGroup.add(trimRing);

            coreGroup.scale.set(0.01, 0.01, 0.01);
            group.add(coreGroup);
            this.root.add(group);
            return {
                group, axis: bp.axis, act: bp.act, kind: bp.kind,
                mainPart: coreGroup, spinPart: trimRing,
                colliders: [
                    { mesh: core, hx: 1.25, hy: 1.28, hz: 1.7 },
                    { mesh: trimRing, hx: 1.85, hy: 2.05, hz: 0.28 }
                ],
                gapY: bp.safeY, baseY: bp.baseY,
                triggered: false, animProgress: 0, phaseOffset: bp.phaseOffset
            };
        }

        if (bp.kind === 'FLOOR_ERUPTION') {
            const spireGroup = new THREE.Group();
            const h = 11.0;
            const pillar = new THREE.Mesh(new THREE.BoxGeometry(2.6, h, 3.6), this.matObsidian);
            spireGroup.add(pillar);
            const cap = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.35, 3.8), bp.act === 3 ? this.matCrimson : this.matGold);
            cap.position.y = h * 0.5 + 0.18;
            spireGroup.add(cap);
            if (bp.axis === 'Z') spireGroup.rotation.y = Math.PI / 2;
            spireGroup.position.y = bp.baseY - 9.0;
            group.add(spireGroup);
            this.root.add(group);
            return {
                group, axis: bp.axis, act: bp.act, kind: bp.kind,
                mainPart: spireGroup,
                colliders: [{ mesh: pillar, hx: 1.3, hy: h * 0.5, hz: 1.8 }],
                gapY: bp.safeY, baseY: bp.baseY,
                triggered: false, animProgress: 0, phaseOffset: bp.phaseOffset
            };
        }

        if (bp.kind === 'CEILING_DROP') {
            const slabGroup = new THREE.Group();
            const h = 11.0;
            const pillar = new THREE.Mesh(new THREE.BoxGeometry(2.6, h, 3.6), this.matObsidian);
            slabGroup.add(pillar);
            const cap = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.35, 3.8), bp.act === 2 ? this.matCyanEnergy : this.matGold);
            cap.position.y = -h * 0.5 - 0.18;
            slabGroup.add(cap);
            if (bp.axis === 'Z') slabGroup.rotation.y = Math.PI / 2;
            slabGroup.position.y = bp.baseY + 9.0;
            group.add(slabGroup);
            this.root.add(group);
            return {
                group, axis: bp.axis, act: bp.act, kind: bp.kind,
                mainPart: slabGroup,
                colliders: [{ mesh: pillar, hx: 1.3, hy: h * 0.5, hz: 1.8 }],
                gapY: bp.safeY, baseY: bp.baseY,
                triggered: false, animProgress: 0, phaseOffset: bp.phaseOffset
            };
        }

        const gapH = bp.act >= 3 ? 4.85 : 5.05;
        const frameGroup = new THREE.Group();
        frameGroup.position.y = bp.baseY;
        const barH = 12.0;
        const topBar = new THREE.Mesh(new THREE.BoxGeometry(1.8, barH, 4.4), this.matObsidian);
        topBar.position.y = gapH * 0.5 + barH * 0.5;
        frameGroup.add(topBar);
        const botBar = new THREE.Mesh(new THREE.BoxGeometry(1.8, barH, 4.4), this.matObsidian);
        botBar.position.y = -gapH * 0.5 - barH * 0.5;
        frameGroup.add(botBar);
        const accentMat = bp.act === 3 ? this.matCrimson : (bp.act === 2 ? this.matCyanEnergy : this.matGold);
        const topTrim = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.25, 4.6), accentMat);
        topTrim.position.y = gapH * 0.5 + 0.12;
        frameGroup.add(topTrim);
        const botTrim = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.25, 4.6), accentMat);
        botTrim.position.y = -gapH * 0.5 - 0.12;
        frameGroup.add(botTrim);
        if (bp.axis === 'Z') frameGroup.rotation.y = Math.PI / 2;
        frameGroup.rotation.x = bp.initRotX;
        group.add(frameGroup);
        this.root.add(group);
        return {
            group, axis: bp.axis, act: bp.act, kind: bp.kind,
            mainPart: frameGroup,
            colliders: [
                { mesh: topBar, hx: 0.9, hy: barH * 0.5, hz: 2.2 },
                { mesh: botBar, hx: 0.9, hy: barH * 0.5, hz: 2.2 }
            ],
            gapY: bp.safeY, baseY: bp.baseY, initRotX: bp.initRotX,
            triggered: false, animProgress: 0, phaseOffset: bp.phaseOffset
        };
    }

    destroy() {
        this.bgm.pause();
        this.ctx.scene.fog.near = 16;
        this.ctx.scene.fog.far = 66;
        this.ctx.scene.remove(this.root);
    }

    getOutroText() {
        return {
            eyebrow: 'CHAPTER III  •  THE IMAGINATION',
            title: '"IMAGINATION HAS NO LIMITS."',
            fontSize: 'clamp(22px, 3.8vw, 38px)'
        };
    }

    _seedRng(seed) {
        this._rngState = (seed >>> 0) || 1;
    }

    _nextRand() {
        // Mulberry32 deterministic PRNG — identical sequence every retry
        let t = (this._rngState += 0x6D2B79F5);
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }

    _getActForTime(t) {
        if (t < this.TURN1_START) return 1;
        if (t < this.TURN1_END) return 'TURN1';
        if (t < this.TURN2_START) return 2;
        if (t < this.TURN2_END) return 'TURN2';
        if (t < this.CLIMAX_START) return 3;
        return 4;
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
        } else {
            if (!this.bgm.paused) this.bgm.pause();
        }
    }

    _createRadialGlowTexture() {
        const size = 128;
        const c = document.createElement('canvas');
        c.width = size;
        c.height = size;
        const ctx = c.getContext('2d');
        const g = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
        g.addColorStop(0.0, 'rgba(255, 250, 235, 1.0)');
        g.addColorStop(0.35, 'rgba(255, 215, 140, 0.68)');
        g.addColorStop(0.7, 'rgba(200, 120, 60, 0.18)');
        g.addColorStop(1.0, 'rgba(120, 60, 40, 0.0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, size, size);
        return new THREE.CanvasTexture(c);
    }

    _createCarvedObsidianTexture() {
        const size = 256;
        const c = document.createElement('canvas');
        c.width = size;
        c.height = size;
        const ctx = c.getContext('2d');

        ctx.fillStyle = '#151924';
        ctx.fillRect(0, 0, size, size);

        // Crisp architectural stone grooves & fine gold inlay
        ctx.strokeStyle = 'rgba(224, 180, 88, 0.35)';
        ctx.lineWidth = 3;
        ctx.strokeRect(8, 8, size - 16, size - 16);

        ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(0, size / 2);
        ctx.lineTo(size, size / 2);
        ctx.moveTo(size / 2, 0);
        ctx.lineTo(size / 2, size);
        ctx.stroke();

        const tex = new THREE.CanvasTexture(c);
        tex.wrapS = THREE.RepeatWrapping;
        tex.wrapT = THREE.RepeatWrapping;
        tex.anisotropy = 4;
        return tex;
    }

    _initSeriousSky() {
        const c = document.createElement('canvas');
        c.width = 512;
        c.height = 512;
        const ctx = c.getContext('2d');
        const grad = ctx.createLinearGradient(0, 0, 0, 512);
        grad.addColorStop(0.0, '#05070d');
        grad.addColorStop(0.45, '#101524');
        grad.addColorStop(0.72, '#241a29');
        grad.addColorStop(0.88, '#3b2520');
        grad.addColorStop(1.0, '#0a0c14');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, 512, 512);

        for (let i = 0; i < 200; i++) {
            ctx.fillStyle = `rgba(255, 238, 200, ${0.15 + Math.random() * 0.5})`;
            ctx.fillRect(Math.random() * 512, Math.random() * 260, 1.5, 1.5);
        }

        const tex = new THREE.CanvasTexture(c);
        const skyMesh = new THREE.Mesh(
            new THREE.SphereGeometry(98, 24, 16),
            new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, fog: false })
        );
        this.bgGroup.add(skyMesh);
    }

    /**
     * Distant surreal floating architectural monoliths (strictly zoned outside both corridors)
     */
    _initDistantMonoliths() {
        const zones = [
            // Behind +X corridor
            { x: 18, y: 4, z: -20, w: 3.5, h: 24 },
            { x: 34, y: -5, z: -24, w: 4.5, h: 28 },
            { x: 52, y: 6, z: -22, w: 3.8, h: 26 },
            { x: 68, y: -3, z: -26, w: 5.0, h: 30 },
            // Behind -Z corridor
            { x: -20, y: 5, z: -20, w: 3.8, h: 24 },
            { x: -24, y: -4, z: -36, w: 4.6, h: 28 },
            { x: -21, y: 6, z: -52, w: 4.0, h: 26 },
            { x: -25, y: -5, z: -68, w: 4.8, h: 30 }
        ];

        zones.forEach((z, idx) => {
            const g = new THREE.Group();
            const slab = new THREE.Mesh(new THREE.BoxGeometry(z.w, z.h, z.w), this.matObsidian);
            g.add(slab);

            const ring = new THREE.Mesh(
                new THREE.TorusGeometry(z.w * 0.9, 0.12, 8, 28),
                idx % 2 === 0 ? this.matGold : this.matCrimson
            );
            ring.rotation.x = Math.PI / 2;
            g.add(ring);

            g.position.set(z.x, z.y, z.z);
            this.bgGroup.add(g);
            this.bgMonoliths.push({ group: g, baseY: z.y, phase: idx * 1.1 });
        });
    }

    _initEmberParticles() {
        const count = 240;
        const positions = new Float32Array(count * 3);
        for (let i = 0; i < count; i++) {
            positions[i * 3] = (Math.random() - 0.5) * 60;
            positions[i * 3 + 1] = (Math.random() - 0.5) * 20;
            positions[i * 3 + 2] = (Math.random() - 0.5) * 60;
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        this.emberParticles = new THREE.Points(geo, new THREE.PointsMaterial({
            color: 0xffd27d,
            map: this._glowTex,
            size: 0.38,
            transparent: true,
            opacity: 0.72,
            blending: THREE.AdditiveBlending,
            depthWrite: false
        }));
        this.root.add(this.emberParticles);
    }

    /**
     * DANCING LINE UNFOLDING PATHWAY TILE:
     * Rises smoothly from the abyss below (-14 -> -5.8) as it approaches!
     */
    _createPathTile(distAhead, act) {
        const axis = act === 2 ? 'Z' : 'X';
        const group = new THREE.Group();
        const targetY = -5.8;

        const deck = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.5, 4.6), this.matObsidian);
        group.add(deck);

        const railMat = act === 3 ? this.matCrimson : (act === 2 ? this.matCyanEnergy : this.matGoldGlow);
        const railL = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.12, 0.14), railMat);
        railL.position.set(0, 0.3, -2.25);
        group.add(railL);

        const railR = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.12, 0.14), railMat);
        railR.position.set(0, 0.3, 2.25);
        group.add(railR);

        if (axis === 'Z') {
            group.rotation.y = Math.PI / 2;
            group.position.set(0, targetY - 8.5, -distAhead);
        } else {
            group.position.set(distAhead, targetY - 8.5, 0);
        }

        this.root.add(group);
        return { group, axis, act, targetY, unfold: 0 };
    }

    // =========================================================================
    // 4 DISTINCT OBSTACLE ARCHETYPES (BREAKS THE REPETITIVE 2-PILLAR FORMULA)
    // =========================================================================

    /**
     * 1. CENTER MONOLITH: Floats in the middle of the path—player chooses OVER or UNDER!
     */
    _createCenterMonolithObstacle(distAhead, act) {
        const group = new THREE.Group();
        const axis = act === 2 ? 'Z' : 'X';
        if (axis === 'X') group.position.set(distAhead, 0, 0);
        else group.position.set(0, 0, -distAhead);

        const centerY = (this._nextRand() - 0.5) * 0.9;
        const coreGroup = new THREE.Group();
        coreGroup.position.y = centerY;

        const core = new THREE.Mesh(new THREE.OctahedronGeometry(1.9, 0), this.matObsidian);
        core.scale.set(0.9, 0.95, 1.3);
        coreGroup.add(core);

        const trimRing = new THREE.Mesh(
            new THREE.TorusGeometry(2.05, 0.12, 10, 32),
            act === 3 ? this.matCrimson : this.matGold
        );
        if (axis === 'X') trimRing.rotation.y = Math.PI / 2;
        coreGroup.add(trimRing);

        coreGroup.scale.set(0.01, 0.01, 0.01);
        group.add(coreGroup);
        this.root.add(group);

        // Pick whichever side (over or under) is closer to the previous safe flight height
        const safeY = this.lastGapY >= centerY ? Math.min(3.0, centerY + 2.75) : Math.max(-3.0, centerY - 2.75);
        this.lastGapY = safeY;

        return {
            group, axis, act,
            kind: 'CENTER_MONOLITH',
            mainPart: coreGroup,
            spinPart: trimRing,
            colliders: [{ mesh: core, hx: 1.25, hy: 1.28, hz: 1.7 }],
            gapY: safeY,
            baseY: centerY,
            triggered: false, animProgress: 0,
            phaseOffset: this._nextRand() * Math.PI * 2
        };
    }

    /**
     * 2. FLOOR ERUPTION: A single spire slamming up from the path (always leaves ~4.8+ units above)
     */
    _createFloorEruptionObstacle(distAhead, act) {
        const group = new THREE.Group();
        const axis = act === 2 ? 'Z' : 'X';
        if (axis === 'X') group.position.set(distAhead, 0, 0);
        else group.position.set(0, 0, -distAhead);

        const spireGroup = new THREE.Group();
        const h = 11.0;
        // Top edge sits cleanly between y = -0.7 and y = +0.5 (never blocks the upper lane)
        const targetY = -6.2 + (this._nextRand() * 1.2);
        const safeY = Math.min(3.0, targetY + h * 0.5 + 2.3);
        this.lastGapY = safeY;

        const pillar = new THREE.Mesh(new THREE.BoxGeometry(2.6, h, 3.6), this.matObsidian);
        spireGroup.add(pillar);

        const cap = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.35, 3.8), act === 3 ? this.matCrimson : this.matGold);
        cap.position.y = h * 0.5 + 0.18;
        spireGroup.add(cap);

        if (axis === 'Z') spireGroup.rotation.y = Math.PI / 2;
        spireGroup.position.y = targetY - 9.0;
        group.add(spireGroup);
        this.root.add(group);

        return {
            group, axis, act,
            kind: 'FLOOR_ERUPTION',
            mainPart: spireGroup,
            colliders: [{ mesh: pillar, hx: 1.3, hy: h * 0.5, hz: 1.8 }],
            gapY: safeY,
            baseY: targetY,
            triggered: false, animProgress: 0,
            phaseOffset: this._nextRand() * Math.PI * 2
        };
    }

    /**
     * 3. CEILING DROP: Heavy inverted slab slamming down from above (always leaves ~4.8+ units below)
     */
    _createCeilingDropObstacle(distAhead, act) {
        const group = new THREE.Group();
        const axis = act === 2 ? 'Z' : 'X';
        if (axis === 'X') group.position.set(distAhead, 0, 0);
        else group.position.set(0, 0, -distAhead);

        const slabGroup = new THREE.Group();
        const h = 11.0;
        // Bottom edge sits cleanly between y = +0.7 and y = -0.5 (never blocks the lower lane)
        const targetY = 6.2 - (this._nextRand() * 1.2);
        const safeY = Math.max(-3.0, targetY - h * 0.5 - 2.3);
        this.lastGapY = safeY;

        const pillar = new THREE.Mesh(new THREE.BoxGeometry(2.6, h, 3.6), this.matObsidian);
        slabGroup.add(pillar);

        const cap = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.35, 3.8), act === 2 ? this.matCyanEnergy : this.matGold);
        cap.position.y = -h * 0.5 - 0.18;
        slabGroup.add(cap);

        if (axis === 'Z') slabGroup.rotation.y = Math.PI / 2;
        slabGroup.position.y = targetY + 9.0;
        group.add(slabGroup);
        this.root.add(group);

        return {
            group, axis, act,
            kind: 'CEILING_DROP',
            mainPart: slabGroup,
            colliders: [{ mesh: pillar, hx: 1.3, hy: h * 0.5, hz: 1.8 }],
            gapY: safeY,
            baseY: targetY,
            triggered: false, animProgress: 0,
            phaseOffset: this._nextRand() * Math.PI * 2
        };
    }

    /**
     * 4. HOLLOW FRAME GATE: Clamped within ±2.0 units of previous safe height so it's always crossable
     */
    _createHollowFrameObstacle(distAhead, act) {
        const group = new THREE.Group();
        const axis = act === 2 ? 'Z' : 'X';
        if (axis === 'X') group.position.set(distAhead, 0, 0);
        else group.position.set(0, 0, -distAhead);

        const rawGapY = (this._nextRand() - 0.5) * 4.4;
        const gapY = Math.max(-2.3, Math.min(2.3, Math.max(this.lastGapY - 2.0, Math.min(this.lastGapY + 2.0, rawGapY))));
        this.lastGapY = gapY;

        const gapH = act >= 3 ? 4.85 : 5.05;
        const frameGroup = new THREE.Group();
        frameGroup.position.y = gapY;

        const barH = 12.0;
        const topBar = new THREE.Mesh(new THREE.BoxGeometry(1.8, barH, 4.4), this.matObsidian);
        topBar.position.y = gapH * 0.5 + barH * 0.5;
        frameGroup.add(topBar);

        const botBar = new THREE.Mesh(new THREE.BoxGeometry(1.8, barH, 4.4), this.matObsidian);
        botBar.position.y = -gapH * 0.5 - barH * 0.5;
        frameGroup.add(botBar);

        const accentMat = act === 3 ? this.matCrimson : (act === 2 ? this.matCyanEnergy : this.matGold);
        const topTrim = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.25, 4.6), accentMat);
        topTrim.position.y = gapH * 0.5 + 0.12;
        frameGroup.add(topTrim);

        const botTrim = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.25, 4.6), accentMat);
        botTrim.position.y = -gapH * 0.5 - 0.12;
        frameGroup.add(botTrim);

        if (axis === 'Z') frameGroup.rotation.y = Math.PI / 2;
        frameGroup.rotation.x = (this._nextRand() < 0.5 ? 1 : -1) * 0.55;
        group.add(frameGroup);
        this.root.add(group);

        return {
            group, axis, act,
            kind: 'HOLLOW_FRAME',
            mainPart: frameGroup,
            colliders: [
                { mesh: topBar, hx: 0.9, hy: barH * 0.5, hz: 2.2 },
                { mesh: botBar, hx: 0.9, hy: barH * 0.5, hz: 2.2 }
            ],
            gapY,
            baseY: gapY,
            initRotX: frameGroup.rotation.x,
            triggered: false, animProgress: 0,
            phaseOffset: this._nextRand() * Math.PI * 2
        };
    }

    _spawnObstacleForAct(distAhead, act) {
        if (this.animBag.length === 0 || this._lastAnimAct !== act) {
            this._lastAnimAct = act;
            this.animBag = ['HOLLOW_FRAME', 'CENTER_MONOLITH', 'FLOOR_ERUPTION', 'HOLLOW_FRAME', 'CEILING_DROP', 'CENTER_MONOLITH'];
            for (let i = this.animBag.length - 1; i > 0; i--) {
                const j = Math.floor(this._nextRand() * (i + 1));
                [this.animBag[i], this.animBag[j]] = [this.animBag[j], this.animBag[i]];
            }
        }
        let pick = this.animBag.pop();

        // Prevent impossible Floor-to-Ceiling or Ceiling-to-Floor teleports
        if (pick === 'FLOOR_ERUPTION' && this.lastGapY < -1.0) pick = 'HOLLOW_FRAME';
        if (pick === 'CEILING_DROP' && this.lastGapY > 1.0) pick = 'HOLLOW_FRAME';

        if (pick === 'CENTER_MONOLITH') return this._createCenterMonolithObstacle(distAhead, act);
        if (pick === 'FLOOR_ERUPTION') return this._createFloorEruptionObstacle(distAhead, act);
        if (pick === 'CEILING_DROP') return this._createCeilingDropObstacle(distAhead, act);
        return this._createHollowFrameObstacle(distAhead, act);
    }

    /**
     * MONUMENTAL ECLIPSE RIFT EXIT PORTAL (fades in smoothly after Turn 2)
     */
    _spawnInteriorExitDoor(xPos) {
        if (this.exitDoorMesh) return;
        const door = new THREE.Group();
        door.position.set(xPos, 0.2, 0);

        const portalGroup = new THREE.Group();
        portalGroup.rotation.y = -Math.PI / 2;

        const outerRing = new THREE.Mesh(new THREE.TorusGeometry(4.2, 0.28, 14, 48), this.matGold);
        portalGroup.add(outerRing);

        const innerRing = new THREE.Mesh(new THREE.TorusGeometry(3.2, 0.14, 10, 40), this.matGoldGlow);
        portalGroup.add(innerRing);

        this.portalRings = [outerRing, innerRing];

        // Floating golden-white light motes streaming out of the rift
        this.portalParticles = [];
        for (let p = 0; p < 38; p++) {
            const pMat = new THREE.SpriteMaterial({
                map: this._glowTex,
                color: p % 2 === 0 ? 0xffffff : 0xffe4a0,
                transparent: true,
                opacity: 0.85,
                blending: THREE.AdditiveBlending,
                depthWrite: false,
                fog: false
            });
            const sprite = new THREE.Sprite(pMat);
            const size = 0.4 + Math.random() * 0.7;
            sprite.scale.set(size, size, 1);

            const sx = (Math.random() - 0.5) * 4.4;
            const sy = (Math.random() - 0.5) * 4.4;
            const sz = Math.random() * 7.5;
            sprite.position.set(sx, sy, sz);
            portalGroup.add(sprite);

            this.portalParticles.push({
                sprite, baseX: sx, baseY: sy,
                speedZ: 1.8 + Math.random() * 2.2,
                driftPhase: Math.random() * Math.PI * 2,
                maxZ: 7.5 + Math.random() * 3.0
            });
        }

        door.add(portalGroup);
        const portalLight = new THREE.PointLight(0xffebc2, 6.5, 44);
        portalLight.position.set(-2.5, 0.5, 0);
        door.add(portalLight);

        door.traverse((child) => {
            if (child.isMesh || child.isSprite) {
                child.material = child.material.clone();
                child.userData.baseOpacity = child.material.opacity !== undefined ? child.material.opacity : 1.0;
                child.material.transparent = true;
                child.material.opacity = 0;
            } else if (child.isLight) {
                child.userData.baseIntensity = child.intensity;
                child.intensity = 0;
            }
        });

        this.exitDoorFade = 0;
        this.root.add(door);
        this.exitDoorMesh = door;
    }

    onOutroStart(playerY) {
        this._outroEntryStartY = playerY;
    }

    /**
     * SERIOUS SURREAL OUTRO: COLOSSAL FLOATING ECLIPSE MONUMENT
     */
    _buildEclipseMonumentOutro() {
        this.bgGroup.visible = false;
        if (this.emberParticles) this.emberParticles.visible = false;
        this.pathTiles.forEach(t => { t.group.visible = false; });
        if (this.exitDoorMesh) {
            this.root.remove(this.exitDoorMesh);
            this.exitDoorMesh = null;
        }

        this.ctx.scene.fog.near = 75;
        this.ctx.scene.fog.far = 200;

        if (this.outroGroup) {
            this.root.remove(this.outroGroup);
            this.outroGroup = null;
        }

        const outro = new THREE.Group();

        // Dramatic Solar-Eclipse Sky
        const skyCanvas = document.createElement('canvas');
        skyCanvas.width = 512;
        skyCanvas.height = 512;
        const sCtx = skyCanvas.getContext('2d');
        const grad = sCtx.createLinearGradient(0, 0, 0, 512);
        grad.addColorStop(0.0, '#070912');
        grad.addColorStop(0.42, '#182036');
        grad.addColorStop(0.75, '#473c4a');
        grad.addColorStop(0.92, '#b88f65');
        grad.addColorStop(1.0, '#ffe3b3');
        sCtx.fillStyle = grad;
        sCtx.fillRect(0, 0, 512, 512);

        const sky = new THREE.Mesh(
            new THREE.SphereGeometry(150, 24, 16),
            new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(skyCanvas), side: THREE.BackSide, fog: false })
        );
        outro.add(sky);

        const sun = new THREE.DirectionalLight(0xffe6bd, 2.0);
        sun.position.set(42, 28, 24);
        outro.add(sun);

        // Colossal Floating Obsidian-and-Gold Eclipse Monument
        const monument = new THREE.Group();
        monument.position.set(-14.0, 4.0, 0);

        // Dark Eclipse Core Sphere
        const eclipseCore = new THREE.Mesh(
            new THREE.SphereGeometry(11.5, 36, 28),
            new THREE.MeshStandardMaterial({ color: 0x090b12, roughness: 0.25, metalness: 0.8 })
        );
        eclipseCore.position.set(0, 14.0, 0);
        monument.add(eclipseCore);

        // Glowing Solar Corona Halo behind the Eclipse Core
        const corona = new THREE.Sprite(new THREE.SpriteMaterial({
            map: this._glowTex,
            color: 0xffd98a,
            transparent: true,
            opacity: 0.92,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            fog: false
        }));
        corona.scale.set(42, 42, 1);
        corona.position.set(-2, 14.0, 0);
        monument.add(corona);

        // 3 Colossal Orbiting Obsidian & Gold Celestial Rings
        const r1 = new THREE.Mesh(new THREE.TorusGeometry(16.5, 0.55, 14, 64), this.matGold);
        r1.position.y = 14.0;
        r1.rotation.y = Math.PI / 2;
        monument.add(r1);

        const r2 = new THREE.Mesh(new THREE.TorusGeometry(20.5, 0.35, 12, 64), this.matObsidian);
        r2.position.y = 14.0;
        r2.rotation.x = 0.45;
        monument.add(r2);

        const r3 = new THREE.Mesh(new THREE.TorusGeometry(24.5, 0.22, 10, 64), this.matGoldGlow);
        r3.position.y = 14.0;
        r3.rotation.y = 0.6;
        monument.add(r3);

        this._outroRings = [r1, r2, r3];

        outro.add(monument);
        this.root.add(outro);
        this.outroGroup = outro;
    }

    updateOutroUfo(ufoGroup, dt, outroTimer) {
        // UFO smoothly levels out and flies automatically into the distance
        const flyX = outroTimer * 4.8;
        const targetY = 0.6 + Math.sin(outroTimer * 1.2) * 0.25;
        ufoGroup.position.x = flyX;
        ufoGroup.position.y += (targetY - ufoGroup.position.y) * Math.min(1, dt * 3.0);
        ufoGroup.position.z += (0 - ufoGroup.position.z) * Math.min(1, dt * 4.0);
        ufoGroup.rotation.z += (0.04 - ufoGroup.rotation.z) * Math.min(1, dt * 4.0);
        ufoGroup.rotation.x += (0 - ufoGroup.rotation.x) * Math.min(1, dt * 4.0);
    }

    getOutroCameraPose(dt, outroTimer) {
        // Keep the exact Act 4 camera angle without turning, with a subtle gentle drift
        const pos = this.curCamPos.clone();
        const look = this.curCamLook.clone();
        pos.x += outroTimer * 0.25;
        pos.y += Math.sin(outroTimer * 0.4) * 0.15;
        return { pos, look, snap: false };
    }

    getUfoTurnPose(curLevelTime) {
        const act = this._getActForTime(curLevelTime);
        if (act === 'TURN1') {
            const p = (curLevelTime - this.TURN1_START) / (this.TURN1_END - this.TURN1_START);
            const curve = Math.sin(p * Math.PI);
            return { bankX: -0.45 * curve, offsetZ: -1.4 * curve };
        }
        if (act === 'TURN2') {
            const p = (curLevelTime - this.TURN2_START) / (this.TURN2_END - this.TURN2_START);
            const curve = Math.sin(p * Math.PI);
            return { bankX: 0.45 * curve, offsetZ: 1.4 * curve };
        }
        return { bankX: 0, offsetZ: 0 };
    }

    getCameraPose(dt, curLevelTime) {
        const act = this._getActForTime(curLevelTime);
        let targetPos = this.camPosX;
        let targetLook = this.camLookX;
        let targetRoll = 0;

        if (act === 1) {
            targetPos = this.camPosX;
            targetLook = this.camLookX;
        } else if (act === 'TURN1' || act === 2) {
            const p = Math.min(1, Math.max(0, (curLevelTime - (this.TURN1_START + 0.5)) / 3.0));
            const ease = window.ITF_SHARED.easeInOutCubic(p);
            targetPos = new THREE.Vector3().lerpVectors(this.camPosX, this.camPosZ, ease);
            targetLook = new THREE.Vector3().lerpVectors(this.camLookX, this.camLookZ, ease);
            if (act === 2) targetRoll = Math.sin(curLevelTime * 0.45) * 0.06;
        } else if (act === 'TURN2') {
            const p = Math.min(1, Math.max(0, (curLevelTime - (this.TURN2_START + 0.5)) / 3.0));
            const ease = window.ITF_SHARED.easeInOutCubic(p);
            targetPos = new THREE.Vector3().lerpVectors(this.camPosZ, this.camPosAct3, ease);
            targetLook = new THREE.Vector3().lerpVectors(this.camLookZ, this.camLookAct3, ease);
        } else if (act === 3) {
            targetPos = this.camPosAct3;
            targetLook = this.camLookAct3;
            targetRoll = -0.05;
        } else {
            targetPos = this.camPosAct4;
            targetLook = this.camLookAct4;
            targetRoll = 0.03;
        }

        if (dt <= 0) {
            this.curCamPos.copy(targetPos);
            this.curCamLook.copy(targetLook);
            this.curCamRoll = targetRoll;
        } else {
            const lerpSpd = Math.min(1, dt * 2.4);
            this.curCamPos.lerp(targetPos, lerpSpd);
            this.curCamLook.lerp(targetLook, lerpSpd);
            this.curCamRoll += (targetRoll - this.curCamRoll) * lerpSpd;
        }
        return { pos: this.curCamPos, look: this.curCamLook, roll: this.curCamRoll };
    }

    reset(startTime, lastCpIndex) {
        this.clearGems();
        this.clearQuotes();
        this.bgGroup.visible = true;
        if (this.emberParticles) this.emberParticles.visible = true;

        this.ctx.scene.fog.near = 16;
        this.ctx.scene.fog.far = 66;

        if (this.exitDoorMesh) {
            this.root.remove(this.exitDoorMesh);
            this.exitDoorMesh = null;
        }
        this.portalParticles = [];
        this.portalRings = [];
        this.exitDoorPassed = false;
        this.act3Prepopulated = startTime >= this.TURN2_END;
        this._path1Hit = startTime >= this.TURN1_END;
        this._path2Hit = startTime >= this.TURN2_END;

        if (this.outroGroup) {
            this.root.remove(this.outroGroup);
            this.outroGroup = null;
            this._outroRings = [];
        }

        this.quotesTriggered.clear();
        this.quoteSchedule.forEach(q => {
            if (q.time < startTime) this.quotesTriggered.add(q.time);
        });

        this.bgm.pause();
        this.bgm.volume = this.bgmVolume;
        this._bgmSynced = false;
        this._seekMusic(startTime);

        const inAct2 = startTime >= this.TURN1_END && startTime < this.TURN2_START;
        this.curCamPos.copy(inAct2 ? this.camPosZ : this.camPosX);
        this.curCamLook.copy(inAct2 ? this.camLookZ : this.camLookX);
        this.curCamRoll = 0;

        for (let i = 0; i < 3; i++) {
            this.spawnGemsState[i] = i <= lastCpIndex;
        }
        this.resetObstacles(startTime);
    }

    resetObstacles(startTime = 0) {
        this.obstacles.forEach(o => this.root.remove(o.group));
        this.obstacles = [];
        this.pathTiles.forEach(t => this.root.remove(t.group));
        this.pathTiles = [];
        this.allObstaclesSpawned = false;

        const startAct = this._getActForTime(startTime);
        const initAct = (startAct === 'TURN1' || startAct === 'TURN2') ? 1 : startAct;

        // Pathway tiles for the current act
        for (let i = 0; i < 7; i++) {
            const tile = this._createPathTile(-4.0 + i * 9.0, initAct);
            if (i < 4) {
                tile.unfold = 1;
                tile.group.position.y = tile.targetY;
            }
            this.pathTiles.push(tile);
        }

        if (startTime < this.TURN1_END) {
            for (let k = 0; k < 5; k++) {
                this.pathTiles.push(this._createPathTile(14.0 + k * 9.0, 2));
            }
        }

        // Restore exact blueprint obstacles at this checkpoint timestamp
        for (const bp of this.levelBlueprint) {
            bp.spawned = false;
            const curDist = this._getBlueprintDist(bp, startTime);
            if (curDist < -16) {
                bp.spawned = true;
                continue;
            }
            const shouldSpawnNow =
                (bp.act === 1 && startTime < this.TURN1_END && curDist <= 68) ||
                (bp.act === 2 && startTime < this.TURN2_END && curDist <= 74) ||
                ((bp.act === 3 || bp.act === 4) && startTime >= this.TURN2_START - 2.0 && curDist <= 74);

            if (shouldSpawnNow) {
                bp.spawned = true;
                const obs = this._createObstacleFromBlueprint(bp, curDist);
                this._updateObstacleAnim(obs, 0, startTime);
                this.obstacles.push(obs);
            }
        }
    }

    clearGems() {
        this.gems.forEach(g => this.root.remove(g.mesh));
        this.gems = [];
    }

    clearQuotes() {
        this.activeQuotes.forEach(q => {
            this.root.remove(q.sprite);
            q.sprite.material.map.dispose();
            q.sprite.material.dispose();
        });
        this.activeQuotes = [];
    }

    _spawnImaginationQuote(text, act) {
        const c = document.createElement('canvas');
        c.width = 1024;
        c.height = 160;
        const ctx = c.getContext('2d');
        ctx.font = '700 42px Cinzel, serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = 'rgba(255, 240, 205, 0.94)';
        ctx.shadowColor = 'rgba(0, 0, 0, 0.95)';
        ctx.shadowBlur = 16;
        ctx.fillText(text, 512, 80);

        const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
            map: new THREE.CanvasTexture(c), transparent: true, opacity: 0.9
        }));
        sprite.scale.set(11.5, 1.8, 1);
        const axis = act === 2 ? 'Z' : 'X';
        if (axis === 'X') sprite.position.set(30, 1.5, -4.5);
        else sprite.position.set(-4.5, 1.5, -30);
        this.root.add(sprite);
        this.activeQuotes.push({ sprite, axis });
    }

    _spawnCheckpointGem(index, act) {
        const gemGroup = new THREE.Group();
        const core = new THREE.Mesh(
            new THREE.OctahedronGeometry(0.62, 0),
            new THREE.MeshStandardMaterial({
                color: 0xffe07d, emissive: 0xc98a18, emissiveIntensity: 0.85,
                metalness: 0.6, roughness: 0.16
            })
        );
        core.scale.set(0.85, 1.25, 0.85);
        gemGroup.add(core);

        const halo = new THREE.Mesh(
            new THREE.TorusGeometry(0.84, 0.04, 8, 24),
            new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 })
        );
        gemGroup.add(halo);

        const axis = act === 2 ? 'Z' : 'X';
        const dist = 20.5;
        let safeY = 0;
        let bestDelta = Infinity;
        for (const o of this.obstacles) {
            if (o.axis !== axis) continue;
            const oDist = axis === 'X' ? o.group.position.x : -o.group.position.z;
            const delta = Math.abs(oDist - dist);
            if (delta < bestDelta) {
                bestDelta = delta;
                safeY = o.gapY;
            }
        }

        if (axis === 'X') gemGroup.position.set(dist, safeY, 0);
        else gemGroup.position.set(0, safeY, -dist);

        this.root.add(gemGroup);
        this.gems.push({ mesh: gemGroup, axis, baseY: safeY, index, collected: false });
    }

    _updateObstacleAnim(obs, dt, curLevelTime) {
        const distAhead = obs.axis === 'X' ? obs.group.position.x : -obs.group.position.z;
        if (distAhead >= 34.0) return;

        obs.triggered = true;
        const spd = obs.act === 4 ? 5.65 : (obs.act === 3 ? 5.4 : (obs.act === 2 ? 5.25 : 5.0));
        obs.animProgress = Math.max(0, Math.min(1, ((34.0 - distAhead) / spd) * 1.15));
        const e = window.ITF_SHARED.easeInOutCubic(obs.animProgress);

        if (obs.kind === 'CENTER_MONOLITH') {
            obs.mainPart.scale.setScalar(0.01 + 0.99 * e);
            obs.mainPart.position.y = obs.baseY + Math.sin(curLevelTime * 1.4 + obs.phaseOffset) * 0.35 * e;
            if (obs.spinPart) obs.spinPart.rotation.z = curLevelTime * 1.8;
        } else if (obs.kind === 'FLOOR_ERUPTION') {
            obs.mainPart.position.y = obs.baseY - 9.0 * (1 - e);
        } else if (obs.kind === 'CEILING_DROP') {
            obs.mainPart.position.y = obs.baseY + 9.0 * (1 - e);
        } else if (obs.kind === 'HOLLOW_FRAME') {
            obs.mainPart.rotation.x = obs.initRotX * (1 - e);
        }
    }

    getPhaseName(t) {
        const act = this._getActForTime(t);
        if (act === 1) return 'THE FRACTURED PATH';
        if (act === 'TURN1') return 'SHIFTING REALITY';
        if (act === 2) return 'THE MIRROR CORRIDOR';
        if (act === 'TURN2') return 'THE CRIMSON TURN';
        if (act === 3) return 'THE CRIMSON RIFT';
        return "THE MIND'S EYE";
    }

    hasPassedLastBuilding(ufoX) {
        if (this.exitDoorPassed) return true;
        if (!this.allObstaclesSpawned || this.exitDoorMesh) return false;
        for (const o of this.obstacles) {
            const distAhead = o.axis === 'X' ? o.group.position.x : -o.group.position.z;
            if (distAhead >= -2.0) return false;
        }
        return true;
    }

    update(dt, totalT, mode, curLevelTime, playerY, invuln) {
        this._syncMusic(dt, mode, curLevelTime);

        const curAct = this._getActForTime(curLevelTime);
        // Escalating serious difficulty across acts
        this.flightSpeed = curAct === 4 ? 5.65 : (curAct === 3 ? 5.4 : (curAct === 2 ? 5.25 : 5.0));

        if (mode !== 'PAUSED') {
            for (const m of this.bgMonoliths) {
                m.group.position.y = m.baseY + Math.sin(totalT * 0.7 + m.phase) * 0.8;
            }
            if (this.emberParticles) {
                const pos = this.emberParticles.geometry.attributes.position.array;
                for (let i = 0; i < pos.length; i += 3) {
                    pos[i] -= 1.8 * dt;
                    pos[i + 1] += 0.9 * dt;
                    if (pos[i] < -25) pos[i] = 35;
                    if (pos[i + 1] > 12) pos[i + 1] = -10;
                }
                this.emberParticles.geometry.attributes.position.needsUpdate = true;
            }
        }

        if (mode === 'OUTRO' || mode === 'VICTORY') {
            for (let i = this.obstacles.length - 1; i >= 0; i--) {
                const o = this.obstacles[i];
                if (o.axis === 'X') o.group.position.x -= this.flightSpeed * 1.2 * dt;
                else o.group.position.z += this.flightSpeed * 1.2 * dt;
                const distAhead = o.axis === 'X' ? o.group.position.x : -o.group.position.z;
                if (distAhead < -18) {
                    this.root.remove(o.group);
                    this.obstacles.splice(i, 1);
                }
            }
        }

        let hitObstacle = false;
        if (mode === 'PLAYING') {
            // Pre-populate Act 3 path tiles down +X before Turn 2
            if (!this.act3Prepopulated && curLevelTime >= this.TURN2_START - 2.0) {
                this.act3Prepopulated = true;
                for (let k = 0; k < 5; k++) {
                    this.pathTiles.push(this._createPathTile(14.0 + k * 9.0, 3));
                }
            }

            // Stream deterministic blueprint obstacles as they come within range
            let anyRemaining = false;
            for (const bp of this.levelBlueprint) {
                if (bp.spawned) continue;
                anyRemaining = true;
                const curDist = this._getBlueprintDist(bp, curLevelTime);
                const ready =
                    (bp.act === 1 && curDist <= 68) ||
                    (bp.act === 2 && curDist <= 74) ||
                    ((bp.act === 3 || bp.act === 4) && curLevelTime >= this.TURN2_START - 2.0 && curDist <= 74);
                if (ready) {
                    bp.spawned = true;
                    const obs = this._createObstacleFromBlueprint(bp, curDist);
                    this._updateObstacleAnim(obs, 0, curLevelTime);
                    this.obstacles.push(obs);
                }
            }
            if (!anyRemaining) this.allObstaclesSpawned = true;

            // No exit portal needed — UFO flies straight into autopilot when the last obstacle clears

            if (this.exitDoorMesh) {
                this.exitDoorMesh.position.x -= this.flightSpeed * dt;
                if (this.exitDoorFade < 1) {
                    this.exitDoorFade = Math.min(1, this.exitDoorFade + dt * 0.25);
                    const f = window.ITF_SHARED.easeInOutCubic(this.exitDoorFade);
                    this.exitDoorMesh.traverse((child) => {
                        if ((child.isMesh || child.isSprite) && child.userData.baseOpacity !== undefined) {
                            child.material.opacity = child.userData.baseOpacity * f;
                        } else if (child.isLight && child.userData.baseIntensity !== undefined) {
                            child.intensity = child.userData.baseIntensity * f;
                        }
                    });
                }

                if (this.portalRings.length >= 2) {
                    this.portalRings[0].rotation.z += dt * 0.6;
                    this.portalRings[1].rotation.z -= dt * 0.9;
                }

                const fadeMult = window.ITF_SHARED.easeInOutCubic(this.exitDoorFade || 0);
                for (const pp of this.portalParticles) {
                    pp.sprite.position.z += pp.speedZ * dt;
                    pp.sprite.position.x = pp.baseX + Math.sin(totalT * 1.8 + pp.driftPhase) * 0.3;
                    pp.sprite.position.y = pp.baseY + Math.cos(totalT * 1.5 + pp.driftPhase) * 0.25;
                    if (pp.sprite.position.z > pp.maxZ) pp.sprite.position.z = -0.4;
                    const lifeRatio = Math.max(0, 1 - (pp.sprite.position.z / pp.maxZ));
                    pp.sprite.material.opacity = (pp.sprite.userData.baseOpacity || 0.85) * lifeRatio * fadeMult;
                }

                if (this.exitDoorMesh.position.x <= 0.5) {
                    this.exitDoorPassed = true;
                }
            }

            // Update & Unfold Dancing-Line Path Tiles
            const activeAxis = curAct === 2 ? 'Z' : 'X';

            // Detect the exact frame the Blue path's front edge hits the Gold path (and Red hits Blue)
            if (!this._path1Hit && curLevelTime >= this.TURN1_END - 1.2) {
                for (const t of this.pathTiles) {
                    if (t.act === 2 && t.group.position.z >= -6.6) {
                        this._path1Hit = true;
                        if (this.ctx.onShake) this.ctx.onShake(0.28);
                        break;
                    }
                }
            }
            if (!this._path2Hit && curLevelTime >= this.TURN2_END - 1.2) {
                for (const t of this.pathTiles) {
                    if (t.act === 3 && t.group.position.x <= 6.6) {
                        this._path2Hit = true;
                        if (this.ctx.onShake) this.ctx.onShake(0.28);
                        break;
                    }
                }
            }

            let maxTileDist = 10.0;
            for (let i = this.pathTiles.length - 1; i >= 0; i--) {
                const t = this.pathTiles[i];
                const isWaiting =
                    (t.act === 2 && curLevelTime < this.TURN1_END - 1.2) ||
                    (t.act === 3 && curLevelTime < this.TURN2_END - 1.2);

                const isStoppedPath1 = (t.act === 1 && this._path1Hit);
                const isStoppedPath2 = (t.act === 2 && this._path2Hit);

                if (!isWaiting) {
                    if (isStoppedPath1) {
                        // Gold path stops moving in X immediately and rides back with the Blue path (zero overlap)
                        t.group.position.z += this.flightSpeed * dt;
                    } else if (isStoppedPath2) {
                        // Blue path stops moving in Z immediately and rides back with the Red path (zero overlap)
                        t.group.position.x -= this.flightSpeed * dt;
                    } else {
                        if (t.axis === 'X') t.group.position.x -= this.flightSpeed * dt;
                        else t.group.position.z += this.flightSpeed * dt;
                    }
                }

                const dist = t.axis === 'X' ? t.group.position.x : -t.group.position.z;
                const activeDist = activeAxis === 'X' ? t.group.position.x : -t.group.position.z;
                if (dist < 36.0 && t.unfold < 1) {
                    t.unfold = Math.min(1, t.unfold + dt * 1.4);
                    const e = window.ITF_SHARED.easeInOutCubic(t.unfold);
                    t.group.position.y = t.targetY - 8.5 * (1 - e);
                }

                if (t.axis === activeAxis && !isWaiting && !isStoppedPath1 && !isStoppedPath2 && dist > maxTileDist) {
                    maxTileDist = dist;
                }
                if (dist < -18 || activeDist < -18) {
                    this.root.remove(t.group);
                    this.pathTiles.splice(i, 1);
                }
            }
            while (maxTileDist < 54.0 && curAct !== 'TURN1' && curAct !== 'TURN2' && !this.allObstaclesSpawned) {
                maxTileDist += 9.0;
                this.pathTiles.push(this._createPathTile(maxTileDist, curAct));
            }

            // Quotes
            for (const q of this.quoteSchedule) {
                if (!this.quotesTriggered.has(q.time) && curLevelTime >= q.time) {
                    this.quotesTriggered.add(q.time);
                    this._spawnImaginationQuote(q.text, curAct);
                }
            }
            for (let i = this.activeQuotes.length - 1; i >= 0; i--) {
                const aq = this.activeQuotes[i];
                if (aq.axis === 'X') aq.sprite.position.x -= this.flightSpeed * 0.68 * dt;
                else aq.sprite.position.z += this.flightSpeed * 0.68 * dt;
                const dist = aq.axis === 'X' ? aq.sprite.position.x : -aq.sprite.position.z;
                if (dist < -22) {
                    this.root.remove(aq.sprite);
                    aq.sprite.material.map.dispose();
                    aq.sprite.material.dispose();
                    this.activeQuotes.splice(i, 1);
                }
            }

            // Checkpoint Gems
            for (let i = 0; i < 3; i++) {
                if (!this.spawnGemsState[i] && curLevelTime >= this.gemTimes[i] - 4.5) {
                    this.spawnGemsState[i] = true;
                    this._spawnCheckpointGem(i, curAct);
                }
            }

            // Obstacles
            for (let i = this.obstacles.length - 1; i >= 0; i--) {
                const o = this.obstacles[i];
                const isWaiting =
                    (o.act === 2 && curLevelTime < this.TURN1_END - 1.2) ||
                    ((o.act === 3 || o.act === 4) && curLevelTime < this.TURN2_END - 1.2);

                if (!isWaiting) {
                    if (o.axis === 'X') o.group.position.x -= this.flightSpeed * dt;
                    else o.group.position.z += this.flightSpeed * dt;
                }

                this._updateObstacleAnim(o, dt, curLevelTime);

                if (!isWaiting && invuln <= 0 && window.ITF_SHARED.checkExactOBBCollision(o, playerY)) {
                    hitObstacle = true;
                    break;
                }

                const distAhead = o.axis === 'X' ? o.group.position.x : -o.group.position.z;
                if (distAhead < -16) {
                    this.root.remove(o.group);
                    this.obstacles.splice(i, 1);
                }
            }

            for (let i = this.gems.length - 1; i >= 0; i--) {
                const g = this.gems[i];
                if (g.axis === 'X') g.mesh.position.x -= this.flightSpeed * dt;
                else g.mesh.position.z += this.flightSpeed * dt;

                g.mesh.position.y = g.baseY + Math.sin(totalT * 3.5 + g.index) * 0.25;
                g.mesh.rotation.y += dt * 2.8;

                const dx = g.mesh.position.x;
                const dy = g.mesh.position.y - playerY;
                const dz = g.mesh.position.z;
                if (!g.collected && (dx * dx + dy * dy + dz * dz) < 2.25) {
                    g.collected = true;
                    this.ctx.onGemCollected(g.index);
                    this.root.remove(g.mesh);
                    this.gems.splice(i, 1);
                    continue;
                }
                const distAhead = g.axis === 'X' ? g.mesh.position.x : -g.mesh.position.z;
                if (distAhead < -14) {
                    this.root.remove(g.mesh);
                    this.gems.splice(i, 1);
                }
            }
        }

        let baseFog = curAct === 4 ? this.colorAct4Fog
            : (curAct === 3 ? this.colorAct3Fog
                : (curAct === 2 ? this.colorAct2Fog : this.colorAct1Fog));

        if (mode === 'OUTRO' || mode === 'VICTORY') {
            baseFog = this.colorAct4Fog;
        }

        this.ctx.scene.fog.color.lerp(baseFog, dt * 1.4);
        this.ctx.scene.background.copy(this.ctx.scene.fog.color);

        return hitObstacle;
    }
}

window.LevelRegistry.register(Level3_Imagination);