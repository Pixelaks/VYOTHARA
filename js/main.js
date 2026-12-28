/**
 * ============================================================================
 * INTO THE FANTASY — CORE ENGINE (js/main.js)
 * Connects modular level scripts (levels/level1_apocalypse.js, etc.)
 * ============================================================================
 */

class AudioEngine {
    constructor() {
        this.enabled = true;
        this.ctx = null;
        this.rainGain = null;
        this.rainSource = null;

        // Saved music volume (0.0 to 1.0, default 100%)
        const savedVol = parseFloat(localStorage.getItem('vyothara_music_vol'));
        this.musicVolume = Number.isFinite(savedVol) ? Math.max(0, Math.min(1, savedVol)) : 1.0;

        // Continuous Main Menu & World Atlas music
        this.menuBgm = new Audio('music/Across the Realms.mp3');
        this.menuBgm.loop = true;
        this.menuBgm.preload = 'auto';
        this.menuBgm.volume = 0.65 * this.musicVolume;

        // Thunder SFX pool for Main Menu lightning strikes
        this.thunderSfx = [
            new Audio('sfx/thunder.mp3'),
            new Audio('sfx/thunder2.mp3')
        ];
        this.thunderSfx.forEach(s => {
            s.preload = 'auto';
            s.volume = 0.72;
        });
        this._lastThunderTime = 0;
    }

    startMenuMusic() {
        if (!this.enabled) return;
        if (this.menuBgm.paused) {
            this.menuBgm.play().catch(() => {});
        }
    }

    stopMenuMusic() {
        if (!this.menuBgm.paused) {
            this.menuBgm.pause();
        }
    }

    syncLevelMusicVolume(lvl) {
        if (!lvl) return;
        if (lvl._baseBgmVolume === undefined) {
            lvl._baseBgmVolume = typeof lvl.bgmVolume === 'number' ? lvl.bgmVolume : 0.7;
        }
        lvl.bgmVolume = lvl._baseBgmVolume * this.musicVolume;
        if (lvl.bgm) lvl.bgm.volume = lvl.bgmVolume;
    }

    setMusicVolume(vol) {
        this.musicVolume = Math.max(0, Math.min(1, vol));
        try { localStorage.setItem('vyothara_music_vol', this.musicVolume.toFixed(2)); } catch (_) {}
        this.menuBgm.volume = 0.65 * this.musicVolume;
        if (this.atlasBgm) this.atlasBgm.volume = 0.55 * this.musicVolume;
        if (typeof activeLevel !== 'undefined' && activeLevel) {
            this.syncLevelMusicVolume(activeLevel);
        }
    }

    _absUrl(src) {
        try { return new URL(src, window.location.href).href; } catch (_) { return src; }
    }

    resolveSrc(src) {
        if (!src || !this._blobCache) return src;
        return this._blobCache.get(this._absUrl(src)) || src;
    }

    async _getDiskCache() {
        if (!('caches' in window)) return null;
        if (!this._diskCachePromise) {
            this._diskCachePromise = caches.open('vyothara-audio-v1').catch(() => null);
        }
        return this._diskCachePromise;
    }

    async preloadAudioUrl(src, timeoutMs = 18000) {
        if (!src) return;
        if (!this._blobCache) this._blobCache = new Map();
        const abs = this._absUrl(src);
        if (this._blobCache.has(abs)) return;

        // 1. Try instant load from persistent device storage first
        const diskCache = await this._getDiskCache();
        if (diskCache) {
            try {
                const cached = await diskCache.match(abs);
                if (cached) {
                    const blob = await cached.blob();
                    this._blobCache.set(abs, URL.createObjectURL(blob));
                    return;
                }
            } catch (_) {}
        }

        // 2. First time only: download and store permanently on the device
        const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
        const timer = ctrl ? setTimeout(() => ctrl.abort(), timeoutMs) : null;
        try {
            const res = await fetch(abs, ctrl ? { signal: ctrl.signal } : undefined);
            if (res.ok) {
                if (diskCache) {
                    diskCache.put(abs, res.clone()).catch(() => {});
                }
                const blob = await res.blob();
                this._blobCache.set(abs, URL.createObjectURL(blob));
            }
        } catch (_) {
            // Fallback to normal streaming URL if fetch fails/times out
        } finally {
            if (timer) clearTimeout(timer);
        }
    }

    playAtlasTrack(src) {
        if (!src) { this.stopAtlasTrack(); return; }
        this._atlasTrackSrc = src;
        if (!this.enabled) return;
        if (this.atlasBgm && this.atlasBgm.datasetSrc === src) {
            if (this.atlasBgm.paused) this.atlasBgm.play().catch(() => {});
            return;
        }
        this.stopAtlasTrack();
        const a = new Audio(this.resolveSrc(src));
        a.datasetSrc = src;
        a.loop = true;
        a.volume = 0.55 * this.musicVolume;
        this.atlasBgm = a;
        a.play().catch(() => {});
    }

    stopAtlasTrack() {
        if (this.atlasBgm) {
            this.atlasBgm.pause();
            this.atlasBgm = null;
        }
    }

    playThunder() {
        if (!this.enabled) return;
        if (typeof appMode !== 'undefined' && !['MENU', 'PLAYING', 'READY'].includes(appMode)) return;
        const now = performance.now();
        if (now - this._lastThunderTime < 900) return;
        this._lastThunderTime = now;

        const pick = this.thunderSfx[Math.floor(Math.random() * this.thunderSfx.length)];
        try {
            pick.currentTime = 0;
            pick.play().catch(() => {});
        } catch (_) {}
    }

    stopThunder() {
        this.thunderSfx.forEach(s => {
            try {
                s.pause();
                s.currentTime = 0;
            } catch (_) {}
        });
    }

    lockMediaSession() {
        if (!('mediaSession' in navigator)) return;
        try {
            navigator.mediaSession.metadata = null;
            navigator.mediaSession.playbackState = 'none';
            const noop = () => {};
            ['play', 'pause', 'stop', 'seekbackward', 'seekforward', 'previoustrack', 'nexttrack'].forEach(action => {
                try { navigator.mediaSession.setActionHandler(action, noop); } catch (_) {}
            });
        } catch (_) {}
    }

    suspendAllAudio() {
        this.setRainVolume(0);
        this.stopMenuMusic();
        this.stopThunder();
        if (this.atlasBgm && !this.atlasBgm.paused) this.atlasBgm.pause();
        if (typeof activeLevel !== 'undefined' && activeLevel && activeLevel.bgm && !activeLevel.bgm.paused) {
            activeLevel.bgm.pause();
        }
        if (this.ctx && this.ctx.state === 'running') {
            this.ctx.suspend().catch(() => {});
        }
    }

    resumeForegroundAudio() {
        if (!this.enabled) return;
        if (this.ctx && this.ctx.state === 'suspended') {
            this.ctx.resume().catch(() => {});
        }
        if (typeof appMode === 'undefined') return;
        if (['MENU', 'SHOP'].includes(appMode)) {
            this.startMenuMusic();
        } else if (appMode === 'LEVELS' && this._atlasTrackSrc) {
            this.playAtlasTrack(this._atlasTrackSrc);
        }
    }

    init() {
        if (!this.ctx) {
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            if (AudioCtx) {
                this.ctx = new AudioCtx();
                this._setupRainAmbience();
            }
        }
        if (this.ctx && this.ctx.state === 'suspended') {
            this.ctx.resume();
        }
    }

    _setupRainAmbience() {
        if (!this.ctx || this.rainSource) return;
        const bufferSize = this.ctx.sampleRate * 2;
        const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;

        const source = this.ctx.createBufferSource();
        source.buffer = buffer;
        source.loop = true;

        const filter = this.ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = 1100;
        filter.Q.value = 0.7;

        const gain = this.ctx.createGain();
        gain.gain.value = 0;

        source.connect(filter);
        filter.connect(gain);
        gain.connect(this.ctx.destination);
        source.start();

        this.rainSource = source;
        this.rainGain = gain;
    }

    toggle() {
        this.enabled = !this.enabled;
        try { localStorage.setItem('vyothara_sound', this.enabled ? '1' : '0'); } catch (_) {}
        if (!this.enabled) {
            this.setRainVolume(0);
            this.stopMenuMusic();
            this.stopAtlasTrack();
            this.stopThunder();
        } else if (typeof appMode !== 'undefined') {
            if (['MENU', 'SHOP', 'LOADING'].includes(appMode)) {
                this.startMenuMusic();
            } else if (appMode === 'LEVELS' && this._atlasTrackSrc) {
                this.playAtlasTrack(this._atlasTrackSrc);
            }
        }
        return this.enabled;
    }

    setRainVolume(vol) {
        if (!this.ctx || !this.rainGain) return;
        const target = this.enabled ? vol : 0;
        this.rainGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.25);
    }

    playThrust() {
        if (!this.enabled) return;
        this.init();
        if (!this.ctx) return;

        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(115, now);
        osc.frequency.exponentialRampToValueAtTime(240, now + 0.11);

        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.095, now + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);

        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.16);
    }

    playGem() {
        if (!this.enabled) return;
        this.init();
        if (!this.ctx) return;

        const now = this.ctx.currentTime;
        [587.33, 880.0, 1174.66].forEach((freq, i) => {
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            const t = now + i * 0.06;
            osc.type = 'sine';
            osc.frequency.setValueAtTime(freq, t);
            gain.gain.setValueAtTime(0.001, t);
            gain.gain.linearRampToValueAtTime(0.11, t + 0.015);
            gain.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
            osc.connect(gain);
            gain.connect(this.ctx.destination);
            osc.start(t);
            osc.stop(t + 0.36);
        });
    }

    playExplosion() {
        if (!this.enabled) return;
        this.init();
        if (!this.ctx) return;

        const ctx = this.ctx;
        const now = ctx.currentTime;
        const sr = ctx.sampleRate;

        // Master bus with soft-clipping saturation + compressor for real impact weight
        const master = ctx.createGain();
        master.gain.setValueAtTime(0.95, now);

        const comp = ctx.createDynamicsCompressor();
        comp.threshold.setValueAtTime(-14, now);
        comp.knee.setValueAtTime(12, now);
        comp.ratio.setValueAtTime(8, now);
        comp.attack.setValueAtTime(0.002, now);
        comp.release.setValueAtTime(0.25, now);

        const shaper = ctx.createWaveShaper();
        const curve = new Float32Array(1024);
        for (let i = 0; i < 1024; i++) {
            const x = (i * 2) / 1024 - 1;
            curve[i] = Math.tanh(x * 2.4);
        }
        shaper.curve = curve;

        master.connect(shaper);
        shaper.connect(comp);
        comp.connect(ctx.destination);

        // 0. DISTANT ECHO & SLOW-FADE REVERB TAIL (3.6s open-skyline decay)
        if (!this._blastReverb) {
            const revDur = 3.6;
            const revLen = Math.floor(sr * revDur);
            const revBuf = ctx.createBuffer(2, revLen, sr);
            for (let ch = 0; ch < 2; ch++) {
                const chData = revBuf.getChannelData(ch);
                let lp = 0;
                for (let i = 0; i < revLen; i++) {
                    const t = i / revLen;
                    const white = Math.random() * 2 - 1;
                    lp = lp * 0.86 + white * 0.14; // warm distant air absorption
                    chData[i] = lp * Math.pow(1 - t, 2.35);
                }
            }
            const conv = ctx.createConvolver();
            conv.buffer = revBuf;
            this._blastReverb = conv;
        }

        const wetGain = ctx.createGain();
        wetGain.gain.setValueAtTime(0.68, now);
        wetGain.gain.exponentialRampToValueAtTime(0.001, now + 4.2);

        const echoDelay = ctx.createDelay(1.0);
        echoDelay.delayTime.setValueAtTime(0.28, now);
        const echoFeedback = ctx.createGain();
        echoFeedback.gain.setValueAtTime(0.42, now);
        const echoLP = ctx.createBiquadFilter();
        echoLP.type = 'lowpass';
        echoLP.frequency.setValueAtTime(620, now);

        // Route compressed blast into both the reverb tail and rolling echo loop
        comp.connect(this._blastReverb);
        this._blastReverb.connect(wetGain);
        wetGain.connect(ctx.destination);

        comp.connect(echoDelay);
        echoDelay.connect(echoLP);
        echoLP.connect(echoFeedback);
        echoFeedback.connect(echoDelay);
        echoLP.connect(wetGain);

        // 1. INITIAL IMPACT CRACK (sharp 65ms detonation snap)
        const crackLen = Math.floor(sr * 0.08);
        const crackBuf = ctx.createBuffer(1, crackLen, sr);
        const crackData = crackBuf.getChannelData(0);
        for (let i = 0; i < crackLen; i++) {
            crackData[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / crackLen, 2.2);
        }
        const crack = ctx.createBufferSource();
        crack.buffer = crackBuf;
        const crackFilter = ctx.createBiquadFilter();
        crackFilter.type = 'bandpass';
        crackFilter.frequency.setValueAtTime(2200, now);
        crackFilter.frequency.exponentialRampToValueAtTime(420, now + 0.07);
        crackFilter.Q.value = 0.8;
        const crackGain = ctx.createGain();
        crackGain.gain.setValueAtTime(0.85, now);
        crackGain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
        crack.connect(crackFilter);
        crackFilter.connect(crackGain);
        crackGain.connect(master);
        crack.start(now);

        // 2. SUB-BASS SHOCKWAVE PUNCH (chest-thump drop)
        const sub = ctx.createOscillator();
        const subGain = ctx.createGain();
        sub.type = 'sine';
        sub.frequency.setValueAtTime(145, now);
        sub.frequency.exponentialRampToValueAtTime(46, now + 0.09);
        sub.frequency.exponentialRampToValueAtTime(24, now + 0.75);
        subGain.gain.setValueAtTime(0.001, now);
        subGain.gain.linearRampToValueAtTime(0.95, now + 0.006);
        subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.85);
        sub.connect(subGain);
        subGain.connect(master);
        sub.start(now);
        sub.stop(now + 0.88);

        // 3. ROLLING FIREBALL ROAR (long 3.2s brown-weighted rumble with slow fade)
        const roarDur = 3.2;
        const roarLen = Math.floor(sr * roarDur);
        const roarBuf = ctx.createBuffer(1, roarLen, sr);
        const roarData = roarBuf.getChannelData(0);
        let lastOut = 0;
        for (let i = 0; i < roarLen; i++) {
            const white = Math.random() * 2 - 1;
            lastOut = (lastOut + 0.05 * white) / 1.05;
            const env = Math.exp(-i / (sr * 0.95));
            roarData[i] = (lastOut * 3.4 + white * 0.28) * env;
        }
        const roar = ctx.createBufferSource();
        roar.buffer = roarBuf;
        const roarLP = ctx.createBiquadFilter();
        roarLP.type = 'lowpass';
        roarLP.Q.value = 1.2;
        roarLP.frequency.setValueAtTime(2400, now);
        roarLP.frequency.exponentialRampToValueAtTime(420, now + 0.32);
        roarLP.frequency.exponentialRampToValueAtTime(65, now + roarDur);
        const roarGain = ctx.createGain();
        roarGain.gain.setValueAtTime(0.001, now);
        roarGain.gain.linearRampToValueAtTime(0.9, now + 0.015);
        roarGain.gain.exponentialRampToValueAtTime(0.001, now + roarDur);
        roar.connect(roarLP);
        roarLP.connect(roarGain);
        roarGain.connect(master);
        roar.start(now);

        // 4. DEBRIS & HULL SHRAPNEL CRACKLE (scattered metallic pops)
        const debrisDur = 1.1;
        const debrisLen = Math.floor(sr * debrisDur);
        const debrisBuf = ctx.createBuffer(1, debrisLen, sr);
        const debrisData = debrisBuf.getChannelData(0);
        for (let i = 0; i < debrisLen; i++) {
            const t = i / debrisLen;
            const spike = Math.random() < 0.008 ? (Math.random() * 2 - 1) : 0;
            debrisData[i] = spike * Math.pow(1 - t, 1.4);
        }
        const debris = ctx.createBufferSource();
        debris.buffer = debrisBuf;
        const debrisBP = ctx.createBiquadFilter();
        debrisBP.type = 'bandpass';
        debrisBP.frequency.setValueAtTime(1600, now);
        debrisBP.Q.value = 1.2;
        const debrisGain = ctx.createGain();
        debrisGain.gain.setValueAtTime(0.55, now + 0.04);
        debrisGain.gain.exponentialRampToValueAtTime(0.001, now + debrisDur);
        debris.connect(debrisBP);
        debrisBP.connect(debrisGain);
        debrisGain.connect(master);
        debris.start(now + 0.03);
    }

    playStrike() {
        if (!this.enabled) return;
        this.init();
        if (!this.ctx) return;

        const now = this.ctx.currentTime;

        // 1. Crisp paper/ink brush-slash noise sweep
        const dur = 0.18;
        const bufSize = Math.floor(this.ctx.sampleRate * dur);
        const buf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < bufSize; i++) {
            const t = i / bufSize;
            const env = Math.sin(t * Math.PI) * Math.pow(1 - t, 0.6);
            data[i] = (Math.random() * 2 - 1) * env;
        }
        const noise = this.ctx.createBufferSource();
        noise.buffer = buf;

        const filter = this.ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.Q.value = 1.8;
        filter.frequency.setValueAtTime(2800, now);
        filter.frequency.exponentialRampToValueAtTime(850, now + dur);

        const nGain = this.ctx.createGain();
        nGain.gain.setValueAtTime(0.26, now);
        nGain.gain.exponentialRampToValueAtTime(0.001, now + dur);

        noise.connect(filter);
        filter.connect(nGain);
        nGain.connect(this.ctx.destination);
        noise.start(now);

        // 2. Subtle percussive pen-down thump
        const osc = this.ctx.createOscillator();
        const oGain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(220, now);
        osc.frequency.exponentialRampToValueAtTime(75, now + 0.055);
        oGain.gain.setValueAtTime(0.14, now);
        oGain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
        osc.connect(oGain);
        oGain.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.065);
    }

    playCoin() {
        if (!this.enabled) return;
        this.init();
        if (!this.ctx) return;

        const now = this.ctx.currentTime;
        [1318.5, 1760.0].forEach((freq, i) => {
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            const t = now + i * 0.045;
            osc.type = 'sine';
            osc.frequency.setValueAtTime(freq, t);
            gain.gain.setValueAtTime(0.001, t);
            gain.gain.linearRampToValueAtTime(0.09, t + 0.01);
            gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
            osc.connect(gain);
            gain.connect(this.ctx.destination);
            osc.start(t);
            osc.stop(t + 0.24);
        });
    }

    playVictory() {
        if (!this.enabled) return;
        this.init();
        if (!this.ctx) return;

        const now = this.ctx.currentTime;
        [392.0, 493.88, 587.33, 783.99, 987.77].forEach((freq, idx) => {
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            const t = now + idx * 0.14;
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(freq, t);
            gain.gain.setValueAtTime(0.001, t);
            gain.gain.linearRampToValueAtTime(0.13, t + 0.03);
            gain.gain.exponentialRampToValueAtTime(0.001, t + 0.85);
            osc.connect(gain);
            gain.connect(this.ctx.destination);
            osc.start(t);
            osc.stop(t + 0.88);
        });
    }
}

