/**
 * ============================================================================
 * INTO THE FANTASY — 3D WORLD ATLAS BACKDROP (js/world_atlas_3d.js)
 * Renders a painterly 3D fantasy diorama behind the torn-paper World Atlas:
 *   - Warm ivory atmospheric mist & lavender mountain ranges
 *   - Ancient stone ruin archways perched on misty cliffs
 *   - Slowly rotating golden celestial astrolabes & compass stars
 *   - Drifting volumetric mist clouds & floating golden/lavender leaves
 * Smoothly synced to #map-scroll-container at 60 FPS.
 * ============================================================================
 */
class WorldAtlas3D {
    constructor() {
        this.scene = new THREE.Scene();
        this.scene.background = new THREE.Color(0xf7f4ee);
        this.scene.fog = new THREE.Fog(0xf5f1e8, 16, 62);

        this.camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.1, 120);
        this.camera.position.set(0, 0, 22);
        this.camera.lookAt(0, 0, 0);

        this.curCamY = 0;
        this.mouseX = 0;
        this.mouseY = 0;

        this.astrolabes = [];
        this.compassStars = [];
        this.clouds = [];
        this.leaves = null;

        this._initLights();
        this._initMaterials();
        this._initMountains();
        this._initStoneRuins();
        this._initAstrolabesAndStars();
        this._initMistClouds();
        this._initFloatingLeaves();

        window.addEventListener('pointermove', (e) => {
            this.mouseX = (e.clientX / window.innerWidth - 0.5) * 2;
            this.mouseY = (e.clientY / window.innerHeight - 0.5) * 2;
        });

