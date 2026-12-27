/**
 * ============================================================================
 * VYOTHARA — COIN, 3D VESSEL BUILDER & HANGAR SHOP SYSTEM (js/shop.js)
 * Builds 5 genuinely distinct 3D UFOs + 5 thruster flames, renders live 3D
 * spinning previews in the shop, and equips the exact mesh for every level.
 * ============================================================================
 */
window.VyotharaShop = (() => {
    const STORAGE_KEY = 'vyothara_shop_v1';

    const UFOS = [
        {
            id: 'classic',
            name: 'Aether Mk.I',
            desc: 'Classic silver-steel saucer with glass dome and cyan telemetry.',
            price: 0,
            physics: { gravity: -13.2, boost: 5.40, maxFall: -7.8, maxRise: 6.4, weightLabel: 'BALANCED', weightPct: 55 },
            colors: { upper: 0xb6c6d6, rim: 0x7c8f9e, lower: 0x627382, dome: 0x101824, core: 0x6ee7ff, bulbHue: 0.52, style: 'classic' }
        },
        {
            id: 'solar',
            name: 'Solaris Gold',
            desc: 'Bell-curved retro saucer with 3 landing pods, porthole turret & spire.',
            price: 750,
            physics: { gravity: -14.8, boost: 5.85, maxFall: -8.3, maxRise: 6.6, weightLabel: 'HEAVY', weightPct: 78 },
            colors: { upper: 0xe6b94c, rim: 0xfff0b3, lower: 0x8f6218, dome: 0x241608, core: 0xffd24d, bulbHue: 0.11, style: 'solar' }
        },
        {
            id: 'obsidian',
            name: 'Void Phantom',
            desc: 'Knife-edge stealth disc with a stepped angular cabin & crimson slit.',
            price: 1500,
            physics: { gravity: -11.4, boost: 4.95, maxFall: -7.0, maxRise: 6.0, weightLabel: 'FEATHERLIGHT', weightPct: 28 },
            colors: { upper: 0x1b1f29, rim: 0x353c4f, lower: 0x0f1218, dome: 0x12060a, core: 0xff2e55, bulbHue: 0.97, style: 'phantom' }
        },
        {
            id: 'crystal',
            name: 'Celestial Prism',
            desc: '1950s vertical-ribbed drum saucer with a rounded porthole cupola.',
            price: 2250,
            physics: { gravity: -12.2, boost: 5.15, maxFall: -7.4, maxRise: 6.2, weightLabel: 'LIGHT', weightPct: 42 },
            colors: { upper: 0xf2ecee, rim: 0xe8b282, lower: 0xb8a4ad, dome: 0x241422, core: 0xff9ec4, bulbHue: 0.92, style: 'prism' }
        },
        {
            id: 'nova',
            name: 'Astral Sovereign',
            desc: 'Observatory-dome mothership with a recessed glowing window gallery.',
            price: 3500,
            physics: { gravity: -15.6, boost: 6.10, maxFall: -8.6, maxRise: 6.8, weightLabel: 'MOTHERSHIP', weightPct: 92 },
            colors: { upper: 0x2c2459, rim: 0x9b72f2, lower: 0x171236, dome: 0x100826, core: 0xd98cff, bulbHue: 0.78, style: 'sovereign' }
        }
    ];

    const FLAMES = [
        {
            id: 'amber',
            name: 'Solar Flare',
            desc: 'Turbulent golden-orange rocket fire with roaring flame tongues.',
            price: 0,
            styleId: 0,
            outer: 0xd93800, mid: 0xff8811, inner: 0xfff7cc, light: 0xff8c2b, ring: 0xffaa33,
            sparkInner: 'rgba(255,250,210,1)', sparkMid: 'rgba(255,145,36,0.85)', sparkOuter: 'rgba(220,52,10,0)'
        },
        {
            id: 'cyan',
            name: 'Ion Plasma',
            desc: 'High-velocity electric cyan jet with pulsing Mach shock rings.',
            price: 500,
            styleId: 1,
            outer: 0x0055ff, mid: 0x00d4ff, inner: 0xf0ffff, light: 0x38e0ff, ring: 0x55ecff,
            sparkInner: 'rgba(235,255,255,1)', sparkMid: 'rgba(0,195,255,0.85)', sparkOuter: 'rgba(0,90,220,0)'
        },
        {
            id: 'emerald',
            name: 'Verdant Nova',
            desc: 'Swirling emerald-jade alchemy fire with billowing wisps.',
            price: 900,
            styleId: 2,
            outer: 0x067a38, mid: 0x1ee678, inner: 0xe6fff0, light: 0x38f288, ring: 0x52ff9a,
            sparkInner: 'rgba(220,255,235,1)', sparkMid: 'rgba(24,215,110,0.85)', sparkOuter: 'rgba(10,140,60,0)'
        },
        {
            id: 'violet',
            name: 'Nebula Pulse',
            desc: 'Cosmic violet-magenta plasma with twisting energy ribbons.',
            price: 1400,
            styleId: 3,
            outer: 0x5e0fd9, mid: 0xd43bff, inner: 0xffe6ff, light: 0xc25eff, ring: 0xd685ff,
            sparkInner: 'rgba(255,230,255,1)', sparkMid: 'rgba(175,65,255,0.85)', sparkOuter: 'rgba(95,15,190,0)'
        },
        {
            id: 'crimson',
            name: 'Inferno Core',
            desc: 'Roaring ruby-crimson afterburner with jagged hellfire edges.',
            price: 2000,
            styleId: 4,
            outer: 0x990018, mid: 0xff1e3c, inner: 0xffe0b8, light: 0xff3855, ring: 0xff5972,
            sparkInner: 'rgba(255,230,235,1)', sparkMid: 'rgba(240,35,65,0.85)', sparkOuter: 'rgba(160,10,25,0)'
        }
    ];

    /** Builds a volumetric 3-plane GLSL animated flame (zero geometric cone edges!) */
    function _createRealisticFlame(f) {
        const flameGroup = new THREE.Group();
        flameGroup.position.set(0, -0.22, 0);

        const uniforms = {
            uTime: { value: 0 },
            uFlare: { value: 0.45 },
            uStyle: { value: f.styleId || 0 },
            uColorOuter: { value: new THREE.Color(f.outer) },
            uColorMid: { value: new THREE.Color(f.mid || f.outer) },
            uColorInner: { value: new THREE.Color(f.inner) }
        };

        const mat = new THREE.ShaderMaterial({
            uniforms,
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
            side: THREE.DoubleSide,
            vertexShader: `
                varying vec2 vUv;
                void main() {
                    vUv = uv;
                    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
                }
            `,
            fragmentShader: `
                uniform float uTime;
                uniform float uFlare;
                uniform float uStyle;
                uniform vec3 uColorOuter;
                uniform vec3 uColorMid;
                uniform vec3 uColorInner;
                varying vec2 vUv;

                float hash(vec2 p) {
                    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
                }
                float noise(vec2 p) {
                    vec2 i = floor(p);
                    vec2 f = fract(p);
                    f = f * f * (3.0 - 2.0 * f);
                    return mix(
                        mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
                        mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
                        f.y
                    );
                }
                float fbm(vec2 p) {
                    float v = 0.0;
                    float a = 0.55;
                    for (int i = 0; i < 4; i++) {
                        v += a * noise(p);
                        p *= 2.05;
                        a *= 0.5;
                    }
                    return v;
                }

                void main() {
                    // y = 0 at nozzle top, y = 1 at flame tip
                    float y = 1.0 - vUv.y;
                    float x = (vUv.x - 0.5) * 2.0;

                    float speed = (uStyle == 1.0) ? 14.0 : ((uStyle == 4.0) ? 12.0 : 9.0);
                    float sway = sin(uTime * 11.0 + y * 6.0) * 0.10 * y;
                    if (uStyle == 3.0) {
                        // Nebula Pulse: twisting energy ribbon
                        sway = sin(y * 12.0 - uTime * 14.0) * 0.22 * y;
                    } else if (uStyle == 2.0) {
                        // Verdant Nova: wider billowing wisp
                        sway = sin(y * 7.0 - uTime * 7.5) * 0.18 * y;
                    }

                    float n = fbm(vec2((x + sway) * 2.8, y * 4.2 - uTime * speed));
                    float n2 = fbm(vec2(x * 5.2, y * 7.5 - uTime * (speed * 1.35)));

                    // Taper width naturally from nozzle to licking tip
                    float width = mix(0.68, 0.04, pow(y, 0.78));
                    if (uStyle == 1.0) width *= 0.72; // Tight plasma jet
                    if (uStyle == 4.0) width *= 1.18; // Wide roaring afterburner

                    float radial = abs(x + sway) / max(0.05, width);
                    float body = 1.0 - smoothstep(0.15, 1.15, radial + (n - 0.45) * 0.85);

                    // Flame tip flicker
                    float tipCut = 1.0 - smoothstep(0.45, 1.0, y + (n2 - 0.45) * 0.42);
                    float nozzleFade = smoothstep(0.0, 0.09, y);
                    float alpha = body * tipCut * nozzleFade;

                    // Style 1 (Ion Plasma): pulsing Mach shock diamonds along the jet
                    float shock = 0.0;
                    if (uStyle == 1.0) {
                        shock = pow(max(0.0, sin(y * 24.0 - uTime * 22.0)), 6.0) * (1.0 - radial) * (1.0 - y);
                    }

                    float heat = clamp((1.0 - y * 0.85) * (1.0 - radial * 0.7) + n * 0.35 + shock * 0.9, 0.0, 1.0);
                    vec3 col = mix(uColorOuter, uColorMid, smoothstep(0.18, 0.58, heat));
                    col = mix(col, uColorInner, smoothstep(0.62, 0.94, heat));

                    // Boost brightness on tap
                    alpha = clamp(alpha * (0.95 + uFlare * 0.65), 0.0, 1.0);
                    if (alpha < 0.01) discard;
                    gl_FragColor = vec4(col * (1.15 + uFlare * 0.45), alpha);
                }
            `
        });

        // 3 intersecting planes so the flame looks volumetric from any 3D angle
        const planeGeo = new THREE.PlaneGeometry(1.15, 1.85);
        planeGeo.translate(0, -0.925, 0);
        for (let i = 0; i < 3; i++) {
            const p = new THREE.Mesh(planeGeo, mat);
            p.rotation.y = (i / 3) * Math.PI;
            flameGroup.add(p);
        }

        const rocketLight = new THREE.PointLight(f.light, 1.5, 8.0);
        rocketLight.position.set(0, -0.55, 0);
        flameGroup.add(rocketLight);

        return {
            flameGroup,
            rocketLight,
            update(time, flare) {
                uniforms.uTime.value = time;
                uniforms.uFlare.value = flare;
            }
        };
    }

    function loadState() {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (raw) {
                const parsed = JSON.parse(raw);
                const ownedUfos = Array.isArray(parsed.ownedUfos) && parsed.ownedUfos.length ? parsed.ownedUfos : ['classic'];
                if (!ownedUfos.includes('classic')) ownedUfos.unshift('classic');
                const ownedFlames = Array.isArray(parsed.ownedFlames) && parsed.ownedFlames.length ? parsed.ownedFlames : ['amber'];
                if (!ownedFlames.includes('amber')) ownedFlames.unshift('amber');
                return {
                    coins: Math.max(0, Math.floor(Number(parsed.coins) || 0)),
                    ownedUfos,
                    ownedFlames,
                    equippedUfo: ownedUfos.includes(parsed.equippedUfo) ? parsed.equippedUfo : 'classic',
                    equippedFlame: ownedFlames.includes(parsed.equippedFlame) ? parsed.equippedFlame : 'amber'
                };
            }
        } catch (_) {}
        return {
            coins: 0,
            ownedUfos: ['classic'],
            ownedFlames: ['amber'],
            equippedUfo: 'classic',
            equippedFlame: 'amber'
        };
    }

    let state = loadState();
    window.addEventListener('pagehide', save);
    document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden') save();
    });
    let activeTab = 'ufos';
    const previewCache = {};
    let previewCamera = null;
    let isPurchasing = false;
    let modalPreview = null;

    function openPreviewModal(isUfo, item) {
        closePreviewModal();
        const modal = document.createElement('div');
        modal.id = 'shop-preview-modal';
        const weightNote = isUfo && item.physics
            ? `Weight: <strong style="color:#fde047">${item.physics.weightLabel}</strong>`
            : 'Thruster Plume Preview';

        modal.innerHTML = `
            <div class="shop-preview-torn-panel">
                <div class="shop-preview-head">
                    <div class="shop-preview-title">${item.name.toUpperCase()}</div>
                    <button class="shop-preview-close" aria-label="Close">✕</button>
                </div>
                <div class="shop-preview-stage">
                    <canvas id="shop-modal-canvas" width="480" height="260"></canvas>
                    <div class="shop-preview-controls-hint">DRAG TO ROTATE • SCROLL / PINCH TO ZOOM</div>
                    <div class="shop-zoom-controls">
                        <button type="button" data-zoom="-0.45">+</button>
                        <button type="button" data-zoom="0.45">−</button>
                    </div>
                </div>
                <div class="shop-preview-meta">
                    <span>${item.desc}</span>
                    <span style="white-space:nowrap">${weightNote}</span>
                </div>
            </div>
        `;
        document.body.appendChild(modal);

        const stage = modal.querySelector('.shop-preview-stage');
        const canvas = modal.querySelector('#shop-modal-canvas');
        const ufoObj = isUfo ? item : getEquippedUfo();
        const flameObj = isUfo ? getEquippedFlame() : item;

        modalPreview = {
            isUfo, ufoObj, flameObj, canvas,
            rotY: 0.4, rotX: isUfo ? 0.28 : 0.08,
            zoom: isUfo ? 3.8 : 3.4,
            dragging: false, lastX: 0, lastY: 0, pinchDist: 0
        };

        modal.querySelector('.shop-preview-close').addEventListener('click', closePreviewModal);
        modal.addEventListener('click', (e) => { if (e.target === modal) closePreviewModal(); });
        modal.querySelectorAll('.shop-zoom-controls button').forEach(b => {
            b.addEventListener('click', (e) => {
                e.stopPropagation();
                modalPreview.zoom = Math.max(2.1, Math.min(6.2, modalPreview.zoom + parseFloat(b.dataset.zoom)));
            });
        });

        stage.addEventListener('pointerdown', (e) => {
            modalPreview.dragging = true;
            modalPreview.lastX = e.clientX;
            modalPreview.lastY = e.clientY;
            stage.setPointerCapture(e.pointerId);
        });
        stage.addEventListener('pointermove', (e) => {
            if (!modalPreview || !modalPreview.dragging) return;
            modalPreview.rotY += (e.clientX - modalPreview.lastX) * 0.012;
            modalPreview.rotX = Math.max(-0.9, Math.min(1.1, modalPreview.rotX + (e.clientY - modalPreview.lastY) * 0.01));
            modalPreview.lastX = e.clientX;
            modalPreview.lastY = e.clientY;
        });
        stage.addEventListener('pointerup', () => { if (modalPreview) modalPreview.dragging = false; });
        stage.addEventListener('wheel', (e) => {
            e.preventDefault();
            modalPreview.zoom = Math.max(2.1, Math.min(6.2, modalPreview.zoom + e.deltaY * 0.0025));
        }, { passive: false });
        stage.addEventListener('touchmove', (e) => {
            if (e.touches.length === 2 && modalPreview) {
                const dx = e.touches[0].clientX - e.touches[1].clientX;
                const dy = e.touches[0].clientY - e.touches[1].clientY;
                const dist = Math.hypot(dx, dy);
                if (modalPreview.pinchDist > 0) {
                    modalPreview.zoom = Math.max(2.1, Math.min(6.2, modalPreview.zoom - (dist - modalPreview.pinchDist) * 0.012));
                }
                modalPreview.pinchDist = dist;
            }
        }, { passive: true });
        stage.addEventListener('touchend', () => { if (modalPreview) modalPreview.pinchDist = 0; });
    }

    function closePreviewModal() {
        const el = document.getElementById('shop-preview-modal');
        if (el) el.remove();
        modalPreview = null;
    }

    function spawnUnlockBurst(x, y) {
        const ring = document.createElement('div');
        ring.className = 'shop-burst-ring';
        ring.style.left = `${x}px`;
        ring.style.top = `${y}px`;
        document.body.appendChild(ring);

        requestAnimationFrame(() => {
            ring.style.transform = 'translate(-50%, -50%) scale(5.2)';
            ring.style.opacity = '0';
        });
        setTimeout(() => ring.remove(), 580);

        for (let i = 0; i < 12; i++) {
            const sp = document.createElement('div');
            sp.className = 'shop-burst-spark';
            sp.style.left = `${x}px`;
            sp.style.top = `${y}px`;
            document.body.appendChild(sp);

            const angle = (i / 12) * Math.PI * 2 + (Math.random() - 0.5) * 0.25;
            const dist = 42 + Math.random() * 44;
            requestAnimationFrame(() => {
                sp.style.transform = `translate(${Math.cos(angle) * dist}px, ${Math.sin(angle) * dist}px) scale(0.2)`;
                sp.style.opacity = '0';
            });
            setTimeout(() => sp.remove(), 580);
        }
    }

    function animateShopPurchase(targetEl, price, startCoins, onComplete) {
        const pill = document.querySelector('.shop-coin-pill');
        const countEl = document.getElementById('shop-coin-count');
        if (!pill || !targetEl) {
            onComplete();
            return;
        }

        const src = pill.getBoundingClientRect();
        const dst = targetEl.getBoundingClientRect();
        const startX = src.left + src.width * 0.5;
        const startY = src.top + src.height * 0.5;
        const endX = dst.left + dst.width * 0.5;
        const endY = dst.top + dst.height * 0.5;

        const coinCount = 7;
        const stepAmt = price / coinCount;
        let landed = 0;
        let shownCoins = startCoins;

        for (let i = 0; i < coinCount; i++) {
            const coin = document.createElement('div');
            coin.className = 'flying-coin';
            coin.textContent = '🪙';
            const jx = (Math.random() - 0.5) * 20;
            const jy = (Math.random() - 0.5) * 14;
            coin.style.left = `${startX + jx}px`;
            coin.style.top = `${startY + jy}px`;
            coin.style.opacity = '1';
            document.body.appendChild(coin);

            setTimeout(() => {
                if (window.vyotharaAudio) window.vyotharaAudio.playCoin();
                shownCoins = Math.max(startCoins - price, Math.round(shownCoins - stepAmt));
                if (countEl) countEl.textContent = shownCoins.toLocaleString();
                pill.classList.remove('spend-bump');
                void pill.offsetWidth;
                pill.classList.add('spend-bump');
                setTimeout(() => pill.classList.remove('spend-bump'), 120);

                coin.style.transform = `translate(${endX - (startX + jx)}px, ${endY - (startY + jy)}px) scale(0.8)`;
                coin.style.opacity = '0.25';
            }, 30 + i * 65);

            setTimeout(() => {
                coin.remove();
                landed++;
                if (landed === coinCount) {
                    spawnUnlockBurst(endX, endY);
                    if (window.vyotharaAudio) window.vyotharaAudio.playGem();
                    onComplete();
                }
            }, 640 + i * 65);
        }
    }

    function save() {
        try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (_) {}
    }

    function getCoins() { return state.coins; }

    function addCoins(amount) {
        state.coins = Math.max(0, state.coins + Math.floor(amount));
        save();
        updateCoinDisplays();
        return state.coins;
    }

    function getEquippedUfo() {
        return UFOS.find(u => u.id === state.equippedUfo) || UFOS[0];
    }

    function getEquippedFlame() {
        return FLAMES.find(f => f.id === state.equippedFlame) || FLAMES[0];
    }

    /**
     * Builds the actual 3D mesh for any UFO + Flame combination.
     * Used BOTH in gameplay (every level) and in the live 3D Shop cards.
     */
    function buildUfoAssembly(ufoObj, flameObj) {
        const u = ufoObj.colors;
        const f = flameObj;
        const group = new THREE.Group();
        const rimLights = [];
        const spinRings = [];

        const matUpper = new THREE.MeshStandardMaterial({ color: u.upper, metalness: 0.78, roughness: 0.22 });
        const matRim = new THREE.MeshStandardMaterial({ color: u.rim, metalness: 0.86, roughness: 0.22 });
        const matLower = new THREE.MeshStandardMaterial({ color: u.lower, metalness: 0.72, roughness: 0.34 });
        const matDome = new THREE.MeshStandardMaterial({ color: u.dome, metalness: 0.35, roughness: 0.08, transparent: true, opacity: 0.86 });
        const matCore = new THREE.MeshBasicMaterial({ color: u.core });

        if (u.style === 'solar') {
            // 2. SOLARIS GOLD — Dark bronze-gold saucer with glowing amber energy rim, glass dome & spire
            const bellHull = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 1.08, 0.22, 32), matLower);
            bellHull.position.y = 0.04;
            group.add(bellHull);

            // Bright glowing golden energy ring around the outer edge
            const goldGlowRim = new THREE.Mesh(new THREE.TorusGeometry(1.08, 0.042, 10, 36), matCore);
            goldGlowRim.rotation.x = Math.PI / 2;
            goldGlowRim.position.y = -0.02;
            group.add(goldGlowRim);

            const basePlate = new THREE.Mesh(new THREE.CylinderGeometry(1.04, 0.48, 0.16, 32), matUpper);
            basePlate.position.y = -0.12;
            group.add(basePlate);

            // 3 golden landing pods underneath
            const podGeo = new THREE.SphereGeometry(0.15, 12, 10);
            for (let i = 0; i < 3; i++) {
                const a = (i / 3) * Math.PI * 2;
                const pod = new THREE.Mesh(podGeo, matRim);
                pod.position.set(Math.cos(a) * 0.58, -0.19, Math.sin(a) * 0.58);
                group.add(pod);
            }

            // Dark-bronze collar with glowing golden portholes
            const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.62, 0.14, 24), matDome);
            collar.position.y = 0.18;
            group.add(collar);

            const portGeo = new THREE.BoxGeometry(0.13, 0.06, 0.08);
            for (let i = 0; i < 8; i++) {
                const a = (i / 8) * Math.PI * 2;
                const port = new THREE.Mesh(portGeo, matCore);
                port.position.set(Math.cos(a) * 0.56, 0.18, Math.sin(a) * 0.56);
                port.rotation.y = -a + Math.PI / 2;
                group.add(port);
            }

            // Translucent smoked-glass dome + glowing solar core inside + antenna spire
            const dome = new THREE.Mesh(new THREE.SphereGeometry(0.46, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.55), matDome);
            dome.position.y = 0.22;
            group.add(dome);

            const sunCore = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 12), matCore);
            sunCore.position.y = 0.28;
            group.add(sunCore);

            const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.032, 0.18, 8), matCore);
            spire.position.y = 0.62;
            group.add(spire);

        } else if (u.style === 'phantom') {
            // 3. VOID PHANTOM — Knife-edge razor-flat stealth disc with angular stepped cabin
            const razorTop = new THREE.Mesh(new THREE.ConeGeometry(1.10, 0.14, 32), matUpper);
            razorTop.position.y = 0.07;
            group.add(razorTop);

            const razorBot = new THREE.Mesh(new THREE.ConeGeometry(1.10, 0.14, 32), matLower);
            razorBot.rotation.x = Math.PI;
            razorBot.position.y = -0.07;
            group.add(razorBot);

            // Sharp crimson edge ring
            const edgeGlow = new THREE.Mesh(new THREE.TorusGeometry(1.08, 0.024, 8, 36), matCore);
            edgeGlow.rotation.x = Math.PI / 2;
            group.add(edgeGlow);

            // Flat-topped trapezoidal stealth cabin (octagonal)
            const cabin = new THREE.Mesh(new THREE.CylinderGeometry(0.40, 0.62, 0.22, 8), matRim);
            cabin.position.y = 0.17;
            group.add(cabin);

            // Glowing crimson visor band around the cabin
            const visorBand = new THREE.Mesh(new THREE.CylinderGeometry(0.49, 0.55, 0.07, 8), matCore);
            visorBand.position.y = 0.19;
            group.add(visorBand);

            // Tiny stealth sensor nub on top
            const nub = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), matUpper);
            nub.position.y = 0.28;
            group.add(nub);

        } else if (u.style === 'prism') {
            // 4. CELESTIAL PRISM — Glowing Rose-Quartz Turbine Waist + Glass Bubble Dome
            // Inner glowing rose-pink core shining through 14 vertical rose-gold ribs
            const glowWaist = new THREE.Mesh(new THREE.CylinderGeometry(0.96, 0.96, 0.18, 28), matCore);
            glowWaist.position.y = 0.0;
            group.add(glowWaist);

            const ribGeo = new THREE.BoxGeometry(0.065, 0.21, 0.12);
            for (let i = 0; i < 14; i++) {
                const a = (i / 14) * Math.PI * 2;
                const rib = new THREE.Mesh(ribGeo, matRim);
                rib.position.set(Math.cos(a) * 1.0, 0.0, Math.sin(a) * 1.0);
                rib.rotation.y = -a + Math.PI / 2;
                group.add(rib);
            }

            // Sleek pearl-white upper & lower saucer decks framing the glowing turbine
            const topDeck = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 1.08, 0.12, 32), matUpper);
            topDeck.position.y = 0.15;
            group.add(topDeck);

            const botDeck = new THREE.Mesh(new THREE.CylinderGeometry(1.06, 0.44, 0.16, 32), matLower);
            botDeck.position.y = -0.16;
            group.add(botDeck);

            // Crisp rose-gold trim ring around the top shoulder
            const trimRing = new THREE.Mesh(new THREE.TorusGeometry(1.06, 0.036, 10, 36), matRim);
            trimRing.rotation.x = Math.PI / 2;
            trimRing.position.y = 0.10;
            group.add(trimRing);

            // Translucent dark-plum glass bubble dome with glowing rose-pink core inside
            const dome = new THREE.Mesh(new THREE.SphereGeometry(0.48, 26, 18, 0, Math.PI * 2, 0, Math.PI * 0.58), matDome);
            dome.position.y = 0.19;
            group.add(dome);

            const prismCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), matCore);
            prismCore.position.y = 0.30;
            group.add(prismCore);
            spinRings.push({ mesh: prismCore, rx: 0, ry: 2.2, rz: 0 });

        } else if (u.style === 'sovereign') {
            // 5. ASTRAL SOVEREIGN — Wide Observatory Dome with Recessed Window Gallery
            // Upper & lower flared lip rings framing the recessed window band
            const upperLip = new THREE.Mesh(new THREE.CylinderGeometry(0.86, 1.08, 0.10, 32), matUpper);
            upperLip.position.y = 0.11;
            group.add(upperLip);

            const lowerLip = new THREE.Mesh(new THREE.CylinderGeometry(1.08, 0.52, 0.16, 32), matLower);
            lowerLip.position.y = -0.12;
            group.add(lowerLip);

            // Recessed glowing violet window gallery + dark vertical mullions
            const galleryCore = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 0.92, 0.16, 28), matCore);
            galleryCore.position.y = 0.0;
            group.add(galleryCore);

            const mullionGeo = new THREE.BoxGeometry(0.07, 0.17, 0.12);
            for (let i = 0; i < 12; i++) {
                const a = (i / 12) * Math.PI * 2;
                const m = new THREE.Mesh(mullionGeo, matLower);
                m.position.set(Math.cos(a) * 0.94, 0.0, Math.sin(a) * 0.94);
                m.rotation.y = -a + Math.PI / 2;
                group.add(m);
            }

            // Wide smooth observatory dome with 4 meridian ribs
            const obsDome = new THREE.Mesh(new THREE.SphereGeometry(0.76, 28, 16, 0, Math.PI * 2, 0, Math.PI * 0.46), matDome);
            obsDome.scale.set(1.0, 0.62, 1.0);
            obsDome.position.y = 0.14;
            group.add(obsDome);

            for (let i = 0; i < 4; i++) {
                const arch = new THREE.Mesh(new THREE.TorusGeometry(0.76, 0.025, 6, 24, Math.PI), matRim);
                arch.scale.set(1.0, 0.62, 1.0);
                arch.position.y = 0.14;
                arch.rotation.y = (i / 4) * Math.PI;
                group.add(arch);
            }

        } else {
            // 1. AETHER MK.I — Classic sleek metallic saucer
            const upperHull = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 1.08, 0.24, 32), matUpper);
            upperHull.position.y = 0.08;
            group.add(upperHull);

            const rimFlange = new THREE.Mesh(new THREE.TorusGeometry(1.06, 0.075, 12, 36), matRim);
            rimFlange.rotation.x = Math.PI / 2;
            group.add(rimFlange);

            const lowerHull = new THREE.Mesh(new THREE.CylinderGeometry(1.04, 0.42, 0.22, 32), matLower);
            lowerHull.position.y = -0.11;
            group.add(lowerHull);

            const dome = new THREE.Mesh(new THREE.SphereGeometry(0.5, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.55), matDome);
            dome.position.y = 0.16;
            group.add(dome);

            const cockpitCore = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 12), matCore);
            cockpitCore.position.y = 0.22;
            group.add(cockpitCore);
        }

        // Rim telemetry lights (shared across all vessels)
        const bulbGeo = new THREE.SphereGeometry(0.055, 8, 8);
        for (let i = 0; i < 8; i++) {
            const angle = (i / 8) * Math.PI * 2;
            const mat = new THREE.MeshBasicMaterial({ color: u.core });
            const bulb = new THREE.Mesh(bulbGeo, mat);
            bulb.position.set(Math.cos(angle) * 0.92, -0.02, Math.sin(angle) * 0.92);
            group.add(bulb);
            rimLights.push({ mesh: bulb, mat, idx: i });
        }

        // Thruster Core Ring + Flame Cones
        const coreRing = new THREE.Mesh(
            new THREE.TorusGeometry(0.36, 0.055, 10, 24),
            new THREE.MeshBasicMaterial({ color: f.ring })
        );
        coreRing.rotation.x = Math.PI / 2;
        coreRing.position.y = -0.22;
        group.add(coreRing);

        const flameBuilt = _createRealisticFlame(f);
        const flameGroup = flameBuilt.flameGroup;
        const rocketLight = flameBuilt.rocketLight;
        group.add(flameGroup);

        const shieldMesh = new THREE.Mesh(
            new THREE.SphereGeometry(1.42, 22, 16),
            new THREE.MeshBasicMaterial({ color: u.core, transparent: true, opacity: 0.24, wireframe: true })
        );
        shieldMesh.visible = false;
        group.add(shieldMesh);

        group.userData.spinRings = spinRings;
        group.userData.updateFlame = flameBuilt.update;

        return { group, rimLights, coreRing, flameGroup, outerCone: null, innerCone: null, rocketLight, shieldMesh };
    }

    function updateCoinDisplays() {
        const val = state.coins.toLocaleString();
        const mapEl = document.getElementById('map-coin-count');
        const shopEl = document.getElementById('shop-coin-count');
        if (mapEl) mapEl.textContent = val;
        if (shopEl) shopEl.textContent = val;
    }

    function renderShop(onEquipChange) {
        updateCoinDisplays();
        const grid = document.getElementById('shop-grid');
        if (!grid) return;

        const isUfo = activeTab === 'ufos';
        const items = isUfo ? UFOS : FLAMES;
        const ownedList = isUfo ? state.ownedUfos : state.ownedFlames;
        const equippedId = isUfo ? state.equippedUfo : state.equippedFlame;

        document.querySelectorAll('.shop-tab-btn').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.tab === activeTab);
        });

        grid.innerHTML = '';
        items.forEach(item => {
            const owned = ownedList.includes(item.id);
            const equipped = equippedId === item.id;
            const canAfford = state.coins >= item.price;

            const card = document.createElement('div');
            card.className = `shop-item-card ${equipped ? 'equipped' : ''}`;
            card.dataset.itemId = item.id;
            const previewMarkup = isUfo
                ? `<div class="shop-swatch shop-3d-wrap"><canvas class="shop-preview-canvas" data-ufo-id="${item.id}" width="240" height="128"></canvas><span class="shop-inspect-hint">3D VIEW</span></div>`
                : `<div class="shop-swatch shop-3d-wrap"><canvas class="shop-preview-canvas" data-flame-id="${item.id}" width="240" height="128"></canvas><span class="shop-inspect-hint">3D VIEW</span></div>`;

            const weightMarkup = isUfo && item.physics
                ? `<div class="shop-weight-row"><span>${item.physics.weightLabel}</span><div class="shop-weight-bar"><div class="shop-weight-fill" style="width:${item.physics.weightPct}%"></div></div></div>`
                : '';

            card.innerHTML = `
                ${previewMarkup}
                <div class="shop-item-info">
                    <div class="shop-item-name">${item.name}</div>
                    <div class="shop-item-desc">${item.desc}</div>
                    ${weightMarkup}
                </div>
                <button class="shop-action-btn ${equipped ? 'is-equipped' : (owned ? 'is-owned' : (canAfford ? 'can-buy' : 'locked'))}">
                    ${equipped ? 'EQUIPPED' : (owned ? 'EQUIP' : `🪙 ${item.price}`)}
                </button>
            `;

            const previewWrap = card.querySelector('.shop-3d-wrap');
            if (previewWrap) {
                previewWrap.addEventListener('click', () => openPreviewModal(isUfo, item));
            }

            const btn = card.querySelector('.shop-action-btn');
            btn.addEventListener('click', () => {
                if (equipped || isPurchasing) return;
                if (owned) {
                    if (window.vyotharaAudio) window.vyotharaAudio.playStrike();
                    if (isUfo) state.equippedUfo = item.id;
                    else state.equippedFlame = item.id;
                    save();
                    if (typeof onEquipChange === 'function') onEquipChange();
                    renderShop(onEquipChange);
                } else if (state.coins >= item.price) {
                    isPurchasing = true;
                    const prevCoins = state.coins;
                    state.coins -= item.price;
                    ownedList.push(item.id);
                    if (isUfo) state.equippedUfo = item.id;
                    else state.equippedFlame = item.id;
                    save();

                    animateShopPurchase(card, item.price, prevCoins, () => {
                        isPurchasing = false;
                        if (typeof onEquipChange === 'function') onEquipChange();
                        renderShop(onEquipChange);
                        const unlockedCard = grid.querySelector(`.shop-item-card[data-item-id="${item.id}"]`);
                        if (unlockedCard) unlockedCard.classList.add('just-unlocked');
                    });
                }
            });

            grid.appendChild(card);
        });
    }

    /** Renders live spinning 3D previews of UFOs & realistic Thruster Flames in the Hangar Shop */
    function renderPreviews(renderer, dt, totalT) {
        if (modalPreview && modalPreview.canvas) {
            const mp = modalPreview;
            const cacheKey = `${mp.ufoObj.id}__${mp.flameObj.id}`;
            if (!previewCache[cacheKey]) {
                const pScene = new THREE.Scene();
                pScene.background = new THREE.Color(0x0c111b);
                pScene.add(new THREE.HemisphereLight(0xdbe8ff, 0x1a1e2e, 1.15));
                const key = new THREE.DirectionalLight(0xfff0d4, 1.3);
                key.position.set(3, 5, 4);
                pScene.add(key);
                const rim = new THREE.DirectionalLight(0x7aa8ff, 0.7);
                rim.position.set(-4, -2, -3);
                pScene.add(rim);
                const built = buildUfoAssembly(mp.ufoObj, mp.flameObj);
                pScene.add(built.group);
                previewCache[cacheKey] = { scene: pScene, built };
            }
            const entry = previewCache[cacheKey];
            const g = entry.built.group;
            if (!mp.dragging) mp.rotY += dt * 0.45;
            g.rotation.set(mp.rotX, mp.rotY, 0);
            g.position.set(0, mp.isUfo ? 0.12 : 0.42, 0);
            if (g.userData.updateFlame) g.userData.updateFlame(totalT, mp.isUfo ? 0.55 : 0.95);
            entry.built.flameGroup.scale.set(1.0, mp.isUfo ? 0.88 : 1.15, 1.0);

            if (!previewCamera) previewCamera = new THREE.PerspectiveCamera(38, 480 / 260, 0.1, 30);
            const pw = mp.canvas.width, ph = mp.canvas.height;
            previewCamera.aspect = pw / ph;
            previewCamera.position.set(0, mp.isUfo ? 0.35 : 0.1, mp.zoom);
            previewCamera.lookAt(0, mp.isUfo ? -0.05 : -0.35, 0);
            previewCamera.updateProjectionMatrix();

            const dpr = renderer.getPixelRatio();
            renderer.setScissorTest(true);
            renderer.setViewport(0, 0, pw / dpr, ph / dpr);
            renderer.setScissor(0, 0, pw / dpr, ph / dpr);
            renderer.render(entry.scene, previewCamera);
            renderer.setScissorTest(false);
            renderer.setViewport(0, 0, window.innerWidth, window.innerHeight);

            const ctx = mp.canvas.getContext('2d');
            const srcY = renderer.domElement.height - ph;
            ctx.drawImage(renderer.domElement, 0, srcY, pw, ph, 0, 0, pw, ph);
            return;
        }

        const canvases = document.querySelectorAll('.shop-preview-canvas');
        if (!canvases.length) return;

        if (!previewCamera) {
            previewCamera = new THREE.PerspectiveCamera(38, 240 / 128, 0.1, 30);
        }

        const isUfoTab = activeTab === 'ufos';
        if (isUfoTab) {
            previewCamera.position.set(0, 1.25, 4.15);
            previewCamera.lookAt(0, -0.15, 0);
        } else {
            // Frame lower on the thruster plume so the realistic fire is the star
            previewCamera.position.set(0, 0.35, 3.6);
            previewCamera.lookAt(0, -0.58, 0);
        }

        const eqUfo = getEquippedUfo();
        const eqFlame = getEquippedFlame();

        canvases.forEach(canvas => {
            const ufoObj = isUfoTab ? UFOS.find(u => u.id === canvas.dataset.ufoId) : eqUfo;
            const flameObj = isUfoTab ? eqFlame : FLAMES.find(f => f.id === canvas.dataset.flameId);
            if (!ufoObj || !flameObj) return;

            const cacheKey = `${ufoObj.id}__${flameObj.id}`;
            if (!previewCache[cacheKey]) {
                const pScene = new THREE.Scene();
                pScene.background = new THREE.Color(0x0f131d);
                pScene.add(new THREE.HemisphereLight(0xdbe8ff, 0x1a1e2e, 1.1));
                const key = new THREE.DirectionalLight(0xfff0d4, 1.25);
                key.position.set(3, 5, 4);
                pScene.add(key);
                const rim = new THREE.DirectionalLight(0x7aa8ff, 0.65);
                rim.position.set(-4, -2, -3);
                pScene.add(rim);

                const built = buildUfoAssembly(ufoObj, flameObj);
                built.group.position.set(0, 0.22, 0);
                pScene.add(built.group);
                previewCache[cacheKey] = { scene: pScene, built };
            }

            const entry = previewCache[cacheKey];
            const g = entry.built.group;
            g.rotation.y += dt * 0.9;
            g.position.y = 0.22 + Math.sin(totalT * 2.4) * 0.06;
            if (g.userData.spinRings) {
                g.userData.spinRings.forEach(r => {
                    r.mesh.rotation.x += r.rx * dt;
                    r.mesh.rotation.y += r.ry * dt;
                    r.mesh.rotation.z += r.rz * dt;
                });
            }
            if (g.userData.updateFlame) {
                g.userData.updateFlame(totalT, isUfoTab ? 0.45 : 0.85);
            }
            entry.built.flameGroup.scale.set(1.0, isUfoTab ? 0.82 : 1.08, 1.0);

            const pw = canvas.width, ph = canvas.height;
            const dpr = renderer.getPixelRatio();
            renderer.setScissorTest(true);
            renderer.setViewport(0, 0, pw / dpr, ph / dpr);
            renderer.setScissor(0, 0, pw / dpr, ph / dpr);
            renderer.render(entry.scene, previewCamera);
            renderer.setScissorTest(false);
            renderer.setViewport(0, 0, window.innerWidth, window.innerHeight);

            const ctx = canvas.getContext('2d');
            const srcY = renderer.domElement.height - ph;
            ctx.drawImage(renderer.domElement, 0, srcY, pw, ph, 0, 0, pw, ph);
        });
    }

    function setTab(tab, onEquipChange) {
        activeTab = tab;
        renderShop(onEquipChange);
    }

    function resetAll() {
        state = {
            coins: 0,
            ownedUfos: ['classic'],
            ownedFlames: ['amber'],
            equippedUfo: 'classic',
            equippedFlame: 'amber'
        };
        try { localStorage.removeItem(STORAGE_KEY); } catch (_) {}
        save();
        updateCoinDisplays();
    }

    return {
        UFOS, FLAMES,
        getCoins, addCoins,
        getEquippedUfo, getEquippedFlame,
        buildUfoAssembly, updateCoinDisplays, renderShop, renderPreviews, setTab, resetAll
    };
})();