const audio = new AudioEngine();
window.vyotharaAudio = audio;

/**
 * Modular Level Registry — every external level script registers itself here.
 */
window.LevelRegistry = {
    modules: new Map(),
    register(LevelClass) {
        this.modules.set(LevelClass.META.id, LevelClass);
    },
    create(id, engineCtx) {
        const Cls = this.modules.get(id);
        return Cls ? new Cls(engineCtx) : null;
    }
};

// Shared Constants & Helpers exported for Level Scripts
window.ITF_SHARED = {
    UFO_X: 0.0,
    easeInOutCubic(t) {
        return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    },
    _obbPos: new THREE.Vector3(),
    checkExactOBBCollision(obs, playerY) {
        if (Math.abs(obs.group.position.x) > 6.5 || Math.abs(obs.group.position.z) > 6.5) return false;
        obs.group.updateMatrixWorld(true);
        const ufoRadiusX = 0.78, ufoRadiusY = 0.28, ufoRadiusZ = 0.78;
        const worldPos = this._obbPos;

        for (const col of obs.colliders) {
            worldPos.set(0.0, playerY, 0);
            col.mesh.worldToLocal(worldPos);
            const cx = Math.max(-col.hx, Math.min(col.hx, worldPos.x));
            const cy = Math.max(-col.hy, Math.min(col.hy, worldPos.y));
            const cz = Math.max(-col.hz, Math.min(col.hz, worldPos.z));
            const dx = (worldPos.x - cx) / ufoRadiusX;
            const dy = (worldPos.y - cy) / ufoRadiusY;
            const dz = (worldPos.z - cz) / ufoRadiusZ;
            if (dx * dx + dy * dy + dz * dz < 1.0) return true;
        }
        return false;
    }
};

const UFO_X = 0.0;
const PLAY_BOUND_Y = 6.2;
const FIXED_CAM_POS = new THREE.Vector3(-9.2, 1.1, 12.6);
const FIXED_CAM_LOOK = new THREE.Vector3(11.5, 0.3, 0.0);
// Forward-facing cinematic outro camera
const OUTRO_CAM_POS = new THREE.Vector3(-6.2, 1.35, 2.2);
const OUTRO_CAM_LOOK = new THREE.Vector3(24.0, 0.8, 0.0);

const LEVEL_THEMES = [
    'The Apocalypse', 'The Time', 'The Imagination', 'The Winter', 'The Wasteland',
    'The End of the Line', 'The Valentine', 'The Canopy', 'Happy Hour', 'Space',
    'Void Corridor', 'Crystal Storm', 'Echoes of Dusk', 'Astral Rift', 'Silent Horizon'
];
let currentLevelId = localStorage.getItem('vyothara_last_level') || 'level_1';
let atlasFocusLevelId = 'level_1';
let runHadCrash = false;
let pendingAtlasCelebration = null;
const MAP_QUOTES = [
    '"Every ending is a quiet doorway."',
    '"Through ash and thunder, the horizon still waits."',
    '"Even shattered towers reach for the sky."',
    '"Beyond the fog lies the edge of imagination."',
    '"Silence falls heaviest before the storm breaks."',
    '"Follow the wind where no maps remain."'
];

let loadedLevelCount = 10;
let bestLevel1Stars = parseInt(localStorage.getItem('itf_l1_stars') || '0', 10);
let highQuality = localStorage.getItem('vyothara_quality') !== 'balanced';
let manualQualityChoice = localStorage.getItem('vyothara_quality_manual') === '1';
let _perfFrames = 0, _perfLastCheck = 0, _lowFpsStreak = 0;

let scene, camera, renderer;
let ambientLight, sunLight, rimLight, lightningLight;
let ufoGroup, ufoShieldMesh, ufoPhaseSparks, ufoRimLights = [], ufoCoreRing;
let rocketFlameGroup, rocketOuterCone, rocketInnerCone, rocketLight;
let thrusterFlare = 0.22;
let fireTex, smokeTex, gemTex;
let thrusterParticles = [], blastParticles = [], blastDebris = [];
let gemFxParticles = [], gemFxRings = [];
let blastFlashMesh = null, blastRingMesh = null;
let activeLevel = null;

// MENU | LOADING | LEVELS | READY | PLAYING | PAUSED | EXPLODING | CRASHED | OUTRO | VICTORY
let appMode = 'MENU';
let levelTime = 0;
let outroTimer = 0;
let outroTitleShown = false;
let ufoY = 0.2, ufoVelY = 0, invulnTimer = 0;
let collectedGems = [false, false, false];
let lastCheckpointIndex = -1;
let levelRetries = 0;
let tutorialReturnTo = 'LEVELS';

const tutorialOverlay = document.getElementById('tutorial-overlay');
const tutTitleEl = document.getElementById('tut-title');
const tutSubEl = document.getElementById('tut-sub');

function showTutorialPrompt(title, sub) {
    if (tutTitleEl) tutTitleEl.textContent = title;
    if (tutSubEl) tutSubEl.textContent = sub;
    if (tutorialOverlay) tutorialOverlay.classList.remove('hidden');
}

function hideTutorialPrompt() {
    if (tutorialOverlay) tutorialOverlay.classList.add('hidden');
}

window.triggerTutorialFreeze = function (title, sub) {
    if (appMode !== 'PLAYING' || currentLevelId !== 'level_0') return;
    appMode = 'TUTORIAL_FREEZE';
    showTutorialPrompt(title, sub);
};

let clock = new THREE.Clock();
let totalTime = 0, thrusterTimer = 0, cameraShake = 0, explosionTimer = 0;
let prevMenuLightning = 0;
const _camTargetPos = new THREE.Vector3();
const _camTargetLook = new THREE.Vector3();

// DOM
const container = document.getElementById('game-container');
const hud = document.getElementById('hud');
const letterboxTop = document.getElementById('letterbox-top');
const letterboxBottom = document.getElementById('letterbox-bottom');
const outroTitleOverlay = document.getElementById('outro-title-overlay');
const progressFill = document.getElementById('progress-fill');
const timerText = document.getElementById('timer-text');
const phasePill = document.getElementById('phase-pill');
const eventBanner = document.getElementById('event-banner');
const tapPrompt = document.getElementById('tap-prompt');
const menuScreen = document.getElementById('menu-screen');
const loadingScreen = document.getElementById('loading-screen');
const loadingLabel = document.getElementById('loading-label');
const loadingBarFill = document.getElementById('loading-bar-fill');
const loadingQuote = document.getElementById('loading-quote');
const levelScreen = document.getElementById('level-screen');
const shopScreen = document.getElementById('shop-screen');
const mapScrollContainer = document.getElementById('map-scroll-container');
const optionsScreen = document.getElementById('options-screen');
const privacyScreen = document.getElementById('privacy-screen');
const quitScreen = document.getElementById('quit-screen');
const pauseScreen = document.getElementById('pause-screen');
const crashScreen = document.getElementById('crash-screen');
const victoryScreen = document.getElementById('victory-screen');
const mapCanvas = document.getElementById('map-canvas');
const mapPathSvg = document.getElementById('map-path-svg');
const mapContentLayer = document.getElementById('map-content-layer');
const respawnCpBtn = document.getElementById('respawn-cp-btn');
const crashSub = document.getElementById('crash-sub');
const victoryStats = document.getElementById('victory-stats');
const hudSoundBtn = document.getElementById('hud-sound-btn');
const menuSoundBtn = document.getElementById('menu-sound-btn');
const qualityToggleBtn = document.getElementById('quality-toggle-btn');

if (eventBanner) {
    eventBanner.style.display = 'none';
}

function createSoftParticleTexture(inner, mid, outer) {
    const size = 128;
    const c = document.createElement('canvas');
    c.width = size; c.height = size;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
    g.addColorStop(0, inner);
    g.addColorStop(0.42, mid);
    g.addColorStop(1, outer);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    return new THREE.CanvasTexture(c);
}

function updateViewportSize() {
    if (!camera || !renderer) return;
    const w = window.innerWidth;
    const h = window.innerHeight;
    const aspect = w / Math.max(1, h);

    // Widen FOV on portrait/narrow Android screens so upcoming obstacles stay visible
    let targetFov = 50;
    if (aspect < 1.15) {
        targetFov = Math.min(76, 50 + (1.15 - aspect) * 42);
    }

    camera.fov = targetFov;
    camera.aspect = aspect;
    camera.updateProjectionMatrix();

    const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
    const maxDpr = isMobile ? (highQuality ? 2.25 : 1.25) : (highQuality ? 2 : 1);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
    renderer.setSize(w, h);
}

function initScene() {
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x28303a);
    scene.fog = new THREE.Fog(0x28303a, 16, 66);

    camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 140);
    camera.position.copy(FIXED_CAM_POS);
    camera.lookAt(FIXED_CAM_LOOK);

    renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    container.appendChild(renderer.domElement);
    updateViewportSize();

    ambientLight = new THREE.HemisphereLight(0xaec4dc, 0x1b222b, 0.82);
    scene.add(ambientLight);
    sunLight = new THREE.DirectionalLight(0xd6e6f7, 1.05);
    sunLight.position.set(-14, 22, 16);
    scene.add(sunLight);
    rimLight = new THREE.DirectionalLight(0x7d98b5, 0.48);
    rimLight.position.set(16, -8, -14);
    scene.add(rimLight);
    lightningLight = new THREE.DirectionalLight(0xe6f2ff, 0);
    lightningLight.position.set(8, 28, 12);
    scene.add(lightningLight);

    fireTex = createSoftParticleTexture('rgba(255,250,210,1)', 'rgba(255,145,36,0.85)', 'rgba(220,52,10,0)');
    smokeTex = createSoftParticleTexture('rgba(90,98,108,0.65)', 'rgba(48,54,62,0.4)', 'rgba(20,24,28,0)');
    gemTex = createSoftParticleTexture('rgba(255,255,240,1)', 'rgba(255,216,77,0.9)', 'rgba(98,244,255,0)');

    buildUFO();
    ufoGroup.visible = false;

    activeLevel = window.LevelRegistry.create('level_1', {
        scene,
        audio,
        lightningLight,
        onGemCollected: handleGemCollected,
        onShake: (amt) => { cameraShake = Math.max(cameraShake, amt); }
    });
}

function buildUFO() {
    const wasVisible = ufoGroup ? ufoGroup.visible : false;
    if (ufoGroup) scene.remove(ufoGroup);

    const ufoObj = window.VyotharaShop.getEquippedUfo();
    const flameObj = window.VyotharaShop.getEquippedFlame();

    fireTex = createSoftParticleTexture(flameObj.sparkInner, flameObj.sparkMid, flameObj.sparkOuter);
    window._ufoBulbHue = ufoObj.colors.bulbHue;

    const built = window.VyotharaShop.buildUfoAssembly(ufoObj, flameObj);
    ufoGroup = built.group;
    ufoRimLights = built.rimLights;
    ufoCoreRing = built.coreRing;
    rocketFlameGroup = built.flameGroup;
    rocketOuterCone = built.outerCone;
    rocketInnerCone = built.innerCone;
    rocketLight = built.rocketLight;
    ufoShieldMesh = built.shieldMesh;
    if (ufoShieldMesh) ufoShieldMesh.visible = false;

    // Cache ship hull materials so holographic phase-shift restores cleanly
    const phaseMats = [];
    const seenMats = new Set();
    ufoGroup.traverse(obj => {
        if (!obj.isMesh || obj === ufoShieldMesh) return;
        let p = obj;
        while (p) {
            if (p === rocketFlameGroup) return;
            p = p.parent;
        }
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach(m => {
            if (m && !seenMats.has(m)) {
                seenMats.add(m);
                phaseMats.push({ mat: m, origTransparent: m.transparent, origOpacity: m.opacity });
            }
        });
    });
    ufoGroup.userData.phaseMats = phaseMats;
    ufoGroup.userData._wasPhasing = false;

    // 8 lightweight orbiting energy sparks (no bulky shield geometry)
    ufoPhaseSparks = new THREE.Group();
    ufoPhaseSparks.visible = false;
    const sparkCount = 8;
    const sparkList = [];
    for (let i = 0; i < sparkCount; i++) {
        const spMat = new THREE.SpriteMaterial({
            map: gemTex,
            color: i % 2 === 0 ? 0x7ef9ff : 0xffe699,
            transparent: true,
            opacity: 0.9,
            blending: THREE.AdditiveBlending,
            depthWrite: false
        });
        const sp = new THREE.Sprite(spMat);
        const baseSize = 0.22 + (i % 3) * 0.08;
        sp.scale.set(baseSize, baseSize, 1);
        ufoPhaseSparks.add(sp);
        sparkList.push({
            sprite: sp,
            angle: (i / sparkCount) * Math.PI * 2,
            speed: (i % 2 === 0 ? 1 : -1) * (3.2 + (i % 3) * 0.7),
            radius: 1.05 + (i % 3) * 0.14,
            yAmp: 0.28 + (i % 2) * 0.16,
            baseSize
        });
    }
    ufoPhaseSparks.userData.sparks = sparkList;
    ufoGroup.add(ufoPhaseSparks);

    ufoGroup.position.set(UFO_X, ufoY, 0);
    ufoGroup.visible = wasVisible;
    scene.add(ufoGroup);
}

const thrusterPool = [];
function spawnThrusterSpark() {
    let sprite = thrusterPool.pop();
    const map = Math.random() < 0.75 ? fireTex : smokeTex;
    if (!sprite) {
        const mat = new THREE.SpriteMaterial({
            map, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false
        });
        sprite = new THREE.Sprite(mat);
        scene.add(sprite);
    } else {
        sprite.material.map = map;
        sprite.material.opacity = 0.85;
        sprite.visible = true;
    }

    const ux = ufoGroup ? ufoGroup.position.x : UFO_X;
    const uy = ufoGroup ? ufoGroup.position.y : ufoY;
    const uz = ufoGroup ? ufoGroup.position.z : 0;
    sprite.position.set(ux + (Math.random() - 0.5) * 0.26, uy - 0.42, uz + (Math.random() - 0.5) * 0.26);
    const s = 0.28 + thrusterFlare * 0.35 + Math.random() * 0.16;
    sprite.scale.set(s, s, 1);

    const spd = activeLevel ? activeLevel.flightSpeed : 4.1;
    thrusterParticles.push({
        sprite,
        vx: -spd * 0.42 + (Math.random() - 0.5) * 0.7,
        vy: -4.2 - thrusterFlare * 3.8 - Math.random() * 1.5,
        vz: (Math.random() - 0.5) * 0.7,
        life: 0, maxLife: 0.26 + Math.random() * 0.16, baseSize: s
    });
}

