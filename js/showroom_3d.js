/**
 * PresuVoz Studio — Motor Paramétrico 3D de 12 Familias Modulares (Three.js r147 + Fallback 2D)
 * Geometría real bicolor, panel varillado 3D, puertas corredizas con espejo, vestidor walk-in,
 * vanitory con bacha cerámica, tarjeta vista previa PNG para WhatsApp y miniaturas isométricas.
 */
(function (global) {
  'use strict';

  const SR = (global.Showroom3D = global.Showroom3D || {});
  const T = 0.018;

  function hasWebGLSupport() {
    try {
      const c = document.createElement('canvas');
      return Boolean(c.getContext('webgl2') || c.getContext('webgl') || c.getContext('experimental-webgl'));
    } catch (_) {
      return false;
    }
  }

  function shadeHex(hex, factor) {
    const clean = String(hex || '#C59B6D').replace('#', '');
    if (clean.length !== 6) return hex;
    const clampB = (n) => Math.max(0, Math.min(255, Math.round(n)));
    const r = clampB(parseInt(clean.slice(0, 2), 16) * factor);
    const g = clampB(parseInt(clean.slice(2, 4), 16) * factor);
    const b = clampB(parseInt(clean.slice(4, 6), 16) * factor);
    return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
  }

  const _woodCanvasCache = {};
  function buildProceduralWoodCanvas(finish) {
    if (_woodCanvasCache[finish.id]) return _woodCanvasCache[finish.id];
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = finish.baseHex;
    ctx.fillRect(0, 0, 512, 512);

    if (finish.grain === 'matte' || finish.grain === 'satin') {
      ctx.fillStyle = finish.grainHex;
      for (let i = 0; i < 2000; i++) {
        const px = Math.abs((Math.sin(i * 12.9898) * 43758.5453) % 1) * 512;
        const py = Math.abs((Math.sin(i * 78.233) * 24634.6345) % 1) * 512;
        ctx.globalAlpha = finish.grain === 'satin' ? 0.065 : 0.04;
        ctx.fillRect(px, py, 2, 2);
      }
      ctx.globalAlpha = 1;
      _woodCanvasCache[finish.id] = canvas;
      return canvas;
    }

    const bands = finish.grain === 'walnut' ? 92 : 76;
    for (let i = 0; i < bands; i++) {
      const yBase = (i / bands) * 512;
      ctx.beginPath();
      ctx.strokeStyle = finish.grainHex;
      ctx.lineWidth = finish.grain === 'walnut' ? 1.2 + (i % 4) * 0.85 : 0.9 + (i % 3) * 0.7;
      ctx.globalAlpha = finish.grain === 'paraiso' ? 0.09 + (i % 5) * 0.024 : 0.13 + (i % 5) * 0.032;
      const freq = 0.012 + (i % 7) * 0.002;
      const amp = finish.grain === 'oak' ? 5.2 : 3.2;
      const phase = i * 0.65;
      for (let x = 0; x <= 512; x += 16) {
        const y = yBase + Math.sin(x * freq + phase) * amp + Math.cos(x * 0.03 + i) * 1.4;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }

    ctx.strokeStyle = finish.grainHex;
    ctx.lineWidth = 0.8;
    for (let i = 0; i < 140; i++) {
      const rx = Math.abs((Math.sin(i * 45.164) * 9371.13) % 1) * 480;
      const ry = Math.abs((Math.cos(i * 19.317) * 6134.81) % 1) * 512;
      ctx.globalAlpha = 0.14;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx + 18 + (i % 5) * 14, ry + Math.sin(i) * 1.4);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    _woodCanvasCache[finish.id] = canvas;
    return canvas;
  }

  function applyRendererColorSpace(renderer, THREE) {
    if ('outputColorSpace' in renderer && THREE.SRGBColorSpace) {
      renderer.outputColorSpace = THREE.SRGBColorSpace;
    } else if ('outputEncoding' in renderer && THREE.sRGBEncoding) {
      renderer.outputEncoding = THREE.sRGBEncoding;
    }
  }

  function applyTextureColorSpace(tex, THREE) {
    if ('colorSpace' in tex && THREE.SRGBColorSpace) {
      tex.colorSpace = THREE.SRGBColorSpace;
    } else if ('encoding' in tex && THREE.sRGBEncoding) {
      tex.encoding = THREE.sRGBEncoding;
    }
  }

  function buildSoftShadowDiscTexture(THREE) {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(128, 128, 16, 128, 128, 124);
    g.addColorStop(0, 'rgba(24, 24, 23, 0.20)');
    g.addColorStop(0.55, 'rgba(24, 24, 23, 0.08)');
    g.addColorStop(1, 'rgba(24, 24, 23, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
    return new THREE.CanvasTexture(c);
  }

  class ShowroomEngine {
    constructor(canvas) {
      this.canvas = canvas;
      this.mode = 'none';
      this.THREE = null;
      this.scene = null;
      this.camera = null;
      this.renderer = null;
      this.controls = null;
      this.furnitureGroup = null;
      this.shadowDisc = null;
      this.textureCache = {};
      this.animatedDoors = [];
      this.animatedDrawers = [];
      this.shellMeshes = [];
      this.openMode = false;
      this.openProgress = 0;
      this.targetOpenProgress = 0;
      this.editDividersMode = false;
      this.dividerHandles = [];
      this.handlesGroup = null;
      this.dragHandle = null;
      this.dragPlane = null;
      this.raycaster = null;
      this.onDividerDrag = null;
      this.cameraTransition = null;
      this.currentViewPreset = '3/4';
      this.disposed = false;
      this.rafId = null;
      this.needsRender = true;
      this.idleFrames = 14;

      this.currentItem = SR.DEFAULT_CATALOG[0];
      this.currentCfg = SR.clampConfig(this.currentItem, this.currentItem.defaults);

      this.fallbackCtx = null;
      this.fallbackYaw = -0.58;
      this.fallbackPitch = 0.34;
      this.fallbackZoom = 1.0;
      this.fallbackDragging = false;
      this.fallbackLastPtr = { x: 0, y: 0 };

      this._init();
    }

    _init() {
      const THREE = global.THREE;
      if (THREE && hasWebGLSupport()) {
        try {
          this._initWebGL(THREE);
          this.mode = 'webgl';
          this.updateModel(this.currentItem, this.currentCfg, { resetView: true });
          this._startLoop();
          return;
        } catch (err) {
          console.warn('WebGL fallback a 2D:', err);
        }
      }
      this.mode = 'canvas2d';
      this._initFallback2D();
      this._renderFallback2D();
    }

    _getStageSize() {
      const parent = this.canvas.parentElement;
      const rect = parent ? parent.getBoundingClientRect() : { width: 720, height: 520 };
      return {
        w: Math.max(280, Math.round(rect.width || 720)),
        h: Math.max(240, Math.round(rect.height || 520)),
      };
    }

    _initWebGL(THREE) {
      this.THREE = THREE;
      const { w, h } = this._getStageSize();

      const renderer = new THREE.WebGLRenderer({
        canvas: this.canvas,
        antialias: true,
        alpha: false,
        preserveDrawingBuffer: true,
      });
      renderer.setPixelRatio(Math.min(global.devicePixelRatio || 1, 1.5));
      renderer.setSize(w, h, false);
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      if (THREE.ACESFilmicToneMapping) {
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.06;
      }
      applyRendererColorSpace(renderer, THREE);
      this.renderer = renderer;

      const scene = new THREE.Scene();
      scene.background = new THREE.Color('#F3F3F0');
      this.scene = scene;

      const camera = new THREE.PerspectiveCamera(36, w / h, 0.08, 40);
      camera.position.set(2.4, 1.55, 2.7);
      this.camera = camera;

      const OrbitCtor = THREE.OrbitControls || global.OrbitControls;
      const controls = new OrbitCtor(camera, this.canvas);
      controls.enableDamping = true;
      controls.dampingFactor = 0.08;
      controls.maxPolarAngle = Math.PI * 0.49;
      controls.minDistance = 0.85;
      controls.maxDistance = 9.0;
      controls.target.set(0, 0.55, 0);
      controls.update();
      controls.addEventListener('change', () => this.requestRender(16));
      this.controls = controls;

      const hemi = new THREE.HemisphereLight('#FFFFFF', '#DCD9D2', 1.0);
      scene.add(hemi);

      const keyLight = new THREE.DirectionalLight('#FFFBF4', 1.15);
      keyLight.position.set(3.2, 4.9, 3.8);
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.width = 1024;
      keyLight.shadow.mapSize.height = 1024;
      keyLight.shadow.camera.near = 0.5;
      keyLight.shadow.camera.far = 14;
      keyLight.shadow.camera.left = -3;
      keyLight.shadow.camera.right = 3;
      keyLight.shadow.camera.top = 3;
      keyLight.shadow.camera.bottom = -3;
      keyLight.shadow.bias = -0.0005;
      scene.add(keyLight);

      const rimLight = new THREE.DirectionalLight('#EAEBE6', 0.52);
      rimLight.position.set(-3.1, 2.6, -2.5);
      scene.add(rimLight);

      const floor = new THREE.Mesh(
        new THREE.PlaneGeometry(16, 16),
        new THREE.ShadowMaterial({ opacity: 0.13 })
      );
      floor.rotation.x = -Math.PI / 2;
      floor.position.y = -0.001;
      floor.receiveShadow = true;
      scene.add(floor);

      const disc = new THREE.Mesh(
        new THREE.PlaneGeometry(2.6, 1.5),
        new THREE.MeshBasicMaterial({
          map: buildSoftShadowDiscTexture(THREE),
          transparent: true,
          depthWrite: false,
        })
      );
      disc.rotation.x = -Math.PI / 2;
      disc.position.y = 0.0005;
      scene.add(disc);
      this.shadowDisc = disc;

      this.furnitureGroup = new THREE.Group();
      scene.add(this.furnitureGroup);

      this.handlesGroup = new THREE.Group();
      scene.add(this.handlesGroup);
      this.raycaster = new THREE.Raycaster();
      this.dragPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);

      this._bindResize();
      this._bindPointerHandles();
    }

    _getPointerNdc(e) {
      const rect = this.canvas.getBoundingClientRect();
      return {
        x: ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1,
        y: -((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1,
      };
    }

    _bindPointerHandles() {
      const THREE = this.THREE;
      if (!THREE || !this.canvas) return;
      const vec2 = new THREE.Vector2();
      const hitPt = new THREE.Vector3();

      this._onPointerDown = (e) => {
        if (!this.editDividersMode || this.mode !== 'webgl' || !this.dividerHandles.length) return;
        const ndc = this._getPointerNdc(e);
        vec2.set(ndc.x, ndc.y);
        this.raycaster.setFromCamera(vec2, this.camera);
        const hits = this.raycaster.intersectObjects(this.dividerHandles.map((h) => h.mesh), false);
        if (hits.length > 0) {
          const picked = this.dividerHandles.find((h) => h.mesh === hits[0].object);
          if (picked) {
            this.dragHandle = picked;
            if (this.controls) this.controls.enabled = false;
            const camDir = new THREE.Vector3();
            this.camera.getWorldDirection(camDir);
            this.dragPlane.setFromNormalAndCoplanarPoint(camDir.negate(), hits[0].point);
            this.canvas.style.cursor = picked.axis === 'x' ? 'ew-resize' : 'ns-resize';
            e.stopPropagation();
          }
        }
      };

      this._onPointerMove = (e) => {
        if (this.mode !== 'webgl' || !this.editDividersMode) return;
        const ndc = this._getPointerNdc(e);
        vec2.set(ndc.x, ndc.y);
        this.raycaster.setFromCamera(vec2, this.camera);

        if (this.dragHandle) {
          if (this.raycaster.ray.intersectPlane(this.dragPlane, hitPt)) {
            const h = this.dragHandle;
            if (h.axis === 'x') {
              const ratio = Math.max(0.25, Math.min(0.75, (hitPt.x - h.minVal) / Math.max(0.05, h.maxVal - h.minVal)));
              const snapped = Math.round(ratio * 20) / 20;
              if (snapped !== this.currentCfg.dividerRatio) {
                this.currentCfg.dividerRatio = snapped;
                this.updateModel(this.currentItem, this.currentCfg, { resetView: false });
                if (typeof this.onDividerDrag === 'function') this.onDividerDrag({ dividerRatio: snapped });
              }
            } else if (h.axis === 'y') {
              const bias = Math.max(0.25, Math.min(0.75, (hitPt.y - h.minVal) / Math.max(0.05, h.maxVal - h.minVal)));
              const snapped = Math.round(bias * 20) / 20;
              if (snapped !== this.currentCfg.shelfBias) {
                this.currentCfg.shelfBias = snapped;
                this.updateModel(this.currentItem, this.currentCfg, { resetView: false });
                if (typeof this.onDividerDrag === 'function') this.onDividerDrag({ shelfBias: snapped });
              }
            }
          }
          return;
        }

        if (this.dividerHandles.length) {
          const hits = this.raycaster.intersectObjects(this.dividerHandles.map((h) => h.mesh), false);
          if (hits.length > 0) {
            const picked = this.dividerHandles.find((h) => h.mesh === hits[0].object);
            this.canvas.style.cursor = picked && picked.axis === 'x' ? 'ew-resize' : 'ns-resize';
          } else {
            this.canvas.style.cursor = 'grab';
          }
        }
      };

      this._onPointerUp = () => {
        if (this.dragHandle) {
          this.dragHandle = null;
          if (this.controls) this.controls.enabled = true;
          this.canvas.style.cursor = 'grab';
        }
      };

      this.canvas.addEventListener('pointerdown', this._onPointerDown);
      global.addEventListener('pointermove', this._onPointerMove);
      global.addEventListener('pointerup', this._onPointerUp);
    }

    _addDragHandle(axis, x, y, z, minVal, maxVal) {
      if (!this.editDividersMode || !this.handlesGroup || !this.THREE) return;
      const THREE = this.THREE;
      const color = axis === 'x' ? '#4A6642' : '#C88A32';
      const geo = new THREE.SphereGeometry(0.038, 18, 18);
      const mat = new THREE.MeshBasicMaterial({ color });
      const sphere = new THREE.Mesh(geo, mat);
      sphere.position.set(x, y, z);

      const ringGeo = new THREE.RingGeometry(0.048, 0.062, 24);
      const ringMat = new THREE.MeshBasicMaterial({ color: '#FFFFFF', side: THREE.DoubleSide });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      sphere.add(ring);

      this.handlesGroup.add(sphere);
      this.dividerHandles.push({ axis, mesh: sphere, minVal, maxVal });
    }

    toggleEditDividers(force) {
      this.editDividersMode = typeof force === 'boolean' ? force : !this.editDividersMode;
      if (this.editDividersMode && !this.openMode) {
        this.toggleOpen(true);
      }
      if (this.mode === 'webgl') {
        this.updateModel(this.currentItem, this.currentCfg, { resetView: false });
      }
      return this.editDividersMode;
    }

    _bindResize() {
      this._onResize = () => this.resize();
      global.addEventListener('resize', this._onResize);
      if (global.ResizeObserver && this.canvas.parentElement) {
        this._ro = new global.ResizeObserver(() => this.resize());
        this._ro.observe(this.canvas.parentElement);
      }
    }

    requestRender(frames = 12) {
      this.needsRender = true;
      this.idleFrames = Math.max(this.idleFrames || 0, frames);
    }

    resize() {
      const { w, h } = this._getStageSize();
      if (this.mode === 'webgl' && this.renderer && this.camera) {
        this.renderer.setSize(w, h, false);
        this.camera.aspect = w / h;
        this.camera.updateProjectionMatrix();
        this.requestRender(4);
      } else if (this.mode === 'canvas2d') {
        const dpr = Math.min(global.devicePixelRatio || 1, 2);
        this.canvas.width = w * dpr;
        this.canvas.height = h * dpr;
        this._renderFallback2D();
      }
    }

    _getFinishMaterial(finishId, options) {
      const THREE = this.THREE;
      const fin = SR.getFinish(finishId);
      const texCanvas = buildProceduralWoodCanvas(fin);
      if (!this.textureCache[fin.id]) {
        const tex = new THREE.CanvasTexture(texCanvas);
        tex.wrapS = THREE.RepeatWrapping;
        tex.wrapT = THREE.RepeatWrapping;
        tex.anisotropy = 4;
        applyTextureColorSpace(tex, THREE);
        this.textureCache[fin.id] = tex;
      }
      const isGrain = fin.grain !== 'matte' && fin.grain !== 'satin';
      return new THREE.MeshStandardMaterial({
        map: this.textureCache[fin.id],
        roughness: isGrain ? 0.62 : fin.grain === 'satin' ? 0.44 : 0.72,
        metalness: 0.03,
        transparent: Boolean(options && options.shell),
        opacity: 1,
      });
    }

    _addBox(parent, opts) {
      const THREE = this.THREE;
      const geo = new THREE.BoxGeometry(Math.max(0.004, opts.w), Math.max(0.004, opts.h), Math.max(0.004, opts.d));
      const mesh = new THREE.Mesh(geo, opts.mat);
      mesh.position.set(opts.x || 0, opts.y || 0, opts.z || 0);
      mesh.castShadow = opts.castShadow !== false;
      mesh.receiveShadow = true;
      if (opts.edge !== false) {
        const edges = new THREE.EdgesGeometry(geo, 22);
        const lineMat = new THREE.LineBasicMaterial({
          color: 0x1d1b18,
          transparent: true,
          opacity: opts.edgeOpacity !== undefined ? opts.edgeOpacity : 0.13,
        });
        mesh.add(new THREE.LineSegments(edges, lineMat));
      }
      if (opts.shell) {
        this.shellMeshes.push(mesh);
      }
      parent.add(mesh);
      return mesh;
    }

    _addBase(root, W, D, baseStyleId, bodyMat, ironMat) {
      if (baseStyleId === 'flotante') {
        return 0.24; // Elevación limpia respecto al suelo
      }
      if (baseStyleId === 'zocalo') {
        const zH = 0.09;
        const inset = 0.025;
        this._addBox(root, { w: W - 0.01, h: zH, d: T, x: 0, y: zH / 2, z: D / 2 - inset, mat: bodyMat });
        this._addBox(root, { w: W - 0.01, h: zH, d: T, x: 0, y: zH / 2, z: -D / 2 + inset, mat: bodyMat });
        this._addBox(root, { w: T, h: zH, d: D - inset * 2, x: -W / 2 + 0.02, y: zH / 2, z: 0, mat: bodyMat });
        this._addBox(root, { w: T, h: zH, d: D - inset * 2, x: W / 2 - 0.02, y: zH / 2, z: 0, mat: bodyMat });
        return zH;
      }
      if (baseStyleId === 'hierro') {
        const legH = 0.14;
        const tube = 0.026;
        const insetX = 0.04;
        const insetZ = 0.035;
        this._addBox(root, { w: W - insetX * 2, h: tube, d: tube, x: 0, y: legH - tube / 2, z: D / 2 - insetZ, mat: ironMat });
        this._addBox(root, { w: W - insetX * 2, h: tube, d: tube, x: 0, y: legH - tube / 2, z: -D / 2 + insetZ, mat: ironMat });
        for (const sx of [-1, 1]) {
          const lx = sx * (W / 2 - insetX - tube / 2);
          this._addBox(root, { w: tube, h: legH, d: tube, x: lx, y: legH / 2, z: D / 2 - insetZ, mat: ironMat });
          this._addBox(root, { w: tube, h: legH, d: tube, x: lx, y: legH / 2, z: -D / 2 + insetZ, mat: ironMat });
          this._addBox(root, { w: tube, h: tube, d: D - insetZ * 2, x: lx, y: legH - tube / 2, z: 0, mat: ironMat });
        }
        return legH;
      }
      const legH = 0.14;
      const legR = 0.021;
      const insetX = Math.min(0.11, W * 0.09);
      const insetZ = Math.min(0.08, D * 0.16);
      const THREE = this.THREE;
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const geo = new THREE.CylinderGeometry(legR, legR * 0.65, legH, 14);
          const leg = new THREE.Mesh(geo, bodyMat);
          leg.position.set(sx * (W / 2 - insetX), legH / 2, sz * (D / 2 - insetZ));
          leg.rotation.z = sx * -0.08;
          leg.rotation.x = sz * 0.06;
          leg.castShadow = true;
          root.add(leg);
        }
      }
      return legH;
    }

    _addSlattedPanel(root, W, panelH, yBottom, zBack, battenMat, feltMat) {
      if (panelH <= 0.08) return;
      this._addBox(root, {
        w: W,
        h: panelH,
        d: 0.012,
        x: 0,
        y: yBottom + panelH / 2,
        z: zBack,
        mat: feltMat,
        edgeOpacity: 0.06,
      });
      const pitch = 0.048;
      const battenW = 0.028;
      const count = Math.max(6, Math.floor((W - 0.02) / pitch));
      const startX = -((count - 1) * pitch) / 2;
      for (let i = 0; i < count; i++) {
        this._addBox(root, {
          w: battenW,
          h: panelH - 0.008,
          d: 0.018,
          x: startX + i * pitch,
          y: yBottom + panelH / 2,
          z: zBack + 0.015,
          mat: battenMat,
          edgeOpacity: 0.1,
        });
      }
    }

    _addHingedDoor(root, opts) {
      const THREE = this.THREE;
      const pivot = new THREE.Group();
      const hingeX = opts.hingeSide === 'left' ? opts.xCenter - opts.w / 2 : opts.xCenter + opts.w / 2;
      pivot.position.set(hingeX, opts.yCenter, opts.zFront + T / 2);

      const offsetX = opts.hingeSide === 'left' ? opts.w / 2 : -opts.w / 2;
      this._addBox(pivot, {
        w: Math.max(0.04, opts.w - 0.004),
        h: Math.max(0.04, opts.h - 0.004),
        d: T,
        x: offsetX,
        y: 0,
        z: 0,
        mat: opts.frontMat,
        shell: true,
      });

      const handleX = opts.hingeSide === 'left' ? opts.w - 0.028 : -opts.w + 0.028;
      if (opts.hardwareStyle === 'unero' || opts.hardwareStyle === 'gola') {
        this._addBox(pivot, {
          w: opts.w * 0.48,
          h: opts.hardwareStyle === 'gola' ? 0.012 : 0.006,
          d: 0.005,
          x: offsetX,
          y: opts.h / 2 - 0.012,
          z: T / 2 + 0.0025,
          mat: opts.handleMat,
          edge: false,
        });
      } else {
        const hLen = Math.min(0.18, Math.max(0.08, opts.h * 0.24));
        const hY = opts.h > 1.2 ? -0.05 : opts.h / 2 - hLen / 2 - 0.04;
        this._addBox(pivot, {
          w: 0.011,
          h: hLen,
          d: 0.014,
          x: handleX,
          y: hY,
          z: T / 2 + 0.007,
          mat: opts.handleMat,
          edge: false,
        });
      }

      root.add(pivot);
      this.animatedDoors.push({
        type: 'hinge',
        pivot,
        dir: opts.hingeSide === 'left' ? -1 : 1,
        maxAngle: Math.PI * 0.36,
      });
    }

    _addDrawerStack(root, opts) {
      const count = Math.max(1, opts.count);
      const THREE = this.THREE;
      const slotH = opts.bayH / count;
      const drawerDepth = Math.min(0.46, Math.max(0.22, opts.boxD - 0.04));

      for (let i = 0; i < count; i++) {
        const cy = opts.yStart + slotH * (i + 0.5);
        const drGroup = new THREE.Group();
        drGroup.position.set(opts.xCenter, cy, opts.zFront + T / 2);

        this._addBox(drGroup, {
          w: Math.max(0.05, opts.bayW - 0.004),
          h: Math.max(0.05, slotH - 0.004),
          d: T,
          x: 0,
          y: 0,
          z: 0,
          mat: opts.frontMat,
          shell: true,
        });

        const boxW = Math.max(0.04, opts.bayW - 0.036);
        const boxH = Math.max(0.04, slotH - 0.042);
        this._addBox(drGroup, {
          w: boxW,
          h: boxH,
          d: drawerDepth,
          x: 0,
          y: -0.004,
          z: -drawerDepth / 2 - T / 2,
          mat: opts.innerMat,
          edgeOpacity: 0.08,
        });

        const pullW = Math.min(0.2, Math.max(0.07, opts.bayW * 0.3));
        if (opts.hardwareStyle === 'unero' || opts.hardwareStyle === 'gola') {
          this._addBox(drGroup, {
            w: pullW * 1.4,
            h: opts.hardwareStyle === 'gola' ? 0.011 : 0.006,
            d: 0.005,
            x: 0,
            y: slotH / 2 - 0.011,
            z: T / 2 + 0.0025,
            mat: opts.handleMat,
            edge: false,
          });
        } else {
          this._addBox(drGroup, {
            w: pullW,
            h: 0.011,
            d: 0.014,
            x: 0,
            y: 0.006,
            z: T / 2 + 0.007,
            mat: opts.handleMat,
            edge: false,
          });
        }

        root.add(drGroup);
        this.animatedDrawers.push({
          group: drGroup,
          baseZ: opts.zFront + T / 2,
          pullDist: Math.min(0.22, drawerDepth * 0.55),
        });
      }
    }

    _disposeGroup(group) {
      while (group.children.length > 0) {
        const ch = group.children[0];
        group.remove(ch);
        if (ch.traverse) {
          ch.traverse((node) => {
            if (node.geometry) node.geometry.dispose();
            if (node.material && !Array.isArray(node.material)) node.material.dispose();
          });
        }
      }
    }

    updateModel(item, rawCfg, options) {
      this.currentItem = item;
      this.currentCfg = SR.clampConfig(item, rawCfg);

      if (this.mode === 'canvas2d') {
        this._renderFallback2D();
        return;
      }
      if (this.mode !== 'webgl' || !this.furnitureGroup || !this.THREE) return;

      const THREE = this.THREE;
      this.animatedDoors = [];
      this.animatedDrawers = [];
      this.shellMeshes = [];
      this.dividerHandles = [];
      this._disposeGroup(this.furnitureGroup);
      if (this.handlesGroup) this._disposeGroup(this.handlesGroup);

      const root = new THREE.Group();
      const cfg = this.currentCfg;
      const W = cfg.width / 100;
      const H = cfg.height / 100;
      const D = cfg.depth / 100;
      const family = item.family;
      const dRatio = Math.max(0.25, Math.min(0.75, Number(cfg.dividerRatio) || 0.5));
      const sBias = Math.max(0.25, Math.min(0.75, Number(cfg.shelfBias) || 0.5));
      const customDivs = Math.max(0, Number(cfg.dividersCount) || 0);

      const bodyMat = this._getFinishMaterial(cfg.bodyFinish);
      const frontMat = cfg.frontFinish === cfg.bodyFinish ? bodyMat : this._getFinishMaterial(cfg.frontFinish);
      const innerMat = new THREE.MeshStandardMaterial({ color: '#EAE5DB', roughness: 0.78, metalness: 0.02 });
      const ironMat = new THREE.MeshStandardMaterial({ color: '#212224', roughness: 0.42, metalness: 0.45 });
      const feltMat = new THREE.MeshStandardMaterial({ color: '#232322', roughness: 0.92, metalness: 0.0 });
      const chromeMat = new THREE.MeshStandardMaterial({ color: '#C5CACF', roughness: 0.22, metalness: 0.85 });
      const mirrorMat = new THREE.MeshStandardMaterial({ color: '#DCE4E8', roughness: 0.08, metalness: 0.9 });
      const ceramicMat = new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.16, metalness: 0.04 });
      const quartzMat = new THREE.MeshStandardMaterial({ color: '#F6F4EF', roughness: 0.22, metalness: 0.04 });
      const glassDarkMat = new THREE.MeshStandardMaterial({ color: '#14171A', roughness: 0.14, metalness: 0.65 });

      const handleColor =
        cfg.hardware === 'bronce' ? '#B98C4E' : cfg.hardware === 'gola' ? '#AEB3B8' : cfg.hardware === 'negro' ? '#1E1F21' : '#3E3933';
      const handleMat = new THREE.MeshStandardMaterial({
        color: handleColor,
        roughness: cfg.hardware === 'bronce' || cfg.hardware === 'gola' ? 0.28 : 0.45,
        metalness: cfg.hardware === 'bronce' || cfg.hardware === 'gola' ? 0.72 : 0.28,
      });

      const threshold = item.structuralWidthThreshold || 160;
      const structuralDivs = cfg.width > threshold ? Math.max(1, Math.floor((cfg.width - 10) / threshold)) : 0;

      if (family === 'rack_varillado' || family === 'respaldo_cama') {
        const isHeadboard = family === 'respaldo_cama';
        const yOff = isHeadboard ? 0.24 : cfg.base === 'flotante' ? 0.26 : this._addBase(root, W, D, cfg.base, bodyMat, ironMat);
        const consoleH = isHeadboard ? 0.26 : Math.min(0.42, H * 0.34);
        const panelH = Math.max(0.55, H - (isHeadboard ? 0.05 : consoleH));
        const zBack = -D / 2 + 0.015;

        if (cfg.slats !== false) {
          this._addSlattedPanel(root, W, panelH, isHeadboard ? yOff : yOff + consoleH - 0.04, zBack, bodyMat, feltMat);
        } else {
          this._addBox(root, { w: W, h: panelH, d: 0.024, x: 0, y: (isHeadboard ? yOff : yOff + consoleH) + panelH / 2, z: zBack, mat: bodyMat });
        }

        if (isHeadboard) {
          // Dos mesitas laterales flotantes
          const nW = Math.min(0.5, W * 0.22);
          for (const sx of [-1, 1]) {
            const nx = sx * (W / 2 - nW / 2);
            this._addBox(root, { w: nW, h: consoleH, d: D, x: nx, y: yOff + consoleH / 2, z: 0, mat: frontMat, shell: true });
            if (cfg.drawers > 0) {
              this._addDrawerStack(root, {
                count: 1,
                bayW: nW - 2 * T,
                bayH: consoleH - 2 * T,
                yStart: yOff + T,
                boxD: D,
                xCenter: nx,
                zFront: D / 2,
                frontMat,
                innerMat,
                handleMat,
                hardwareStyle: cfg.hardware,
              });
            }
          }
        } else {
          // Repisa superior flotante sutil
          this._addBox(root, { w: W * 0.78, h: T, d: Math.min(0.22, D * 0.6), x: 0, y: yOff + H - 0.12, z: zBack + 0.11, mat: frontMat });

          // Consola inferior
          this._addBox(root, { w: T, h: consoleH, d: D, x: -W / 2 + T / 2, y: yOff + consoleH / 2, z: 0, mat: frontMat, shell: true });
          this._addBox(root, { w: T, h: consoleH, d: D, x: W / 2 - T / 2, y: yOff + consoleH / 2, z: 0, mat: frontMat, shell: true });
          this._addBox(root, { w: W - 2 * T, h: T, d: D, x: 0, y: yOff + T / 2, z: 0, mat: frontMat });
          this._addBox(root, { w: W - 2 * T, h: T, d: D, x: 0, y: yOff + consoleH - T / 2, z: 0, mat: frontMat, shell: true });

          const splitX = -W / 2 + T + (W - 2 * T) * dRatio;
          if (customDivs > 0) {
            this._addBox(root, { w: T, h: consoleH - 2 * T, d: D - 0.02, x: splitX, y: yOff + consoleH / 2, z: 0, mat: bodyMat });
            this._addDragHandle('x', splitX, yOff + consoleH / 2, D / 2 + 0.06, -W / 2 + 0.25, W / 2 - 0.25);
          }

          const cols = Math.max(1, cfg.drawers + cfg.doors + (cfg.shelves > 0 ? 1 : 0));
          const colW = (W - 2 * T) / cols;
          let cx = -W / 2 + T;
          if (cfg.drawers > 0) {
            for (let d = 0; d < cfg.drawers; d++) {
              this._addDrawerStack(root, {
                count: 1,
                bayW: colW,
                bayH: consoleH - 2 * T,
                yStart: yOff + T,
                boxD: D,
                xCenter: cx + colW / 2,
                zFront: D / 2,
                frontMat,
                innerMat,
                handleMat,
                hardwareStyle: cfg.hardware,
              });
              cx += colW;
            }
          }
          if (cfg.shelves > 0) {
            const sy = yOff + T + (consoleH - 2 * T) * sBias;
            this._addBox(root, { w: colW - 0.004, h: T, d: D - 0.02, x: cx + colW / 2, y: sy, z: 0, mat: bodyMat });
            this._addDragHandle('y', cx + colW / 2, sy, D / 2 + 0.06, yOff + 0.08, yOff + consoleH - 0.08);
            cx += colW;
          }
          if (cfg.doors > 0) {
            for (let d = 0; d < cfg.doors; d++) {
              this._addHingedDoor(root, {
                w: colW,
                h: consoleH - 2 * T,
                xCenter: cx + colW / 2,
                yCenter: yOff + consoleH / 2,
                zFront: D / 2,
                hingeSide: d % 2 === 0 ? 'left' : 'right',
                frontMat,
                handleMat,
                hardwareStyle: cfg.hardware,
              });
              cx += colW;
            }
          }
        }
      } else if (family === 'vanitory' || family === 'vanitory_doble') {
        const isDouble = family === 'vanitory_doble';
        const yOff = cfg.base === 'flotante' ? 0.34 : this._addBase(root, W, D, cfg.base, bodyMat, ironMat);
        const topH = 0.032;
        const boxH = Math.max(0.32, H - topH);
        const zFront = D / 2;

        this._addBox(root, { w: T, h: boxH, d: D, x: -W / 2 + T / 2, y: yOff + boxH / 2, z: 0, mat: bodyMat, shell: true });
        this._addBox(root, { w: T, h: boxH, d: D, x: W / 2 - T / 2, y: yOff + boxH / 2, z: 0, mat: bodyMat, shell: true });
        this._addBox(root, { w: W - 2 * T, h: T, d: D, x: 0, y: yOff + T / 2, z: 0, mat: bodyMat });
        this._addBox(root, { w: W - 2 * T, h: T, d: D, x: 0, y: yOff + boxH - T / 2, z: 0, mat: bodyMat });
        this._addBox(root, { w: W - 0.01, h: boxH - 0.01, d: 0.005, x: 0, y: yOff + boxH / 2, z: -D / 2 + 0.005, mat: innerMat });

        this._addBox(root, { w: W + 0.02, h: topH, d: D + 0.02, x: 0, y: yOff + boxH + topH / 2, z: 0, mat: quartzMat });

        const sinkPositions = isDouble ? [-W * 0.26, W * 0.26] : [0];
        const sinkR = Math.min(isDouble ? 0.17 : 0.2, W * (isDouble ? 0.16 : 0.24), D * 0.34);
        const sinkH = 0.11;
        for (const sx of sinkPositions) {
          const sinkGeo = new THREE.CylinderGeometry(sinkR, sinkR * 0.86, sinkH, 24);
          const sinkMesh = new THREE.Mesh(sinkGeo, ceramicMat);
          sinkMesh.position.set(sx, yOff + boxH + topH + sinkH / 2, 0.02);
          sinkMesh.castShadow = true;
          root.add(sinkMesh);
          this._addBox(root, { w: 0.024, h: 0.17, d: 0.024, x: sx, y: yOff + boxH + topH + 0.085, z: -sinkR - 0.03, mat: ironMat, edge: false });
          this._addBox(root, { w: 0.022, h: 0.02, d: 0.1, x: sx, y: yOff + boxH + topH + 0.16, z: -sinkR + 0.01, mat: ironMat, edge: false });
        }

        if (customDivs > 0 || isDouble) {
          const divX = -W / 2 + T + (W - 2 * T) * dRatio;
          this._addBox(root, { w: T, h: boxH - 2 * T, d: D - 0.02, x: divX, y: yOff + boxH / 2, z: 0, mat: bodyMat });
          this._addDragHandle('x', divX, yOff + boxH / 2, zFront + 0.06, -W / 2 + 0.18, W / 2 - 0.18);
        }

        if (cfg.drawers > 0) {
          const cols = isDouble || customDivs > 0 ? 2 : 1;
          const colWidths = cols === 2 ? [(W - 3 * T) * dRatio, (W - 3 * T) * (1 - dRatio)] : [W - 2 * T];
          let cx = -W / 2 + T;
          const perCol = Math.max(1, Math.ceil(cfg.drawers / cols));
          for (let c = 0; c < cols; c++) {
            this._addDrawerStack(root, {
              count: perCol,
              bayW: colWidths[c],
              bayH: boxH - 2 * T,
              yStart: yOff + T,
              boxD: D,
              xCenter: cx + colWidths[c] / 2,
              zFront,
              frontMat,
              innerMat,
              handleMat,
              hardwareStyle: cfg.hardware,
            });
            cx += colWidths[c] + T;
          }
        } else if (cfg.doors > 0) {
          const dw = (W - 2 * T) / cfg.doors;
          for (let i = 0; i < cfg.doors; i++) {
            this._addHingedDoor(root, {
              w: dw,
              h: boxH - 2 * T,
              xCenter: -W / 2 + T + dw * (i + 0.5),
              yCenter: yOff + boxH / 2,
              zFront,
              hingeSide: i % 2 === 0 ? 'left' : 'right',
              frontMat,
              handleMat,
              hardwareStyle: cfg.hardware,
            });
          }
        }
      } else if (family === 'alacena' || family === 'botiquin_espejo') {
        const yOff = 0.72;
        const boxH = H;
        const zFront = D / 2;
        this._addBox(root, { w: T, h: boxH, d: D, x: -W / 2 + T / 2, y: yOff + boxH / 2, z: 0, mat: bodyMat, shell: true });
        this._addBox(root, { w: T, h: boxH, d: D, x: W / 2 - T / 2, y: yOff + boxH / 2, z: 0, mat: bodyMat, shell: true });
        this._addBox(root, { w: W - 2 * T, h: T, d: D, x: 0, y: yOff + T / 2, z: 0, mat: bodyMat });
        this._addBox(root, { w: W - 2 * T, h: T, d: D, x: 0, y: yOff + boxH - T / 2, z: 0, mat: bodyMat, shell: true });
        this._addBox(root, { w: W - 0.01, h: boxH - 0.01, d: 0.005, x: 0, y: yOff + boxH / 2, z: -D / 2 + 0.005, mat: innerMat });

        const bays = Math.max(1 + structuralDivs, customDivs + 1, 1);
        for (let b = 1; b < bays; b++) {
          const frac = bays === 2 ? dRatio : b / bays;
          const divX = -W / 2 + T + (W - 2 * T) * frac;
          this._addBox(root, { w: T, h: boxH - 2 * T, d: D - 0.015, x: divX, y: yOff + boxH / 2, z: 0, mat: bodyMat });
          if (b === 1) {
            this._addDragHandle('x', divX, yOff + boxH / 2, zFront + 0.06, -W / 2 + 0.2, W / 2 - 0.2);
          }
        }
        for (let s = 1; s <= cfg.shelves; s++) {
          const sFrac = s === 1 ? sBias : s / (cfg.shelves + 1);
          const sy = yOff + T + (boxH - 2 * T) * sFrac;
          this._addBox(root, { w: W - 2 * T - 0.006, h: T, d: D - 0.03, x: 0, y: sy, z: -0.01, mat: innerMat, edgeOpacity: 0.07 });
          if (s === 1) {
            this._addDragHandle('y', 0, sy, zFront + 0.06, yOff + 0.12, yOff + boxH - 0.12);
          }
        }
        if (cfg.doors > 0) {
          const doorH = family === 'botiquin_espejo' ? boxH * 0.78 : boxH - 0.006;
          const doorY = family === 'botiquin_espejo' ? yOff + boxH - doorH / 2 - 0.004 : yOff + boxH / 2;
          const dw = (W - 0.006) / cfg.doors;
          const dMat = family === 'botiquin_espejo' || cfg.mirror ? mirrorMat : frontMat;
          for (let i = 0; i < cfg.doors; i++) {
            this._addHingedDoor(root, {
              w: dw,
              h: doorH,
              xCenter: -W / 2 + 0.003 + dw * (i + 0.5),
              yCenter: doorY,
              zFront,
              hingeSide: i % 2 === 0 ? 'left' : 'right',
              frontMat: dMat,
              handleMat,
              hardwareStyle: cfg.hardware,
            });
          }
        }
      } else if (
        family === 'placard_corredizo' ||
        family === 'placard_batiente' ||
        family === 'vestidor' ||
        family === 'vestidor_doble' ||
        family === 'despensero_cocina' ||
        family === 'modulo_cajonera_vestidor'
      ) {
        const isSliding = family === 'placard_corredizo';
        const isOpenVest = family === 'vestidor' || family === 'vestidor_doble' || family === 'modulo_cajonera_vestidor';
        const isBatiente = family === 'placard_batiente' || family === 'despensero_cocina';
        const zH = isOpenVest ? 0.08 : this._addBase(root, W, D, cfg.base, bodyMat, ironMat);
        if (isOpenVest) {
          this._addBox(root, { w: W - 0.01, h: zH, d: D - 0.04, x: 0, y: zH / 2, z: 0, mat: bodyMat });
        }
        const bodyH = H - zH;
        const boxD = isSliding ? D - 0.05 : D;
        const zFront = boxD / 2;

        this._addBox(root, { w: T, h: bodyH, d: boxD, x: -W / 2 + T / 2, y: zH + bodyH / 2, z: 0, mat: bodyMat, shell: true });
        this._addBox(root, { w: T, h: bodyH, d: boxD, x: W / 2 - T / 2, y: zH + bodyH / 2, z: 0, mat: bodyMat, shell: true });
        this._addBox(root, { w: W - 2 * T, h: T, d: boxD, x: 0, y: zH + T / 2, z: 0, mat: bodyMat });
        this._addBox(root, { w: W - 2 * T, h: T, d: boxD, x: 0, y: zH + bodyH - T / 2, z: 0, mat: bodyMat, shell: true });
        this._addBox(root, { w: W - 0.01, h: bodyH - 0.01, d: 0.005, x: 0, y: zH + bodyH / 2, z: -boxD / 2 + 0.005, mat: innerMat });

        const bays = Math.max(1, Math.min(4, customDivs > 0 ? customDivs + 1 : W >= 2.0 ? 3 : W >= 1.0 ? 2 : 1));
        const bayWidths = [];
        if (bays === 2) {
          bayWidths.push((W - 3 * T) * dRatio, (W - 3 * T) * (1 - dRatio));
        } else {
          const bw = (W - T * (bays + 1)) / bays;
          for (let b = 0; b < bays; b++) bayWidths.push(bw);
        }

        const bauleraY = zH + bodyH * Math.max(0.68, Math.min(0.88, sBias + 0.3));
        const bayCenters = [];
        let cursorBx = -W / 2 + T;
        for (let b = 0; b < bays; b++) {
          const bw = bayWidths[b];
          const bx = cursorBx + bw / 2;
          bayCenters.push({ bx, bw });
          this._addBox(root, { w: bw - 0.004, h: T, d: boxD - 0.02, x: bx, y: bauleraY, z: -0.005, mat: bodyMat });
          if (b === 0) {
            this._addDragHandle('y', bx, bauleraY, zFront + 0.06, zH + bodyH * 0.55, zH + bodyH - 0.16);
          }
          if (b < bays - 1) {
            const divX = cursorBx + bw + T / 2;
            this._addBox(root, { w: T, h: bodyH - 2 * T, d: boxD - 0.015, x: divX, y: zH + bodyH / 2, z: -0.005, mat: bodyMat });
            if (b === 0) {
              this._addDragHandle('x', divX, zH + bodyH * 0.5, zFront + 0.06, -W / 2 + 0.25, W / 2 - 0.25);
            }
          }
          cursorBx += bw + T;
        }

        const firstBay = bayCenters[0];
        const drBay = bayCenters[Math.min(bays === 3 && isOpenVest ? 1 : 0, bayCenters.length - 1)];
        const drH = cfg.drawers > 0 ? Math.min(0.95, cfg.drawers * 0.17) : 0;
        if (cfg.drawers > 0) {
          this._addBox(root, { w: drBay.bw - 0.004, h: T, d: boxD - 0.02, x: drBay.bx, y: zH + T + drH, z: -0.005, mat: bodyMat });
          this._addDrawerStack(root, {
            count: cfg.drawers,
            bayW: drBay.bw,
            bayH: drH,
            yStart: zH + T,
            boxD: boxD - 0.02,
            xCenter: drBay.bx,
            zFront: isOpenVest ? zFront : zFront - 0.02,
            frontMat,
            innerMat,
            handleMat,
            hardwareStyle: cfg.hardware,
          });
        }

        if (family !== 'despensero_cocina' && family !== 'modulo_cajonera_vestidor') {
          const rodGeo = new THREE.CylinderGeometry(0.013, 0.013, Math.max(0.2, firstBay.bw - 0.02), 14);
          rodGeo.rotateZ(Math.PI / 2);
          const rod1 = new THREE.Mesh(rodGeo, chromeMat);
          rod1.position.set(firstBay.bx, bauleraY - 0.08, 0);
          root.add(rod1);
          if (family === 'vestidor' || family === 'vestidor_doble') {
            const rod2 = new THREE.Mesh(rodGeo, chromeMat);
            rod2.position.set(firstBay.bx, zH + bodyH * 0.44, 0);
            root.add(rod2);
          }
        }

        if (cfg.shelves > 0) {
          const rightBay = bayCenters[bayCenters.length - 1];
          const span = bauleraY - zH - 2 * T;
          for (let s = 1; s <= cfg.shelves; s++) {
            const sy = zH + T + (span * s) / (cfg.shelves + 1);
            this._addBox(root, { w: rightBay.bw - 0.004, h: T, d: boxD - 0.03, x: rightBay.bx, y: sy, z: -0.008, mat: bodyMat });
          }
        }

        if (isSliding && cfg.doors > 0) {
          const dCnt = Math.max(2, cfg.doors);
          const doorW = W / dCnt + 0.025;
          this._addBox(root, { w: W, h: 0.018, d: 0.048, x: 0, y: zH + bodyH - 0.009, z: zFront + 0.026, mat: chromeMat, edge: false });
          this._addBox(root, { w: W, h: 0.016, d: 0.048, x: 0, y: zH + 0.008, z: zFront + 0.026, mat: chromeMat, edge: false });

          const mirrorIdx = Math.floor(dCnt / 2);
          for (let i = 0; i < dCnt; i++) {
            const baseX = -W / 2 + (W / dCnt) * (i + 0.5);
            const trackZ = zFront + (i % 2 === 0 ? 0.014 : 0.038);
            const dGroup = new THREE.Group();
            dGroup.position.set(baseX, zH + bodyH / 2, trackZ);
            const useMirror = cfg.mirror && i === mirrorIdx;
            this._addBox(dGroup, { w: doorW, h: bodyH - 0.024, d: T, x: 0, y: 0, z: 0, mat: useMirror ? mirrorMat : frontMat, shell: true });
            this._addBox(dGroup, {
              w: 0.016,
              h: bodyH - 0.03,
              d: 0.024,
              x: i % 2 === 0 ? -doorW / 2 + 0.008 : doorW / 2 - 0.008,
              y: 0,
              z: 0.004,
              mat: handleMat,
              edge: false,
            });
            root.add(dGroup);
            const slideDir = i < dCnt / 2 ? 1 : -1;
            this.animatedDoors.push({
              type: 'slide',
              pivot: dGroup,
              baseX,
              slideOffset: slideDir * Math.min(0.48, doorW * 0.72),
            });
          }
        } else if (isBatiente && cfg.doors > 0) {
          const dw = (W - 0.006) / cfg.doors;
          for (let i = 0; i < cfg.doors; i++) {
            this._addHingedDoor(root, {
              w: dw,
              h: bodyH - 0.012,
              xCenter: -W / 2 + 0.003 + dw * (i + 0.5),
              yCenter: zH + bodyH / 2,
              zFront,
              hingeSide: i % 2 === 0 ? 'left' : 'right',
              frontMat,
              handleMat,
              hardwareStyle: cfg.hardware,
            });
          }
        }
      } else if (family === 'torre_horno') {
        const zH = this._addBase(root, W, D, cfg.base, bodyMat, ironMat);
        const bodyH = H - zH;
        const zFront = D / 2;
        this._addBox(root, { w: T, h: bodyH, d: D, x: -W / 2 + T / 2, y: zH + bodyH / 2, z: 0, mat: bodyMat, shell: true });
        this._addBox(root, { w: T, h: bodyH, d: D, x: W / 2 - T / 2, y: zH + bodyH / 2, z: 0, mat: bodyMat, shell: true });
        this._addBox(root, { w: W - 2 * T, h: T, d: D, x: 0, y: zH + T / 2, z: 0, mat: bodyMat });
        this._addBox(root, { w: W - 2 * T, h: T, d: D, x: 0, y: zH + bodyH - T / 2, z: 0, mat: bodyMat, shell: true });
        this._addBox(root, { w: W - 0.01, h: bodyH - 0.01, d: 0.005, x: 0, y: zH + bodyH / 2, z: -D / 2 + 0.005, mat: innerMat });

        // Zonas verticales: Cajones abajo (0..0.32), Horno (0.32..0.60), Microondas (0.60..0.78), Puerta arriba (0.78..1.0)
        const yOven0 = zH + bodyH * 0.3;
        const yMicro0 = zH + bodyH * 0.58;
        const yTop0 = zH + bodyH * 0.78;
        this._addBox(root, { w: W - 2 * T, h: T, d: D - 0.02, x: 0, y: yOven0, z: 0, mat: bodyMat });
        this._addBox(root, { w: W - 2 * T, h: T, d: D - 0.02, x: 0, y: yMicro0, z: 0, mat: bodyMat });
        this._addBox(root, { w: W - 2 * T, h: T, d: D - 0.02, x: 0, y: yTop0, z: 0, mat: bodyMat });

        if (cfg.drawers > 0) {
          this._addDrawerStack(root, {
            count: cfg.drawers,
            bayW: W - 2 * T,
            bayH: yOven0 - zH - T,
            yStart: zH + T,
            boxD: D,
            xCenter: 0,
            zFront,
            frontMat,
            innerMat,
            handleMat,
            hardwareStyle: cfg.hardware,
          });
        }
        // Horno + Microondas en vidrio negro
        this._addBox(root, { w: W - 2 * T - 0.02, h: yMicro0 - yOven0 - 0.04, d: D - 0.06, x: 0, y: (yOven0 + yMicro0) / 2, z: 0.01, mat: glassDarkMat });
        this._addBox(root, { w: W - 2 * T - 0.08, h: 0.012, d: 0.02, x: 0, y: yMicro0 - 0.07, z: zFront - 0.01, mat: chromeMat, edge: false });
        this._addBox(root, { w: W - 2 * T - 0.04, h: yTop0 - yMicro0 - 0.04, d: D - 0.1, x: 0, y: (yMicro0 + yTop0) / 2, z: 0.02, mat: glassDarkMat });

        if (cfg.doors > 0) {
          this._addHingedDoor(root, {
            w: W - 2 * T,
            h: zH + bodyH - yTop0 - T,
            xCenter: 0,
            yCenter: (yTop0 + zH + bodyH - T) / 2,
            zFront,
            hingeSide: 'left',
            frontMat,
            handleMat,
            hardwareStyle: cfg.hardware,
          });
        }
      } else if (family === 'mesa_comedor' || family === 'mesa_ratona') {
        const isRatona = family === 'mesa_ratona';
        const topT = 0.036;
        const legH = H - topT;
        this._addBox(root, { w: W, h: topT, d: D, x: 0, y: H - topT / 2, z: 0, mat: frontMat });
        if (isRatona && cfg.shelves > 0) {
          const shY = Math.max(0.11, H * sBias);
          this._addBox(root, { w: W - 0.12, h: 0.024, d: D - 0.08, x: 0, y: shY, z: 0, mat: bodyMat });
          this._addDragHandle('y', 0, shY, D / 2 + 0.05, 0.1, H - 0.12);
        }
        if (cfg.base === 'hierro') {
          const insetX = Math.min(0.18, W * 0.1);
          const legD = D - (isRatona ? 0.06 : 0.1);
          const tube = isRatona ? 0.03 : 0.05;
          for (const sx of [-1, 1]) {
            const lx = sx * (W / 2 - insetX);
            this._addBox(root, { w: tube, h: legH, d: tube, x: lx, y: legH / 2, z: -legD / 2 + tube / 2, mat: ironMat });
            this._addBox(root, { w: tube, h: legH, d: tube, x: lx, y: legH / 2, z: legD / 2 - tube / 2, mat: ironMat });
            this._addBox(root, { w: tube, h: tube, d: legD, x: lx, y: tube / 2, z: 0, mat: ironMat });
            this._addBox(root, { w: tube, h: tube, d: legD, x: lx, y: legH - tube / 2, z: 0, mat: ironMat });
          }
        } else if (cfg.base === 'zocalo') {
          const pedW = Math.min(0.24, W * 0.14);
          for (const sx of [-1, 1]) {
            this._addBox(root, { w: pedW, h: legH, d: D * 0.56, x: sx * (W * 0.28), y: legH / 2, z: 0, mat: bodyMat });
          }
        } else {
          const legS = isRatona ? 0.045 : 0.068;
          const ins = 0.05;
          for (const sx of [-1, 1]) {
            for (const sz of [-1, 1]) {
              this._addBox(root, {
                w: legS,
                h: legH,
                d: legS,
                x: sx * (W / 2 - ins - legS / 2),
                y: legH / 2,
                z: sz * (D / 2 - ins - legS / 2),
                mat: bodyMat,
              });
            }
          }
          this._addBox(root, { w: W - ins * 2 - legS * 2, h: 0.05, d: T, x: 0, y: legH - 0.03, z: D / 2 - ins - legS / 2, mat: bodyMat });
          this._addBox(root, { w: W - ins * 2 - legS * 2, h: 0.05, d: T, x: 0, y: legH - 0.03, z: -D / 2 + ins + legS / 2, mat: bodyMat });
        }
      } else if (family === 'escritorio' || family === 'escritorio_l') {
        const topT = 0.036;
        const legH = H - topT;
        const isL = family === 'escritorio_l';
        this._addBox(root, { w: W, h: topT, d: D, x: 0, y: H - topT / 2, z: 0, mat: bodyMat });

        const hasBox = cfg.drawers > 0 || isL;
        const pedW = hasBox ? Math.min(0.52, W * (isL ? 0.4 : 0.33)) : 0;
        const pedX = W / 2 - pedW / 2 - 0.03;
        const leftX = -W / 2 + 0.04;
        const tube = 0.04;
        const leftMat = cfg.base === 'patas_madera' ? bodyMat : ironMat;

        this._addBox(root, { w: tube, h: legH, d: tube, x: leftX, y: legH / 2, z: D / 2 - 0.05, mat: leftMat });
        this._addBox(root, { w: tube, h: legH, d: tube, x: leftX, y: legH / 2, z: -D / 2 + 0.05, mat: leftMat });
        this._addBox(root, { w: tube, h: tube, d: D - 0.1, x: leftX, y: legH - tube / 2, z: 0, mat: leftMat });
        this._addBox(root, { w: tube, h: tube, d: D - 0.1, x: leftX, y: tube / 2, z: 0, mat: leftMat });

        if (isL) {
          const retD = Math.min(1.1, D * 1.45);
          this._addBox(root, { w: pedW + 0.08, h: topT, d: retD, x: pedX, y: H - 0.08, z: (retD - D) / 2, mat: frontMat });
        }

        if (hasBox) {
          const zH = 0.08;
          const pedH = legH - zH - (isL ? 0.06 : 0);
          const pedD = isL ? D * 1.15 : D - 0.06;
          this._addBox(root, { w: T, h: pedH, d: pedD, x: pedX - pedW / 2 + T / 2, y: zH + pedH / 2, z: 0, mat: bodyMat, shell: true });
          this._addBox(root, { w: T, h: pedH, d: pedD, x: pedX + pedW / 2 - T / 2, y: zH + pedH / 2, z: 0, mat: bodyMat, shell: true });
          this._addBox(root, { w: pedW - 2 * T, h: T, d: pedD, x: pedX, y: zH + T / 2, z: 0, mat: bodyMat });
          this._addBox(root, { w: pedW - 0.04, h: zH, d: pedD - 0.04, x: pedX, y: zH / 2, z: 0, mat: leftMat });
          if (cfg.drawers > 0) {
            this._addDrawerStack(root, {
              count: cfg.drawers,
              bayW: pedW - 2 * T,
              bayH: pedH - T,
              yStart: zH + T,
              boxD: pedD - 0.02,
              xCenter: pedX,
              zFront: pedD / 2 - T / 2,
              frontMat,
              innerMat,
              handleMat,
              hardwareStyle: cfg.hardware,
            });
          }
        } else {
          const rightX = W / 2 - 0.04;
          this._addBox(root, { w: tube, h: legH, d: tube, x: rightX, y: legH / 2, z: D / 2 - 0.05, mat: leftMat });
          this._addBox(root, { w: tube, h: legH, d: tube, x: rightX, y: legH / 2, z: -D / 2 + 0.05, mat: leftMat });
          this._addBox(root, { w: tube, h: tube, d: D - 0.1, x: rightX, y: legH - tube / 2, z: 0, mat: leftMat });
          this._addBox(root, { w: tube, h: tube, d: D - 0.1, x: rightX, y: tube / 2, z: 0, mat: leftMat });
        }
      } else {
        // rack_tv, bajo_mesada, isla_cocina, biblioteca, comoda, vajillero_aparador, mesa_luz, zapatero_torre, isla_vestidor, tolva_bano, mueble_lavadero, archivador_oficina, estanteria_cubos
        const baseH = this._addBase(root, W, D, cfg.base, bodyMat, ironMat);
        const hasCounter = family === 'bajo_mesada' || family === 'isla_cocina';
        const counterH = hasCounter ? 0.032 : 0;
        const boxH = Math.max(0.28, H - baseH - counterH);
        const boxD = family === 'isla_cocina' ? D - 0.2 : D;
        const boxZ = family === 'isla_cocina' ? -0.1 : 0;
        const zFront = boxZ + boxD / 2;

        this._addBox(root, { w: T, h: boxH, d: boxD, x: -W / 2 + T / 2, y: baseH + boxH / 2, z: boxZ, mat: bodyMat, shell: true });
        this._addBox(root, { w: T, h: boxH, d: boxD, x: W / 2 - T / 2, y: baseH + boxH / 2, z: boxZ, mat: bodyMat, shell: true });
        this._addBox(root, { w: W - 2 * T, h: T, d: boxD, x: 0, y: baseH + T / 2, z: boxZ, mat: bodyMat });
        this._addBox(root, { w: W - 2 * T, h: T, d: boxD, x: 0, y: baseH + boxH - T / 2, z: boxZ, mat: bodyMat, shell: true });
        if (family !== 'estanteria_cubos') {
          this._addBox(root, { w: W - 0.01, h: boxH - 0.01, d: 0.005, x: 0, y: baseH + boxH / 2, z: boxZ - boxD / 2 + 0.005, mat: innerMat });
        }

        if (cfg.slats && (family === 'isla_cocina' || family === 'vajillero_aparador')) {
          this._addSlattedPanel(root, W - 0.02, boxH - 0.04, baseH + 0.02, boxZ - boxD / 2 - 0.01, frontMat, feltMat);
        }

        if (hasCounter) {
          this._addBox(root, { w: W + 0.02, h: counterH, d: D + 0.02, x: 0, y: baseH + boxH + counterH / 2, z: 0, mat: quartzMat });
        }

        const hasCenterOpen = (family === 'rack_tv' || family === 'mesa_luz') && cfg.shelves > 0;
        let bays = Math.max(1 + structuralDivs, customDivs + 1, (cfg.doors > 0 ? 1 : 0) + (cfg.drawers > 0 ? 1 : 0) + (hasCenterOpen ? 1 : 0));
        if (family === 'comoda' || family === 'isla_vestidor') bays = Math.max(customDivs + 1, cfg.width >= 135 ? 2 : 1);
        if (family === 'biblioteca' || family === 'estanteria_cubos') bays = Math.max(2, customDivs + 1, structuralDivs + 1);
        if (family === 'archivador_oficina' || family === 'tolva_bano' || family === 'mesa_luz') bays = 1;
        bays = Math.max(1, Math.min(5, bays));

        const bayWidths = [];
        if (bays === 2) {
          bayWidths.push((W - 3 * T) * dRatio, (W - 3 * T) * (1 - dRatio));
        } else {
          const bw = (W - T * (bays + 1)) / bays;
          for (let b = 0; b < bays; b++) bayWidths.push(bw);
        }

        let divCursorX = -W / 2 + T;
        const bayCenters = [];
        for (let b = 0; b < bays; b++) {
          const bw = bayWidths[b];
          bayCenters.push({ bx: divCursorX + bw / 2, bw });
          if (b < bays - 1) {
            const divX = divCursorX + bw + T / 2;
            this._addBox(root, { w: T, h: boxH - 2 * T, d: boxD - 0.016, x: divX, y: baseH + boxH / 2, z: boxZ - 0.004, mat: bodyMat });
            if (b === 0) {
              this._addDragHandle('x', divX, baseH + boxH / 2, zFront + 0.06, -W / 2 + 0.22, W / 2 - 0.22);
            }
          }
          divCursorX += bw + T;
        }

        if (family === 'biblioteca' || family === 'estanteria_cubos') {
          const lowH = cfg.doors > 0 ? boxH * Math.max(0.25, Math.min(0.55, sBias * 0.65)) : 0;
          if (cfg.doors > 0) {
            this._addBox(root, { w: W - 2 * T, h: T, d: boxD - 0.01, x: 0, y: baseH + lowH, z: boxZ, mat: bodyMat });
            this._addDragHandle('y', 0, baseH + lowH, zFront + 0.06, baseH + 0.22, baseH + boxH * 0.58);
            const doorW = (W - 0.01) / cfg.doors;
            for (let i = 0; i < cfg.doors; i++) {
              this._addHingedDoor(root, {
                w: doorW,
                h: lowH - T,
                xCenter: -W / 2 + 0.005 + doorW * (i + 0.5),
                yCenter: baseH + lowH / 2,
                zFront,
                hingeSide: i % 2 === 0 ? 'left' : 'right',
                frontMat,
                handleMat,
                hardwareStyle: cfg.hardware,
              });
            }
          }
          const openStart = baseH + Math.max(T, lowH);
          const openH = baseH + boxH - T - openStart;
          for (let s = 1; s <= cfg.shelves; s++) {
            const frac = cfg.doors === 0 && s === 1 ? sBias : s / (cfg.shelves + 1);
            const sy = openStart + openH * frac;
            for (let b = 0; b < bayCenters.length; b++) {
              this._addBox(root, { w: bayCenters[b].bw - 0.004, h: T, d: boxD - 0.02, x: bayCenters[b].bx, y: sy, z: boxZ, mat: bodyMat });
            }
            if (cfg.doors === 0 && s === 1) {
              this._addDragHandle('y', 0, sy, zFront + 0.06, openStart + 0.14, baseH + boxH - 0.14);
            }
          }
        } else if (family === 'comoda' || family === 'isla_vestidor' || family === 'archivador_oficina') {
          const perBay = Math.max(1, Math.ceil(cfg.drawers / bays));
          let rem = cfg.drawers;
          for (let b = 0; b < bays; b++) {
            const cnt = Math.min(perBay, rem);
            rem -= cnt;
            if (cnt <= 0) continue;
            this._addDrawerStack(root, {
              count: cnt,
              bayW: bayCenters[b].bw,
              bayH: boxH - 2 * T,
              yStart: baseH + T,
              boxD,
              xCenter: bayCenters[b].bx,
              zFront,
              frontMat,
              innerMat,
              handleMat,
              hardwareStyle: cfg.hardware,
            });
          }
        } else {
          const doorCols = cfg.doors;
          const drawerCols = cfg.drawers > 0 ? 1 : 0;
          const openCols = hasCenterOpen ? 1 : 0;
          const totalZones = Math.max(1, doorCols + drawerCols + openCols);
          const useSplit = bays === 2 && totalZones >= 2;
          const zoneW = (W - 2 * T - (totalZones - 1) * 0.006) / totalZones;

          let cursorX = -W / 2 + T;
          if (cfg.drawers > 0) {
            const drW = useSplit ? bayCenters[0].bw : totalZones === 1 ? W - 2 * T : zoneW * (totalZones >= 4 ? 1.15 : 1);
            this._addDrawerStack(root, {
              count: cfg.drawers,
              bayW: drW,
              bayH: boxH - 2 * T,
              yStart: baseH + T,
              boxD,
              xCenter: cursorX + drW / 2,
              zFront,
              frontMat,
              innerMat,
              handleMat,
              hardwareStyle: cfg.hardware,
            });
            cursorX += drW + 0.006;
          }

          const remW = W / 2 - T - cursorX;
          if (hasCenterOpen && doorCols > 0) {
            const openW = remW * (doorCols >= 2 ? 0.36 : 0.48);
            for (let s = 1; s <= cfg.shelves; s++) {
              const sy = baseH + T + (boxH - 2 * T) * (s === 1 ? sBias : s / (cfg.shelves + 1));
              this._addBox(root, { w: openW - 0.006, h: T, d: boxD - 0.02, x: cursorX + openW / 2, y: sy, z: boxZ, mat: bodyMat });
              if (s === 1) this._addDragHandle('y', cursorX + openW / 2, sy, zFront + 0.06, baseH + 0.08, baseH + boxH - 0.08);
            }
            cursorX += openW + 0.006;
          }

          const doorAreaW = W / 2 - T - cursorX;
          if (doorCols > 0 && doorAreaW > 0.14) {
            const dw = doorAreaW / doorCols;
            for (let d = 0; d < doorCols; d++) {
              const dx = cursorX + dw * (d + 0.5);
              if (cfg.shelves > 0 && !hasCenterOpen) {
                for (let s = 1; s <= cfg.shelves; s++) {
                  const sy = baseH + T + (boxH - 2 * T) * (s === 1 ? sBias : s / (cfg.shelves + 1));
                  this._addBox(root, { w: dw - 0.012, h: T, d: boxD - 0.04, x: dx, y: sy, z: boxZ - 0.01, mat: innerMat, edgeOpacity: 0.07 });
                }
              }
              this._addHingedDoor(root, {
                w: dw,
                h: boxH - 2 * T,
                xCenter: dx,
                yCenter: baseH + boxH / 2,
                zFront,
                hingeSide: d % 2 === 0 ? 'left' : 'right',
                frontMat,
                handleMat,
                hardwareStyle: cfg.hardware,
              });
            }
          } else if (remW > 0.14) {
            for (let s = 1; s <= cfg.shelves; s++) {
              const sy = baseH + T + (boxH - 2 * T) * (s === 1 ? sBias : s / (cfg.shelves + 1));
              this._addBox(root, { w: remW - 0.006, h: T, d: boxD - 0.02, x: cursorX + remW / 2, y: sy, z: boxZ, mat: bodyMat });
              if (s === 1) this._addDragHandle('y', cursorX + remW / 2, sy, zFront + 0.06, baseH + 0.08, baseH + boxH - 0.08);
            }
          }
        }
      }

      this.furnitureGroup.add(root);
      if (this.shadowDisc) {
        this.shadowDisc.scale.set(Math.max(0.8, W * 0.72), Math.max(0.6, D * 1.15), 1);
      }
      if (this.openProgress > 0.01) {
        this._applyDoorAnimation(this.openProgress);
      }
      if (options && options.resetView) {
        this.setView(this.currentViewPreset, true);
      } else {
        this._softFitCamera();
      }
      this.requestRender(22);
      this.renderer.render(this.scene, this.camera);
    }

    _getViewFocusY() {
      const H = this.currentCfg.height / 100;
      if (this.currentItem.family === 'alacena' || this.currentItem.family === 'botiquin_espejo') return 0.72 + H * 0.5;
      if (
        this.currentItem.family === 'vanitory' ||
        this.currentItem.family === 'vanitory_doble' ||
        (this.currentCfg.base === 'flotante' && this.currentItem.family !== 'rack_varillado' && this.currentItem.family !== 'respaldo_cama')
      ) {
        return 0.34 + H * 0.48;
      }
      return H * 0.5;
    }

    _softFitCamera() {
      if (!this.camera || !this.controls || !this.THREE) return;
      const cfg = this.currentCfg;
      const center = new this.THREE.Vector3(0, this._getViewFocusY(), 0);
      const maxDim = Math.max(cfg.width / 100, (cfg.height / 100) * 1.05, cfg.depth / 100, 0.95);
      const idealDist = maxDim * 1.9;
      const dir = this.camera.position.clone().sub(this.controls.target);
      if (dir.lengthSq() < 0.01) {
        this.setView(this.currentViewPreset, false);
        return;
      }
      dir.normalize();
      this.cameraTransition = {
        startPos: this.camera.position.clone(),
        endPos: center.clone().add(dir.multiplyScalar(idealDist)),
        startTarget: this.controls.target.clone(),
        endTarget: center,
        progress: 0,
      };
    }

    _applyDoorAnimation(t) {
      const ease = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      for (const d of this.animatedDoors) {
        if (d.type === 'hinge') {
          d.pivot.rotation.y = d.dir * d.maxAngle * ease;
        } else if (d.type === 'slide') {
          d.pivot.position.x = d.baseX + d.slideOffset * ease;
        }
      }
      for (const dr of this.animatedDrawers) {
        dr.group.position.z = dr.baseZ + dr.pullDist * ease;
      }
      const shellOpacity = 1 - ease * 0.42;
      for (const mesh of this.shellMeshes) {
        if (mesh.material) {
          mesh.material.transparent = true;
          mesh.material.opacity = shellOpacity;
        }
      }
    }

    toggleOpen(force) {
      this.openMode = typeof force === 'boolean' ? force : !this.openMode;
      this.targetOpenProgress = this.openMode ? 1 : 0;
      if (this.mode === 'canvas2d') {
        this.openProgress = this.targetOpenProgress;
        this._renderFallback2D();
      } else {
        this.requestRender(45);
      }
      return this.openMode;
    }

    setView(preset, immediate) {
      this.currentViewPreset = preset || '3/4';
      if (this.mode === 'canvas2d') {
        if (preset === 'front') { this.fallbackYaw = 0; this.fallbackPitch = 0.06; }
        else if (preset === 'side') { this.fallbackYaw = -Math.PI / 2; this.fallbackPitch = 0.08; }
        else if (preset === 'top') { this.fallbackYaw = 0; this.fallbackPitch = 1.25; }
        else { this.fallbackYaw = -0.58; this.fallbackPitch = 0.34; }
        this._renderFallback2D();
        return;
      }
      if (!this.camera || !this.controls || !this.THREE) return;

      const cfg = this.currentCfg;
      const center = new this.THREE.Vector3(0, this._getViewFocusY(), 0);
      const maxDim = Math.max(cfg.width / 100, (cfg.height / 100) * 1.05, cfg.depth / 100, 0.95);
      const dist = maxDim * 1.9;

      let targetPos;
      if (preset === 'front') targetPos = new this.THREE.Vector3(0, center.y, dist);
      else if (preset === 'side') targetPos = new this.THREE.Vector3(dist, center.y, 0.01);
      else if (preset === 'top') targetPos = new this.THREE.Vector3(0, center.y + dist * 1.15, 0.05);
      else targetPos = new this.THREE.Vector3(dist * 0.68, center.y + maxDim * 0.44, dist * 0.78);

      if (immediate) {
        this.camera.position.copy(targetPos);
        this.controls.target.copy(center);
        this.controls.update();
        this.cameraTransition = null;
        this.requestRender(6);
      } else {
        this.cameraTransition = {
          startPos: this.camera.position.clone(),
          endPos: targetPos,
          startTarget: this.controls.target.clone(),
          endTarget: center,
          progress: 0,
        };
        this.requestRender(24);
      }
    }

    capturePreviewDataUrl(snapW = 960, snapH = 640) {
      if (!this.canvas) return null;
      if (this.mode === 'webgl' && this.renderer && this.scene && this.camera) {
        this.renderer.render(this.scene, this.camera);
      }
      const out = document.createElement('canvas');
      out.width = snapW;
      out.height = snapH;
      const ctx = out.getContext('2d');
      ctx.fillStyle = '#F3F3F0';
      ctx.fillRect(0, 0, snapW, snapH);

      const cw = this.canvas.width || snapW;
      const ch = this.canvas.height || snapH;
      const scale = Math.max(snapW / cw, snapH / ch);
      const dw = cw * scale;
      const dh = ch * scale;
      ctx.drawImage(this.canvas, (snapW - dw) / 2, (snapH - dh) / 2, dw, dh);
      return out.toDataURL('image/jpeg', 0.88);
    }

    _startLoop() {
      if (this.rafId) cancelAnimationFrame(this.rafId);
      const tick = () => {
        if (this.disposed) return;
        this.rafId = requestAnimationFrame(tick);

        let animating = false;
        if (Math.abs(this.openProgress - this.targetOpenProgress) > 0.002) {
          this.openProgress += (this.targetOpenProgress - this.openProgress) * 0.14;
          this._applyDoorAnimation(this.openProgress);
          animating = true;
        } else if (this.openProgress !== this.targetOpenProgress) {
          this.openProgress = this.targetOpenProgress;
          this._applyDoorAnimation(this.openProgress);
          animating = true;
        }

        if (this.cameraTransition) {
          this.cameraTransition.progress = Math.min(1, this.cameraTransition.progress + 0.11);
          const t = this.cameraTransition.progress;
          const ease = 1 - Math.pow(1 - t, 3);
          this.camera.position.lerpVectors(this.cameraTransition.startPos, this.cameraTransition.endPos, ease);
          this.controls.target.lerpVectors(this.cameraTransition.startTarget, this.cameraTransition.endTarget, ease);
          if (t >= 1) this.cameraTransition = null;
          animating = true;
        }

        if (animating || this.needsRender || this.idleFrames > 0) {
          if (this.idleFrames > 0) this.idleFrames -= 1;
          this.needsRender = false;
          this.controls.update();
          this.renderer.render(this.scene, this.camera);
        }
      };
      tick();
    }

    /* ==================== FALLBACK ISOMÉTRICO 2D (SIN WEBGL) ==================== */
    _initFallback2D() {
      const { w, h } = this._getStageSize();
      const dpr = Math.min(global.devicePixelRatio || 1, 2);
      this.canvas.width = w * dpr;
      this.canvas.height = h * dpr;
      this.fallbackCtx = this.canvas.getContext('2d');

      this.canvas.addEventListener('pointerdown', (e) => {
        this.fallbackDragging = true;
        this.fallbackLastPtr = { x: e.clientX, y: e.clientY };
      });
      global.addEventListener('pointermove', (e) => {
        if (!this.fallbackDragging || this.mode !== 'canvas2d') return;
        const dx = e.clientX - this.fallbackLastPtr.x;
        const dy = e.clientY - this.fallbackLastPtr.y;
        this.fallbackLastPtr = { x: e.clientX, y: e.clientY };
        this.fallbackYaw += dx * 0.008;
        this.fallbackPitch = Math.max(0.05, Math.min(1.25, this.fallbackPitch + dy * 0.006));
        this._renderFallback2D();
      });
      global.addEventListener('pointerup', () => { this.fallbackDragging = false; });
      this.canvas.addEventListener('wheel', (e) => {
        if (this.mode !== 'canvas2d') return;
        e.preventDefault();
        this.fallbackZoom = Math.max(0.55, Math.min(1.85, this.fallbackZoom * (e.deltaY > 0 ? 0.94 : 1.06)));
        this._renderFallback2D();
      }, { passive: false });
      this._bindResize();
    }

    _projectPoint(x, y, z, cx, cy, scale) {
      const x1 = x * Math.cos(this.fallbackYaw) - z * Math.sin(this.fallbackYaw);
      const z1 = x * Math.sin(this.fallbackYaw) + z * Math.cos(this.fallbackYaw);
      const y2 = y * Math.cos(this.fallbackPitch) - z1 * Math.sin(this.fallbackPitch);
      const z2 = y * Math.sin(this.fallbackPitch) + z1 * Math.cos(this.fallbackPitch);
      const persp = 4.2 / Math.max(1.2, 4.2 - z2 * 0.55);
      return { x: cx + x1 * scale * persp, y: cy - y2 * scale * persp, z: z2 };
    }

    _drawIsoBox(ctx, cx, cy, scale, opts) {
      const hx = opts.w / 2;
      const hy = opts.h / 2;
      const hz = opts.d / 2;
      const verts = [
        [-hx, -hy, hz], [hx, -hy, hz], [hx, hy, hz], [-hx, hy, hz],
        [-hx, -hy, -hz], [hx, -hy, -hz], [hx, hy, -hz], [-hx, hy, -hz],
      ].map(([vx, vy, vz]) => this._projectPoint(vx + opts.x, vy + opts.y, vz + opts.z, cx, cy, scale));

      const faces = [
        { idx: [3, 2, 6, 7], shade: 1.08 },
        { idx: [0, 1, 2, 3], shade: 0.98 },
        { idx: [1, 5, 6, 2], shade: 0.84 },
        { idx: [4, 0, 3, 7], shade: 0.8 },
        { idx: [5, 4, 7, 6], shade: 0.72 },
      ].map((f) => ({ ...f, avgZ: f.idx.reduce((a, vi) => a + verts[vi].z, 0) / 4 }));
      faces.sort((a, b) => a.avgZ - b.avgZ);

      for (const f of faces) {
        ctx.beginPath();
        ctx.moveTo(verts[f.idx[0]].x, verts[f.idx[0]].y);
        for (let i = 1; i < 4; i++) ctx.lineTo(verts[f.idx[i]].x, verts[f.idx[i]].y);
        ctx.closePath();
        ctx.fillStyle = shadeHex(opts.hex, f.shade);
        ctx.fill();
        ctx.strokeStyle = 'rgba(24, 24, 23, 0.28)';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }

    _renderFallback2D() {
      if (!this.fallbackCtx) return;
      const ctx = this.fallbackCtx;
      const cw = this.canvas.width;
      const ch = this.canvas.height;
      ctx.fillStyle = '#F3F3F0';
      ctx.fillRect(0, 0, cw, ch);

      const cfg = this.currentCfg;
      const W = cfg.width / 100;
      const H = cfg.height / 100;
      const D = cfg.depth / 100;
      const bodyHex = SR.getFinish(cfg.bodyFinish).baseHex;
      const frontHex = SR.getFinish(cfg.frontFinish).baseHex;
      const maxDim = Math.max(W, H, D, 1);
      const scale = (Math.min(cw, ch) * 0.44 * this.fallbackZoom) / maxDim;
      const cx = cw * 0.5;
      const cy = ch * 0.56 + (H * scale) * 0.28;

      const pFloor = this._projectPoint(0, 0, 0, cx, cy, scale);
      ctx.fillStyle = 'rgba(24, 24, 23, 0.12)';
      ctx.beginPath();
      ctx.ellipse(pFloor.x, pFloor.y + 8, W * scale * 0.52, D * scale * 0.34, 0, 0, Math.PI * 2);
      ctx.fill();

      if (this.currentItem.family === 'rack_varillado' || this.currentItem.family === 'respaldo_cama') {
        const cH = H * 0.35;
        this._drawIsoBox(ctx, cx, cy, scale, { w: W, h: H - cH, d: 0.03, x: 0, y: cH + (H - cH) / 2, z: -D / 2, hex: bodyHex });
        this._drawIsoBox(ctx, cx, cy, scale, { w: W, h: cH, d: D, x: 0, y: cH / 2 + 0.1, z: 0, hex: frontHex });
      } else if (this.currentItem.family === 'mesa_comedor' || this.currentItem.family === 'mesa_ratona') {
        this._drawIsoBox(ctx, cx, cy, scale, { w: W, h: 0.04, d: D, x: 0, y: H - 0.02, z: 0, hex: frontHex });
        this._drawIsoBox(ctx, cx, cy, scale, { w: 0.06, h: H - 0.04, d: D - 0.1, x: -W / 2 + 0.14, y: (H - 0.04) / 2, z: 0, hex: '#262729' });
        this._drawIsoBox(ctx, cx, cy, scale, { w: 0.06, h: H - 0.04, d: D - 0.1, x: W / 2 - 0.14, y: (H - 0.04) / 2, z: 0, hex: '#262729' });
      } else {
        this._drawIsoBox(ctx, cx, cy, scale, { w: W, h: H * 0.88, d: D, x: 0, y: H * 0.5, z: 0, hex: bodyHex });
        const pull = this.openMode ? 0.14 : 0;
        if (!['vestidor', 'vestidor_doble'].includes(this.currentItem.family)) {
          this._drawIsoBox(ctx, cx, cy, scale, { w: W - 0.04, h: H * 0.82, d: 0.02, x: 0, y: H * 0.5, z: D / 2 + 0.014 + pull, hex: frontHex });
        }
        if (this.currentItem.family === 'vanitory' || this.currentItem.family === 'vanitory_doble') {
          this._drawIsoBox(ctx, cx, cy, scale, { w: W + 0.02, h: 0.03, d: D + 0.02, x: 0, y: H * 0.94, z: 0, hex: '#FFFFFF' });
          this._drawIsoBox(ctx, cx, cy, scale, { w: 0.34, h: 0.1, d: 0.28, x: 0, y: H * 0.99, z: 0, hex: '#FFFFFF' });
        }
      }
    }

    dispose() {
      this.disposed = true;
      if (this.rafId) cancelAnimationFrame(this.rafId);
      if (this._onResize) global.removeEventListener('resize', this._onResize);
      if (this._onPointerDown && this.canvas) this.canvas.removeEventListener('pointerdown', this._onPointerDown);
      if (this._onPointerMove) global.removeEventListener('pointermove', this._onPointerMove);
      if (this._onPointerUp) global.removeEventListener('pointerup', this._onPointerUp);
      if (this._ro) this._ro.disconnect();
      if (this.renderer) this.renderer.dispose();
    }
  }

  /* ==================== TARJETA BRANDED PNG PARA WHATSAPP ==================== */
  function generateBrandedPreviewCard(item, calc, store, snapshotDataUrl) {
    return new Promise((resolve) => {
      const c = document.createElement('canvas');
      c.width = 960;
      c.height = 680;
      const ctx = c.getContext('2d');
      const loc = SR.getLocaleLabels ? SR.getLocaleLabels(store.currency) : { shortDisclaimer: 'Presupuesto orientativo' };
      const displayName = SR.getDisplayItemName ? SR.getDisplayItemName(item, store.currency) : item.name;

      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, 960, 680);

      // Header verde salvia + nombre carpintería (+ logo si existe)
      ctx.fillStyle = '#F7F7F5';
      ctx.fillRect(0, 0, 960, 96);
      ctx.fillStyle = '#4A6642';
      ctx.fillRect(0, 94, 960, 3);

      const drawHeaderText = (textX) => {
        ctx.fillStyle = '#181817';
        ctx.font = 'bold 28px Georgia, serif';
        ctx.fillText(String(store.storeName || 'Atelier Roble'), textX, 46);
        ctx.fillStyle = '#5E5B55';
        ctx.font = '600 16px sans-serif';
        ctx.fillText(`${store.city || ''} · Vista Previa 3D Personalizada`, textX, 74);

        ctx.fillStyle = '#4A6642';
        ctx.beginPath();
        ctx.roundRect(690, 26, 236, 42, 21);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.font = 'bold 16px monospace';
        ctx.fillText(`${calc.cfg.width} × ${calc.cfg.height} × ${calc.cfg.depth} cm`, 714, 53);
      };

      const finishCard = () => {
        ctx.fillStyle = '#181817';
        ctx.fillRect(0, 528, 960, 152);

        ctx.fillStyle = '#FFFFFF';
        ctx.font = 'bold 26px Georgia, serif';
        ctx.fillText(displayName, 34, 572);

        const bName = SR.getFinish(calc.cfg.bodyFinish).name;
        const fName = SR.getFinish(calc.cfg.frontFinish).name;
        ctx.fillStyle = '#D5D2CA';
        ctx.font = '500 16px sans-serif';
        ctx.fillText(`Estructura ${bName}  ·  Frentes ${fName}`, 34, 604);
        ctx.fillStyle = '#A8BE9F';
        ctx.font = '600 14.5px sans-serif';
        ctx.fillText(`Demora aprox.: ${calc.leadDays} días hábiles · ${loc.shortDisclaimer}`, 34, 636);

        ctx.textAlign = 'right';
        ctx.fillStyle = '#C9DFC1';
        ctx.font = 'bold 13px sans-serif';
        ctx.fillText('PRESUPUESTO ORIENTATIVO', 926, 566);
        ctx.fillStyle = '#FFFFFF';
        ctx.font = 'bold 34px monospace';
        ctx.fillText(calc.formattedEstimate, 926, 608);
        ctx.fillStyle = '#D5D2CA';
        ctx.font = '500 14px monospace';
        ctx.fillText(`Rango ${calc.formattedLow} – ${calc.formattedHigh}`, 926, 638);
        ctx.textAlign = 'left';

        resolve(c.toDataURL('image/png'));
      };

      const loadSnapshot = () => {
        if (snapshotDataUrl) {
          const img = new Image();
          img.onload = () => {
            ctx.drawImage(img, 34, 114, 892, 398);
            finishCard();
          };
          img.onerror = finishCard;
          img.src = snapshotDataUrl;
        } else {
          finishCard();
        }
      };

      if (store.logoDataUrl && String(store.logoDataUrl).startsWith('data:image/')) {
        const logoImg = new Image();
        logoImg.onload = () => {
          const maxBox = 56;
          const sc = Math.min(maxBox / Math.max(1, logoImg.width), maxBox / Math.max(1, logoImg.height));
          const lw = logoImg.width * sc;
          const lh = logoImg.height * sc;
          ctx.drawImage(logoImg, 34, 20 + (maxBox - lh) / 2, lw, lh);
          drawHeaderText(34 + lw + 16);
          loadSnapshot();
        };
        logoImg.onerror = () => {
          drawHeaderText(34);
          loadSnapshot();
        };
        logoImg.src = store.logoDataUrl;
      } else {
        drawHeaderText(34);
        loadSnapshot();
      }
    });
  }

  /* ==================== MINIATURA ISOMÉTRICA PARA TARJETAS DE CATÁLOGO ==================== */
  function renderCardThumbnail(canvas, item, customCfg) {
    if (!canvas) return;
    const cfg = SR.clampConfig(item, customCfg || item.defaults);
    const dpr = Math.min(global.devicePixelRatio || 1, 2);
    const cssW = canvas.clientWidth || 320;
    const cssH = canvas.clientHeight || 200;
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);

    const ctx = canvas.getContext('2d');
    ctx.scale(dpr, dpr);

    const bg = ctx.createLinearGradient(0, 0, 0, cssH);
    bg.addColorStop(0, '#F8F8F6');
    bg.addColorStop(1, '#EEEEEC');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, cssW, cssH);

    const W = cfg.width / 100;
    const H = cfg.height / 100;
    const D = cfg.depth / 100;
    const bodyHex = SR.getFinish(cfg.bodyFinish).baseHex;
    const frontHex = SR.getFinish(cfg.frontFinish).baseHex;
    const legHex = cfg.base === 'hierro' ? '#242527' : bodyHex;

    const maxSpan = Math.max(W * 1.05, H * 1.18, D * 1.1, 1.0);
    const scale = (Math.min(cssW, cssH) * 0.52) / maxSpan;
    const yaw = -0.56;
    const pitch = 0.34;
    const cx = cssW * 0.5;
    const cy = cssH * 0.57 + (H * scale) * 0.29;

    function proj(x, y, z) {
      const x1 = x * Math.cos(yaw) - z * Math.sin(yaw);
      const z1 = x * Math.sin(yaw) + z * Math.cos(yaw);
      const y2 = y * Math.cos(pitch) - z1 * Math.sin(pitch);
      const z2 = y * Math.sin(pitch) + z1 * Math.cos(pitch);
      return { x: cx + x1 * scale, y: cy - y2 * scale, z: z2 };
    }

    function drawBox(opts) {
      const hx = opts.w / 2, hy = opts.h / 2, hz = opts.d / 2;
      const pts = [
        [-hx, -hy, hz], [hx, -hy, hz], [hx, hy, hz], [-hx, hy, hz],
        [-hx, -hy, -hz], [hx, -hy, -hz], [hx, hy, -hz], [-hx, hy, -hz],
      ].map(([vx, vy, vz]) => proj(vx + opts.x, vy + opts.y, vz + opts.z));

      const faces = [
        { idx: [3, 2, 6, 7], shade: 1.08 },
        { idx: [0, 1, 2, 3], shade: 0.98 },
        { idx: [1, 5, 6, 2], shade: 0.85 },
        { idx: [4, 0, 3, 7], shade: 0.82 },
      ].map((f) => ({ ...f, z: f.idx.reduce((s, i) => s + pts[i].z, 0) / 4 }));
      faces.sort((a, b) => a.z - b.z);

      for (const f of faces) {
        ctx.beginPath();
        ctx.moveTo(pts[f.idx[0]].x, pts[f.idx[0]].y);
        for (let i = 1; i < 4; i++) ctx.lineTo(pts[f.idx[i]].x, pts[f.idx[i]].y);
        ctx.closePath();
        ctx.fillStyle = shadeHex(opts.hex, f.shade);
        ctx.fill();
        ctx.strokeStyle = 'rgba(24, 24, 23, 0.24)';
        ctx.lineWidth = 0.85;
        ctx.stroke();
      }
    }

    const baseC = proj(0, 0, 0);
    ctx.fillStyle = 'rgba(24, 24, 23, 0.1)';
    ctx.beginPath();
    ctx.ellipse(baseC.x, baseC.y + 5, W * scale * 0.46, D * scale * 0.26, 0, 0, Math.PI * 2);
    ctx.fill();

    if (item.family === 'rack_varillado' || item.family === 'respaldo_cama') {
      const cH = Math.min(0.42, H * 0.34);
      const backH = H - cH;
      drawBox({ w: W, h: backH, d: 0.03, x: 0, y: 0.16 + cH + backH / 2, z: -D / 2, hex: bodyHex });
      const slatCount = Math.max(8, Math.round(W * 8));
      for (let i = 0; i < slatCount; i++) {
        const sx = -W / 2 + 0.06 + ((W - 0.12) * i) / Math.max(1, slatCount - 1);
        drawBox({ w: 0.025, h: backH - 0.02, d: 0.015, x: sx, y: 0.16 + cH + backH / 2, z: -D / 2 + 0.022, hex: shadeHex(bodyHex, 0.86) });
      }
      if (item.family === 'respaldo_cama') {
        const nW = Math.min(0.5, W * 0.22);
        drawBox({ w: nW, h: cH * 0.75, d: D, x: -W / 2 + nW / 2, y: 0.16 + cH * 0.37, z: 0, hex: frontHex });
        drawBox({ w: nW, h: cH * 0.75, d: D, x: W / 2 - nW / 2, y: 0.16 + cH * 0.37, z: 0, hex: frontHex });
      } else {
        drawBox({ w: W, h: cH, d: D, x: 0, y: 0.16 + cH / 2, z: 0, hex: frontHex });
      }
      return;
    }

    if (item.family === 'vanitory' || item.family === 'vanitory_doble') {
      drawBox({ w: W, h: H * 0.72, d: D, x: 0, y: 0.2 + H * 0.36, z: 0, hex: bodyHex });
      drawBox({ w: W - 0.04, h: H * 0.65, d: 0.02, x: 0, y: 0.2 + H * 0.36, z: D / 2 + 0.01, hex: frontHex });
      drawBox({ w: W + 0.02, h: 0.03, d: D + 0.02, x: 0, y: 0.2 + H * 0.73, z: 0, hex: '#FFFFFF' });
      const sinks = item.family === 'vanitory_doble' ? [-W * 0.26, W * 0.26] : [0];
      sinks.forEach((sx) => {
        drawBox({ w: W * (sinks.length > 1 ? 0.26 : 0.38), h: 0.1, d: D * 0.52, x: sx, y: 0.2 + H * 0.79, z: 0, hex: '#FFFFFF' });
      });
      return;
    }

    if (item.family === 'mesa_comedor' || item.family === 'mesa_ratona') {
      const legH = H - 0.036;
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          drawBox({ w: 0.055, h: legH, d: 0.055, x: sx * (W / 2 - 0.12), y: legH / 2, z: sz * (D / 2 - 0.08), hex: legHex });
        }
      }
      if (item.family === 'mesa_ratona') {
        drawBox({ w: W - 0.14, h: 0.024, d: D - 0.1, x: 0, y: H * 0.38, z: 0, hex: bodyHex });
      }
      drawBox({ w: W, h: 0.038, d: D, x: 0, y: H - 0.019, z: 0, hex: frontHex });
      return;
    }

    if (item.family === 'escritorio' || item.family === 'escritorio_l') {
      const legH = H - 0.036;
      drawBox({ w: 0.045, h: legH, d: D - 0.1, x: -W / 2 + 0.05, y: legH / 2, z: 0, hex: legHex });
      const pedW = Math.min(0.45, W * 0.32);
      drawBox({ w: pedW, h: legH, d: D - 0.08, x: W / 2 - pedW / 2 - 0.04, y: legH / 2, z: 0, hex: bodyHex });
      drawBox({ w: pedW - 0.03, h: legH - 0.08, d: 0.02, x: W / 2 - pedW / 2 - 0.04, y: legH / 2, z: (D - 0.08) / 2 + 0.01, hex: frontHex });
      drawBox({ w: W, h: 0.036, d: D, x: 0, y: H - 0.018, z: 0, hex: bodyHex });
      return;
    }

    const baseH = cfg.base === 'zocalo' ? 0.08 : cfg.base === 'flotante' ? 0.22 : 0.13;
    const boxH = H - baseH;
    if (cfg.base === 'zocalo') {
      drawBox({ w: W - 0.04, h: baseH, d: D - 0.04, x: 0, y: baseH / 2, z: 0, hex: bodyHex });
    } else if (cfg.base !== 'flotante') {
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          drawBox({ w: 0.04, h: baseH, d: 0.04, x: sx * (W / 2 - 0.08), y: baseH / 2, z: sz * (D / 2 - 0.07), hex: legHex });
        }
      }
    }

    drawBox({ w: W, h: boxH, d: D, x: 0, y: baseH + boxH / 2, z: 0, hex: bodyHex });
    if (['vestidor', 'vestidor_doble', 'zapatero_torre', 'modulo_cajonera_vestidor'].includes(item.family)) {
      drawBox({ w: W - 0.08, h: boxH - 0.08, d: 0.015, x: 0, y: baseH + boxH / 2, z: D / 2 + 0.008, hex: '#E6E1D7' });
      drawBox({ w: 0.03, h: boxH - 0.08, d: 0.03, x: 0, y: baseH + boxH / 2, z: D / 2 + 0.015, hex: bodyHex });
      drawBox({ w: W * 0.44, h: 0.025, d: 0.025, x: -W * 0.24, y: baseH + boxH * 0.74, z: D / 2 + 0.018, hex: '#C6CBD0' });
      for (let s = 1; s <= 3; s++) {
        drawBox({ w: W * 0.44, h: 0.028, d: 0.03, x: W * 0.24, y: baseH + (boxH * s) / 4, z: D / 2 + 0.016, hex: bodyHex });
      }
      drawBox({ w: W * 0.44, h: boxH * 0.24, d: 0.028, x: -W * 0.24, y: baseH + boxH * 0.16, z: D / 2 + 0.018, hex: frontHex });
    } else if (item.family === 'torre_horno') {
      drawBox({ w: W - 0.06, h: boxH * 0.28, d: 0.025, x: 0, y: baseH + boxH * 0.44, z: D / 2 + 0.014, hex: '#181A1D' });
      drawBox({ w: W - 0.08, h: boxH * 0.18, d: 0.025, x: 0, y: baseH + boxH * 0.68, z: D / 2 + 0.014, hex: '#181A1D' });
      drawBox({ w: W - 0.05, h: boxH * 0.24, d: 0.02, x: 0, y: baseH + boxH * 0.14, z: D / 2 + 0.012, hex: frontHex });
    } else if (item.family === 'biblioteca' || item.family === 'estanteria_cubos') {
      drawBox({ w: W - 0.07, h: boxH - 0.07, d: 0.012, x: 0, y: baseH + boxH / 2, z: D / 2 + 0.006, hex: '#ECE8E0' });
      const rows = Math.max(3, Math.min(5, cfg.shelves || 4));
      for (let s = 1; s < rows; s++) {
        drawBox({ w: W - 0.06, h: 0.03, d: 0.03, x: 0, y: baseH + (boxH * s) / rows, z: D / 2 + 0.014, hex: bodyHex });
      }
      if (cfg.doors > 0) {
        drawBox({ w: W - 0.06, h: boxH * 0.26, d: 0.025, x: 0, y: baseH + boxH * 0.15, z: D / 2 + 0.02, hex: frontHex });
      }
    } else if (cfg.doors > 0 || cfg.drawers > 0) {
      const cols = Math.max(1, Math.min(3, cfg.doors || 1));
      const fW = (W - 0.04) / cols;
      for (let c = 0; c < cols; c++) {
        const fx = -W / 2 + 0.02 + fW * (c + 0.5);
        const isMir = (item.family === 'placard_corredizo' && cfg.mirror && c === Math.floor(cols / 2)) || item.family === 'botiquin_espejo';
        const fHex = isMir ? '#DFE7EB' : frontHex;
        drawBox({ w: fW - 0.01, h: boxH - 0.05, d: 0.02, x: fx, y: baseH + boxH / 2, z: D / 2 + 0.012, hex: fHex });
      }
    }
    if (item.family === 'bajo_mesada' || item.family === 'isla_cocina') {
      drawBox({ w: W + 0.02, h: 0.032, d: D + 0.02, x: 0, y: H - 0.01, z: 0, hex: '#F6F4EF' });
    }
  }

  SR.ShowroomEngine = ShowroomEngine;
  SR.renderCardThumbnail = renderCardThumbnail;
  SR.generateBrandedPreviewCard = generateBrandedPreviewCard;
})(window);
