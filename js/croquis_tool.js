/**
 * PresuVoz — Herramienta de Croquis de Obra 2D, Despiece Técnico y Planos A4.
 * Permite tomar medidas de pared en casa del cliente, marcar enchufes/agua/ventanas/columnas,
 * mover el mueble sobre la pared, guardar visitas de obra y exportar el Plano + Despiece PDF.
 */
(function (global) {
  'use strict';

  const SR = (global.Showroom3D = global.Showroom3D || {});
  const JOBS_KEY = 'pv_studio_croquis_jobs_v1';

  class CroquisTool {
    constructor(canvas, opts) {
      this.canvas = canvas;
      this.ctx = canvas ? canvas.getContext('2d') : null;
      this.opts = opts || {};
      this.wallW = 320;
      this.wallH = 260;
      this.furnW = 200;
      this.furnH = 140;
      this.furnXRatio = 0.5;
      this.markers = []; // { type: 'outlet'|'water'|'window'|'col', rx, ry }
      this.strokes = []; // [ [ {rx, ry}, ... ] ]
      this.activeTool = 'move'; // 'move' | 'outlet' | 'water' | 'window' | 'col' | 'pen'
      this.dragging = false;
      this.activeStroke = null;
      this._bindEvents();
      this.draw();
    }

    setWallDims(wCm, hCm) {
      this.wallW = Math.max(100, Math.min(800, Number(wCm) || 320));
      this.wallH = Math.max(120, Math.min(450, Number(hCm) || 260));
      this.draw();
    }

    setFurnitureDims(wCm, hCm) {
      this.furnW = Math.max(30, Number(wCm) || 180);
      this.furnH = Math.max(30, Number(hCm) || 90);
      this.draw();
    }

    setTool(toolName) {
      this.activeTool = toolName || 'move';
      if (this.canvas) {
        this.canvas.style.cursor = this.activeTool === 'pen' ? 'crosshair' : this.activeTool === 'move' ? 'ew-resize' : 'copy';
      }
    }

    undo() {
      if (this.strokes.length > 0 && (this.activeTool === 'pen' || this.markers.length === 0)) {
        this.strokes.pop();
      } else if (this.markers.length > 0) {
        this.markers.pop();
      } else if (this.strokes.length > 0) {
        this.strokes.pop();
      }
      this.draw();
    }

    clearAnnotations() {
      this.markers = [];
      this.strokes = [];
      this.draw();
    }

    _getWallBox() {
      const cssW = 640;
      const cssH = 380;
      const padL = 58;
      const padR = 26;
      const padT = 36;
      const padB = 48;
      const availW = cssW - padL - padR;
      const availH = cssH - padT - padB;
      const scale = Math.min(availW / this.wallW, availH / this.wallH);
      const rw = this.wallW * scale;
      const rh = this.wallH * scale;
      const rx = padL + (availW - rw) / 2;
      const ry = padT + (availH - rh) / 2;
      return { cssW, cssH, scale, rx, ry, rw, rh };
    }

    _pointerToNorm(e) {
      const rect = this.canvas.getBoundingClientRect();
      const box = this._getWallBox();
      const cx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * box.cssW;
      const cy = ((e.clientY - rect.top) / Math.max(1, rect.height)) * box.cssH;
      return {
        nx: Math.max(0, Math.min(1, (cx - box.rx) / Math.max(1, box.rw))),
        ny: Math.max(0, Math.min(1, (cy - box.ry) / Math.max(1, box.rh))),
      };
    }

    _bindEvents() {
      if (!this.canvas) return;
      this.canvas.addEventListener('pointerdown', (e) => {
        const pt = this._pointerToNorm(e);
        if (this.activeTool === 'move') {
          this.dragging = true;
          this.furnXRatio = Math.max(0.12, Math.min(0.88, pt.nx));
          this.draw();
        } else if (this.activeTool === 'pen') {
          this.dragging = true;
          this.activeStroke = [pt];
          this.strokes.push(this.activeStroke);
          this.draw();
        } else {
          this.markers.push({ type: this.activeTool, rx: pt.nx, ry: pt.ny });
          this.draw();
        }
      });

      this.canvas.addEventListener('pointermove', (e) => {
        if (!this.dragging) return;
        const pt = this._pointerToNorm(e);
        if (this.activeTool === 'move') {
          this.furnXRatio = Math.max(0.12, Math.min(0.88, pt.nx));
          this.draw();
        } else if (this.activeTool === 'pen' && this.activeStroke) {
          this.activeStroke.push(pt);
          this.draw();
        }
      });

      const endDrag = () => {
        this.dragging = false;
        this.activeStroke = null;
      };
      this.canvas.addEventListener('pointerup', endDrag);
      this.canvas.addEventListener('pointerleave', endDrag);
    }

    draw() {
      if (!this.canvas || !this.ctx) return;
      const box = this._getWallBox();
      const dpr = Math.min(global.devicePixelRatio || 1, 2);
      this.canvas.width = box.cssW * dpr;
      this.canvas.height = box.cssH * dpr;

      const ctx = this.ctx;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Fondo lámina técnica limpia
      ctx.fillStyle = '#FAFAF8';
      ctx.fillRect(0, 0, box.cssW, box.cssH);

      // Grilla de 20 cm
      ctx.save();
      ctx.beginPath();
      ctx.rect(box.rx, box.ry, box.rw, box.rh);
      ctx.clip();

      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(box.rx, box.ry, box.rw, box.rh);

      ctx.strokeStyle = '#EFECE5';
      ctx.lineWidth = 1;
      for (let cm = 20; cm < this.wallW; cm += 20) {
        const gx = box.rx + cm * box.scale;
        ctx.beginPath();
        ctx.moveTo(gx, box.ry);
        ctx.lineTo(gx, box.ry + box.rh);
        ctx.stroke();
      }
      for (let cm = 20; cm < this.wallH; cm += 20) {
        const gy = box.ry + cm * box.scale;
        ctx.beginPath();
        ctx.moveTo(box.rx, gy);
        ctx.lineTo(box.rx + box.rw, gy);
        ctx.stroke();
      }

      // Mueble proyectado a escala real sobre la pared
      const fw = Math.min(box.rw, this.furnW * box.scale);
      const fh = Math.min(box.rh, this.furnH * box.scale);
      const rawFx = box.rx + box.rw * this.furnXRatio - fw / 2;
      const fx = Math.max(box.rx + 2, Math.min(box.rx + box.rw - fw - 2, rawFx));
      const fy = box.ry + box.rh - fh;

      ctx.fillStyle = 'rgba(74, 102, 66, 0.14)';
      ctx.strokeStyle = '#4A6642';
      ctx.lineWidth = 2;
      ctx.fillRect(fx, fy, fw, fh);
      ctx.strokeRect(fx, fy, fw, fh);

      ctx.fillStyle = '#2F4629';
      ctx.font = 'bold 12px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`${this.furnW} × ${this.furnH} cm`, fx + fw / 2, fy + fh / 2 + 4);

      // Cotas libres a izquierda y derecha del mueble
      const leftSpaceCm = Math.max(0, Math.round((fx - box.rx) / box.scale));
      const rightSpaceCm = Math.max(0, Math.round((box.rx + box.rw - (fx + fw)) / box.scale));
      ctx.font = '600 10.5px monospace';
      ctx.fillStyle = '#6D685F';
      if (leftSpaceCm >= 8) ctx.fillText(`← ${leftSpaceCm}cm`, (box.rx + fx) / 2, fy + fh - 12);
      if (rightSpaceCm >= 8) ctx.fillText(`${rightSpaceCm}cm →`, (fx + fw + box.rx + box.rw) / 2, fy + fh - 12);

      // Marcadores de obra (enchufes, agua, ventanas, columnas)
      const badgeMap = {
        outlet: { label: '⚡', bg: '#FDF3D7', stroke: '#B87A14', text: '220V' },
        water: { label: '💧', bg: '#E3F2FA', stroke: '#1E6FA8', text: 'AGUA' },
        window: { label: '🪟', bg: '#EAEFF2', stroke: '#4A5E6A', text: 'VENT' },
        col: { label: '🧱', bg: '#F2E5DF', stroke: '#8C432B', text: 'COL' },
      };
      for (const m of this.markers) {
        const mx = box.rx + m.rx * box.rw;
        const my = box.ry + m.ry * box.rh;
        const meta = badgeMap[m.type] || badgeMap.outlet;
        if (m.type === 'window') {
          ctx.fillStyle = 'rgba(130, 175, 200, 0.25)';
          ctx.strokeStyle = meta.stroke;
          ctx.lineWidth = 1.6;
          ctx.fillRect(mx - 28, my - 18, 56, 36);
          ctx.strokeRect(mx - 28, my - 18, 56, 36);
          ctx.fillStyle = meta.stroke;
          ctx.font = 'bold 10px sans-serif';
          ctx.fillText('VENTANA', mx, my + 3);
        } else if (m.type === 'col') {
          ctx.fillStyle = 'rgba(140, 67, 43, 0.22)';
          ctx.strokeStyle = meta.stroke;
          ctx.lineWidth = 1.6;
          ctx.fillRect(mx - 12, box.ry, 24, box.rh);
          ctx.strokeRect(mx - 12, box.ry, 24, box.rh);
        } else {
          ctx.fillStyle = meta.bg;
          ctx.strokeStyle = meta.stroke;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(mx, my, 12, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = meta.stroke;
          ctx.font = 'bold 9px monospace';
          ctx.fillText(meta.text, mx, my + 3);
        }
      }

      // Trazos libres del carpintero
      ctx.strokeStyle = '#181817';
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (const stroke of this.strokes) {
        if (stroke.length < 2) continue;
        ctx.beginPath();
        ctx.moveTo(box.rx + stroke[0].rx * box.rw, box.ry + stroke[0].ry * box.rh);
        for (let i = 1; i < stroke.length; i++) {
          ctx.lineTo(box.rx + stroke[i].rx * box.rw, box.ry + stroke[i].ry * box.rh);
        }
        ctx.stroke();
      }
      ctx.restore();

      // Contorno pared + cotas arquitectónicas exteriores
      ctx.strokeStyle = '#181817';
      ctx.lineWidth = 2;
      ctx.strokeRect(box.rx, box.ry, box.rw, box.rh);

      // Cota ancho abajo
      const dimY = box.ry + box.rh + 20;
      ctx.strokeStyle = '#55524C';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(box.rx, dimY);
      ctx.lineTo(box.rx + box.rw, dimY);
      ctx.moveTo(box.rx, dimY - 5);
      ctx.lineTo(box.rx, dimY + 5);
      ctx.moveTo(box.rx + box.rw, dimY - 5);
      ctx.lineTo(box.rx + box.rw, dimY + 5);
      ctx.stroke();
      ctx.fillStyle = '#181817';
      ctx.font = 'bold 12px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`ANCHO PARED: ${this.wallW} cm`, box.rx + box.rw / 2, dimY + 16);

      // Cota alto izquierda
      const dimX = box.rx - 18;
      ctx.beginPath();
      ctx.moveTo(dimX, box.ry);
      ctx.lineTo(dimX, box.ry + box.rh);
      ctx.moveTo(dimX - 5, box.ry);
      ctx.lineTo(dimX + 5, box.ry);
      ctx.moveTo(dimX - 5, box.ry + box.rh);
      ctx.lineTo(dimX + 5, box.ry + box.rh);
      ctx.stroke();
      ctx.save();
      ctx.translate(dimX - 10, box.ry + box.rh / 2);
      ctx.rotate(-Math.PI / 2);
      ctx.fillText(`ALTO: ${this.wallH} cm`, 0, 0);
      ctx.restore();
    }

    toDataUrl() {
      this.draw();
      return this.canvas ? this.canvas.toDataURL('image/jpeg', 0.9) : '';
    }

    exportState() {
      return {
        wallW: this.wallW,
        wallH: this.wallH,
        furnXRatio: this.furnXRatio,
        markers: SR.deepClone(this.markers),
        strokes: SR.deepClone(this.strokes),
      };
    }

    loadState(st) {
      if (!st) return;
      this.wallW = Number(st.wallW) || 320;
      this.wallH = Number(st.wallH) || 260;
      this.furnXRatio = Number(st.furnXRatio) || 0.5;
      this.markers = Array.isArray(st.markers) ? st.markers : [];
      this.strokes = Array.isArray(st.strokes) ? st.strokes : [];
      this.draw();
    }
  }

  function loadJobs(scope) {
    try {
      const raw = localStorage.getItem(`${JOBS_KEY}_${scope || 'default'}`);
      const list = raw ? JSON.parse(raw) : [];
      return Array.isArray(list) ? list : [];
    } catch (_) {
      return [];
    }
  }

  function saveJob(scope, job) {
    const list = loadJobs(scope);
    const clean = Object.assign({ id: `job_${Date.now()}`, savedAt: new Date().toISOString() }, job);
    const next = [clean, ...list.filter((j) => j.id !== clean.id)].slice(0, 20);
    try {
      localStorage.setItem(`${JOBS_KEY}_${scope || 'default'}`, JSON.stringify(next));
    } catch (_) {}
    return next;
  }

  function deleteJob(scope, jobId) {
    const next = loadJobs(scope).filter((j) => j.id !== jobId);
    try {
      localStorage.setItem(`${JOBS_KEY}_${scope || 'default'}`, JSON.stringify(next));
    } catch (_) {}
    return next;
  }

  SR.CroquisTool = {
    CroquisTool,
    loadJobs,
    saveJob,
    deleteJob,
  };
})(window);