function spawnBlastExplosion(x, y, z) {
    clearBlastEffects();
    blastFlashMesh = new THREE.Mesh(
        new THREE.SphereGeometry(0.6, 16, 16),
        new THREE.MeshBasicMaterial({ color: 0xfff4cc, transparent: true, opacity: 1 })
    );
    blastFlashMesh.position.set(x, y, z);
    scene.add(blastFlashMesh);

    blastRingMesh = new THREE.Mesh(
        new THREE.RingGeometry(0.35, 0.65, 32),
        new THREE.MeshBasicMaterial({ color: 0xffaa44, transparent: true, opacity: 0.9, side: THREE.DoubleSide })
    );
    blastRingMesh.position.set(x, y, z);
    blastRingMesh.lookAt(camera.position);
    scene.add(blastRingMesh);

    for (let i = 0; i < 48; i++) {
        const isFire = i < 30;
        const mat = new THREE.SpriteMaterial({
            map: isFire ? fireTex : smokeTex,
            transparent: true, opacity: isFire ? 0.95 : 0.72,
            blending: isFire ? THREE.AdditiveBlending : THREE.NormalBlending, depthWrite: false
        });
        const sp = new THREE.Sprite(mat);
        sp.position.set(x, y, z);
        const size = isFire ? (0.75 + Math.random() * 0.95) : (1.1 + Math.random() * 1.2);
        sp.scale.set(size, size, 1);
        scene.add(sp);

        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        const speed = isFire ? (2.8 + Math.random() * 6.4) : (1.5 + Math.random() * 3.8);
        blastParticles.push({
            sprite: sp,
            vx: Math.sin(phi) * Math.cos(theta) * speed,
            vy: Math.sin(phi) * Math.sin(theta) * speed,
            vz: Math.cos(phi) * speed,
            life: 0, maxLife: isFire ? (0.55 + Math.random() * 0.35) : (0.95 + Math.random() * 0.45),
            baseSize: size
        });
    }

    const debrisMat = new THREE.MeshStandardMaterial({ color: 0x9fb2c4, metalness: 0.8, roughness: 0.25 });
    for (let i = 0; i < 14; i++) {
        const mesh = new THREE.Mesh(
            new THREE.BoxGeometry(0.18 + Math.random() * 0.24, 0.08, 0.16 + Math.random() * 0.22),
            debrisMat
        );
        mesh.position.set(x, y, z);
        scene.add(mesh);
        blastDebris.push({
            mesh,
            vx: (Math.random() - 0.5) * 9.0,
            vy: 2.0 + Math.random() * 6.5,
            vz: (Math.random() - 0.5) * 8.0,
            rx: (Math.random() - 0.5) * 14,
            ry: (Math.random() - 0.5) * 14,
            life: 0, maxLife: 1.25
        });
    }
}

function spawnGemCollectFX(x, y, z, rotY = 0, coreColor = new THREE.Color(0xffd24d), accentColor = new THREE.Color(0x62f4ff)) {
    // 1. Brief dissolving crystal shell matching this level's gem color
    const ghost = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.65, 0),
        new THREE.MeshBasicMaterial({
            color: coreColor, transparent: true, opacity: 0.85,
            blending: THREE.AdditiveBlending, depthWrite: false
        })
    );
    ghost.scale.set(0.85, 1.25, 0.85);
    ghost.position.set(x, y, z);
    ghost.rotation.y = rotY;
    scene.add(ghost);
    gemFxRings.push({ type: 'gemGhost', mesh: ghost, life: 0, maxLife: 0.22 });

    // 2. 420 fine dust grains matching this level's exact gem & ring colors
    const count = 420;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const vels = new Float32Array(count * 3);
    const windBias = new Float32Array(count);

    const cosR = Math.cos(rotY);
    const sinR = Math.sin(rotY);
    const cCore = coreColor.clone();
    const cBright = coreColor.clone().lerp(new THREE.Color(0xffffff), 0.55);
    const cAccent = accentColor.clone();

    for (let i = 0; i < count; i++) {
        let lx, ly, lz, pick;

        if (i < 320) {
            const u = Math.random() * 2 - 1;
            const v = Math.random() * 2 - 1;
            const w = Math.random() * 2 - 1;
            const norm = Math.abs(u) + Math.abs(v) + Math.abs(w) + 0.001;
            const r = 0.65 * (0.72 + Math.random() * 0.3);
            lx = (u / norm) * r * 0.85;
            ly = (v / norm) * r * 1.25;
            lz = (w / norm) * r * 0.85;
            pick = i % 3 === 0 ? cBright : cCore;
        } else {
            const a = Math.random() * Math.PI * 2;
            const rr = 0.92 + (Math.random() - 0.5) * 0.08;
            lx = Math.cos(a) * rr;
            ly = Math.sin(a) * rr;
            lz = (Math.random() - 0.5) * 0.08;
            pick = cAccent;
        }

        const rx = lx * cosR - lz * sinR;
        const rz = lx * sinR + lz * cosR;

        positions[i * 3] = x + rx;
        positions[i * 3 + 1] = y + ly;
        positions[i * 3 + 2] = z + rz;

        // Weightless zero-gravity drift: no outward blast, just gentle floating separation
        vels[i * 3] = -(0.15 + Math.random() * 1.35);
        vels[i * 3 + 1] = (Math.random() - 0.5) * 0.75;
        vels[i * 3 + 2] = (Math.random() - 0.5) * 0.75;

        // Subtle per-grain float phase for smooth space turbulence
        windBias[i] = Math.random() * Math.PI * 2;

        colors[i * 3] = pick.r;
        colors[i * 3 + 1] = pick.g;
        colors[i * 3 + 2] = pick.b;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const mat = new THREE.PointsMaterial({
        map: gemTex,
        size: 0.15,
        vertexColors: true,
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        depthWrite: false
    });

    const dust = new THREE.Points(geo, mat);
    dust.frustumCulled = false;
    scene.add(dust);
    gemFxRings.push({ type: 'dust', mesh: dust, vels, windBias, life: 0, maxLife: 1.9 });
}

function clearBlastEffects() {
    if (blastFlashMesh) { scene.remove(blastFlashMesh); blastFlashMesh = null; }
    if (blastRingMesh) { scene.remove(blastRingMesh); blastRingMesh = null; }
    blastParticles.forEach(p => { scene.remove(p.sprite); p.sprite.material.dispose(); });
    blastParticles = [];
    blastDebris.forEach(d => { scene.remove(d.mesh); });
    blastDebris = [];
    gemFxParticles.forEach(p => { scene.remove(p.sprite); p.sprite.material.dispose(); });
    gemFxParticles = [];
    gemFxRings.forEach(r => {
        scene.remove(r.mesh);
        if (r.mesh.geometry) r.mesh.geometry.dispose();
        if (r.mesh.material) r.mesh.material.dispose();
    });
    gemFxRings = [];
}

/**
 * ============================================================================
 * LOADING & CINEMATIC BOTTOM-TO-TOP WORLD ATLAS WITH LIVE 3D PREVIEW
 * ============================================================================
 */
function showLoadingThen(label, callback) {
    hideAllScreens();
    hud.classList.add('hidden');
    audio.stopThunder();
    appMode = 'LOADING';
    ufoGroup.visible = false;

    loadingLabel.textContent = label;
    loadingQuote.textContent = MAP_QUOTES[Math.floor(Math.random() * MAP_QUOTES.length)];
    loadingBarFill.style.width = '0%';
    loadingScreen.classList.remove('hidden');

    setTimeout(() => { loadingBarFill.style.width = '48%'; }, 120);
    setTimeout(() => { loadingBarFill.style.width = '88%'; }, 520);
    setTimeout(() => { loadingBarFill.style.width = '100%'; }, 880);
    setTimeout(() => {
        callback();
        requestAnimationFrame(() => {
            requestAnimationFrame(() => {
                loadingScreen.classList.add('hidden');
            });
        });
    }, 1050);
}

function getLevelCardArtSVG(index) {
    const palettes = [
        ['#1d2430', '#48596e', '#2c3847'],
        ['#261e29', '#5a4361', '#382a3d'],
        ['#1c2a2c', '#3d5c5e', '#253b3d'],
        ['#2c221e', '#694d42', '#3d2e28']
    ];
    const p = palettes[index % palettes.length];
    return `<svg viewBox="0 0 240 110" preserveAspectRatio="xMidYMid slice">
        <defs>
            <linearGradient id="g${index}" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="${p[0]}"/>
                <stop offset="100%" stop-color="${p[1]}"/>
            </linearGradient>
        </defs>
        <rect width="240" height="110" fill="url(#g${index})"/>
        <circle cx="${60 + (index * 37) % 120}" cy="34" r="18" fill="#ffffff" opacity="0.16"/>
        <path d="M0 110 L48 56 L96 86 L152 44 L210 78 L240 58 L240 110 Z" fill="${p[2]}"/>
        <path d="M0 110 L70 76 L130 96 L195 68 L240 92 L240 110 Z" fill="${p[0]}" opacity="0.7"/>
    </svg>`;
}

function getPaperPropSVG(type) {
    switch (type) {
        case 0:
            return `<svg width="150" height="86" viewBox="0 0 150 86" fill="none">
                <path d="M5 82 L48 22 L92 82 Z" fill="#dce5ee"/>
                <path d="M44 82 L94 12 L145 82 Z" fill="#ffffff"/>
                <path d="M94 12 L116 82 L145 82 Z" fill="#e6eef5"/>
            </svg>`;
        case 1:
            return `<svg width="110" height="96" viewBox="0 0 110 96" fill="none">
                <rect x="12" y="34" width="24" height="58" rx="2" fill="#e2eaf2"/>
                <path d="M42 14 L68 22 L68 92 L42 92 Z" fill="#ffffff"/>
                <rect x="74" y="42" width="22" height="50" rx="2" fill="#d5e0eb"/>
            </svg>`;
        case 2:
            return `<svg width="136" height="64" viewBox="0 0 136 64" fill="none">
                <path d="M22 48 H112 C122 48 128 41 128 33 C128 25 121 19 113 19 C110 10 100 4 88 4 C76 4 66 11 63 20 C59 17 53 16 47 18 C38 20 32 28 32 36 C24 36 18 41 18 48 Z" fill="#ffffff"/>
            </svg>`;
        case 3:
            return `<svg width="96" height="90" viewBox="0 0 96 90" fill="none">
                <path d="M28 84 L44 26 L60 84 Z" fill="#ffffff"/>
                <path d="M52 84 L68 38 L84 84 Z" fill="#dde6ef"/>
                <path d="M12 84 L24 46 L36 84 Z" fill="#e6eef5"/>
            </svg>`;
        default:
            return `<svg width="78" height="78" viewBox="0 0 78 78" fill="none">
                <circle cx="39" cy="39" r="32" stroke="#c2d0de" stroke-width="1.5" stroke-dasharray="4 4"/>
                <path d="M39 10 L45 39 L39 68 L33 39 Z" fill="#ffffff"/>
                <path d="M10 39 L39 33 L68 39 L39 45 Z" fill="#dce5ee"/>
                <circle cx="39" cy="39" r="4" fill="#9fb0c2"/>
            </svg>`;
    }
}

function renderPaperMap(scrollToBottom = true) {
    const stepY = window.innerHeight > 760 ? 275 : 230;
    const halfView = Math.max(210, Math.round(window.innerHeight * 0.46));
    const topPadding = halfView;
    const bottomPadding = halfView;
    const totalHeight = topPadding + (loadedLevelCount - 1) * stepY + bottomPadding;

    const svgW = Math.max(320, mapCanvas.clientWidth || window.innerWidth);
    mapCanvas.style.height = `${totalHeight}px`;
    mapPathSvg.setAttribute('viewBox', `0 0 ${svgW} ${totalHeight}`);
    mapPathSvg.setAttribute('preserveAspectRatio', 'none');
    mapContentLayer.innerHTML = '';

    // Varied handcrafted horizontal alignments & organic tilts per chapter
    const isNarrow = window.innerWidth < 600;
    const xPattern = isNarrow
        ? [42, 58, 44, 56, 40, 60, 45, 55]
        : [28, 72, 34, 68, 25, 74, 42, 66];
    const tiltPattern = [-2.2, 1.8, -1.4, 2.4, -1.9, 1.5, -2.5, 1.9];
    const points = [];
    for (let i = 0; i < loadedLevelCount; i++) {
        const xPct = xPattern[i % xPattern.length];
        const yPx = totalHeight - bottomPadding - i * stepY;
        const tilt = tiltPattern[i % tiltPattern.length];
        points.push({ xPct, xSvg: (xPct / 100) * svgW, yPx, tilt });
    }

    let d = `M ${points[0].xSvg} ${points[0].yPx}`;
    for (let i = 0; i < points.length - 1; i++) {
        const p0 = points[i], p1 = points[i + 1];
        const dx = p1.xSvg - p0.xSvg;
        const cp1x = p0.xSvg + dx * 0.42;
        const cp1y = p0.yPx - 28;
        const cp2x = p1.xSvg - dx * 0.18;
        const cp2y = p1.yPx + 68;
        d += ` C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${p1.xSvg} ${p1.yPx}`;
    }

    mapPathSvg.innerHTML = `
        <path d="${d}" fill="none" stroke="rgba(255,255,255,0.9)" stroke-width="18" stroke-linecap="round"/>
        <path d="${d}" fill="none" stroke="#d49b3a" stroke-width="3.5" stroke-dasharray="10 10" stroke-linecap="round"/>
    `;

    // Subtle scroll hint on the Atlas that fades out once the player scrolls
    if (!document.getElementById('atlas-scroll-hint') && levelScreen) {
        const hint = document.createElement('div');
        hint.id = 'atlas-scroll-hint';
        hint.textContent = '↑ SCROLL FOR MORE CHAPTERS';
        levelScreen.appendChild(hint);
        mapScrollContainer.addEventListener('scroll', () => {
            hint.classList.add('is-hidden');
        }, { once: true, passive: true });
    }

    const topExpand = document.createElement('div');
    topExpand.className = 'map-top-expand';
    topExpand.style.top = '96px';
    const moreBtn = document.createElement('button');
    moreBtn.className = 'paper-btn';
    moreBtn.textContent = 'CHART HIGHER REALMS (∞)';
    moreBtn.addEventListener('click', () => {
        const prevHeight = mapScrollContainer.scrollHeight;
        loadedLevelCount += 8;
        renderPaperMap(false);
        mapScrollContainer.scrollTop += (mapScrollContainer.scrollHeight - prevHeight);
        prewarmAllAtlasCards();
        updateAtlasMusic();
    });
    topExpand.appendChild(moreBtn);
    mapContentLayer.appendChild(topExpand);

    for (let i = 0; i < loadedLevelCount; i++) {
        const levelNum = i + 1;
        const levelId = `level_${levelNum}`;
        const isUnlocked = window.LevelRegistry.modules.has(levelId);
        const pt = points[i];
        const themeName = LEVEL_THEMES[i % LEVEL_THEMES.length] + (levelNum > LEVEL_THEMES.length ? ` ${Math.ceil(levelNum / LEVEL_THEMES.length)}` : '');

        const isUnbroken = localStorage.getItem(`itf_level_${levelNum}_unbroken`) === '1';
        const card = document.createElement('div');
        card.className = `map-card-node torn-v${i % 3} ${isUnlocked ? 'unlocked' : 'locked'}`;
        card.dataset.levelId = levelId;
        card.style.left = `${pt.xPct}%`;
        card.style.top = `${pt.yPx}px`;
        card.style.setProperty('--card-tilt', `${pt.tilt}deg`);

        let starsHtml = '';
        const earned = isUnlocked ? parseInt(localStorage.getItem(`itf_${levelId}_stars`) || (levelNum === 1 ? String(bestLevel1Stars) : '0'), 10) : 0;
        for (let s = 0; s < 3; s++) {
            starsHtml += `<span class="${s < earned ? 's-on' : 's-off'}">★</span>`;
        }

        const artMarkup = levelNum === 1
            ? `<canvas id="apoc-live-preview" width="320" height="146"></canvas>`
            : (levelNum === 2
                ? `<canvas id="time-live-preview" width="320" height="146"></canvas>`
                : (levelNum === 3
                    ? `<canvas id="imag-live-preview" width="320" height="146"></canvas>`
                    : (levelNum === 4
                        ? `<canvas id="winter-live-preview" width="320" height="146"></canvas>`
                        : (levelNum === 5
                            ? `<canvas id="wasteland-live-preview" width="320" height="146"></canvas>`
                            : (levelNum === 6
                                ? `<canvas id="endoftheline-live-preview" width="320" height="146"></canvas>`
                                : (levelNum === 7
                                    ? `<canvas id="valentine-live-preview" width="320" height="146"></canvas>`
                                    : (levelNum === 8
                                        ? `<canvas id="canopy-live-preview" width="320" height="146"></canvas>`
                                        : (levelNum === 9
                                            ? `<canvas id="happyhour-live-preview" width="320" height="146"></canvas>`
                                            : (levelNum === 10
                                                ? `<canvas id="space-live-preview" width="320" height="146"></canvas>`
                                                : getLevelCardArtSVG(i))))))))));

        card.innerHTML = `
            <div class="torn-paper-shell">
                <div class="map-card-art">
                    ${artMarkup}
                    <div class="card-chapter-badge">CHAPTER ${String(levelNum).padStart(2, '0')}</div>
                    ${isUnlocked ? '' : '<div class="card-lock-overlay">🔒</div>'}
                </div>
                <div class="map-card-meta">
                    <div class="card-title">${themeName}</div>
                    ${isUnlocked ? `<div class="node-stars">${starsHtml}</div>` : ''}
                </div>
            </div>
        `;

        if (isUnbroken) {
            const crest = document.createElement('div');
            crest.className = 'unbroken-crest';
            crest.textContent = '✦ UNBROKEN ✦';
            card.appendChild(crest);
        }

        if (isUnlocked) {
            card.addEventListener('mouseenter', () => {
                if (appMode === 'LEVELS') focusAtlasCard(card);
            });
            card.addEventListener('click', () => {
                levelRetries = 0;
                showLoadingThen(`ENTERING ${themeName.toUpperCase()}...`, () => startLevel(levelId, false));
            });
        }
        mapContentLayer.appendChild(card);

        const oppositeX = pt.xPct >= 50 ? 18 : 82;
        const prop = document.createElement('div');
        prop.className = 'map-prop';
        prop.style.left = `${oppositeX}%`;
        prop.style.top = `${pt.yPx}px`;
        prop.innerHTML = getPaperPropSVG(i % 5);
        mapContentLayer.appendChild(prop);

        if (i % 2 === 0) {
            const quoteEl = document.createElement('div');
            quoteEl.className = 'map-quote';
            quoteEl.style.left = `${pt.xPct >= 50 ? 20 : 80}%`;
            quoteEl.style.top = `${pt.yPx - 95}px`;
            quoteEl.textContent = MAP_QUOTES[(i / 2) % MAP_QUOTES.length];
            mapContentLayer.appendChild(quoteEl);
        }
    }

    // Cache card positions & preview canvases so scrolling causes zero DOM queries or layout reflows
    _atlasCardMetrics = [];
    _atlasCanvasRefs = [];
    const allUnlockedCards = mapContentLayer.querySelectorAll('.map-card-node.unlocked');
    allUnlockedCards.forEach(card => {
        const y = parseFloat(card.style.top) || card.offsetTop;
        const lvlId = card.dataset.levelId;
        _atlasCardMetrics.push({ card, lvlId, y });
        const canvas = card.querySelector('canvas');
        if (canvas) _atlasCanvasRefs.push({ lvlId, canvas, card, y });
    });

    if (scrollToBottom) {
        requestAnimationFrame(() => {
            const focusId = (pendingAtlasCelebration && pendingAtlasCelebration.levelId)
                || atlasFocusLevelId || 'level_1';
            const targetCard = mapContentLayer.querySelector(`.map-card-node[data-level-id="${focusId}"]`);
            if (targetCard) {
                const centerY = targetCard.offsetTop - mapScrollContainer.clientHeight * 0.5;
                mapScrollContainer.scrollTop = Math.max(0, centerY);
            } else {
                mapScrollContainer.scrollTop = mapScrollContainer.scrollHeight;
            }

            if (pendingAtlasCelebration && targetCard && pendingAtlasCelebration.levelId === focusId) {
                const cel = pendingAtlasCelebration;
                pendingAtlasCelebration = null;
                setTimeout(() => playAtlasCelebration(targetCard, cel.stars, cel.isUnbroken), 260);
            }
        });
    }
}