        window.addEventListener('resize', () => {
            this.camera.aspect = window.innerWidth / window.innerHeight;
            this.camera.updateProjectionMatrix();
        });
    }

    _initLights() {
        this.scene.add(new THREE.HemisphereLight(0xfffaf0, 0x9aa3c2, 1.15));
        const sun = new THREE.DirectionalLight(0xfff0d4, 0.9);
        sun.position.set(-18, 26, 20);
        this.scene.add(sun);

        const rim = new THREE.DirectionalLight(0xc2c8e8, 0.45);
        rim.position.set(16, -8, -10);
        this.scene.add(rim);
    }

    _initMaterials() {
        this.matMtnNear = new THREE.MeshStandardMaterial({
            color: 0xa4abca, roughness: 0.92, metalness: 0.02, flatShading: true
        });
        this.matMtnFar = new THREE.MeshStandardMaterial({
            color: 0xc5cae0, roughness: 0.95, metalness: 0.0, flatShading: true
        });
        this.matStone = new THREE.MeshStandardMaterial({
            color: 0xd6cfc4, roughness: 0.88, metalness: 0.05, flatShading: true
        });
        this.matGold = new THREE.MeshStandardMaterial({
            color: 0xd9a13b, emissive: 0x6b450e, emissiveIntensity: 0.35,
            roughness: 0.35, metalness: 0.72
        });
        this.matGoldSoft = new THREE.MeshBasicMaterial({
            color: 0xdcb05c, transparent: true, opacity: 0.55
        });
    }

    _createSoftCloudTex(r, g, b) {
        const size = 128;
        const c = document.createElement('canvas');
        c.width = c.height = size;
        const ctx = c.getContext('2d');
        const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 60);
        grad.addColorStop(0.0, `rgba(${r},${g},${b},0.65)`);
        grad.addColorStop(0.55, `rgba(${r},${g},${b},0.28)`);
        grad.addColorStop(1.0, `rgba(${r},${g},${b},0.0)`);
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, size, size);
        return new THREE.CanvasTexture(c);
    }

    _initMountains() {
        // Layered low-poly lavender mountain ridges framing left & right edges along the climb
        const coneGeo = new THREE.ConeGeometry(1, 1, 6);
        for (let i = 0; i < 44; i++) {
            const side = i % 2 === 0 ? -1 : 1;
            const yBase = -12 + i * 2.8;
            const isFar = i % 3 === 0;
            const m = new THREE.Mesh(coneGeo, isFar ? this.matMtnFar : this.matMtnNear);

            const radius = (isFar ? 7.5 : 5.2) + (i % 4) * 1.4;
            const height = (isFar ? 11.5 : 8.2) + (i % 5) * 1.6;
            m.scale.set(radius, height, radius * 0.85);
            m.position.set(
                side * (11.5 + (i % 3) * 3.8 + (isFar ? 4.0 : 0)),
                yBase,
                isFar ? -18 - (i % 4) * 4 : -6 - (i % 3) * 3.5
            );
            m.rotation.y = i * 0.9;
            this.scene.add(m);
        }
    }

    _buildStoneArchway() {
        const g = new THREE.Group();
        const box = new THREE.BoxGeometry(1, 1, 1);

        // Cliff plinth
        const cliff = new THREE.Mesh(new THREE.DodecahedronGeometry(2.6, 0), this.matMtnNear);
        cliff.scale.set(1.5, 0.55, 1.1);
        cliff.position.y = -1.1;
        g.add(cliff);

        // Left & right pillars + lintel arch
        const leftP = new THREE.Mesh(box, this.matStone);
        leftP.scale.set(0.55, 3.2, 0.55);
        leftP.position.set(-1.0, 0.8, 0);
        g.add(leftP);

        const rightP = new THREE.Mesh(box, this.matStone);
        rightP.scale.set(0.55, 3.2, 0.55);
        rightP.position.set(1.0, 0.8, 0);
        g.add(rightP);

        const topBar = new THREE.Mesh(box, this.matStone);
        topBar.scale.set(2.8, 0.55, 0.7);
        topBar.position.set(0, 2.55, 0);
        g.add(topBar);

        // Broken companion pillar
        const smallP = new THREE.Mesh(box, this.matStone);
        smallP.scale.set(0.42, 1.4, 0.42);
        smallP.position.set(-2.2, 0.0, 0.3);
        g.add(smallP);

        return g;
    }

    _initStoneRuins() {
        const spots = [
            { x: 11.2, y: -3.5, z: -4.5, ry: -0.4, s: 1.05 },
            { x: -12.0, y: 18.0, z: -6.5, ry: 0.45, s: 0.95 },
            { x: 11.8, y: 42.0, z: -5.5, ry: -0.35, s: 1.1 },
            { x: -11.5, y: 68.0, z: -6.0, ry: 0.3, s: 1.0 }
        ];
        for (const sp of spots) {
            const arch = this._buildStoneArchway();
            arch.position.set(sp.x, sp.y, sp.z);
            arch.rotation.y = sp.ry;
            arch.scale.setScalar(sp.s);
            this.scene.add(arch);
        }
    }

    _buildAstrolabe(scale = 1) {
        const g = new THREE.Group();
        const outer = new THREE.Mesh(new THREE.TorusGeometry(4.2, 0.06, 8, 48), this.matGoldSoft);
        const mid = new THREE.Mesh(new THREE.TorusGeometry(3.2, 0.045, 8, 40), this.matGoldSoft);
        const inner = new THREE.Mesh(new THREE.TorusGeometry(2.1, 0.035, 8, 32), this.matGoldSoft);
        g.add(outer, mid, inner);

        // Clock / celestial pointer hand
        const hand = new THREE.Mesh(new THREE.BoxGeometry(0.1, 3.6, 0.05), this.matGold);
        hand.position.y = 0.8;
        const pivot = new THREE.Group();
        pivot.add(hand);
        pivot.rotation.z = -0.7;
        g.add(pivot);

        g.scale.setScalar(scale);
        return { group: g, outer, mid, pivot };
    }

    _buildCompassStar(scale = 1) {
        const g = new THREE.Group();
        const spike = new THREE.OctahedronGeometry(1, 0);
        const v = new THREE.Mesh(spike, this.matGold);
        v.scale.set(0.22, 1.5, 0.14);
        const h = new THREE.Mesh(spike, this.matGold);
        h.scale.set(1.5, 0.22, 0.14);
        g.add(v, h);
        g.scale.setScalar(scale);
        return g;
    }

    _initAstrolabesAndStars() {
        const astroSpots = [
            { x: 11.5, y: 5.5, z: -11, s: 1.15 },
            { x: -11.0, y: 34.0, z: -13, s: 1.3 },
            { x: 10.5, y: 62.0, z: -12, s: 1.2 }
        ];
        for (const a of astroSpots) {
            const obj = this._buildAstrolabe(a.s);
            obj.group.position.set(a.x, a.y, a.z);
            this.scene.add(obj.group);
            this.astrolabes.push(obj);
        }

        const starSpots = [
            { x: -10.2, y: 3.0, z: -5, s: 0.75 },
            { x: 9.8, y: 24.0, z: -6, s: 0.65 },
            { x: -9.5, y: 50.0, z: -5, s: 0.8 },
            { x: 10.0, y: 78.0, z: -6, s: 0.7 }
        ];
        for (const st of starSpots) {
            const star = this._buildCompassStar(st.s);
            star.position.set(st.x, st.y, st.z);
            this.scene.add(star);
            this.compassStars.push(star);
        }
    }

    _initMistClouds() {
        const ivoryTex = this._createSoftCloudTex(252, 249, 242);
        const lavTex = this._createSoftCloudTex(206, 210, 232);

        for (let i = 0; i < 34; i++) {
            const sp = new THREE.Sprite(new THREE.SpriteMaterial({
                map: i % 2 === 0 ? ivoryTex : lavTex,
                transparent: true,
                opacity: 0.55,
                depthWrite: false
            }));
            const s = 9 + (i % 5) * 3.2;
            sp.scale.set(s * 1.4, s * 0.75, 1);
            const side = i % 2 === 0 ? -1 : 1;
            const x = side * (6.5 + (i % 4) * 3.5);
            const y = -8 + i * 3.2;
            const z = -3 - (i % 5) * 3.0;
            sp.position.set(x, y, z);
            this.scene.add(sp);
            this.clouds.push({ sprite: sp, baseX: x, speed: 0.25 + (i % 3) * 0.12, phase: i * 1.3 });
        }
    }

    _initFloatingLeaves() {
        const count = 90;
        const pos = new Float32Array(count * 3);
        const colors = new Float32Array(count * 3);
        const gold = new THREE.Color(0xd99b2e);
        const lav = new THREE.Color(0x887eb5);

        for (let i = 0; i < count; i++) {
            pos[i * 3] = (Math.random() - 0.5) * 34;
            pos[i * 3 + 1] = -10 + Math.random() * 110;
            pos[i * 3 + 2] = -2 + Math.random() * 10;
            const c = i % 3 === 0 ? lav : gold;
            colors[i * 3] = c.r;
            colors[i * 3 + 1] = c.g;
            colors[i * 3 + 2] = c.b;
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

        this.leaves = new THREE.Points(geo, new THREE.PointsMaterial({
            size: 0.26, vertexColors: true, transparent: true, opacity: 0.75, depthWrite: false
        }));
        this.scene.add(this.leaves);
    }

    updateAndRender(renderer, dt, totalT, scrollContainer) {
        // Convert #map-scroll-container scroll position (bottom = 0, top = 1) into 3D camera climb
        let progress = 0;
        if (scrollContainer) {
            const maxScroll = Math.max(1, scrollContainer.scrollHeight - scrollContainer.clientHeight);
            progress = 1 - Math.min(1, Math.max(0, scrollContainer.scrollTop / maxScroll));
        }
        const targetY = progress * 68.0;
        this.curCamY += (targetY - this.curCamY) * Math.min(1, dt * 8.0);

        // Subtle mouse parallax so the 3D world feels alive
        const targetX = this.mouseX * 1.1;
        this.camera.position.x += (targetX - this.camera.position.x) * Math.min(1, dt * 3.5);
        this.camera.position.y = this.curCamY - this.mouseY * 0.4;
        this.camera.lookAt(0, this.curCamY, -6);

        // Animate astrolabes, compass stars, clouds & leaves
        for (let i = 0; i < this.astrolabes.length; i++) {
            const a = this.astrolabes[i];
            a.outer.rotation.z += dt * 0.12;
            a.mid.rotation.z -= dt * 0.18;
            a.pivot.rotation.z -= dt * 0.25;
        }
        for (let i = 0; i < this.compassStars.length; i++) {
            this.compassStars[i].rotation.y = Math.sin(totalT * 0.9 + i) * 0.45;
            this.compassStars[i].rotation.z = totalT * 0.15;
        }
        for (const c of this.clouds) {
            c.sprite.position.x = c.baseX + Math.sin(totalT * c.speed + c.phase) * 1.8;
        }
        if (this.leaves) {
            const arr = this.leaves.geometry.attributes.position.array;
            for (let i = 0; i < arr.length; i += 3) {
                arr[i] += Math.sin(totalT * 0.8 + i) * 0.35 * dt;
                arr[i + 1] -= 0.45 * dt;
                if (arr[i + 1] < -12) arr[i + 1] = 98;
            }
            this.leaves.geometry.attributes.position.needsUpdate = true;
        }

        renderer.render(this.scene, this.camera);
    }
}

window.WorldAtlas3D = null;
window.getWorldAtlas3D = function () {
    if (!window.WorldAtlas3D) window.WorldAtlas3D = new WorldAtlas3D();
    return window.WorldAtlas3D;
};