function spawnAtlasParticles(x, y, count = 26) {
    const colors = ['#fef08a', '#facc15', '#fb923c', '#38bdf8', '#ffffff'];
    const ring = document.createElement('div');
    ring.className = 'atlas-shockwave';
    ring.style.left = `${x}px`;
    ring.style.top = `${y}px`;
    document.body.appendChild(ring);
    requestAnimationFrame(() => {
        ring.style.transform = 'translate(-50%, -50%) scale(4.8)';
        ring.style.opacity = '0';
    });
    setTimeout(() => ring.remove(), 780);

    for (let i = 0; i < count; i++) {
        const p = document.createElement('div');
        p.className = 'atlas-confetti';
        const size = 5 + Math.random() * 6;
        p.style.width = `${size}px`;
        p.style.height = `${size}px`;
        p.style.background = colors[i % colors.length];
        p.style.boxShadow = `0 0 8px ${colors[i % colors.length]}`;
        p.style.left = `${x}px`;
        p.style.top = `${y}px`;
        p.style.opacity = '1';
        document.body.appendChild(p);

        const angle = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.35;
        const dist = 55 + Math.random() * 110;
        const dx = Math.cos(angle) * dist;
        const dy = Math.sin(angle) * dist - 18;
        requestAnimationFrame(() => {
            p.style.transform = `translate(${dx}px, ${dy}px) scale(0.15)`;
            p.style.opacity = '0';
        });
        setTimeout(() => p.remove(), 980);
    }
}

function playAtlasCelebration(card, earnedStars, isUnbroken) {
    if (!card) return;
    const rect = card.getBoundingClientRect();
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;

    card.classList.add('atlas-celebrating');
    spawnAtlasParticles(cx, cy, 28);
    if (audio && audio.playGem) audio.playGem();

    const stars = card.querySelectorAll('.node-stars span');
    const count = Math.min(earnedStars, stars.length);
    for (let i = 0; i < count; i++) {
        stars[i].classList.add('atlas-star-off');
        setTimeout(() => {
            stars[i].classList.remove('atlas-star-off');
            stars[i].classList.add('atlas-star-pop');
            const sr = stars[i].getBoundingClientRect();
            spawnAtlasParticles(sr.left + sr.width * 0.5, sr.top + sr.height * 0.5, 10);
            if (audio && audio.playCoin) audio.playCoin();
        }, 280 + i * 280);
    }

    if (isUnbroken) {
        const crest = card.querySelector('.unbroken-crest');
        if (crest) {
            crest.style.opacity = '0';
            setTimeout(() => {
                crest.style.opacity = '';
                crest.classList.add('stamp-in');
                const cr = crest.getBoundingClientRect();
                spawnAtlasParticles(cr.left + cr.width * 0.5, cr.top + cr.height * 0.5, 18);
                if (audio && audio.playGem) audio.playGem();
            }, 340 + count * 280);
        }
    }

    setTimeout(() => card.classList.remove('atlas-celebrating'), 1600);
}

/**
 * ============================================================================
 * UI FLOW, CHECKPOINTS & CINEMATIC OUTRO SEQUENCE
 * ============================================================================
 */
const ICON_SOUND_ON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/>
    <path d="M15.54 8.46a5 5 0 0 1 0 7.07"/>
    <path d="M19.07 4.93a10 10 0 0 1 0 14.14"/>
</svg>`;

const ICON_SOUND_OFF = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/>
    <line x1="23" y1="9" x2="17" y2="15"/>
    <line x1="17" y1="9" x2="23" y2="15"/>
</svg>`;

function updateSoundButtons() {
    const label = audio.enabled ? 'SOUND ON' : 'SOUND OFF';
    if (hudSoundBtn) {
        hudSoundBtn.innerHTML = audio.enabled ? ICON_SOUND_ON : ICON_SOUND_OFF;
        hudSoundBtn.classList.toggle('is-muted', !audio.enabled);
        hudSoundBtn.setAttribute('aria-label', label);
    }
    if (menuSoundBtn) menuSoundBtn.textContent = label;
}

function handleGemCollected(index) {
    collectedGems[index] = true;
    lastCheckpointIndex = Math.max(lastCheckpointIndex, index);

    let gx = UFO_X, gy = ufoY, gz = 0, gRotY = 0;
    let coreColor = new THREE.Color(0xffd24d);
    let accentColor = new THREE.Color(0x62f4ff);

    if (activeLevel && Array.isArray(activeLevel.gems)) {
        const entry = activeLevel.gems.find(g => g.index === index);
        if (entry && entry.mesh) {
            const wp = new THREE.Vector3();
            entry.mesh.getWorldPosition(wp);
            gx = wp.x;
            gy = wp.y;
            gz = wp.z;
            gRotY = entry.mesh.rotation.y || 0;

            const foundColors = [];
            entry.mesh.traverse(obj => {
                if (obj.isMesh && obj.material && obj.material.color) {
                    foundColors.push(obj.material.color.clone());
                }
            });
            if (foundColors.length >= 1) coreColor = foundColors[0];
            if (foundColors.length >= 2) accentColor = foundColors[1];
            else accentColor = coreColor.clone().lerp(new THREE.Color(0xffffff), 0.45);
        }
    }
    spawnGemCollectFX(gx, gy, gz, gRotY, coreColor, accentColor);
}

let _lastHudRem = -1, _lastHudPhase = '', _lastHudGems = -1;
function updateHUD() {
    const dur = activeLevel ? activeLevel.duration : 90.0;
    const pct = Math.min(100, (levelTime / dur) * 100);
    progressFill.style.width = `${pct.toFixed(2)}%`;

    const rem = Math.max(0, Math.ceil(dur - levelTime));
    if (rem !== _lastHudRem) {
        _lastHudRem = rem;
        const mins = Math.floor(rem / 60);
        const secs = rem % 60;
        timerText.textContent = `${mins}:${String(secs).padStart(2, '0')}`;
    }

    const phase = activeLevel ? activeLevel.getPhaseName(levelTime) : 'TREMORS';
    if (phase !== _lastHudPhase) {
        _lastHudPhase = phase;
        phasePill.textContent = phase;
    }

    const gemMask = (collectedGems[0] ? 1 : 0) | (collectedGems[1] ? 2 : 0) | (collectedGems[2] ? 4 : 0);
    if (gemMask !== _lastHudGems) {
        _lastHudGems = gemMask;
        for (let i = 0; i < 3; i++) {
            document.getElementById(`gem-slot-${i}`).classList.toggle('active', collectedGems[i]);
            document.getElementById(`cp-marker-${i}`).classList.toggle('collected', collectedGems[i]);
        }
    }
}

function hideAllScreens(keepLoading = false) {
    if (container) container.style.visibility = 'visible';
    menuScreen.classList.add('hidden');
    if (!keepLoading) loadingScreen.classList.add('hidden');
    levelScreen.classList.add('hidden');
    if (shopScreen) shopScreen.classList.add('hidden');
    optionsScreen.classList.add('hidden');
    privacyScreen.classList.add('hidden');
    quitScreen.classList.add('hidden');
    pauseScreen.classList.add('hidden');
    crashScreen.classList.add('hidden');
    victoryScreen.classList.add('hidden');
    tapPrompt.classList.add('hidden');
    hideTutorialPrompt();
    outroTitleOverlay.classList.add('hidden');
    outroTitleOverlay.classList.remove('reveal');
    letterboxTop.classList.remove('active');
    letterboxBottom.classList.remove('active');
    const flashEl = document.getElementById('white-flash-overlay');
    if (flashEl) flashEl.style.opacity = '0';
}

const ATLAS_PREVIEWS = [
    ['level_1', 'apoc-live-preview'],
    ['level_2', 'time-live-preview'],
    ['level_3', 'imag-live-preview'],
    ['level_4', 'winter-live-preview'],
    ['level_5', 'wasteland-live-preview'],
    ['level_6', 'endoftheline-live-preview'],
    ['level_7', 'valentine-live-preview'],
    ['level_8', 'canopy-live-preview'],
    ['level_9', 'happyhour-live-preview'],
    ['level_10', 'space-live-preview']
];

function prewarmAllAtlasCards() {
    for (const [lvlId, canvasId] of ATLAS_PREVIEWS) {
        const c = document.getElementById(canvasId);
        if (c) renderLiveLevelCard(lvlId, c, 0.016);
    }
}

const ATLAS_LEVEL_PALETTES = {
    level_1: { tint: 'rgba(42, 54, 74, 0.24)',   glow: 'rgba(148, 178, 214, 0.68)' }, // The Apocalypse
    level_2: { tint: 'rgba(168, 128, 52, 0.22)', glow: 'rgba(250, 204, 21, 0.68)'  }, // The Time
    level_3: { tint: 'rgba(116, 62, 168, 0.22)', glow: 'rgba(192, 132, 252, 0.68)' }, // The Imagination
    level_4: { tint: 'rgba(72, 152, 214, 0.22)', glow: 'rgba(125, 211, 252, 0.72)' }, // The Winter
    level_5: { tint: 'rgba(186, 98, 42, 0.22)',  glow: 'rgba(251, 146, 60, 0.68)'  }, // The Wasteland
    level_6: { tint: 'rgba(156, 38, 56, 0.22)',  glow: 'rgba(248, 113, 113, 0.68)' }, // The End of the Line
    level_7: { tint: 'rgba(214, 68, 134, 0.22)', glow: 'rgba(244, 114, 182, 0.72)' }, // The Valentine
    level_8:  { tint: 'rgba(42, 148, 88, 0.22)',  glow: 'rgba(74, 222, 128, 0.68)'  }, // The Canopy
    level_9:  { tint: 'rgba(224, 116, 64, 0.24)', glow: 'rgba(251, 191, 36, 0.72)'  }, // Happy Hour
    level_10: { tint: 'rgba(28, 42, 108, 0.26)',  glow: 'rgba(122, 174, 255, 0.74)' }  // Space
};

let _focusedAtlasLevelId = null;

function ensureAtlasTintLayer() {
    let layer = document.getElementById('atlas-tint-layer');
    if (!layer && levelScreen) {
        layer = document.createElement('div');
        layer.id = 'atlas-tint-layer';
        levelScreen.appendChild(layer);
    }
    return layer;
}

function focusAtlasCard(card, playMusic = true) {
    if (!card || !mapContentLayer) return;
    const lvlId = card.dataset.levelId;
    const pal = ATLAS_LEVEL_PALETTES[lvlId] || ATLAS_LEVEL_PALETTES.level_1;
    const prev = mapContentLayer.querySelector('.map-card-node.atlas-focused');

    if (prev !== card) {
        if (prev) prev.classList.remove('atlas-focused');
        card.style.setProperty('--card-accent', pal.glow);
        card.classList.add('atlas-focused');
        _focusedAtlasLevelId = lvlId;

        // Smooth CSS background-color transition on the isolated tint overlay (zero card reflow)
        const tintLayer = ensureAtlasTintLayer();
        if (tintLayer) {
            tintLayer.style.backgroundColor = pal.tint;
        }

        }

    if (playMusic) {
        // Mount the live WebGL preview only after scrolling settles (prevents Android GPU layer stalls)
        const artBox = card.querySelector('.map-card-art');
        const liveCanvas = getAtlasPreviewRenderer().domElement;
        if (artBox && liveCanvas.parentNode !== artBox) {
            renderFocusedAtlasCard(0.016);
            artBox.appendChild(liveCanvas);
        }

        const entry = _mapPreviewCache[lvlId];
        const src = entry && entry.level && entry.level.bgm ? entry.level.bgm.src : null;
        if (src) {
            audio.stopMenuMusic();
            audio.playAtlasTrack(src);
        }
    }
}

let _atlasCardMetrics = [];
let _atlasCanvasRefs = [];
let _atlasIsScrolling = false;
let _atlasScrollStopTimer = null;
let _atlasPreviewTick = 0;

function getCenteredAtlasCard() {
    if (appMode !== 'LEVELS' || !mapScrollContainer || !_atlasCardMetrics.length) return null;
    const centerY = mapScrollContainer.scrollTop + mapScrollContainer.clientHeight * 0.5;

    let bestCard = null;
    let bestDist = Infinity;
    for (let i = 0; i < _atlasCardMetrics.length; i++) {
        const m = _atlasCardMetrics[i];
        const dist = Math.abs(m.y - centerY);
        if (dist < bestDist) {
            bestDist = dist;
            bestCard = m.card;
        }
    }
    return bestCard;
}

function updateAtlasMusic() {
    const bestCard = getCenteredAtlasCard();
    if (bestCard) focusAtlasCard(bestCard, true);
}

function openLevelMap() {
    const wasLoading = appMode === 'LOADING';
    hideAllScreens(wasLoading);
    if (container) container.style.visibility = 'hidden';
    hud.classList.add('hidden');
    audio.setRainVolume(0);
    audio.stopMenuMusic();
    audio.stopThunder();
    ufoGroup.visible = false;
    appMode = 'LEVELS';
    levelScreen.classList.remove('hidden');
    if (window.VyotharaShop) window.VyotharaShop.updateCoinDisplays();
    renderPaperMap(true);
    // Paint 1 frame on every card behind the loading screen so no card is ever black while scrolling
    prewarmAllAtlasCards();
    requestAnimationFrame(() => requestAnimationFrame(updateAtlasMusic));
}

function openShopScreen() {
    atlasFocusLevelId = 'level_1';
    hideAllScreens();
    hud.classList.add('hidden');
    audio.stopAtlasTrack();
    audio.startMenuMusic();
    appMode = 'SHOP';
    if (shopScreen) shopScreen.classList.remove('hidden');
    if (window.VyotharaShop) window.VyotharaShop.renderShop(() => buildUFO());
}

function returnToMainMenuWithLoading() {
    atlasFocusLevelId = 'level_1';
    audio.setRainVolume(0);
    audio.stopAtlasTrack();
    if (activeLevel && activeLevel.bgm) activeLevel.bgm.pause();
    showLoadingThen('RETURNING TO TITLE...', () => {
        restoreMenuBackdrop();
        appMode = 'MENU';
        ufoGroup.visible = false;
        hideAllScreens();
        audio.startMenuMusic();
        menuScreen.classList.remove('hidden');
    });
}

function returnToAtlasWithLoading() {
    audio.setRainVolume(0);
    if (activeLevel && activeLevel.bgm) activeLevel.bgm.pause();
    showLoadingThen('RETURNING TO WORLD ATLAS...', openLevelMap);
}

function startLevel1(fromCheckpoint = false) {
    startLevel(currentLevelId, fromCheckpoint);
}

function startLevel(levelId, fromCheckpoint = false) {
    if (levelId !== 'level_0') atlasFocusLevelId = levelId;
    hideAllScreens();
    hud.classList.remove('hidden');
    audio.stopAtlasTrack();
    audio.stopMenuMusic();
    clearBlastEffects();

    currentLevelId = levelId;
    if (!fromCheckpoint) runHadCrash = false;
    if (levelId !== 'level_0') {
        try { localStorage.setItem('vyothara_last_level', levelId); } catch (_) {}
    }

    const loadedId = activeLevel && activeLevel.constructor && activeLevel.constructor.META && activeLevel.constructor.META.id;
    if (loadedId !== levelId || !activeLevel) {
        if (activeLevel) {
            if (typeof activeLevel.destroy === 'function') activeLevel.destroy();
            else {
                if (activeLevel.bgm) activeLevel.bgm.pause();
                scene.remove(activeLevel.root);
            }
        }
        activeLevel = window.LevelRegistry.create(levelId, {
            scene,
            audio,
            lightningLight,
            onGemCollected: handleGemCollected,
            onShake: (amt) => { cameraShake = Math.max(cameraShake, amt); }
        });
    }

    const gemTimes = activeLevel ? activeLevel.gemTimes : [25.0, 55.0, 80.0];
    const dur = activeLevel ? activeLevel.duration : 90.0;
    for (let i = 0; i < 3; i++) {
        const m = document.getElementById(`cp-marker-${i}`);
        if (m) m.style.left = `${(gemTimes[i] / dur) * 100}%`;
    }
    if (fromCheckpoint && lastCheckpointIndex >= 0) {
        levelTime = gemTimes[lastCheckpointIndex];
        invulnTimer = 2.6;
    } else {
        levelTime = 0;
        invulnTimer = 0;
        collectedGems = [false, false, false];
        lastCheckpointIndex = -1;
    }

    ufoY = 0.2;
    ufoVelY = 0;
    thrusterFlare = 0.25;
    ufoGroup.visible = true;
    ufoGroup.position.set(UFO_X, ufoY, 0);
    ufoGroup.rotation.set(0, 0, 0);

    if (activeLevel && activeLevel.bgm && activeLevel.bgm.src && !activeLevel.bgm.src.startsWith('blob:')) {
        const cachedSrc = audio.resolveSrc(activeLevel.bgm.src);
        if (cachedSrc !== activeLevel.bgm.src) {
            activeLevel.bgm.src = cachedSrc;
            activeLevel.bgm.load();
        }
    }
    if (activeLevel) {
        audio.syncLevelMusicVolume(activeLevel);
        activeLevel.reset(levelTime, lastCheckpointIndex);
    }

    if (activeLevel && typeof activeLevel.getCameraPose === 'function') {
        const pose = activeLevel.getCameraPose(0, levelTime);
        camera.position.copy(pose.pos);
        camera.lookAt(pose.look);
        camera.rotation.z += pose.roll || 0;
    } else {
        camera.position.copy(FIXED_CAM_POS);
        camera.lookAt(FIXED_CAM_LOOK);
    }
    updateHUD();

    try { history.pushState({ vyotharaGame: true }, ''); } catch (_) {}
    appMode = 'READY';
    if (levelId === 'level_0') {
        showTutorialPrompt('TAP TO FLY', 'Tap the screen or press Space to lift your UFO');
    } else {
        tapPrompt.classList.remove('hidden');
    }
    audio.setRainVolume(currentLevelId === 'level_1' && levelTime >= 18 ? 0.06 : 0);
}

function getUfoPhysics() {
    const ufo = window.VyotharaShop && window.VyotharaShop.getEquippedUfo();
    return (ufo && ufo.physics) || { gravity: -13.2, boost: 5.4, maxFall: -7.8, maxRise: 6.4 };
}

function triggerBoost() {
    const phys = getUfoPhysics();
    if (appMode === 'READY' || appMode === 'TUTORIAL_FREEZE') {
        appMode = 'PLAYING';
        tapPrompt.classList.add('hidden');
        hideTutorialPrompt();
        ufoVelY = phys.boost;
        thrusterFlare = 1.0;
        audio.playThrust();
        return;
    }
    if (appMode === 'PLAYING') {
        ufoVelY = phys.boost;
        thrusterFlare = 1.0;
        audio.playThrust();
    }
}

function triggerCrash() {
    if (appMode !== 'PLAYING') return;
    // Forgiving shield bounce during the 20s Flight Training tutorial
    if (currentLevelId === 'level_0') {
        invulnTimer = 1.8;
        ufoY = Math.max(-2.2, Math.min(2.2, ufoY));
        ufoVelY = 3.2;
        cameraShake = 0.25;
        return;
    }
    runHadCrash = true;
    appMode = 'EXPLODING';
    explosionTimer = 1.15;
    cameraShake = 0.72;
    ufoGroup.visible = false;
    audio.playExplosion();
    audio.setRainVolume(0);
    spawnBlastExplosion(UFO_X, ufoY, 0);
}

function showCrashMenu() {
    appMode = 'CRASHED';
    const meta = activeLevel && activeLevel.constructor.META;
    const eyebrowEl = document.getElementById('crash-eyebrow');
    if (eyebrowEl && meta) {
        eyebrowEl.textContent = `CHAPTER ${meta.number} • ${meta.title.toUpperCase()}`;
    }

    const gemCount = collectedGems.filter(Boolean).length;
    const starNoteEl = document.getElementById('crash-star-note');
    if (starNoteEl) {
        starNoteEl.textContent = gemCount > 0
            ? `${gemCount} GEM${gemCount > 1 ? 'S' : ''} COLLECTED — WIN THE LEVEL TO EARN STARS`
            : 'COMPLETE THE LEVEL TO EARN STARS';
    }

    if (lastCheckpointIndex >= 0) {
        respawnCpBtn.classList.remove('hidden');
        crashSub.textContent = `Checkpoint ${lastCheckpointIndex + 1} reached. Continue with a brief shield or retry.`;
    } else {
        respawnCpBtn.classList.add('hidden');
        crashSub.textContent = 'Your vessel shattered before reaching the horizon.';
    }
    crashScreen.classList.remove('hidden');
}

function restoreMenuBackdrop() {
    if (currentLevelId === 'level_1' && activeLevel) return;
    if (activeLevel) {
        if (typeof activeLevel.destroy === 'function') activeLevel.destroy();
        else {
            if (activeLevel.bgm) activeLevel.bgm.pause();
            scene.remove(activeLevel.root);
        }
    }
    currentLevelId = 'level_1';
    activeLevel = window.LevelRegistry.create('level_1', {
        scene,
        audio,
        lightningLight,
        onGemCollected: handleGemCollected,
        onShake: (amt) => { cameraShake = Math.max(cameraShake, amt); }
    });
}

function startCinematicOutro() {
    if (currentLevelId === 'level_0') {
        localStorage.setItem('vyothara_tutorial_done', '1');
        audio.playVictory();
        if (tutorialReturnTo === 'MENU') {
            showLoadingThen('TRAINING COMPLETE', () => {
                restoreMenuBackdrop();
                appMode = 'MENU';
                ufoGroup.visible = false;
                hideAllScreens();
                menuScreen.classList.remove('hidden');
            });
        } else {
            showLoadingThen('TRAINING COMPLETE. ENTERING ATLAS...', openLevelMap);
        }
        return;
    }
    appMode = 'OUTRO';
    outroTimer = 0;
    outroTitleShown = false;
    ufoVelY = 0;
    invulnTimer = 0;
    audio.setRainVolume(0);
    hud.classList.add('hidden');

    // Set per-level outro title (Level 1 shows game title; Level 2+ shows custom quote)
    const welcomeEl = document.querySelector('.outro-welcome');
    const mainTitleEl = document.querySelector('.outro-main-title');
    if (activeLevel && typeof activeLevel.getOutroText === 'function') {
        const txt = activeLevel.getOutroText();
        welcomeEl.textContent = txt.eyebrow;
        mainTitleEl.textContent = txt.title;
        mainTitleEl.style.fontSize = txt.fontSize || '';
    } else {
        welcomeEl.textContent = 'WELCOME TO';
        mainTitleEl.textContent = 'VYOTHARA';
        mainTitleEl.style.fontSize = '';
    }

    if (activeLevel && typeof activeLevel.onOutroStart === 'function') {
        activeLevel.onOutroStart(ufoY);
    }

    letterboxTop.classList.add('active');
    letterboxBottom.classList.add('active');
    outroTitleOverlay.classList.add('hidden');
    outroTitleOverlay.classList.remove('reveal');
}

function showTornPaperRewards() {
    appMode = 'VICTORY';
    outroTitleOverlay.classList.remove('reveal');
    outroTitleOverlay.classList.add('hidden');

    const gemCount = collectedGems.filter(Boolean).length;
    const stars = Math.max(1, gemCount);
    const prevBest = parseInt(localStorage.getItem(`itf_${currentLevelId}_stars`) || '0', 10);
    if (stars > prevBest) {
        localStorage.setItem(`itf_${currentLevelId}_stars`, String(stars));
    }
    if (currentLevelId === 'level_1' && stars > bestLevel1Stars) {
        bestLevel1Stars = stars;
        localStorage.setItem('itf_l1_stars', String(bestLevel1Stars));
    }
    const meta = activeLevel && activeLevel.constructor.META;
    if (meta) {
        document.querySelector('.torn-eyebrow').textContent = `CHAPTER ${meta.number} SURVIVED`;
        document.querySelector('.torn-title').textContent = meta.title.toUpperCase();

        const isUnbroken = !runHadCrash && levelRetries === 0;
        if (isUnbroken) {
            try { localStorage.setItem(`itf_level_${meta.number}_unbroken`, '1'); } catch (_) {}
        }
        pendingAtlasCelebration = {
            levelId: currentLevelId,
            stars,
            isUnbroken
        };
    }

    victoryStats.textContent = `RELIC GEMS RECOVERED: ${gemCount} OF 3`;

    // 750-Coin Perfect Win Breakdown: 250 Clear + 100/Star (max 300) + 200 Flawless Single-Run
    const clearCoins = 250;
    const starCoins = stars * 100;
    const flawlessCoins = levelRetries === 0 ? 200 : 0;
    const totalCoinsEarned = clearCoins + starCoins + flawlessCoins;

    // Save immediately so coins are never lost if player exits early, but animate display from prior balance
    const prevBalance = window.VyotharaShop ? window.VyotharaShop.getCoins() : 0;
    if (window.VyotharaShop) window.VyotharaShop.addCoins(totalCoinsEarned);

    for (let i = 0; i < 3; i++) {
        const el = document.getElementById(`v-star-${i}`);
        el.classList.remove('earned');
        if (i < stars) {
            setTimeout(() => el.classList.add('earned'), 300 + i * 260);
        }
    }
    victoryScreen.classList.remove('hidden');

    runVictoryRewardSequence(prevBalance, [
        { label: 'LEVEL COMPLETE', coins: clearCoins, met: true },
        { label: `STARS COLLECTED (${stars}/3)`, coins: starCoins, met: true },
        ...(stars < 3 ? [{ label: 'COLLECT ALL 3 STARS', coins: 300, met: false }] : []),
        { label: 'SINGLE-RUN FLAWLESS (0 RETRIES)', coins: 200, met: levelRetries === 0 }
    ], totalCoinsEarned);
}

let _victorySeqId = 0;

function spawnFlyingCoinsToAccount(fromEl, toEl, count, onLandEach) {
    if (!fromEl || !toEl) return;
    const src = fromEl.getBoundingClientRect();
    const dst = toEl.getBoundingClientRect();
    const startX = src.left + src.width * 0.5;
    const startY = src.top + src.height * 0.5;
    const endX = dst.left + dst.width * 0.5;
    const endY = dst.top + dst.height * 0.5;

    for (let i = 0; i < count; i++) {
        const coin = document.createElement('div');
        coin.className = 'flying-coin';
        coin.textContent = '🪙';
        const jitterX = (Math.random() - 0.5) * 28;
        const jitterY = (Math.random() - 0.5) * 18;
        coin.style.left = `${startX + jitterX}px`;
        coin.style.top = `${startY + jitterY}px`;
        coin.style.opacity = '1';
        document.body.appendChild(coin);

        setTimeout(() => {
            const dx = endX - (startX + jitterX);
            const dy = endY - (startY + jitterY);
            coin.style.transform = `translate(${dx}px, ${dy}px) scale(0.7)`;
            coin.style.opacity = '0.2';
        }, 30 + i * 75);

        setTimeout(() => {
            coin.remove();
            if (typeof onLandEach === 'function') onLandEach();
        }, 680 + i * 75);
    }
}

function runVictoryRewardSequence(startBalance, requirements, totalEarned) {
    const seqId = ++_victorySeqId;
    const stage = document.getElementById('victory-req-stage');
    const missedBox = document.getElementById('victory-req-missed');
    const totalEl = document.getElementById('victory-req-total');
    const acctPill = document.getElementById('victory-account-pill');
    const acctCount = document.getElementById('victory-account-coins');
    if (!stage || !missedBox || !totalEl || !acctCount) return;

    stage.innerHTML = '';
    missedBox.innerHTML = '';
    totalEl.textContent = '';
    totalEl.classList.remove('show');

    let displayedBalance = startBalance;
    acctCount.textContent = displayedBalance.toLocaleString();

    const wait = (ms) => new Promise(res => setTimeout(res, ms));

    (async () => {
        await wait(950); // Let stars pop in first

        for (const req of requirements) {
            if (seqId !== _victorySeqId) return;

            if (!req.met) {
                // Unmet requirement: write cleanly down in the missed list below
                const missRow = document.createElement('div');
                missRow.className = 'v-req-missed-row';
                missRow.innerHTML = `<span>✕ ${req.label}</span><span>MISSED</span>`;
                missedBox.appendChild(missRow);
                requestAnimationFrame(() => missRow.classList.add('show'));
                await wait(420);
                continue;
            }

            // 1. Slide requirement into center stage
            const row = document.createElement('div');
            row.className = 'v-req-active';
            row.innerHTML = `
                <span class="v-req-label">${req.label}</span>
                <span class="v-req-reward">+${req.coins} 🪙</span>
            `;
            stage.innerHTML = '';
            stage.appendChild(row);
            requestAnimationFrame(() => row.classList.add('enter'));
            await wait(460);
            if (seqId !== _victorySeqId) return;

            // 2. Strike through requirement & play strike SFX
            row.classList.add('struck');
            audio.playStrike();
            await wait(340);
            if (seqId !== _victorySeqId) return;

            // 3. Fly coins to top-left account pill & tick up balance with coin SFX
            const coinCount = 6;
            const stepAmt = req.coins / coinCount;
            let landed = 0;
            const rewardEl = row.querySelector('.v-req-reward');
            spawnFlyingCoinsToAccount(rewardEl, acctPill, coinCount, () => {
                if (seqId !== _victorySeqId) return;
                landed++;
                displayedBalance = landed === coinCount
                    ? Math.round(displayedBalance + (req.coins - stepAmt * (coinCount - 1)))
                    : Math.round(displayedBalance + stepAmt);
                acctCount.textContent = displayedBalance.toLocaleString();
                audio.playCoin();
                acctPill.classList.remove('bump');
                void acctPill.offsetWidth;
                acctPill.classList.add('bump');
                setTimeout(() => acctPill.classList.remove('bump'), 140);
            });

            await wait(520);
            if (seqId !== _victorySeqId) return;

            // 4. Slide requirement text & coin badge left and fade out
            row.classList.add('exit-left');
            await wait(420);
        }

        if (seqId !== _victorySeqId) return;
        stage.innerHTML = '';
        acctCount.textContent = (startBalance + totalEarned).toLocaleString();
        totalEl.textContent = `TOTAL EARNED: +${totalEarned} 🪙`;
        totalEl.classList.add('show');
    })();
}

/**
 * ============================================================================
 * MAIN ANIMATION LOOP
 * ============================================================================
 */
function animate() {
    requestAnimationFrame(animate);
    const dt = Math.min(clock.getDelta(), 0.05);
    totalTime += dt;

    if (ufoGroup && ufoGroup.visible) {
        ufoGroup.rotation.y += dt * 1.15;
        if (ufoGroup.userData && ufoGroup.userData.spinRings) {
            ufoGroup.userData.spinRings.forEach(r => {
                r.mesh.rotation.x += r.rx * dt;
                r.mesh.rotation.y += r.ry * dt;
                r.mesh.rotation.z += r.rz * dt;
            });
        }
        ufoRimLights.forEach(b => {
            const pulse = 0.5 + 0.5 * Math.sin(totalTime * 9.0 + b.idx * 0.7);
            b.mat.color.setHSL(window._ufoBulbHue ?? 0.52, 1.0, 0.45 + pulse * 0.42);
        });

        thrusterFlare = Math.max(0.22, thrusterFlare - dt * 2.4);
        const scaleY = 0.58 + thrusterFlare * 0.78;
        const scaleXZ = 0.82 + thrusterFlare * 0.32;
        rocketFlameGroup.scale.set(scaleXZ, scaleY, scaleXZ);
        rocketLight.intensity = 0.9 + thrusterFlare * 2.2;
        if (ufoGroup.userData && ufoGroup.userData.updateFlame) {
            ufoGroup.userData.updateFlame(totalTime, thrusterFlare);
        }

        if (ufoShieldMesh) ufoShieldMesh.visible = false;
        const phaseMats = ufoGroup.userData && ufoGroup.userData.phaseMats;
        if (invulnTimer > 0) {
            ufoGroup.userData._wasPhasing = true;
            // Smooth holographic shimmer that pulses faster in the final 0.85s warning window
            const freq = invulnTimer < 0.85 ? 26.0 : 10.5;
            const pulse = 0.5 + 0.5 * Math.sin(totalTime * freq);
            const alphaMul = 0.34 + pulse * 0.54;
            if (phaseMats) {
                for (let i = 0; i < phaseMats.length; i++) {
                    const pm = phaseMats[i];
                    if (!pm.mat.transparent) {
                        pm.mat.transparent = true;
                        pm.mat.needsUpdate = true;
                    }
                    pm.mat.opacity = pm.origOpacity * alphaMul;
                }
            }
            if (ufoPhaseSparks) {
                ufoPhaseSparks.visible = true;
                const fadeOut = Math.min(1, invulnTimer / 0.35);
                const sparks = ufoPhaseSparks.userData.sparks;
                for (let i = 0; i < sparks.length; i++) {
                    const s = sparks[i];
                    const a = s.angle + totalTime * s.speed;
                    s.sprite.position.set(
                        Math.cos(a) * s.radius,
                        Math.sin(a * 1.6 + i) * s.yAmp,
                        Math.sin(a) * s.radius
                    );
                    const sz = s.baseSize * (0.75 + 0.35 * Math.sin(totalTime * 12 + i)) * fadeOut;
                    s.sprite.scale.set(sz, sz, 1);
                    s.sprite.material.opacity = (0.55 + 0.4 * pulse) * fadeOut;
                }
            }
        } else if (ufoGroup.userData && ufoGroup.userData._wasPhasing) {
            ufoGroup.userData._wasPhasing = false;
            if (phaseMats) {
                for (let i = 0; i < phaseMats.length; i++) {
                    const pm = phaseMats[i];
                    pm.mat.opacity = pm.origOpacity;
                    if (pm.mat.transparent !== pm.origTransparent) {
                        pm.mat.transparent = pm.origTransparent;
                        pm.mat.needsUpdate = true;
                    }
                }
            }
            if (ufoPhaseSparks) ufoPhaseSparks.visible = false;
        }
    }

    if (appMode === 'READY') {
        ufoY = 0.2 + Math.sin(totalTime * 2.4) * 0.32;
        ufoGroup.position.y = ufoY;
        ufoGroup.rotation.z = Math.cos(totalTime * 2.4) * 0.05;
        thrusterTimer += dt;
        if (thrusterTimer > 0.045) { thrusterTimer = 0; spawnThrusterSpark(); }
    }

    if (appMode === 'PLAYING') {
        levelTime += dt;
        if (invulnTimer > 0) invulnTimer = Math.max(0, invulnTimer - dt);

        // Real-time FPS check: downgrade to BALANCED only if device truly can't hold 45+ FPS
        if (highQuality && !manualQualityChoice && levelTime > 2.0) {
            const nowMs = performance.now();
            if (_perfLastCheck === 0) _perfLastCheck = nowMs;
            _perfFrames++;
            const elapsedMs = nowMs - _perfLastCheck;
            if (elapsedMs >= 1000) {
                const fps = (_perfFrames * 1000) / elapsedMs;
                _perfFrames = 0;
                _perfLastCheck = nowMs;
                _lowFpsStreak = fps < 45 ? _lowFpsStreak + 1 : 0;
                if (_lowFpsStreak >= 3) {
                    highQuality = false;
                    _lowFpsStreak = 0;
                    try { localStorage.setItem('vyothara_quality', 'balanced'); } catch (_) {}
                    if (qualityToggleBtn) qualityToggleBtn.textContent = 'BALANCED';
                    updateViewportSize();
                }
            }
        } else {
            _perfFrames = 0;
            _perfLastCheck = 0;
            _lowFpsStreak = 0;
        }

        const inSafeTransition = activeLevel && typeof activeLevel.isSafeTransition === 'function' && activeLevel.isSafeTransition(levelTime);
        if (inSafeTransition) {
            // Smoothly hold UFO centered inside the cyclone funnel so it never hits the ceiling/floor
            ufoVelY = 0;
            ufoY += (0.2 - ufoY) * Math.min(1, dt * 4.5);
        } else {
            const phys = getUfoPhysics();
            ufoVelY += phys.gravity * dt;
            ufoVelY = Math.max(phys.maxFall, Math.min(phys.maxRise, ufoVelY));
            ufoY += ufoVelY * dt;
        }
        ufoGroup.position.y = ufoY;

        let targetTilt = Math.max(-0.26, Math.min(0.28, ufoVelY * 0.045));
        let targetBankX = 0;
        let targetOffsetZ = 0;

        if (activeLevel && typeof activeLevel.getUfoTurnPose === 'function') {
            const turnPose = activeLevel.getUfoTurnPose(levelTime);
            targetBankX = turnPose.bankX;
            targetOffsetZ = turnPose.offsetZ;
        }

        ufoGroup.rotation.z += (targetTilt - ufoGroup.rotation.z) * Math.min(1, dt * 8);
        ufoGroup.rotation.x += (targetBankX - ufoGroup.rotation.x) * Math.min(1, dt * 5);
        ufoGroup.position.z += (targetOffsetZ - ufoGroup.position.z) * Math.min(1, dt * 4);

        thrusterTimer += dt;
        if (thrusterTimer > (thrusterFlare > 0.5 ? 0.018 : 0.04)) {
            thrusterTimer = 0;
            spawnThrusterSpark();
        }

        if (!inSafeTransition && (ufoY > PLAY_BOUND_Y || ufoY < -PLAY_BOUND_Y)) {
            if (invulnTimer <= 0) triggerCrash();
            else {
                ufoY = Math.max(-PLAY_BOUND_Y + 0.4, Math.min(PLAY_BOUND_Y - 0.4, ufoY));
                ufoVelY = 0;
            }
        }
    }

    // Autopilot flight during Cinematic Outro & Victory
    if (appMode === 'OUTRO' || appMode === 'VICTORY') {
        if (activeLevel && typeof activeLevel.updateOutroUfo === 'function') {
            activeLevel.updateOutroUfo(ufoGroup, dt, outroTimer);
            ufoY = ufoGroup.position.y;
        } else {
            ufoY += (0.55 - ufoY) * Math.min(1, dt * 3.0);
            ufoGroup.position.set(UFO_X, ufoY, 0);
            ufoGroup.rotation.z += (0 - ufoGroup.rotation.z) * Math.min(1, dt * 5.0);
            ufoGroup.rotation.x += (0 - ufoGroup.rotation.x) * Math.min(1, dt * 5.0);
        }
        thrusterFlare = 0.42;
        thrusterTimer += dt;
        if (thrusterTimer > 0.032) { thrusterTimer = 0; spawnThrusterSpark(); }

        if (appMode === 'OUTRO') {
            outroTimer += dt;

            const titleDelay = (activeLevel && activeLevel.outroTitleDelay) ? activeLevel.outroTitleDelay : 3.4;
            const totalOutroDur = (activeLevel && activeLevel.outroTotalDuration) ? activeLevel.outroTotalDuration : 8.2;

            if (!outroTitleShown && outroTimer >= titleDelay) {
                outroTitleShown = true;
                outroTitleOverlay.classList.remove('hidden');
                requestAnimationFrame(() => outroTitleOverlay.classList.add('reveal'));
            }

            if (outroTimer >= totalOutroDur) {
                showTornPaperRewards();
            }
        }
    }

    if (activeLevel && appMode !== 'LEVELS' && appMode !== 'SHOP') {
        const hit = activeLevel.update(dt, totalTime, appMode, levelTime, ufoY, invulnTimer);
        if (hit && appMode === 'PLAYING') triggerCrash();
    }

    // Realistic storm physics: lightning flashes first, thunder rolls in 0.5s–1.1s later
    if (lightningLight) {
        const curIntensity = lightningLight.intensity || 0;
        if (appMode === 'MENU' && curIntensity > 0.55 && prevMenuLightning <= 0.55) {
            const delayMs = 500 + Math.random() * 600;
            setTimeout(() => {
                if (appMode === 'MENU') audio.playThunder();
            }, delayMs);
        }
        prevMenuLightning = curIntensity;
    }

    if (appMode === 'PLAYING') {
        updateHUD();
        if (activeLevel && (activeLevel.hasPassedLastBuilding(UFO_X) || levelTime >= activeLevel.duration)) {
            startCinematicOutro();
        }
    }

    if (appMode === 'EXPLODING') {
        explosionTimer -= dt;
        if (explosionTimer <= 0) showCrashMenu();
    }

    // Thruster particles
    for (let i = thrusterParticles.length - 1; i >= 0; i--) {
        const tp = thrusterParticles[i];
        tp.life += dt;
        tp.sprite.position.x += tp.vx * dt;
        tp.sprite.position.y += tp.vy * dt;
        tp.sprite.position.z += tp.vz * dt;
        const t = tp.life / tp.maxLife;
        tp.sprite.material.opacity = Math.max(0, (1 - t) * 0.85);
        const s = tp.baseSize * (1 + t * 0.8);
        tp.sprite.scale.set(s, s, 1);
        if (tp.life >= tp.maxLife) {
            tp.sprite.visible = false;
            thrusterPool.push(tp.sprite);
            thrusterParticles.splice(i, 1);
        }
    }

    // Gem Collect VFX — Celestial Sky-Beam, Lens Flare & Inward UFO Absorption
    for (let i = gemFxRings.length - 1; i >= 0; i--) {
        const r = gemFxRings[i];
        r.life += dt;
        const t = Math.min(1, r.life / r.maxLife);

        const spd = activeLevel ? activeLevel.flightSpeed : 4.2;
        if (r.type === 'gemGhost') {
            r.mesh.position.x -= spd * dt;
            r.mesh.rotation.y += dt * 3.2;
            const s = 1 - t * 0.35;
            r.mesh.scale.set(0.85 * s, 1.25 * s, 0.85 * s);
            r.mesh.material.opacity = Math.max(0, (1 - t) * (1 - t) * 0.9);
        } else if (r.type === 'dust') {
            const pos = r.mesh.geometry.attributes.position.array;
            const vels = r.vels;
            const phases = r.windBias;

            // Gentle ease-in so grains unbind weightlessly without any sudden impulse
            const ease = Math.min(1, r.life / 0.45);
            const smoothDrift = ease * ease * (3 - 2 * ease);

            for (let p = 0, k = 0; k < pos.length; p++, k += 3) {
                const ph = phases[p];
                pos[k] += (-spd + vels[k] * smoothDrift) * dt;
                pos[k + 1] += (vels[k + 1] * smoothDrift + Math.sin(totalTime * 1.6 + ph) * 0.14) * dt;
                pos[k + 2] += (vels[k + 2] * smoothDrift + Math.cos(totalTime * 1.4 + ph) * 0.14) * dt;
            }
            r.mesh.geometry.attributes.position.needsUpdate = true;
            r.mesh.material.size = 0.15 * (1 - t * 0.45);
            r.mesh.material.opacity = Math.max(0, Math.pow(1 - t, 1.8) * 0.92);
        }

        if (r.life >= r.maxLife) {
            scene.remove(r.mesh);
            if (r.mesh.geometry) r.mesh.geometry.dispose();
            if (r.mesh.material) r.mesh.material.dispose();
            gemFxRings.splice(i, 1);
        }
    }

    for (let i = gemFxParticles.length - 1; i >= 0; i--) {
        const gp = gemFxParticles[i];
        gp.life += dt;
        const t = Math.min(1, gp.life / gp.maxLife);
        const ease = window.ITF_SHARED.easeInOutCubic(t);
        const fadeIn = Math.min(1, t * 4.5);
        const fadeOut = Math.pow(1 - t, 1.4);

        // Glide smoothly inward into the UFO's current position
        const angle = gp.angle + gp.spinSpeed * gp.life;
        const radius = gp.startRadius * (1 - ease);
        const yOff = gp.yOffset * (1 - ease);
        gp.sprite.position.set(
            UFO_X + Math.cos(angle) * radius,
            ufoY + yOff + Math.sin(angle * 1.5) * 0.22 * (1 - t),
            Math.sin(angle) * radius
        );

        const s = gp.baseSize * (0.65 + fadeIn * 0.35) * (1 - t * 0.55);
        gp.sprite.scale.set(s, s, 1);
        gp.sprite.material.opacity = Math.max(0, fadeIn * fadeOut * (gp.peakOpacity || 0.9));

        if (gp.life >= gp.maxLife) {
            scene.remove(gp.sprite);
            gp.sprite.material.dispose();
            gemFxParticles.splice(i, 1);
        }
    }

    // Explosion FX
    if (blastFlashMesh) {
        blastFlashMesh.scale.addScalar(dt * 12);
        blastFlashMesh.material.opacity -= dt * 3.8;
        if (blastFlashMesh.material.opacity <= 0) { scene.remove(blastFlashMesh); blastFlashMesh = null; }
    }
    if (blastRingMesh) {
        blastRingMesh.scale.addScalar(dt * 10);
        blastRingMesh.material.opacity -= dt * 2.1;
        if (blastRingMesh.material.opacity <= 0) { scene.remove(blastRingMesh); blastRingMesh = null; }
    }
    for (let i = blastParticles.length - 1; i >= 0; i--) {
        const bp = blastParticles[i];
        bp.life += dt;
        bp.sprite.position.x += bp.vx * dt;
        bp.sprite.position.y += bp.vy * dt;
        bp.sprite.position.z += bp.vz * dt;
        bp.vx *= 0.96; bp.vy *= 0.96; bp.vz *= 0.96;
        const t = bp.life / bp.maxLife;
        bp.sprite.material.opacity = Math.max(0, 1 - t);
        const s = bp.baseSize * (1 + t * 1.4);
        bp.sprite.scale.set(s, s, 1);
        if (bp.life >= bp.maxLife) {
            scene.remove(bp.sprite);
            bp.sprite.material.dispose();
            blastParticles.splice(i, 1);
        }
    }
    for (let i = blastDebris.length - 1; i >= 0; i--) {
        const d = blastDebris[i];
        d.life += dt;
        d.vy -= 14.0 * dt;
        d.mesh.position.x += d.vx * dt;
        d.mesh.position.y += d.vy * dt;
        d.mesh.position.z += d.vz * dt;
        d.mesh.rotation.x += d.rx * dt;
        d.mesh.rotation.y += d.ry * dt;
        if (d.life >= d.maxLife) { scene.remove(d.mesh); blastDebris.splice(i, 1); }
    }

    // Camera Positioning
    if (appMode === 'OUTRO' || appMode === 'VICTORY') {
        if (activeLevel && typeof activeLevel.getOutroCameraPose === 'function') {
            const oPose = activeLevel.getOutroCameraPose(dt, outroTimer);
            if (oPose.snap) {
                camera.position.copy(oPose.pos);
            } else {
                camera.position.lerp(oPose.pos, Math.min(1, dt * 3.2));
            }
            camera.lookAt(oPose.look);
        } else {
            const p = Math.min(1, outroTimer / 3.4);
            const ease = window.ITF_SHARED.easeInOutCubic(p);
            _camTargetPos.lerpVectors(FIXED_CAM_POS, OUTRO_CAM_POS, ease);
            _camTargetLook.lerpVectors(FIXED_CAM_LOOK, OUTRO_CAM_LOOK, ease);
            camera.position.lerp(_camTargetPos, Math.min(1, dt * 4.0));
            camera.lookAt(_camTargetLook);
        }
    } else {
        if (['PLAYING', 'READY', 'PAUSED', 'EXPLODING', 'CRASHED'].includes(appMode) && activeLevel && typeof activeLevel.getCameraPose === 'function') {
            const camDt = (appMode === 'PLAYING' || appMode === 'READY') ? dt : 0;
            const pose = activeLevel.getCameraPose(camDt, levelTime);
            camera.position.copy(pose.pos);
            if (cameraShake > 0.005) {
                camera.position.x += (Math.random() - 0.5) * cameraShake;
                camera.position.y += (Math.random() - 0.5) * cameraShake;
                cameraShake = Math.max(0, cameraShake - dt * 2.2);
            }
            camera.lookAt(pose.look);
            camera.rotation.z += pose.roll || 0;
        } else {
            camera.position.copy(FIXED_CAM_POS);
            if (appMode === 'MENU' || appMode === 'LEVELS') {
                camera.position.x += Math.sin(totalTime * 0.28) * 1.1;
                camera.position.y += Math.cos(totalTime * 0.22) * 0.45;
            } else if (cameraShake > 0.005) {
                camera.position.x += (Math.random() - 0.5) * cameraShake;
                camera.position.y += (Math.random() - 0.5) * cameraShake;
                cameraShake = Math.max(0, cameraShake - dt * 2.2);
            }
            camera.lookAt(FIXED_CAM_LOOK);
        }
    }

    if (appMode === 'SHOP' && window.VyotharaShop) {
        window.VyotharaShop.renderPreviews(renderer, dt, totalTime);
    } else if (appMode !== 'LEVELS') {
        renderer.render(scene, camera);
    }

    // Direct 60 FPS WebGL preview inside the focused Atlas card (paused mid-scroll for smooth Android touch)
    if (appMode === 'LEVELS' && _focusedAtlasLevelId && !_atlasIsScrolling) {
        renderFocusedAtlasCard(dt);
    }
}

const _mapPreviewCache = {};

function ensureAtlasPreviewScene(levelId) {
    if (_mapPreviewCache[levelId] || !window.LevelRegistry.modules.has(levelId)) {
        return _mapPreviewCache[levelId] || null;
    }
    const pScene = new THREE.Scene();
    pScene.background = new THREE.Color(0x161b2e);
    pScene.fog = new THREE.Fog(0x161b2e, 16, 66);

    pScene.add(new THREE.HemisphereLight(0xaec4dc, 0x1b222b, 0.82));
    const pSun = new THREE.DirectionalLight(0xd6e6f7, 1.05);
    pSun.position.set(-14, 22, 16);
    pScene.add(pSun);
    const pRim = new THREE.DirectionalLight(0x7d98b5, 0.48);
    pRim.position.set(16, -8, -14);
    pScene.add(pRim);
    const pLightning = new THREE.DirectionalLight(0xe6f2ff, 0);
    pLightning.position.set(8, 28, 12);
    pScene.add(pLightning);

    const pLevel = window.LevelRegistry.create(levelId, {
        scene: pScene,
        audio: { enabled: false, setRainVolume() {}, playThunder() {}, playGem() {} },
        lightningLight: pLightning,
        onGemCollected() {},
        onShake() {}
    });

    _mapPreviewCache[levelId] = { scene: pScene, level: pLevel };
    return _mapPreviewCache[levelId];
}

let _bootPreloadPromise = null;
let _bootPreloadPct = 0;
let _bootPreloadLabel = 'PREPARING VYOTHARA...';

function _setBootProgress(pct, label) {
    _bootPreloadPct = Math.max(_bootPreloadPct, Math.min(100, Math.round(pct)));
    if (label) _bootPreloadLabel = label;
    if (appMode === 'LOADING') {
        if (loadingBarFill) loadingBarFill.style.width = `${_bootPreloadPct}%`;
        if (loadingLabel) loadingLabel.textContent = `${_bootPreloadLabel} ${_bootPreloadPct}%`;
    }
}

async function preloadAllGameAssets() {
    const nextFrame = () => new Promise(r => requestAnimationFrame(r));
    _setBootProgress(4, 'LOADING FONTS...');
    if (document.fonts && document.fonts.ready) {
        await Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 3000))]);
    }

    // 1. Build all registered World Atlas 3D preview scenes & collect every soundtrack URL
    const audioUrls = new Set(['music/Tutorial.mp3']);
    if (audio.menuBgm && audio.menuBgm.src) audioUrls.add(audio.menuBgm.src);
    if (Array.isArray(audio.thunderSfx)) {
        audio.thunderSfx.forEach(s => { if (s && s.src) audioUrls.add(s.src); });
    }

    const levelIds = ATLAS_PREVIEWS.map(([id]) => id).filter(id => window.LevelRegistry.modules.has(id));
    for (let i = 0; i < levelIds.length; i++) {
        const entry = ensureAtlasPreviewScene(levelIds[i]);
        if (entry && entry.level && entry.level.bgm && entry.level.bgm.src) {
            audioUrls.add(entry.level.bgm.src);
        }
        _setBootProgress(8 + ((i + 1) / Math.max(1, levelIds.length)) * 22, `CHARTING REALMS (${i + 1}/${levelIds.length})...`);
        await nextFrame();
    }

    // 2. Fetch 100% of audio files into RAM Blob URLs (3 concurrent downloads for smooth mobile speed)
    const urls = Array.from(audioUrls);
    let doneCount = 0;
    const queue = urls.slice();
    const worker = async () => {
        while (queue.length) {
            const url = queue.shift();
            await audio.preloadAudioUrl(url);
            doneCount++;
            _setBootProgress(30 + (doneCount / Math.max(1, urls.length)) * 68, `LOADING SOUNDTRACKS (${doneCount}/${urls.length})...`);
        }
    };
    await Promise.all([worker(), worker(), worker()]);

    // 3. Swap core AudioEngine & active level audio elements to instant RAM Blob URLs
    if (audio.menuBgm && audio.menuBgm.src) {
        const b = audio.resolveSrc(audio.menuBgm.src);
        if (b !== audio.menuBgm.src) { audio.menuBgm.src = b; audio.menuBgm.load(); }
    }
    if (Array.isArray(audio.thunderSfx)) {
        audio.thunderSfx.forEach(s => {
            if (s && s.src) {
                const b = audio.resolveSrc(s.src);
                if (b !== s.src) { s.src = b; s.load(); }
            }
        });
    }
    if (activeLevel && activeLevel.bgm && activeLevel.bgm.src) {
        const b = audio.resolveSrc(activeLevel.bgm.src);
        if (b !== activeLevel.bgm.src) { activeLevel.bgm.src = b; activeLevel.bgm.load(); }
    }

    _setBootProgress(100, 'REALMS READY');
}

let _atlasPreviewRenderer = null;
let _atlasPreviewCam = null;

function getAtlasPreviewRenderer() {
    if (!_atlasPreviewRenderer) {
        _atlasPreviewRenderer = new THREE.WebGLRenderer({
            antialias: false,
            alpha: false,
            powerPreference: 'high-performance'
        });
        _atlasPreviewRenderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, highQuality ? 1.5 : 1));
        _atlasPreviewRenderer.setSize(320, 146, false);
        _atlasPreviewRenderer.domElement.className = 'atlas-live-webgl-canvas';
    }
    if (!_atlasPreviewCam) {
        _atlasPreviewCam = new THREE.PerspectiveCamera(50, 320 / 146, 0.1, 140);
    }
    return _atlasPreviewRenderer;
}

function renderFocusedAtlasCard(dt) {
    if (!_focusedAtlasLevelId) return;
    const entry = ensureAtlasPreviewScene(_focusedAtlasLevelId);
    if (!entry || !entry.level) return;

    const r = getAtlasPreviewRenderer();
    entry.level.update(dt, totalTime, 'LEVELS', 0, 0, 0);
    _atlasPreviewCam.position.set(
        FIXED_CAM_POS.x + Math.sin(totalTime * 0.28) * 1.1,
        FIXED_CAM_POS.y + Math.cos(totalTime * 0.22) * 0.45,
        FIXED_CAM_POS.z
    );
    _atlasPreviewCam.lookAt(FIXED_CAM_LOOK);
    r.render(entry.scene, _atlasPreviewCam);
}

// Used once during prewarm to paint crisp static thumbnails on unfocused cards
function renderLiveLevelCard(levelId, targetCanvas, dt) {
    const entry = ensureAtlasPreviewScene(levelId);
    if (!entry || !entry.level) return;

    const r = getAtlasPreviewRenderer();
    entry.level.update(dt, totalTime, 'LEVELS', 0, 0, 0);
    _atlasPreviewCam.position.copy(FIXED_CAM_POS);
    _atlasPreviewCam.lookAt(FIXED_CAM_LOOK);
    r.render(entry.scene, _atlasPreviewCam);

    const pCtx = targetCanvas.getContext('2d');
    if (pCtx) {
        pCtx.drawImage(r.domElement, 0, 0, targetCanvas.width, targetCanvas.height);
    }
}

function enterAndroidFullscreenLandscape() {
    if (!/Android/i.test(navigator.userAgent)) return;

    const lockLandscape = () => {
        if (screen.orientation && typeof screen.orientation.lock === 'function') {
            screen.orientation.lock('landscape').catch(() => {});
        }
    };

    const docEl = document.documentElement;
    const isFs = !!(document.fullscreenElement || document.webkitFullscreenElement);
    if (!isFs) {
        const reqFs = docEl.requestFullscreen || docEl.webkitRequestFullscreen;
        if (reqFs) {
            try {
                const p = reqFs.call(docEl, { navigationUI: 'hide' });
                if (p && typeof p.then === 'function') {
                    p.then(lockLandscape).catch(() => {});
                } else {
                    lockLandscape();
                }
            } catch (_) {
                lockLandscape();
            }
        }
    } else {
        lockLandscape();
    }
}

function bindEvents() {
    const unlockMenuAudio = () => {
        audio.init();
        enterAndroidFullscreenLandscape();
        if (['MENU', 'SHOP'].includes(appMode)) {
            audio.startMenuMusic();
        } else if (appMode === 'LEVELS') {
            updateAtlasMusic();
        }
    };

    let _atlasMusicTimer = null;
    let _atlasRafPending = false;
    if (mapScrollContainer) {
        mapScrollContainer.addEventListener('scroll', () => {
            if (appMode !== 'LEVELS') return;
            _atlasIsScrolling = true;
            clearTimeout(_atlasScrollStopTimer);
            _atlasScrollStopTimer = setTimeout(() => { _atlasIsScrolling = false; }, 140);

            if (!_atlasRafPending) {
                _atlasRafPending = true;
                requestAnimationFrame(() => {
                    _atlasRafPending = false;
                    const c = getCenteredAtlasCard();
                    if (c) focusAtlasCard(c, false);
                });
            }
            clearTimeout(_atlasMusicTimer);
            _atlasMusicTimer = setTimeout(updateAtlasMusic, 110);
        }, { passive: true });

        // Smooth 60 FPS spring-physics elastic overscroll (no CSS transition conflicts)
        mapScrollContainer.style.overscrollBehaviorY = 'none';
        mapScrollContainer.style.willChange = 'transform';
        mapScrollContainer.style.transition = 'none';
        let _pullAnchorY = null;
        let _lastTouchY = 0;
        let _elasticTarget = 0;
        let _elasticCurrent = 0;
        let _elasticRaf = null;
        let _wheelReleaseTimer = null;
        let _wheelLocked = false;
        let _wheelUnlockTimer = null;

        const stepElasticSpring = () => {
            const ease = _pullAnchorY !== null ? 0.32 : (_elasticTarget !== 0 ? 0.25 : 0.095);
            _elasticCurrent += (_elasticTarget - _elasticCurrent) * ease;

            if (Math.abs(_elasticCurrent) < 0.25 && Math.abs(_elasticTarget) < 0.25) {
                _elasticCurrent = 0;
                _elasticTarget = 0;
                mapScrollContainer.style.transform = '';
                _elasticRaf = null;
                return;
            }

            mapScrollContainer.style.transform = `translate3d(0, ${_elasticCurrent.toFixed(2)}px, 0)`;
            _elasticRaf = requestAnimationFrame(stepElasticSpring);
        };

        const kickElastic = () => {
            if (!_elasticRaf) _elasticRaf = requestAnimationFrame(stepElasticSpring);
        };

        const releaseElasticPull = () => {
            _pullAnchorY = null;
            clearTimeout(_wheelReleaseTimer);
            _elasticTarget = 0;
            kickElastic();
        };

        mapScrollContainer.addEventListener('scroll', () => {
            if (_elasticTarget === 0 && _elasticCurrent === 0) return;
            const maxScroll = mapScrollContainer.scrollHeight - mapScrollContainer.clientHeight;
            const st = mapScrollContainer.scrollTop;
            if (st > 2 && st < maxScroll - 2) {
                _pullAnchorY = null;
                _elasticTarget = 0;
                kickElastic();
            }
        }, { passive: true });

        mapScrollContainer.addEventListener('touchstart', (e) => {
            if (appMode !== 'LEVELS' || !e.touches.length) return;
            _lastTouchY = e.touches[0].clientY;
            _pullAnchorY = null;
        }, { passive: true });

        mapScrollContainer.addEventListener('touchmove', (e) => {
            if (appMode !== 'LEVELS' || !e.touches.length) return;
            const y = e.touches[0].clientY;
            const stepY = y - _lastTouchY;
            _lastTouchY = y;

            const maxScroll = mapScrollContainer.scrollHeight - mapScrollContainer.clientHeight;
            const st = mapScrollContainer.scrollTop;
            const atTop = st <= 1;
            const atBottom = st >= maxScroll - 1;

            if ((atTop && (_elasticTarget > 0 || stepY > 0)) || (atBottom && (_elasticTarget < 0 || stepY < 0))) {
                if (_pullAnchorY === null) _pullAnchorY = y;
                const raw = y - _pullAnchorY;
                if ((atTop && raw > 0) || (atBottom && raw < 0)) {
                    _elasticTarget = Math.sign(raw) * (115 * (1 - Math.exp(-Math.abs(raw) / 220)));
                    kickElastic();
                } else {
                    releaseElasticPull();
                }
            } else if (_elasticTarget !== 0) {
                releaseElasticPull();
            }
        }, { passive: true });

        mapScrollContainer.addEventListener('touchend', releaseElasticPull, { passive: true });
        mapScrollContainer.addEventListener('touchcancel', releaseElasticPull, { passive: true });

        mapScrollContainer.addEventListener('wheel', (e) => {
            if (appMode !== 'LEVELS') return;

            // One bounce per wheel gesture: ignore the rest until the events stop
            clearTimeout(_wheelUnlockTimer);
            _wheelUnlockTimer = setTimeout(() => { _wheelLocked = false; }, 200);
            if (_wheelLocked) return;

            const maxScroll = mapScrollContainer.scrollHeight - mapScrollContainer.clientHeight;
            const st = mapScrollContainer.scrollTop;
            if ((st <= 1 && e.deltaY < 0) || (st >= maxScroll - 1 && e.deltaY > 0)) {
                _wheelLocked = true;
                _elasticTarget = -Math.sign(e.deltaY) * 90;
                kickElastic();
                clearTimeout(_wheelReleaseTimer);
                _wheelReleaseTimer = setTimeout(releaseElasticPull, 130);
            }
        }, { passive: true });
    }
    window.addEventListener('pointerdown', enterAndroidFullscreenLandscape, { passive: true });
    window.addEventListener('click', unlockMenuAudio, { passive: true });
    window.addEventListener('touchend', unlockMenuAudio, { passive: true });
    window.addEventListener('keydown', unlockMenuAudio, { passive: true });

    window.addEventListener('pointerdown', (e) => {
        if (e.target.closest('button')) return;
        if (appMode === 'READY' || appMode === 'PLAYING' || appMode === 'TUTORIAL_FREEZE') {
            e.preventDefault();
            triggerBoost();
        }
    }, { passive: false });

    window.addEventListener('keydown', (e) => {
        if (e.code === 'Space' || e.code === 'ArrowUp') {
            e.preventDefault();
            if (appMode === 'READY' || appMode === 'PLAYING' || appMode === 'TUTORIAL_FREEZE') triggerBoost();
        } else if (e.code === 'Escape' && (appMode === 'PLAYING' || appMode === 'PAUSED')) {
            if (appMode === 'PLAYING') {
                appMode = 'PAUSED';
                audio.setRainVolume(0);
                pauseScreen.classList.remove('hidden');
            } else {
                appMode = 'PLAYING';
                pauseScreen.classList.add('hidden');
            }
        }
    });

    document.getElementById('start-game-btn').addEventListener('click', () => {
        audio.init();
        if (localStorage.getItem('vyothara_tutorial_done') !== '1') {
            tutorialReturnTo = 'LEVELS';
            showLoadingThen('FLIGHT TRAINING...', () => startLevel('level_0', false));
        } else {
            showLoadingThen('CHARTING THE REALMS...', openLevelMap);
        }
    });

    const tutHelpBtn = document.getElementById('tutorial-help-btn');
    if (tutHelpBtn) {
        tutHelpBtn.addEventListener('click', () => {
            audio.init();
            tutorialReturnTo = 'MENU';
            showLoadingThen('FLIGHT TRAINING...', () => startLevel('level_0', false));
        });
    }
    document.getElementById('options-btn').addEventListener('click', () => {
        audio.init(); hideAllScreens(); optionsScreen.classList.remove('hidden');
    });
    document.getElementById('options-close-btn').addEventListener('click', () => {
        hideAllScreens(); menuScreen.classList.remove('hidden');
    });
    qualityToggleBtn.addEventListener('click', () => {
        highQuality = !highQuality;
        manualQualityChoice = true;
        _lowFpsStreak = 0;
        try {
            localStorage.setItem('vyothara_quality', highQuality ? 'high' : 'balanced');
            localStorage.setItem('vyothara_quality_manual', '1');
        } catch (_) {}
        qualityToggleBtn.textContent = highQuality ? 'HIGH' : 'BALANCED';
        updateViewportSize();
    });
    document.getElementById('reset-progress-btn').addEventListener('click', () => {
        if (document.getElementById('reset-warning-modal')) return;

        const overlay = document.createElement('div');
        overlay.id = 'reset-warning-modal';
        overlay.style.cssText = 'position:fixed;inset:0;z-index:9999;display:flex;align-items:center;justify-content:center;background:rgba(6,10,18,0.82);backdrop-filter:blur(6px);padding:20px;';
        overlay.innerHTML = `
            <div style="max-width:380px;width:100%;background:linear-gradient(160deg,#181f2e,#0d121c);border:1.5px solid rgba(250,204,21,0.45);border-radius:14px;padding:24px 22px;text-align:center;color:#f1f5f9;box-shadow:0 20px 50px rgba(0,0,0,0.65);font-family:inherit;">
                <div style="font-size:11px;letter-spacing:0.22em;color:#f87171;font-weight:700;margin-bottom:6px;">WARNING</div>
                <div style="font-size:20px;font-weight:800;letter-spacing:0.08em;color:#fef08a;margin-bottom:12px;">RESET ALL PROGRESS?</div>
                <p style="font-size:13px;line-height:1.55;color:#cbd5e1;margin:0 0 20px;">
                    This will permanently erase all level stars, Unbroken awards, coins, purchased UFOs, and thruster flames. This cannot be undone.
                </p>
                <div style="display:flex;gap:10px;justify-content:center;">
                    <button id="reset-cancel-btn" style="flex:1;padding:11px 14px;border-radius:8px;border:1px solid rgba(255,255,255,0.22);background:rgba(255,255,255,0.08);color:#e2e8f0;font-weight:700;letter-spacing:0.08em;cursor:pointer;">CANCEL</button>
                    <button id="reset-confirm-btn" style="flex:1;padding:11px 14px;border-radius:8px;border:1px solid #ef4444;background:linear-gradient(135deg,#dc2626,#991b1b);color:#fff;font-weight:800;letter-spacing:0.08em;cursor:pointer;">RESET ALL</button>
                </div>
            </div>
        `;
        document.body.appendChild(overlay);

        overlay.querySelector('#reset-cancel-btn').addEventListener('click', () => overlay.remove());
        overlay.addEventListener('click', (e) => { if (e.target === overlay) overlay.remove(); });

        overlay.querySelector('#reset-confirm-btn').addEventListener('click', () => {
            bestLevel1Stars = 0;
            localStorage.removeItem('itf_l1_stars');
            localStorage.removeItem('vyothara_last_level');
            localStorage.removeItem('vyothara_tutorial_done');
            for (let i = 1; i <= Math.max(loadedLevelCount, 20); i++) {
                localStorage.removeItem(`itf_level_${i}_stars`);
                localStorage.removeItem(`itf_level_${i}_unbroken`);
            }
            if (window.VyotharaShop && typeof window.VyotharaShop.resetAll === 'function') {
                window.VyotharaShop.resetAll();
            }
            buildUFO();
            currentLevelId = 'level_1';
            overlay.remove();

            const btn = document.getElementById('reset-progress-btn');
            const prevLabel = btn.textContent;
            btn.textContent = 'ALL CLEARED';
            setTimeout(() => { btn.textContent = prevLabel; }, 1600);
        });
    });
    document.getElementById('privacy-btn').addEventListener('click', () => {
        hideAllScreens(); privacyScreen.classList.remove('hidden');
    });
    document.getElementById('privacy-close-btn').addEventListener('click', () => {
        hideAllScreens(); menuScreen.classList.remove('hidden');
    });
    document.getElementById('quit-btn').addEventListener('click', () => {
        hideAllScreens(); quitScreen.classList.remove('hidden');
    });
    document.getElementById('quit-return-btn').addEventListener('click', () => {
        hideAllScreens(); menuScreen.classList.remove('hidden');
    });
    document.getElementById('level-back-btn').addEventListener('click', returnToMainMenuWithLoading);

    const toggleSound = (e) => {
        e.stopPropagation(); audio.init(); audio.toggle(); updateSoundButtons();
    };
    hudSoundBtn.addEventListener('click', toggleSound);
    menuSoundBtn.addEventListener('click', toggleSound);

    // Music Volume (- / slider / +) row inside Options
    if (menuSoundBtn && !document.getElementById('music-vol-row')) {
        const soundRow = menuSoundBtn.parentElement;
        if (soundRow && soundRow.parentElement) {
            const row = document.createElement('div');
            row.id = 'music-vol-row';
            row.className = soundRow.className;
            row.style.gap = '10px';
            const pct = Math.round(audio.musicVolume * 100);
            row.innerHTML = `
                <span>MUSIC VOLUME</span>
                <div style="display:flex;align-items:center;gap:8px;">
                    <button id="music-vol-down" type="button" style="width:28px;height:28px;border-radius:6px;border:1px solid rgba(255,255,255,0.28);background:rgba(255,255,255,0.1);color:#fff;font-weight:700;cursor:pointer;">−</button>
                    <input id="music-vol-slider" type="range" min="0" max="100" step="5" value="${pct}" style="width:96px;accent-color:#facc15;cursor:pointer;">
                    <button id="music-vol-up" type="button" style="width:28px;height:28px;border-radius:6px;border:1px solid rgba(255,255,255,0.28);background:rgba(255,255,255,0.1);color:#fff;font-weight:700;cursor:pointer;">+</button>
                    <span id="music-vol-label" style="min-width:38px;text-align:right;font-size:12px;opacity:0.9;">${pct}%</span>
                </div>
            `;
            soundRow.parentElement.insertBefore(row, soundRow.nextSibling);

            const slider = row.querySelector('#music-vol-slider');
            const label = row.querySelector('#music-vol-label');
            const applyVol = (val) => {
                const clamped = Math.max(0, Math.min(100, val));
                slider.value = String(clamped);
                label.textContent = `${clamped}%`;
                audio.setMusicVolume(clamped / 100);
            };
            slider.addEventListener('input', () => applyVol(parseInt(slider.value, 10)));
            row.querySelector('#music-vol-down').addEventListener('click', () => applyVol(parseInt(slider.value, 10) - 10));
            row.querySelector('#music-vol-up').addEventListener('click', () => applyVol(parseInt(slider.value, 10) + 10));
        }
    }

    

    const openPausePanel = () => {
        if (appMode !== 'PLAYING' && appMode !== 'READY') return;
        appMode = 'PAUSED';
        audio.setRainVolume(0);
        const meta = activeLevel && activeLevel.constructor.META;
        const ey = pauseScreen.querySelector('.menu-eyebrow');
        if (ey && meta) ey.textContent = `CHAPTER ${meta.number} • ${meta.title.toUpperCase()}`;
        pauseScreen.classList.remove('hidden');
    };

    let _lastMenuBackAt = 0;
    const showExitToast = () => {
        let toast = document.getElementById('android-exit-toast');
        if (!toast) {
            toast = document.createElement('div');
            toast.id = 'android-exit-toast';
            toast.textContent = 'Press back again to exit';
            toast.style.cssText = 'position:fixed;left:50%;bottom:28px;transform:translateX(-50%);z-index:10000;'
                + 'background:rgba(10,14,24,0.9);color:#f8fafc;border:1px solid rgba(255,255,255,0.22);'
                + 'padding:9px 18px;border-radius:999px;font-size:13px;letter-spacing:0.06em;'
                + 'pointer-events:none;opacity:0;transition:opacity 0.2s ease;box-shadow:0 8px 24px rgba(0,0,0,0.45);';
            document.body.appendChild(toast);
        }
        toast.style.opacity = '1';
        clearTimeout(toast._hideTimer);
        toast._hideTimer = setTimeout(() => { toast.style.opacity = '0'; }, 1800);
    };

    const pushBackGuard = () => {
        try { history.pushState({ vyotharaGuard: true }, ''); } catch (_) {}
    };

    // Android Back Button -> contextual navigation across all screens
    window.addEventListener('popstate', () => {
        // 1. Close Reset Warning modal if open
        const resetModal = document.getElementById('reset-warning-modal');
        if (resetModal) {
            resetModal.remove();
            pushBackGuard();
            return;
        }

        // 2. Gameplay -> Pause; Pause -> Resume
        if (appMode === 'PLAYING' || appMode === 'READY') {
            openPausePanel();
            pushBackGuard();
            return;
        }
        if (appMode === 'PAUSED') {
            pauseScreen.classList.add('hidden');
            enterAndroidFullscreenLandscape();
            appMode = 'PLAYING';
            pushBackGuard();
            return;
        }

        // 3. Shop -> World Atlas
        if (appMode === 'SHOP') {
            openLevelMap();
            pushBackGuard();
            return;
        }

        // 4. World Atlas -> Main Menu
        if (appMode === 'LEVELS') {
            returnToMainMenuWithLoading();
            pushBackGuard();
            return;
        }

        // 5. Crash / Victory -> World Atlas
        if (appMode === 'CRASHED' || appMode === 'VICTORY') {
            returnToAtlasWithLoading();
            pushBackGuard();
            return;
        }

        // 6. Options / Privacy / Quit sub-screens -> Main Menu
        const inMenuSubscreen = !optionsScreen.classList.contains('hidden')
            || !privacyScreen.classList.contains('hidden')
            || !quitScreen.classList.contains('hidden');
        if (inMenuSubscreen) {
            hideAllScreens();
            menuScreen.classList.remove('hidden');
            pushBackGuard();
            return;
        }

        // 7. Main Menu -> Double-press Back within 2s to exit
        if (appMode === 'MENU') {
            const now = Date.now();
            if (now - _lastMenuBackAt < 2000) {
                try { window.close(); } catch (_) {}
                history.back();
                return;
            }
            _lastMenuBackAt = now;
            showExitToast();
            pushBackGuard();
            return;
        }

        // Ignore back during LOADING / OUTRO / EXPLODING
        pushBackGuard();
    });

    // If Android Back exited fullscreen during gameplay, pause instead of letting the player crash
    const onFsExit = () => {
        const isFs = !!(document.fullscreenElement || document.webkitFullscreenElement);
        if (!isFs && appMode === 'PLAYING') {
            openPausePanel();
        }
    };
    document.addEventListener('fullscreenchange', onFsExit);
    document.addEventListener('webkitfullscreenchange', onFsExit);

    // Block Android notification media pause controls & silence all audio when backgrounded/closed
    audio.lockMediaSession();
    const handleBackground = () => {
        if (appMode === 'PLAYING') openPausePanel();
        audio.suspendAllAudio();
    };
    document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
            handleBackground();
        } else {
            audio.lockMediaSession();
            audio.resumeForegroundAudio();
        }
    });
    window.addEventListener('pagehide', handleBackground);
    window.addEventListener('beforeunload', handleBackground);

    

    document.getElementById('resume-btn').addEventListener('click', () => {
        enterAndroidFullscreenLandscape();
        pauseScreen.classList.add('hidden');
        appMode = 'PLAYING';
    });
    document.getElementById('pause-restart-btn').addEventListener('click', () => { levelRetries++; startLevel1(false); });
    document.getElementById('pause-levels-btn').addEventListener('click', returnToAtlasWithLoading);
    respawnCpBtn.addEventListener('click', () => { levelRetries++; startLevel1(true); });
    document.getElementById('crash-restart-btn').addEventListener('click', () => { levelRetries++; startLevel1(false); });
    const crashLevelsBtn = document.getElementById('crash-levels-btn');
    if (crashLevelsBtn) {
        crashLevelsBtn.addEventListener('click', returnToAtlasWithLoading);
    }
    document.getElementById('victory-replay-btn').addEventListener('click', () => { levelRetries = 0; startLevel1(false); });

    const mapShopBtn = document.getElementById('map-shop-btn');
    if (mapShopBtn) mapShopBtn.addEventListener('click', openShopScreen);

    
    const shopBackBtn = document.getElementById('shop-back-btn');
    if (shopBackBtn) shopBackBtn.addEventListener('click', openLevelMap);
    document.querySelectorAll('.shop-tab-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            if (window.VyotharaShop) window.VyotharaShop.setTab(btn.dataset.tab, () => buildUFO());
        });
    });
    document.getElementById('victory-levels-btn').addEventListener('click', returnToAtlasWithLoading);

    const handleViewportChange = () => {
        updateViewportSize();
        if (appMode === 'LEVELS') {
            renderPaperMap(false);
            prewarmAllAtlasCards();
            updateAtlasMusic();
        }
    };
    window.addEventListener('resize', handleViewportChange);
    window.addEventListener('orientationchange', () => {
        setTimeout(handleViewportChange, 180);
    });
    document.addEventListener('fullscreenchange', () => {
        setTimeout(handleViewportChange, 120);
    });
    document.addEventListener('webkitfullscreenchange', () => {
        setTimeout(handleViewportChange, 120);
    });
}

function playIntro() {
    const screen = document.getElementById('intro-screen');
    if (!screen) return;
    const timers = [];
    let done = false;

    function finish() {
        if (done) return;
        done = true;
        timers.forEach(clearTimeout);

        // Unlock browser audio & enter Android landscape fullscreen on first tap
        audio.init();
        enterAndroidFullscreenLandscape();

        screen.classList.add('out');
        setTimeout(() => {
            window.removeEventListener('keydown', skip, true);
            screen.remove();
        }, 650);

        // If already cached on device and finished during intro, go straight to Main Menu
        if (_bootPreloadPct >= 100) {
            appMode = 'MENU';
            if (loadingScreen) loadingScreen.classList.add('hidden');
            if (menuScreen) {
                menuScreen.classList.remove('hidden');
                menuScreen.classList.add('menu-ready');
            }
            audio.startMenuMusic();
            return;
        }

        // First-time download: show the 2D UFO loading screen until all assets finish caching
        appMode = 'LOADING';
        if (menuScreen) menuScreen.classList.add('hidden');
        if (loadingQuote) loadingQuote.textContent = MAP_QUOTES[Math.floor(Math.random() * MAP_QUOTES.length)];
        if (loadingBarFill) loadingBarFill.style.width = `${_bootPreloadPct}%`;
        if (loadingLabel) loadingLabel.textContent = `${_bootPreloadLabel} ${_bootPreloadPct}%`;
        if (loadingScreen) loadingScreen.classList.remove('hidden');

        const enterMainMenu = () => {
            if (loadingBarFill) loadingBarFill.style.width = '100%';
            if (loadingLabel) loadingLabel.textContent = 'REALMS READY 100%';
            setTimeout(() => {
                appMode = 'MENU';
                if (menuScreen) {
                    menuScreen.classList.remove('hidden');
                    menuScreen.classList.add('menu-ready');
                }
                audio.startMenuMusic();
                requestAnimationFrame(() => {
                    requestAnimationFrame(() => {
                        if (loadingScreen) loadingScreen.classList.add('hidden');
                    });
                });
            }, 280);
        };

        Promise.resolve(_bootPreloadPromise).then(enterMainMenu);
    }

    function skip(e) {
        e.preventDefault();
        e.stopImmediatePropagation();
        finish();
    }

    // Start logo animation once decoded & 3D scene warms up, then show TAP TO START
    const logoReady = screen.querySelector('img').decode().catch(() => {});
    const warmUp = new Promise(resolve => timers.push(setTimeout(resolve, 500)));

    Promise.all([logoReady, warmUp]).then(() => {
        if (done) return;
        requestAnimationFrame(() => screen.classList.add('cut'));
        timers.push(setTimeout(() => {
            if (!done) screen.classList.add('ready');
        }, 1700));
    });

    screen.addEventListener('click', finish);
    screen.addEventListener('touchend', finish, { passive: true });
    window.addEventListener('keydown', skip, true);
}

window.addEventListener('load', () => {
    try { history.pushState({ vyotharaGuard: true }, ''); } catch (_) {}
    if (localStorage.getItem('vyothara_sound') === '0') {
        audio.enabled = false;
    }
    initScene();
    bindEvents();
    if (qualityToggleBtn) qualityToggleBtn.textContent = highQuality ? 'HIGH' : 'BALANCED';
    updateSoundButtons();
    if (window.VyotharaShop) window.VyotharaShop.updateCoinDisplays();
    if (menuScreen) menuScreen.classList.add('hidden');
    _bootPreloadPromise = preloadAllGameAssets();
    clock.start();
    animate();
    playIntro();
});
