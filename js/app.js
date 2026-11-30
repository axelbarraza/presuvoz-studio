/**
 * PresuVoz Studio — Orquestador Principal
 * Storefront FurniLux + Motor 3D 12 Familias + Foto->3D + Voz & PDF A4 + Multi-Usuario + WhatsApp Preview PNG.
 */
(function (global) {
  'use strict';

  const SR = global.Showroom3D;
  const DEFAULT_PREFIX = 'pv_studio_v2';

  const els = {};
  let engine = null;
  let croquis = null;

  const state = {
    view: 'catalog',
    activeRoom: 'Todos',
    activeShowcaseTab: 'all', // 'all' | 'popular' | 'featured' | 'custom'
    cardFinishOverride: {}, // { itemId: finishId }
    store: SR.deepClone(SR.DEFAULT_STORE),
    catalog: SR.deepClone(SR.DEFAULT_CATALOG),
    cart: [],
    selectedItemId: SR.DEFAULT_CATALOG[0].id,
    config: SR.clampConfig(SR.DEFAULT_CATALOG[0], SR.DEFAULT_CATALOG[0].defaults),
    ownerTab: 'foto3d',
    clientMode: true,
    session: null,
    pendingScan: null,
    lastPreviewPng: '',
    isPublicStoreMode: false,
    initialDeepLinkModel: null,
  };

  function $(id) {
    return document.getElementById(id);
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  let toastTimer = null;
  function showToast(msg) {
    if (!els.toast) return;
    els.toast.textContent = msg;
    els.toast.classList.add('show');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => els.toast.classList.remove('show'), 2800);
  }

  function storageScope() {
    if (state.session && !state.session.isDemo && state.session.tenantSlug) {
      return `${DEFAULT_PREFIX}_${state.session.tenantSlug}`;
    }
    return DEFAULT_PREFIX;
  }

  function loadPersistedState() {
    state.session = SR.Auth ? SR.Auth.getSession() : null;
    const scope = storageScope();

    try {
      const savedStore = localStorage.getItem(`${scope}_store`);
      state.store = savedStore
        ? Object.assign({}, SR.DEFAULT_STORE, JSON.parse(savedStore))
        : SR.deepClone(SR.DEFAULT_STORE);

      const savedCat = localStorage.getItem(`${scope}_catalog`);
      if (savedCat) {
        const parsedCat = JSON.parse(savedCat);
        if (Array.isArray(parsedCat) && parsedCat.length > 0) {
          const existingIds = new Set(parsedCat.map((m) => m.id));
          const merged = parsedCat.concat(
            SR.DEFAULT_CATALOG.filter((def) => !existingIds.has(def.id)).map((def) => SR.deepClone(def))
          );
          state.catalog = merged;
        } else {
          state.catalog = SR.deepClone(SR.DEFAULT_CATALOG);
        }
      } else {
        state.catalog = SR.deepClone(SR.DEFAULT_CATALOG);
      }

      const savedCart = localStorage.getItem(`${DEFAULT_PREFIX}_cart`);
      state.cart = savedCart ? JSON.parse(savedCart) : [];
      if (!Array.isArray(state.cart)) state.cart = [];
    } catch (_) {
      state.store = SR.deepClone(SR.DEFAULT_STORE);
      state.catalog = SR.deepClone(SR.DEFAULT_CATALOG);
      state.cart = [];
    }

    try {
      const qs = new URLSearchParams(global.location.search);
      if (qs.get('n')) state.store.storeName = qs.get('n').trim();
      if (qs.get('c')) state.store.city = qs.get('c').trim();
      if (qs.get('wa')) state.store.whatsapp = qs.get('wa').replace(/\D/g, '') || state.store.whatsapp;
      if (qs.get('cur') && SR.CURRENCIES[qs.get('cur').toUpperCase()]) {
        const nextCur = qs.get('cur').toUpperCase();
        state.store.currency = nextCur;
        if (!qs.get('bp') && !localStorage.getItem(`${storageScope()}_store`)) {
          state.store.boardPrice = SR.CURRENCIES[nextCur].defaultBoardPrice;
        }
      }
      if (qs.get('bp') && Number(qs.get('bp')) > 0) state.store.boardPrice = Number(qs.get('bp'));
      if (qs.get('mg') && Number(qs.get('mg')) >= 10) state.store.marginPct = Number(qs.get('mg'));
      if (qs.get('dep') && Number(qs.get('dep')) >= 10) state.store.depositPct = Number(qs.get('dep'));
      if (qs.get('idx') && Number(qs.get('idx')) >= 0.5) state.store.priceIndex = Number(qs.get('idx'));
      state.isPublicStoreMode = qs.get('pub') === '1';

      if (qs.get('email') && els.authEmail) {
        els.authEmail.value = qs.get('email').trim();
      }

      const modelParam = qs.get('model');
      if (modelParam) {
        const foundModel = state.catalog.find((m) => m.id === modelParam);
        if (foundModel) {
          state.initialDeepLinkModel = foundModel.id;
          state.selectedItemId = foundModel.id;
          const patch = {};
          if (qs.get('w')) patch.width = Number(qs.get('w'));
          if (qs.get('h')) patch.height = Number(qs.get('h'));
          if (qs.get('d')) patch.depth = Number(qs.get('d'));
          if (qs.get('bf')) patch.bodyFinish = qs.get('bf');
          if (qs.get('ff')) patch.frontFinish = qs.get('ff');
          if (qs.get('dr') !== null) patch.drawers = Number(qs.get('dr'));
          if (qs.get('do') !== null) patch.doors = Number(qs.get('do'));
          if (qs.get('sh') !== null) patch.shelves = Number(qs.get('sh'));
          if (qs.get('div') !== null) patch.dividersCount = Number(qs.get('div'));
          if (qs.get('drat') !== null) patch.dividerRatio = Number(qs.get('drat'));
          if (qs.get('sbias') !== null) patch.shelfBias = Number(qs.get('sbias'));
          if (qs.get('base')) patch.base = qs.get('base');
          if (qs.get('hw')) patch.hardware = qs.get('hw');
          if (qs.get('slats') !== null) patch.slats = qs.get('slats') === '1' || qs.get('slats') === 'true';
          if (qs.get('mirror') !== null) patch.mirror = qs.get('mirror') === '1' || qs.get('mirror') === 'true';
          state.config = SR.clampConfig(foundModel, Object.assign({}, foundModel.defaults, patch));
        }
      }
    } catch (_) {}

    if (!state.initialDeepLinkModel) {
      const firstEnabled = state.catalog.find((m) => m.enabled !== false) || state.catalog[0];
      if (firstEnabled) {
        state.selectedItemId = firstEnabled.id;
        state.config = SR.clampConfig(firstEnabled, firstEnabled.defaults);
      }
    }
  }

  function persistStore() {
    try {
      localStorage.setItem(`${storageScope()}_store`, JSON.stringify(state.store));
    } catch (_) {
      showToast('No se pudo guardar configuración (almacenamiento lleno)');
    }
  }

  function persistCatalog() {
    try {
      localStorage.setItem(`${storageScope()}_catalog`, JSON.stringify(state.catalog));
    } catch (_) {
      showToast('Memoria llena: eliminá alguna foto escaneada vieja para seguir publicando.');
    }
  }

  function persistCart() {
    try {
      localStorage.setItem(`${DEFAULT_PREFIX}_cart`, JSON.stringify(state.cart));
    } catch (_) {
      showToast('Pedido muy pesado en memoria: enviá o limpiá ítems anteriores.');
    }
  }

  function getSelectedItem() {
    return state.catalog.find((m) => m.id === state.selectedItemId) || state.catalog[0];
  }

  function applyBrandHeader() {
    const name = state.store.storeName || SR.DEFAULT_STORE.storeName;
    const city = state.store.city || SR.DEFAULT_STORE.city;
    const loc = SR.getLocaleLabels(state.store.currency);
    els.brandName.textContent = name;
    els.brandCity.textContent = `${city} · Catálogo 3D a Medida`;
    document.title = `${name} — Catálogo 3D de Muebles a Medida`;

    if (els.trustBoardTitle) els.trustBoardTitle.textContent = loc.isCL ? 'Tablero 18 mm' : 'Melamina 18 mm';
    if (els.trustBrandsSub) els.trustBrandsSub.textContent = loc.brandsLabel;
    if (els.lblClientCity) els.lblClientCity.textContent = loc.cityLabel;
    if (els.lblOwnBoardPrice) els.lblOwnBoardPrice.textContent = `Costo ${loc.boardLabel}`;
    if (els.lblOwnDeposit) els.lblOwnDeposit.textContent = `${loc.depositLabel} (%)`;
    if (els.footerBrandLine) els.footerBrandLine.textContent = name;
    if (els.footerCityLine) els.footerCityLine.textContent = `${city} · Muebles a medida en 3D`;
    if (els.footerWaLink) {
      const waDigits = String(state.store.whatsapp || SR.DEFAULT_STORE.whatsapp).replace(/\D/g, '');
      els.footerWaLink.href = `https://wa.me/${waDigits}`;
    }
    if (els.btnOpenOwner) {
      els.btnOpenOwner.style.display = state.isPublicStoreMode && !state.session ? 'none' : '';
    }

    if (state.store.logoDataUrl && String(state.store.logoDataUrl).startsWith('data:image/')) {
      els.brandLogoImg.src = state.store.logoDataUrl;
      els.brandLogoImg.style.display = 'block';
    } else {
      els.brandLogoImg.style.display = 'none';
      els.brandLogoImg.removeAttribute('src');
    }
  }

  function setView(viewName) {
    state.view = viewName === 'configurator' ? 'configurator' : 'catalog';
    const isCat = state.view === 'catalog';
    els.viewCatalog.classList.toggle('active', isCat);
    els.viewConfigurator.classList.toggle('active', !isCat);
    els.navConfigurator.classList.toggle('active-view', !isCat);

    if (!isCat) {
      if (global.scrollTo) global.scrollTo(0, 0);
      if (!engine) {
        engine = new SR.ShowroomEngine(els.canvas);
        engine.onDividerDrag = (patch) => {
          Object.assign(state.config, patch);
          renderConfiguratorControls();
        };
      }
      renderConfiguratorControls();
      requestAnimationFrame(() => {
        if (engine) {
          engine.resize();
          engine.updateModel(getSelectedItem(), state.config, { resetView: true });
        }
      });
    } else {
      renderRoomsGrid();
      renderCatalogGrid();
    }
  }

  /* ==================== STOREFRONT FURNILUX ==================== */
  function renderRoomsGrid() {
    els.roomsGrid.innerHTML = SR.ROOM_CATEGORIES.map((room) => {
      const active = state.activeRoom === room.id ? ' active' : '';
      const count = state.catalog.filter((m) => m.enabled !== false && m.category === room.id).length;
      return `
        <article class="room-card${active}" data-select-room="${escapeHtml(room.id)}">
          <div class="room-img-wrap">
            <img class="room-img" src="${escapeHtml(room.img)}" alt="${escapeHtml(room.name)}" loading="lazy" />
          </div>
          <div class="room-info">
            <div class="room-title">${escapeHtml(room.name)}</div>
            <div class="room-sub">${escapeHtml(room.subtitle)} · <strong>${count} modelos 3D</strong></div>
          </div>
        </article>
      `;
    }).join('');
  }

  function selectRoomFilter(roomId, scrollToShowcase) {
    state.activeRoom = roomId || 'Todos';
    document.querySelectorAll('.room-nav-btn').forEach((b) => {
      b.classList.toggle('active', b.getAttribute('data-room') === state.activeRoom);
    });
    if (state.view !== 'catalog') setView('catalog');
    renderRoomsGrid();
    renderCatalogGrid();
    if (scrollToShowcase && els.showcaseAnchor) {
      els.showcaseAnchor.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  function renderCatalogGrid() {
    if (state.activeRoom && state.activeRoom !== 'Todos') {
      els.activeRoomChip.style.display = 'inline-flex';
      els.activeRoomLbl.textContent = `Ambiente: ${state.activeRoom}`;
    } else {
      els.activeRoomChip.style.display = 'none';
    }

    let list = state.catalog.filter((item) => item.enabled !== false);
    if (state.activeRoom !== 'Todos') {
      list = list.filter((item) => item.category === state.activeRoom);
    }
    if (state.activeShowcaseTab === 'popular') {
      list = list.filter((item) => item.popular);
    } else if (state.activeShowcaseTab === 'featured') {
      list = list.filter((item) => item.featured);
    } else if (state.activeShowcaseTab === 'custom') {
      list = list.filter((item) => item.isCustom);
    }

    if (list.length === 0) {
      els.catalogGrid.innerHTML =
        '<div style="grid-column:1/-1; padding:36px; text-align:center; color:var(--ink-3); border:1px dashed var(--border); border-radius:12px;">No hay muebles en esta vista. Tocá <strong>Todos los Muebles</strong> o agregá modelos propios desde <strong>Panel Taller</strong>.</div>';
      return;
    }

    const previewSwatches = ['roble_kendal', 'nogal_terracota', 'blanco_puro', 'gris_grafito'];

    els.catalogGrid.innerHTML = list
      .map((item) => {
        const overrideFinish = state.cardFinishOverride[item.id];
        const previewCfg = Object.assign({}, item.defaults, overrideFinish ? { frontFinish: overrideFinish } : {});
        const calc = SR.calculateEstimate(item, previewCfg, state.store);
        const displayName = SR.getDisplayItemName(item, state.store.currency);
        const b = item.bounds;
        const badgeText = item.photoDataUrl ? 'Foto Real' : item.badge || 'A Medida';
        const badgeClass = badgeText === 'Tendencia' ? 'sage' : badgeText === 'Foto Real' ? 'wood' : '';

        const swatchesHtml = previewSwatches
          .map((fid) => {
            const fin = SR.getFinish(fid);
            const active = previewCfg.frontFinish === fid ? ' active' : '';
            return `<button type="button" class="card-swatch-btn${active}" data-card-swatch="${escapeHtml(item.id)}" data-finish-id="${escapeHtml(fid)}" title="Probar ${escapeHtml(fin.name)}" style="background:${escapeHtml(fin.baseHex)};"></button>`;
          })
          .join('');

        const mediaHtml = item.photoDataUrl && !overrideFinish
          ? `<img class="card-photo-img" src="${escapeHtml(item.photoDataUrl)}" alt="${escapeHtml(displayName)}" />`
          : `<canvas class="card-thumb-canvas" data-thumb-id="${escapeHtml(item.id)}"></canvas>`;

        return `
          <article class="product-card">
            <div class="card-media" data-open-item="${escapeHtml(item.id)}">
              ${mediaHtml}
              <span class="card-badge ${badgeClass}">${escapeHtml(badgeText)}</span>
            </div>
            <div class="card-body">
              <div class="card-cat-line">${escapeHtml(item.category)} · ${b.widthMin}–${b.widthMax} cm</div>
              <h3 class="card-title">${escapeHtml(displayName)}</h3>
              <div class="card-swatch-row">
                <div class="card-swatches">${swatchesHtml}</div>
                <span class="card-price-val mono">${escapeHtml(calc.formattedEstimate)}</span>
              </div>
              <div class="card-foot">
                <button type="button" class="btn btn-primary btn-sm" style="width:100%;" data-open-item="${escapeHtml(item.id)}">
                  Personalizar en 3D →
                </button>
              </div>
            </div>
          </article>
        `;
      })
      .join('');

    const thumbCanvases = Array.from(els.catalogGrid.querySelectorAll('canvas[data-thumb-id]'));
    let thumbIdx = 0;
    const renderNextChunk = () => {
      const end = Math.min(thumbCanvases.length, thumbIdx + 6);
      for (; thumbIdx < end; thumbIdx += 1) {
        const c = thumbCanvases[thumbIdx];
        if (!c.isConnected) return;
        const id = c.getAttribute('data-thumb-id');
        const item = state.catalog.find((m) => m.id === id);
        if (item) {
          const overrideFinish = state.cardFinishOverride[item.id];
          const cfg = Object.assign({}, item.defaults, overrideFinish ? { frontFinish: overrideFinish } : {});
          SR.renderCardThumbnail(c, item, cfg);
        }
      }
      if (thumbIdx < thumbCanvases.length) {
        requestAnimationFrame(renderNextChunk);
      }
    };
    requestAnimationFrame(renderNextChunk);
  }

  function openProductIn3D(itemId, customConfigOverride) {
    const item = state.catalog.find((m) => m.id === itemId);
    if (!item) return;
    state.selectedItemId = item.id;
    const overrideFinish = state.cardFinishOverride[item.id];
    const baseCfg = customConfigOverride || Object.assign({}, item.defaults, overrideFinish ? { frontFinish: overrideFinish } : {});
    state.config = SR.clampConfig(item, baseCfg);
    if (engine && engine.openMode) {
      engine.toggleOpen(false);
      els.btnToggleOpen.classList.remove('active');
      els.btnToggleOpen.textContent = 'Abrir puertas / cajones';
    }
    if (engine && engine.editDividersMode && els.btnToggleDividers) {
      engine.editDividersMode = false;
      els.btnToggleDividers.classList.remove('active');
      els.btnToggleDividers.textContent = 'Mover separadores';
    }
    setView('configurator');
  }

  /* ==================== CONFIGURADOR 3D ==================== */
  function buildSwatchButtons(container, selectedId, role) {
    container.innerHTML = SR.FINISHES.map((fin) => {
      const active = fin.id === selectedId ? ' active' : '';
      return `
        <button
          type="button"
          class="swatch-btn${active}"
          data-finish-role="${role}"
          data-finish-id="${escapeHtml(fin.id)}"
          title="${escapeHtml(fin.name)} (${escapeHtml(fin.brandHint)})"
          style="background:${escapeHtml(fin.baseHex)};"
        ></button>
      `;
    }).join('');
  }

  function renderConfiguratorControls() {
    const item = getSelectedItem();
    const cfg = (state.config = SR.clampConfig(item, state.config));
    const b = item.bounds;
    const f = item.features;

    els.cfgCategoryTag.textContent = item.category;
    els.cfgTitle.textContent = SR.getDisplayItemName(item, state.store.currency);
    els.cfgTagline.textContent = item.tagline;

    els.sliderWidth.min = b.widthMin;
    els.sliderWidth.max = b.widthMax;
    els.sliderWidth.step = b.step || 5;
    els.sliderWidth.value = cfg.width;

    els.sliderHeight.min = b.heightMin;
    els.sliderHeight.max = b.heightMax;
    els.sliderHeight.step = b.step || 5;
    els.sliderHeight.value = cfg.height;

    els.sliderDepth.min = b.depthMin;
    els.sliderDepth.max = b.depthMax;
    els.sliderDepth.step = b.step || 5;
    els.sliderDepth.value = cfg.depth;

    els.valWidth.textContent = `${cfg.width} cm`;
    els.valHeight.textContent = `${cfg.height} cm`;
    els.valDepth.textContent = `${cfg.depth} cm`;

    const hasAnyDist = f.hasDrawers || f.hasDoors || f.hasShelves || f.hasDividers !== false || f.hasSlats || f.hasMirror;
    els.sectionDistribution.style.display = hasAnyDist ? 'flex' : 'none';
    els.ctrlDrawers.style.display = f.hasDrawers ? 'flex' : 'none';
    els.ctrlDoors.style.display = f.hasDoors ? 'flex' : 'none';
    els.ctrlShelves.style.display = f.hasShelves ? 'flex' : 'none';
    if (els.ctrlDividers) els.ctrlDividers.style.display = f.hasDividers !== false ? 'flex' : 'none';

    els.valDrawers.textContent = String(cfg.drawers);
    els.valDoors.textContent = String(cfg.doors);
    els.valShelves.textContent = String(cfg.shelves);
    if (els.valDividers) els.valDividers.textContent = String(cfg.dividersCount);

    const showDivSliders = f.hasDividers !== false || f.hasShelves;
    if (els.wrapDividerSliders) els.wrapDividerSliders.style.display = showDivSliders ? 'flex' : 'none';
    if (els.wrapDividerRatio) els.wrapDividerRatio.style.display = f.hasDividers !== false && cfg.dividersCount > 0 ? 'flex' : 'none';
    if (els.wrapShelfBias) els.wrapShelfBias.style.display = f.hasShelves || cfg.shelves > 0 ? 'flex' : 'none';
    if (els.sliderDividerRatio) els.sliderDividerRatio.value = String(Math.round((cfg.dividerRatio || 0.5) * 100));
    if (els.valDividerRatio) els.valDividerRatio.textContent = `${Math.round((cfg.dividerRatio || 0.5) * 100)}%`;
    if (els.sliderShelfBias) els.sliderShelfBias.value = String(Math.round((cfg.shelfBias || 0.5) * 100));
    if (els.valShelfBias) els.valShelfBias.textContent = `${Math.round((cfg.shelfBias || 0.5) * 100)}%`;

    if (croquis && state.ownerTab === 'croquis') {
      croquis.setFurnitureDims(cfg.width, cfg.height);
      renderCroquisCutlist();
    }

    els.wrapChkSlats.style.display = f.hasSlats ? 'inline-flex' : 'none';
    els.chkSlats.checked = Boolean(cfg.slats);
    els.wrapChkMirror.style.display = f.hasMirror ? 'inline-flex' : 'none';
    els.chkMirror.checked = Boolean(cfg.mirror);

    els.lblBodyFinish.textContent = SR.getFinish(cfg.bodyFinish).name;
    els.lblFrontFinish.textContent = SR.getFinish(cfg.frontFinish).name;
    buildSwatchButtons(els.swatchesBody, cfg.bodyFinish, 'bodyFinish');
    buildSwatchButtons(els.swatchesFront, cfg.frontFinish, 'frontFinish');

    if (els.ctrlBaseWrap) {
      els.ctrlBaseWrap.style.display = f.hasBase === false ? 'none' : 'block';
    }
    const allowFloat = !['mesa_comedor', 'isla_cocina', 'placard_corredizo', 'vestidor'].includes(item.family);
    const floatOpt = els.selBase.querySelector('option[value="flotante"]');
    if (floatOpt) {
      floatOpt.disabled = !allowFloat;
      floatOpt.hidden = !allowFloat;
    }
    if (!allowFloat && cfg.base === 'flotante') {
      cfg.base = item.defaults.base || 'zocalo';
    }
    els.selBase.value = cfg.base;
    els.selHardware.value = cfg.hardware;
    els.ctrlHardwareWrap.style.display = f.hasHardware === false ? 'none' : 'block';

    // Modo Cliente pill solo visible si hay sesión taller activa
    els.btnModeClient.classList.toggle('visible', Boolean(state.session));
    els.btnModeClient.textContent = state.clientMode ? 'Modo Cliente: Costos Ocultos' : 'Modo Taller: Viendo Costos';

    updateLiveQuote();
  }

  function updateLiveQuote() {
    const item = getSelectedItem();
    const calc = SR.calculateEstimate(item, state.config, state.store);
    const loc = SR.getLocaleLabels(state.store.currency);
    const displayName = SR.getDisplayItemName(item, state.store.currency);

    els.hudDimensions.textContent = `${calc.cfg.width} × ${calc.cfg.height} × ${calc.cfg.depth} cm`;
    if (calc.structuralNote) {
      els.hudGuardrail.textContent = `⚠ ${calc.structuralNote}`;
      els.hudGuardrail.classList.add('visible');
    } else {
      els.hudGuardrail.textContent = '';
      els.hudGuardrail.classList.remove('visible');
    }

    els.quotePrice.textContent = calc.formattedEstimate;
    els.quoteRange.textContent = `Rango ${calc.formattedLow} – ${calc.formattedHigh}`;
    els.quoteLeadTime.textContent = `${calc.leadDays} días hábiles`;
    // Nunca exponer cantidad de placas ni costo interno al comprador público
    els.quoteDetails.textContent = calc.hardwareSummary || loc.boardLabel;
    if (els.quoteDisclaimer) els.quoteDisclaimer.textContent = loc.ivaNote;

    const showInternal = Boolean(state.session && !state.clientMode);
    els.internalBomBox.classList.toggle('visible', showInternal);
    if (showInternal) {
      els.internalBomBox.innerHTML =
        `<div>Costo Taller (${escapeHtml(loc.boardLabel)} + Herrajes + M.O.): <strong>${escapeHtml(calc.formattedCostTotal)}</strong></div>` +
        `<div>Margen (${state.store.marginPct}%): <strong style="color:var(--sage);">${escapeHtml(calc.formattedProfit)}</strong> · ${escapeHtml(loc.depositLabel)} ${calc.depositPct}%: <strong>${escapeHtml(calc.formattedDeposit)}</strong></div>`;
    }

    if (els.tallerBomSummary && state.session) {
      els.tallerBomSummary.innerHTML = `
        <div style="display:flex; justify-content:space-between;"><span>Mueble actual:</span><strong>${escapeHtml(displayName)} (${calc.cfg.width}×${calc.cfg.height} cm)</strong></div>
        <div style="display:flex; justify-content:space-between;"><span>Consumo estimado:</span><strong>${calc.boardsCount} ${escapeHtml(loc.boardLabel)}</strong></div>
        <div style="display:flex; justify-content:space-between;"><span>Costo interno taller:</span><strong>${escapeHtml(calc.formattedCostTotal)}</strong></div>
        <div style="display:flex; justify-content:space-between;"><span>Ganancia taller:</span><strong style="color:var(--sage);">${escapeHtml(calc.formattedProfit)}</strong></div>
        <div style="display:flex; justify-content:space-between;"><span>Total final cliente:</span><strong>${escapeHtml(calc.formattedEstimate)} (${escapeHtml(loc.depositLabel)}: ${escapeHtml(calc.formattedDeposit)})</strong></div>
      `;
    }
  }

  function refreshModelAndQuote(opts) {
    const item = getSelectedItem();
    state.config = SR.clampConfig(item, state.config);
    renderConfiguratorControls();
    if (engine) {
      engine.updateModel(item, state.config, opts);
    }
  }

  /* ==================== MI PEDIDO + VISTA PREVIA PNG + WHATSAPP ==================== */
  function updateCartBadge() {
    const count = state.cart.length;
    els.cartCountBadge.textContent = String(count);
    els.cartCountBadge.classList.toggle('empty', count === 0);
  }

  function addCurrentDesignToCart(silent) {
    const item = getSelectedItem();
    const calc = SR.calculateEstimate(item, state.config, state.store);
    const snap = engine ? engine.capturePreviewDataUrl(892, 420) : '';
    const entry = {
      uid: `it_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      itemId: item.id,
      name: item.name,
      cfg: SR.deepClone(calc.cfg),
      snapDataUrl: snap,
    };
    state.cart.push(entry);
    persistCart();
    updateCartBadge();
    if (!silent) showToast(`"${item.name}" sumado a Mi Pedido (${state.cart.length})`);
    return entry;
  }

  function buildWhatsAppOrderMessage() {
    const clientName = (els.clientName.value || '').trim();
    const clientCity = (els.clientCity.value || '').trim();
    const clientAccess = els.clientAccess.value || 'Casa / Planta Baja';
    const clientNote = (els.clientNote.value || '').trim();
    const storeName = state.store.storeName || SR.DEFAULT_STORE.storeName;
    const loc = SR.getLocaleLabels(state.store.currency);

    const lines = [`¡Hola equipo de *${storeName}*! 👋 Armé mi diseño en su Catálogo Online 3D:`, ''];
    let totalLow = 0;
    let totalHigh = 0;

    if (state.cart.length === 0) {
      lines.push('(Agregá un mueble desde el Diseñador 3D para generar tu pedido.)');
    } else {
      state.cart.forEach((entry, idx) => {
        const baseItem = state.catalog.find((m) => m.id === entry.itemId) || getSelectedItem();
        const calc = SR.calculateEstimate(baseItem, entry.cfg, state.store);
        const itemTitle = SR.getDisplayItemName(baseItem, state.store.currency) || entry.name;
        totalLow += calc.rangeLow;
        totalHigh += calc.rangeHigh;
        const bodyFin = SR.getFinish(calc.cfg.bodyFinish).name;
        const frontFin = SR.getFinish(calc.cfg.frontFinish).name;
        const baseName = (SR.BASE_STYLES[calc.cfg.base] || {}).name || '';
        const hwName = (SR.HARDWARE_STYLES[calc.cfg.hardware] || {}).name || '';
        const distParts = [];
        if (calc.cfg.drawers > 0) distParts.push(`${calc.cfg.drawers} cajones`);
        if (calc.cfg.doors > 0) distParts.push(`${calc.cfg.doors} puertas`);
        if (calc.cfg.shelves > 0) distParts.push(`${calc.cfg.shelves} estantes`);
        if (calc.cfg.dividersCount > 0) distParts.push(`${calc.cfg.dividersCount} divisores (${Math.round((calc.cfg.dividerRatio || 0.5) * 100)}%)`);
        if (calc.cfg.slats) distParts.push('varillado');
        if (calc.cfg.mirror) distParts.push('espejo');

        lines.push(
          `*${idx + 1}. ${itemTitle}* (${calc.cfg.width} × ${calc.cfg.height} × ${calc.cfg.depth} cm)`,
          `   • Terminación: Cuerpo *${bodyFin}* + Frentes *${frontFin}*`,
          `   • Base / Herrajes: ${baseName}${hwName ? ' · ' + hwName : ''}`,
          ...(distParts.length ? [`   • Detalles: ${distParts.join(', ')}`] : []),
          `   • Estimado tienda: ${calc.formattedEstimate} (rango ${calc.formattedLow} – ${calc.formattedHigh})`,
          `   • Abrir en Taller 3D: ${SR.buildPresuVozHandoffUrl(baseItem, calc, state.store)}`,
          ''
        );
      });

      if (state.cart.length > 1) {
        lines.push(
          `*Total orientativo (${state.cart.length} muebles): ${SR.formatMoney(totalLow, state.store.currency)} – ${SR.formatMoney(totalHigh, state.store.currency)}*`,
          ''
        );
      }
    }

    lines.push('*Datos para confirmar medidas / entrega:*');
    if (clientName) lines.push(`• Nombre: ${clientName}`);
    if (clientCity) lines.push(`• ${loc.isCL ? 'Comuna / Ciudad' : 'Zona'}: ${clientCity}`);
    lines.push(`• Acceso: ${clientAccess}`);
    if (clientNote) lines.push(`• Nota: ${clientNote}`);
    lines.push('', `¿Cómo coordinamos para confirmar medidas finales y ${loc.depositLabel.toLowerCase()}?`);
    return lines.join('\n');
  }

  async function renderCartDrawer() {
    if (state.cart.length === 0) {
      els.cartItemsList.innerHTML =
        '<div style="padding:16px; border:1px dashed var(--border-strong); border-radius:8px; text-align:center; color:var(--ink-3);">Tu pedido está vacío. Personalizá un mueble y tocá <strong>Pedir por WhatsApp + Vista Previa</strong>.</div>';
      els.previewCardWrap.style.display = 'none';
      state.lastPreviewPng = '';
    } else {
      els.cartItemsList.innerHTML = state.cart
        .map((entry) => {
          const baseItem = state.catalog.find((m) => m.id === entry.itemId) || getSelectedItem();
          const calc = SR.calculateEstimate(baseItem, entry.cfg, state.store);
          return `
            <div style="border:1px solid var(--border); border-radius:8px; padding:10px 12px; background:var(--surface-stone);">
              <div style="display:flex; justify-content:space-between; gap:8px;">
                <div><strong>${escapeHtml(entry.name)}</strong> <span class="mono" style="font-size:12px; color:var(--ink-2);">${calc.cfg.width}×${calc.cfg.height}×${calc.cfg.depth} cm</span></div>
                <button type="button" class="btn-link" data-remove-cart="${escapeHtml(entry.uid)}" style="color:var(--wood);">Quitar</button>
              </div>
              <div style="font-size:12px; color:var(--ink-2);">${escapeHtml(SR.getFinish(calc.cfg.bodyFinish).name)} + ${escapeHtml(SR.getFinish(calc.cfg.frontFinish).name)} · <strong class="mono" style="color:var(--ink);">${escapeHtml(calc.formattedEstimate)}</strong></div>
            </div>
          `;
        })
        .join('');

      const lastEntry = state.cart[state.cart.length - 1];
      const baseItem = state.catalog.find((m) => m.id === lastEntry.itemId) || getSelectedItem();
      const calc = SR.calculateEstimate(baseItem, lastEntry.cfg, state.store);
      const snap = lastEntry.snapDataUrl || (engine ? engine.capturePreviewDataUrl(892, 420) : '');
      state.lastPreviewPng = await SR.generateBrandedPreviewCard(baseItem, calc, state.store, snap);
      if (state.lastPreviewPng) {
        els.cartPreviewImg.src = state.lastPreviewPng;
        els.previewCardWrap.style.display = 'flex';
      }
    }

    els.waPreview.textContent = buildWhatsAppOrderMessage();
  }

  function downloadDataUrl(dataUrl, filename) {
    if (!dataUrl) return;
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  /* ==================== PANEL TALLER (AUTH + 4 TABS) ==================== */
  function renderOwnerDrawer() {
    state.session = SR.Auth.getSession();
    const logged = Boolean(state.session);
    els.ownerAuthGate.style.display = logged ? 'none' : 'flex';
    els.ownerWorkspace.style.display = logged ? 'flex' : 'none';

    if (!logged) {
      els.ownerSessionSub.textContent = 'Ingresá con tu cuenta o usá el PIN demo 1234';
      return;
    }

    els.ownerSessionSub.textContent = `${state.session.email} · ${state.session.isDemo ? 'Modo Demo' : state.session.role === 'vendedor' ? 'Vendedor' : 'Dueño Taller'}`;
    els.chkClientMode.checked = Boolean(state.clientMode);

    const isSeller = state.session.role === 'vendedor';
    const marcaBtn = document.querySelector('.owner-tab-btn[data-owner-tab="marca"]');
    if (marcaBtn) marcaBtn.style.display = isSeller ? 'none' : '';
    if (els.ownerTeamManage) els.ownerTeamManage.style.display = isSeller ? 'none' : 'flex';
    if (isSeller && state.ownerTab === 'marca') setOwnerTab('vozpdf');

    // Populate scanner family options
    els.scanFamily.innerHTML = SR.DEFAULT_CATALOG.map(
      (m) => `<option value="${escapeHtml(m.id)}">${escapeHtml(m.name)} (${escapeHtml(m.category)})</option>`
    ).join('');
    if (state.pendingScan && state.pendingScan.family) {
      els.scanFamily.value = state.pendingScan.family;
    }

    // Marca & %
    els.ownName.value = state.store.storeName || '';
    els.ownCity.value = state.store.city || '';
    els.ownWa.value = state.store.whatsapp || '';
    els.ownCurrency.value = state.store.currency || 'ARS';
    els.ownBoardPrice.value = String(state.store.boardPrice || 78000);
    els.ownMargin.value = String(state.store.marginPct || 45);
    els.ownDeposit.value = String(state.store.depositPct || 50);
    els.ownGeminiKey.value = state.store.geminiKey || '';
    els.ownIndexBadge.textContent = `Índice ${(Number(state.store.priceIndex) || 1).toFixed(2)}×`;

    if (els.ownWoodPricesGrid) {
      els.ownWoodPricesGrid.innerHTML = SR.FINISHES.map((fin) => {
        const factor = SR.getFinishPriceFactor(fin.id, state.store);
        return `
          <label class="wood-price-card">
            <span style="display:flex; align-items:center; gap:6px; min-width:0;">
              <span class="wood-price-dot" style="background:${escapeHtml(fin.baseHex)};"></span>
              <span style="white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${escapeHtml(fin.name)}</span>
            </span>
            <input type="number" class="input mono own-wood-factor" data-finish-id="${escapeHtml(fin.id)}" min="0.5" max="3.0" step="0.02" value="${factor.toFixed(2)}" style="max-width:68px; padding:4px 6px; font-size:11.5px;" />
          </label>
        `;
      }).join('');
    }

    // Modelos catálogo (incluye multiplicador individual por modelo)
    els.ownerModelsList.innerHTML = state.catalog
      .map((item) => {
        const calc = SR.calculateEstimate(item, item.defaults, state.store);
        return `
          <div class="model-admin-card" data-admin-id="${escapeHtml(item.id)}">
            <div style="display:flex; justify-content:space-between; align-items:center;">
              <label style="display:flex; align-items:center; gap:7px; font-weight:700; cursor:pointer;">
                <input type="checkbox" class="own-model-enabled" ${item.enabled !== false ? 'checked' : ''} />
                <span>${escapeHtml(item.category)}</span>
              </label>
              <span class="mono own-model-price-badge" style="font-size:12px; color:var(--sage);">${escapeHtml(calc.formattedEstimate)}</span>
            </div>
            <input type="text" class="input own-model-name" value="${escapeHtml(item.name)}" />
            <div style="display:grid; grid-template-columns:1fr 1fr 1fr; gap:6px;">
              <div><label class="field-label">Ancho mín</label><input type="number" class="input mono own-model-wmin" min="60" max="300" step="5" value="${item.bounds.widthMin}" /></div>
              <div><label class="field-label">Ancho máx</label><input type="number" class="input mono own-model-wmax" min="80" max="400" step="5" value="${item.bounds.widthMax}" /></div>
              <div><label class="field-label">Factor precio</label><input type="number" class="input mono own-model-mult" min="0.5" max="2.5" step="0.05" value="${Number(item.priceMultiplier || 1).toFixed(2)}" /></div>
            </div>
            <div style="display:flex; justify-content:space-between;">
              <button type="button" class="btn-link" data-edit-model-3d="${escapeHtml(item.id)}">Editar en 3D</button>
              ${item.isCustom ? `<button type="button" class="btn-link" style="color:#A12B2B;" data-delete-custom="${escapeHtml(item.id)}">Eliminar</button>` : ''}
            </div>
          </div>
        `;
      })
      .join('');

    // Equipo
    const members = SR.Auth.listTeamMembers();
    els.teamList.textContent = members.length
      ? `Usuarios activos: ${members.map((m) => `${m.email} (${m.role})`).join(' · ')}`
      : 'Modo Demo activo (creá una cuenta propia para sumar vendedores).';

    updateLiveQuote();
  }

  function renderCroquisCutlist() {
    if (!els.croqCutlistTable || !SR.generateCutlist) return;
    const item = getSelectedItem();
    const calc = SR.calculateEstimate(item, state.config, state.store);
    const cutlist = SR.generateCutlist(item, state.config, state.store);
    const loc = SR.getLocaleLabels(state.store.currency);
    if (els.croqBoardsBadge) {
      els.croqBoardsBadge.textContent = `${calc.boardsCount} ${loc.boardLabel}`;
    }
    els.croqCutlistTable.innerHTML = `
      <table class="cutlist-table">
        <thead><tr><th>Pieza</th><th>Cant.</th><th>Medidas (cm)</th><th>Material</th></tr></thead>
        <tbody>
          ${cutlist
            .map(
              (r) =>
                `<tr><td>${escapeHtml(r.part)}</td><td class="mono">${r.qty}</td><td class="mono">${r.widthCm}×${r.heightCm}</td><td>${escapeHtml(r.material)}</td></tr>`
            )
            .join('')}
        </tbody>
      </table>
    `;
  }

  function renderCroquisJobs() {
    if (!els.croqJobsList || !SR.CroquisTool) return;
    const jobs = SR.CroquisTool.loadJobs(storageScope());
    if (!jobs.length) {
      els.croqJobsList.innerHTML = '<div style="font-size:11.5px; color:var(--ink-3);">Todavía no guardaste relevamientos de obra.</div>';
      return;
    }
    els.croqJobsList.innerHTML = jobs
      .map(
        (j) => `
      <div class="croq-job-row">
        <div>
          <strong>${escapeHtml(j.client || 'Obra sin nombre')}</strong>
          <span style="color:var(--ink-2);"> · ${escapeHtml(j.room || '')} (${j.wallW}×${j.wallH} cm)</span>
        </div>
        <div style="display:flex; gap:8px;">
          <button type="button" class="btn-link" data-load-job="${escapeHtml(j.id)}">Abrir</button>
          <button type="button" class="btn-link" style="color:#A12B2B;" data-del-job="${escapeHtml(j.id)}">×</button>
        </div>
      </div>
    `
      )
      .join('');
  }

  function initCroquisTab() {
    if (!SR.CroquisTool || !els.croquisCanvas) return;
    if (!croquis) {
      croquis = new SR.CroquisTool.CroquisTool(els.croquisCanvas);
    }
    const item = getSelectedItem();
    croquis.setWallDims(els.croqWallW.value, els.croqWallH.value);
    croquis.setFurnitureDims(state.config.width, state.config.height);
    if (!els.croqRoom.value) els.croqRoom.value = item.category || 'Living';
    renderCroquisCutlist();
    renderCroquisJobs();
  }

  function setOwnerTab(tabKey) {
    state.ownerTab = tabKey;
    document.querySelectorAll('.owner-tab-btn').forEach((b) => b.classList.toggle('active', b.getAttribute('data-owner-tab') === tabKey));
    ['foto3d', 'vozpdf', 'croquis', 'marca', 'modelos'].forEach((k) => {
      const pane = $(`owner-pane-${k}`);
      if (pane) pane.classList.toggle('active', k === tabKey);
    });
    if (tabKey === 'croquis') {
      requestAnimationFrame(initCroquisTab);
    }
  }

  function openDrawer(el) {
    el.classList.add('open');
    el.setAttribute('aria-hidden', 'false');
  }

  function closeDrawer(el) {
    el.classList.remove('open');
    el.setAttribute('aria-hidden', 'true');
  }

  /* ==================== EVENTOS ==================== */
  function bindEvents() {
    els.brandHome.addEventListener('click', () => setView('catalog'));
    els.navConfigurator.addEventListener('click', () => setView('configurator'));
    els.btnHeroExplore.addEventListener('click', () => els.showcaseAnchor.scrollIntoView({ behavior: 'smooth' }));
    els.btnHero3d.addEventListener('click', () => openProductIn3D(state.selectedItemId));
    els.btnBackCatalog.addEventListener('click', () => setView('catalog'));

    els.topbarRooms.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-room]');
      if (btn) selectRoomFilter(btn.getAttribute('data-room'), true);
    });

    els.roomsGrid.addEventListener('click', (e) => {
      const card = e.target.closest('[data-select-room]');
      if (!card) return;
      const rId = card.getAttribute('data-select-room');
      selectRoomFilter(state.activeRoom === rId ? 'Todos' : rId, true);
    });

    els.showcaseTabs.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-tab]');
      if (!btn) return;
      state.activeShowcaseTab = btn.getAttribute('data-tab');
      els.showcaseTabs.querySelectorAll('.show-tab').forEach((t) => t.classList.toggle('active', t === btn));
      renderCatalogGrid();
    });

    els.btnClearRoom.addEventListener('click', () => selectRoomFilter('Todos', false));

    els.catalogGrid.addEventListener('click', (e) => {
      const sw = e.target.closest('button[data-card-swatch]');
      if (sw) {
        e.stopPropagation();
        state.cardFinishOverride[sw.getAttribute('data-card-swatch')] = sw.getAttribute('data-finish-id');
        renderCatalogGrid();
        return;
      }
      const trigger = e.target.closest('[data-open-item]');
      if (trigger) openProductIn3D(trigger.getAttribute('data-open-item'));
    });

    // Configurator inputs
    [
      { el: els.sliderWidth, key: 'width' },
      { el: els.sliderHeight, key: 'height' },
      { el: els.sliderDepth, key: 'depth' },
    ].forEach(({ el, key }) => {
      el.addEventListener('input', () => {
        state.config[key] = Number(el.value);
        refreshModelAndQuote({ resetView: false });
      });
    });

    els.sectionDistribution.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-step]');
      if (!btn) return;
      const key = btn.getAttribute('data-step');
      state.config[key] = (Number(state.config[key]) || 0) + Number(btn.getAttribute('data-delta') || 0);
      refreshModelAndQuote({ resetView: false });
    });

    els.chkSlats.addEventListener('change', () => {
      state.config.slats = els.chkSlats.checked;
      refreshModelAndQuote({ resetView: false });
    });
    els.chkMirror.addEventListener('change', () => {
      state.config.mirror = els.chkMirror.checked;
      refreshModelAndQuote({ resetView: false });
    });

    function onSwatch(e) {
      const btn = e.target.closest('button[data-finish-id]');
      if (!btn) return;
      state.config[btn.getAttribute('data-finish-role')] = btn.getAttribute('data-finish-id');
      refreshModelAndQuote({ resetView: false });
    }
    els.swatchesBody.addEventListener('click', onSwatch);
    els.swatchesFront.addEventListener('click', onSwatch);

    els.btnSyncFinishes.addEventListener('click', () => {
      state.config.frontFinish = state.config.bodyFinish;
      refreshModelAndQuote({ resetView: false });
    });
    els.selBase.addEventListener('change', () => {
      state.config.base = els.selBase.value;
      refreshModelAndQuote({ resetView: false });
    });
    els.selHardware.addEventListener('change', () => {
      state.config.hardware = els.selHardware.value;
      refreshModelAndQuote({ resetView: false });
    });

    document.querySelectorAll('.cam-btn[data-cam]').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.cam-btn[data-cam]').forEach((b) => b.classList.toggle('active', b === btn));
        if (engine) engine.setView(btn.getAttribute('data-cam'), false);
      });
    });

    els.btnToggleOpen.addEventListener('click', () => {
      if (!engine) return;
      const open = engine.toggleOpen();
      els.btnToggleOpen.classList.toggle('active', open);
      els.btnToggleOpen.textContent = open ? 'Cerrar puertas / cajones' : 'Abrir puertas / cajones';
    });

    if (els.btnToggleDividers) {
      els.btnToggleDividers.addEventListener('click', () => {
        if (!engine) return;
        const active = engine.toggleEditDividers();
        els.btnToggleDividers.classList.toggle('active', active);
        els.btnToggleDividers.textContent = active ? 'Fijar separadores' : 'Mover separadores';
        if (engine.openMode) {
          els.btnToggleOpen.classList.add('active');
          els.btnToggleOpen.textContent = 'Cerrar puertas / cajones';
        }
        if (active) showToast('Arrastrá los círculos en el 3D o mové los controles laterales');
      });
    }

    if (els.sliderDividerRatio) {
      els.sliderDividerRatio.addEventListener('input', () => {
        state.config.dividerRatio = Number(els.sliderDividerRatio.value) / 100;
        refreshModelAndQuote({ resetView: false });
      });
    }
    if (els.sliderShelfBias) {
      els.sliderShelfBias.addEventListener('input', () => {
        state.config.shelfBias = Number(els.sliderShelfBias.value) / 100;
        refreshModelAndQuote({ resetView: false });
      });
    }

    els.btnModeClient.addEventListener('click', () => {
      if (state.clientMode) {
        // Evitar que un comprador toque la tablet y exponga el margen por accidente
        renderOwnerDrawer();
        setOwnerTab('vozpdf');
        openDrawer(els.drawerOwner);
        showToast('Para mostrar costos del taller destildá "Modo Cliente" desde acá');
      } else {
        state.clientMode = true;
        renderConfiguratorControls();
        renderOwnerDrawer();
        showToast('Modo Cliente activado: costos ocultos');
      }
    });

    // Cart & WhatsApp + Preview PNG
    els.btnAddCart.addEventListener('click', () => addCurrentDesignToCart(false));
    if (els.btnShareDesign) {
      els.btnShareDesign.addEventListener('click', () => {
        const item = getSelectedItem();
        const calc = SR.calculateEstimate(item, state.config, state.store);
        const url = SR.buildPresuVozHandoffUrl(item, calc, state.store);
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).catch(() => {});
        showToast('Link de este diseño 3D copiado');
      });
    }
    els.btnOrderNow.addEventListener('click', async () => {
      addCurrentDesignToCart(true);
      await renderCartDrawer();
      openDrawer(els.drawerCart);
    });
    els.btnOpenCart.addEventListener('click', async () => {
      await renderCartDrawer();
      openDrawer(els.drawerCart);
    });
    els.cartItemsList.addEventListener('click', (e) => {
      const rm = e.target.closest('[data-remove-cart]');
      if (!rm) return;
      state.cart = state.cart.filter((it) => it.uid !== rm.getAttribute('data-remove-cart'));
      persistCart();
      updateCartBadge();
      renderCartDrawer();
    });

    [els.clientName, els.clientCity, els.clientAccess, els.clientNote].forEach((inp) => {
      inp.addEventListener('input', () => {
        els.waPreview.textContent = buildWhatsAppOrderMessage();
      });
      inp.addEventListener('change', () => {
        els.waPreview.textContent = buildWhatsAppOrderMessage();
      });
    });

    els.btnDownloadPreview.addEventListener('click', () => {
      downloadDataUrl(state.lastPreviewPng, `Vista_Previa_3D_${Date.now()}.png`);
      showToast('Vista previa 3D descargada (PNG)');
    });

    els.btnCopyWaMsg.addEventListener('click', () => {
      const msg = buildWhatsAppOrderMessage();
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(msg).catch(() => {});
      showToast('Detalle copiado al portapapeles');
    });

    els.btnSendWaShare.addEventListener('click', async () => {
      const msg = buildWhatsAppOrderMessage();
      const waDigits = String(state.store.whatsapp || SR.DEFAULT_STORE.whatsapp).replace(/\D/g, '') || '5493410000000';

      if (navigator.share && navigator.canShare && state.lastPreviewPng) {
        try {
          const blob = await (await fetch(state.lastPreviewPng)).blob();
          const file = new File([blob], 'mueble_3d_medida.png', { type: 'image/png' });
          if (navigator.canShare({ files: [file] })) {
            await navigator.share({ files: [file], text: msg, title: state.store.storeName });
            return;
          }
        } catch (_) {}
      }

      if (state.lastPreviewPng) {
        downloadDataUrl(state.lastPreviewPng, `Vista_Previa_3D_${Date.now()}.png`);
      }
      global.open(`https://wa.me/${waDigits}?text=${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer');
      showToast('Vista previa descargada · WhatsApp abierto con tu pedido');
    });

    // Drawers close
    document.querySelectorAll('[data-close-drawer]').forEach((btn) => {
      btn.addEventListener('click', () => closeDrawer($(btn.getAttribute('data-close-drawer'))));
    });
    [els.drawerCart, els.drawerOwner].forEach((bd) => {
      bd.addEventListener('click', (e) => {
        if (e.target === bd) closeDrawer(bd);
      });
    });

    // Owner Auth & Workspace
    const openOwnerPanel = () => {
      renderOwnerDrawer();
      openDrawer(els.drawerOwner);
    };
    els.btnOpenOwner.addEventListener('click', openOwnerPanel);
    if (els.btnFooterOwner) els.btnFooterOwner.addEventListener('click', openOwnerPanel);

    function showAuthErr(msg) {
      els.authErrorMsg.textContent = msg || '';
      els.authErrorMsg.style.display = msg ? 'block' : 'none';
    }

    els.btnAuthDemo.addEventListener('click', () => {
      try {
        showAuthErr('');
        SR.Auth.loginWithDemoPin(els.authDemoPin.value, state.store.storeName, state.store.city);
        loadPersistedState();
        applyBrandHeader();
        renderOwnerDrawer();
        if (state.view === 'configurator') renderConfiguratorControls();
        showToast('Modo Demo Taller activado');
      } catch (err) {
        showAuthErr(err.message);
      }
    });

    els.btnAuthLogin.addEventListener('click', () => {
      try {
        showAuthErr('');
        SR.Auth.loginOwner(els.authEmail.value, els.authPass.value);
        loadPersistedState();
        applyBrandHeader();
        renderRoomsGrid();
        renderCatalogGrid();
        renderOwnerDrawer();
        if (state.view === 'configurator') renderConfiguratorControls();
        showToast('Sesión iniciada');
      } catch (err) {
        showAuthErr(err.message);
      }
    });

    els.btnAuthRegister.addEventListener('click', () => {
      try {
        showAuthErr('');
        SR.Auth.registerOwner(els.authEmail.value, els.authPass.value, state.store.storeName, state.store.city);
        persistStore();
        persistCatalog();
        loadPersistedState();
        applyBrandHeader();
        renderOwnerDrawer();
        if (state.view === 'configurator') renderConfiguratorControls();
        showToast('Cuenta del taller creada');
      } catch (err) {
        showAuthErr(err.message);
      }
    });

    els.btnLogout.addEventListener('click', () => {
      SR.Auth.logout();
      state.clientMode = true;
      loadPersistedState();
      applyBrandHeader();
      renderCatalogGrid();
      renderOwnerDrawer();
      if (state.view === 'configurator') renderConfiguratorControls();
      showToast('Sesión cerrada');
    });

    document.querySelectorAll('.owner-tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => setOwnerTab(btn.getAttribute('data-owner-tab')));
    });

    // TAB FOTO -> 3D
    els.scannerFileInput.addEventListener('change', async () => {
      const file = els.scannerFileInput.files && els.scannerFileInput.files[0];
      if (!file) return;
      els.scannerStatus.textContent = 'Analizando estructura y colores del mueble…';
      els.scannerStatus.style.display = 'block';
      try {
        const res = await SR.Scanner.scanFurniturePhoto(file, state.store.geminiKey);
        state.pendingScan = res;
        els.scanThumbImg.src = res.photoDataUrl;
        els.scanModelName.value = res.name;
        els.scanNote.textContent = res.note;
        els.scanFamily.value = res.family;
        els.scannerResultBox.classList.add('visible');
        els.scannerStatus.textContent =
          res.source === 'gemini' ? '✓ Escaneado con Gemini Vision IA' : '✓ Escaneado localmente desde tu foto';
      } catch (err) {
        els.scannerStatus.textContent = err.message || 'No se pudo procesar la imagen.';
      }
    });

    els.btnScanPreview3d.addEventListener('click', () => {
      if (!state.pendingScan) return;
      const targetId = els.scanFamily.value || state.pendingScan.family;
      closeDrawer(els.drawerOwner);
      openProductIn3D(targetId, state.pendingScan.defaults);
      showToast('Ajustá las medidas en 3D y tocá "+ Guardar" si querés');
    });

    els.btnScanPublish.addEventListener('click', () => {
      if (!state.pendingScan) return;
      const famId = els.scanFamily.value || state.pendingScan.family;
      const template = state.catalog.find((m) => m.id === famId) || state.catalog[0];
      const newModel = SR.deepClone(template);
      newModel.id = `scan_${Date.now()}`;
      newModel.name = els.scanModelName.value.trim() || `${template.name} Taller`;
      newModel.isCustom = true;
      newModel.popular = true;
      newModel.featured = true;
      newModel.enabled = true;
      newModel.defaults = SR.clampConfig(template, state.pendingScan.defaults);
      if (els.scanUseRealPhoto.checked && state.pendingScan.photoDataUrl) {
        newModel.photoDataUrl = state.pendingScan.photoDataUrl;
        newModel.badge = 'Foto Real';
      } else {
        newModel.badge = 'Diseño Propio';
      }
      state.catalog.unshift(newModel);
      persistCatalog();
      renderCatalogGrid();
      renderOwnerDrawer();
      closeDrawer(els.drawerOwner);
      setView('catalog');
      showToast(`"${newModel.name}" publicado en tu catálogo con 3D editable`);
    });

    // TAB VOZ & PDF
    function applyVoiceCommandText(txt) {
      const parsed = SR.Workshop.parseSpanishFurnitureCommand(txt);
      if (!parsed) return;
      const prevId = state.selectedItemId;
      const targetId = parsed.itemId || prevId;
      const targetItem = state.catalog.find((m) => m.id === targetId) || getSelectedItem();
      const baseCfg = prevId === targetItem.id ? state.config : targetItem.defaults;
      state.selectedItemId = targetItem.id;
      const nextCfg = Object.assign({}, baseCfg, parsed.patch);
      state.config = SR.clampConfig(targetItem, nextCfg);
      closeDrawer(els.drawerOwner);
      setView('configurator');
      showToast(`Aplicado: ${SR.getDisplayItemName(targetItem, state.store.currency)} (${state.config.width}×${state.config.height} cm)`);
    }

    els.btnVoiceApply.addEventListener('click', () => applyVoiceCommandText(els.voiceCmdInput.value));
    els.voiceCmdInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        applyVoiceCommandText(els.voiceCmdInput.value);
      }
    });

    els.btnVoiceMic.addEventListener('click', () => {
      SR.Workshop.startVoiceDictation(
        (txt) => {
          els.voiceCmdInput.value = txt;
          applyVoiceCommandText(txt);
        },
        (st) => {
          els.voiceStatus.textContent = st;
          els.voiceStatus.style.display = st ? 'block' : 'none';
        },
        (err) => {
          els.voiceStatus.textContent = err;
          els.voiceStatus.style.display = 'block';
        },
        state.store.currency
      );
    });

    els.chkClientMode.addEventListener('change', () => {
      state.clientMode = els.chkClientMode.checked;
      if (state.view === 'configurator') renderConfiguratorControls();
    });

    els.btnExportPdf.addEventListener('click', () => {
      try {
        if (!engine) {
          setView('configurator');
        }
        const item = getSelectedItem();
        const calc = SR.calculateEstimate(item, state.config, state.store);
        const snap = engine ? engine.capturePreviewDataUrl(960, 520) : '';
        const pdfClient = (els.pdfClientName && els.pdfClientName.value.trim()) || els.clientName.value;
        SR.Workshop.exportQuotePDF(
          item,
          calc,
          state.store,
          { name: pdfClient, city: els.clientCity.value },
          snap
        );
        showToast('Presupuesto PDF A4 descargado');
      } catch (err) {
        showToast(err.message || 'Error generando PDF');
      }
    });

    // TAB MARCA & %
    els.ownLogoInput.addEventListener('change', () => {
      const f = els.ownLogoInput.files && els.ownLogoInput.files[0];
      if (!f) return;
      const rd = new FileReader();
      rd.onload = () => {
        const im = new Image();
        im.onload = () => {
          const scale = Math.min(1, 200 / Math.max(im.width, im.height));
          const c = document.createElement('canvas');
          c.width = Math.max(1, Math.round(im.width * scale));
          c.height = Math.max(1, Math.round(im.height * scale));
          c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
          state.store.logoDataUrl = c.toDataURL('image/png');
          persistStore();
          applyBrandHeader();
          showToast('Logo cargado');
        };
        im.src = String(rd.result);
      };
      rd.readAsDataURL(f);
    });

    els.btnClearLogo.addEventListener('click', () => {
      state.store.logoDataUrl = '';
      persistStore();
      applyBrandHeader();
      showToast('Logo quitado');
    });

    els.ownCurrency.addEventListener('change', () => {
      const prevMeta = SR.getCurrencyMeta(state.store.currency);
      const nextMeta = SR.getCurrencyMeta(els.ownCurrency.value);
      if (Number(els.ownBoardPrice.value) === prevMeta.defaultBoardPrice) {
        els.ownBoardPrice.value = String(nextMeta.defaultBoardPrice);
      }
    });

    function saveStoreFromInputs(toastMsg) {
      state.store.storeName = els.ownName.value.trim() || SR.DEFAULT_STORE.storeName;
      state.store.city = els.ownCity.value.trim() || SR.DEFAULT_STORE.city;
      state.store.whatsapp = els.ownWa.value.replace(/\D/g, '') || SR.DEFAULT_STORE.whatsapp;
      state.store.currency = SR.CURRENCIES[els.ownCurrency.value] ? els.ownCurrency.value : 'ARS';
      state.store.boardPrice = Math.max(1, Number(els.ownBoardPrice.value) || SR.CURRENCIES[state.store.currency].defaultBoardPrice);
      state.store.marginPct = Math.max(10, Math.min(200, Number(els.ownMargin.value) || 45));
      state.store.depositPct = Math.max(10, Math.min(100, Number(els.ownDeposit.value) || 50));
      state.store.geminiKey = els.ownGeminiKey.value.trim();
      persistStore();
      applyBrandHeader();
      renderCatalogGrid();
      if (state.view === 'configurator') updateLiveQuote();
      if (els.drawerCart.classList.contains('open')) renderCartDrawer();
      renderOwnerDrawer();
      if (toastMsg) showToast(toastMsg);
    }

    els.btnSaveStore.addEventListener('click', () => saveStoreFromInputs('Configuración del taller guardada'));

    if (els.ownWoodPricesGrid) {
      els.ownWoodPricesGrid.addEventListener('change', (e) => {
        const inp = e.target.closest('input.own-wood-factor');
        if (!inp) return;
        const finId = inp.getAttribute('data-finish-id');
        const val = Math.max(0.5, Math.min(3.0, Number(inp.value) || 1.0));
        state.store.finishPriceOverrides = state.store.finishPriceOverrides || {};
        state.store.finishPriceOverrides[finId] = Math.round(val * 100) / 100;
        persistStore();
        renderCatalogGrid();
        if (state.view === 'configurator') updateLiveQuote();
        showToast(`Precio actualizado para ${SR.getFinish(finId).name} (${val.toFixed(2)}×)`);
      });
    }

    // TAB CROQUIS & PLANOS EN OBRA
    if (els.croqWallW && els.croqWallH) {
      [els.croqWallW, els.croqWallH].forEach((inp) => {
        inp.addEventListener('input', () => {
          if (croquis) croquis.setWallDims(els.croqWallW.value, els.croqWallH.value);
        });
      });
    }
    if (els.croquisToolbar) {
      els.croquisToolbar.addEventListener('click', (e) => {
        const btn = e.target.closest('button[data-croq-tool]');
        if (!btn || !croquis) return;
        els.croquisToolbar.querySelectorAll('button[data-croq-tool]').forEach((b) => b.classList.toggle('active', b === btn));
        croquis.setTool(btn.getAttribute('data-croq-tool'));
      });
    }
    if (els.btnCroqUndo) els.btnCroqUndo.addEventListener('click', () => croquis && croquis.undo());
    if (els.btnCroqClear) els.btnCroqClear.addEventListener('click', () => croquis && croquis.clearAnnotations());

    if (els.btnCroqSave) {
      els.btnCroqSave.addEventListener('click', () => {
        if (!croquis || !SR.CroquisTool) return;
        const item = getSelectedItem();
        SR.CroquisTool.saveJob(storageScope(), {
          client: (els.croqClient.value || '').trim() || 'Visita de Obra',
          room: (els.croqRoom.value || '').trim() || item.category,
          notes: (els.croqNotes.value || '').trim(),
          wallW: Number(els.croqWallW.value) || 320,
          wallH: Number(els.croqWallH.value) || 260,
          itemId: item.id,
          cfg: SR.deepClone(state.config),
          croquisState: croquis.exportState(),
        });
        renderCroquisJobs();
        showToast('Relevamiento de obra guardado');
      });
    }

    if (els.croqJobsList) {
      els.croqJobsList.addEventListener('click', (e) => {
        const loadBtn = e.target.closest('[data-load-job]');
        if (loadBtn && SR.CroquisTool) {
          const job = SR.CroquisTool.loadJobs(storageScope()).find((j) => j.id === loadBtn.getAttribute('data-load-job'));
          if (!job) return;
          els.croqClient.value = job.client || '';
          els.croqRoom.value = job.room || '';
          els.croqNotes.value = job.notes || '';
          els.croqWallW.value = String(job.wallW || 320);
          els.croqWallH.value = String(job.wallH || 260);
          if (job.itemId && state.catalog.some((m) => m.id === job.itemId)) {
            state.selectedItemId = job.itemId;
            state.config = SR.clampConfig(getSelectedItem(), job.cfg || {});
            if (engine) engine.updateModel(getSelectedItem(), state.config, { resetView: false });
          }
          initCroquisTab();
          if (croquis && job.croquisState) croquis.loadState(job.croquisState);
          showToast(`Obra "${job.client}" cargada`);
          return;
        }
        const delBtn = e.target.closest('[data-del-job]');
        if (delBtn && SR.CroquisTool) {
          SR.CroquisTool.deleteJob(storageScope(), delBtn.getAttribute('data-del-job'));
          renderCroquisJobs();
        }
      });
    }

    if (els.btnCroqPdf) {
      els.btnCroqPdf.addEventListener('click', () => {
        try {
          if (!croquis) initCroquisTab();
          const item = getSelectedItem();
          const calc = SR.calculateEstimate(item, state.config, state.store);
          const cutlist = SR.generateCutlist(item, state.config, state.store);
          const croqUrl = croquis ? croquis.toDataUrl() : '';
          const snapUrl = engine ? engine.capturePreviewDataUrl(640, 420) : '';
          SR.Workshop.exportBlueprintPDF(
            {
              client: els.croqClient.value.trim() || els.pdfClientName.value.trim() || 'Obra Cliente',
              room: els.croqRoom.value.trim() || item.category,
              wallW: els.croqWallW.value,
              wallH: els.croqWallH.value,
              notes: els.croqNotes.value.trim(),
            },
            item,
            calc,
            cutlist,
            state.store,
            croqUrl,
            snapUrl
          );
          showToast('Plano técnico + despiece PDF descargado');
        } catch (err) {
          showToast(err.message || 'No se pudo generar el plano');
        }
      });
    }

    document.querySelectorAll('button[data-inf]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const mult = Number(btn.getAttribute('data-inf') || 1);
        state.store.priceIndex = Math.max(0.5, Math.min(4.0, (Number(state.store.priceIndex) || 1) * mult));
        saveStoreFromInputs(`Precios actualizados (Índice ${state.store.priceIndex.toFixed(2)}×)`);
      });
    });

    els.btnResetIndex.addEventListener('click', () => {
      state.store.priceIndex = 1.0;
      saveStoreFromInputs('Índice de precios restablecido a 1.00×');
    });

    els.btnCopyStoreLink.addEventListener('click', () => {
      saveStoreFromInputs();
      const base = global.location.href.split('?')[0];
      const q = new URLSearchParams({
        n: state.store.storeName,
        c: state.store.city,
        wa: state.store.whatsapp,
        cur: state.store.currency,
        bp: String(state.store.boardPrice),
        mg: String(state.store.marginPct),
        dep: String(state.store.depositPct),
        idx: String(Number(state.store.priceIndex || 1).toFixed(2)),
        pub: '1',
      });
      const url = `${base}?${q.toString()}`;
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).catch(() => {});
      showToast('Link público de tu tienda copiado con precios actualizados');
    });

    // TAB CATÁLOGO & CUENTA
    els.ownerModelsList.addEventListener('change', (e) => {
      const card = e.target.closest('[data-admin-id]');
      if (!card) return;
      const item = state.catalog.find((m) => m.id === card.getAttribute('data-admin-id'));
      if (!item) return;
      item.enabled = card.querySelector('.own-model-enabled').checked;
      item.name = card.querySelector('.own-model-name').value.trim() || item.name;
      const wMin = Math.max(60, Math.min(300, Number(card.querySelector('.own-model-wmin').value) || item.bounds.widthMin));
      const wMax = Math.max(wMin + 10, Math.min(400, Number(card.querySelector('.own-model-wmax').value) || item.bounds.widthMax));
      const multInput = card.querySelector('.own-model-mult');
      if (multInput) {
        const multVal = Math.max(0.5, Math.min(2.5, Number(multInput.value) || 1.0));
        item.priceMultiplier = Math.round(multVal * 100) / 100;
      }
      item.bounds.widthMin = wMin;
      item.bounds.widthMax = wMax;
      item.defaults = SR.clampConfig(item, item.defaults);
      persistCatalog();
      renderCatalogGrid();
      if (state.selectedItemId === item.id && state.view === 'configurator') renderConfiguratorControls();
      const priceBadge = card.querySelector('.own-model-price-badge');
      if (priceBadge) {
        priceBadge.textContent = SR.calculateEstimate(item, item.defaults, state.store).formattedEstimate;
      }
    });

    els.ownerModelsList.addEventListener('click', (e) => {
      const openBtn = e.target.closest('[data-edit-model-3d]');
      if (openBtn) {
        closeDrawer(els.drawerOwner);
        openProductIn3D(openBtn.getAttribute('data-edit-model-3d'));
        return;
      }
      const delBtn = e.target.closest('[data-delete-custom]');
      if (delBtn) {
        const id = delBtn.getAttribute('data-delete-custom');
        state.catalog = state.catalog.filter((m) => m.id !== id);
        if (state.selectedItemId === id && state.catalog[0]) state.selectedItemId = state.catalog[0].id;
        persistCatalog();
        renderCatalogGrid();
        renderOwnerDrawer();
        showToast('Modelo eliminado');
      }
    });

    els.btnSaveCustomModel.addEventListener('click', () => {
      const base = getSelectedItem();
      const customName = (els.ownCustomName.value || '').trim() || `${base.name} Especial`;
      const newModel = SR.deepClone(base);
      newModel.id = `custom_${Date.now()}`;
      newModel.name = customName;
      newModel.isCustom = true;
      newModel.popular = true;
      newModel.featured = true;
      newModel.enabled = true;
      newModel.badge = state.pendingScan && state.pendingScan.photoDataUrl && els.scanUseRealPhoto.checked ? 'Foto Real' : 'Diseño Propio';
      newModel.defaults = SR.clampConfig(base, state.config);
      if (state.pendingScan && state.pendingScan.photoDataUrl && els.scanUseRealPhoto.checked) {
        newModel.photoDataUrl = state.pendingScan.photoDataUrl;
      } else {
        delete newModel.photoDataUrl;
      }
      state.catalog.unshift(newModel);
      els.ownCustomName.value = '';
      persistCatalog();
      renderCatalogGrid();
      renderOwnerDrawer();
      showToast(`Modelo "${customName}" publicado en tu catálogo`);
    });

    els.btnAddTeam.addEventListener('click', () => {
      try {
        SR.Auth.addTeamMember(els.teamEmail.value, els.teamPass.value, 'vendedor');
        els.teamEmail.value = '';
        els.teamPass.value = '';
        renderOwnerDrawer();
        showToast('Vendedor agregado al taller');
      } catch (err) {
        showToast(err.message);
      }
    });
  }

  function cacheElements() {
    els.brandHome = $('brand-home');
    els.brandLogoImg = $('brand-logo-img');
    els.brandName = $('brand-name');
    els.brandCity = $('brand-city');
    els.topbarRooms = $('topbar-rooms');
    els.navConfigurator = $('nav-configurator');
    els.btnOpenCart = $('btn-open-cart');
    els.cartCountBadge = $('cart-count-badge');
    els.btnOpenOwner = $('btn-open-owner');

    els.viewCatalog = $('view-catalog');
    els.viewConfigurator = $('view-configurator');
    els.btnHeroExplore = $('btn-hero-explore');
    els.btnHero3d = $('btn-hero-3d');
    els.roomsGrid = $('rooms-grid');
    els.showcaseAnchor = $('showcase-anchor');
    els.showcaseTabs = $('showcase-tabs');
    els.activeRoomChip = $('active-room-chip');
    els.activeRoomLbl = $('active-room-lbl');
    els.btnClearRoom = $('btn-clear-room');
    els.catalogGrid = $('catalog-grid');

    els.canvas = $('showroom-canvas');
    els.hudDimensions = $('hud-dimensions');
    els.btnModeClient = $('btn-mode-client');
    els.hudGuardrail = $('hud-guardrail');
    els.btnToggleOpen = $('btn-toggle-open');
    els.btnToggleDividers = $('btn-toggle-dividers');

    els.btnBackCatalog = $('btn-back-catalog');
    els.cfgCategoryTag = $('cfg-category-tag');
    els.cfgTitle = $('cfg-title');
    els.cfgTagline = $('cfg-tagline');

    els.sliderWidth = $('slider-width');
    els.sliderHeight = $('slider-height');
    els.sliderDepth = $('slider-depth');
    els.valWidth = $('val-width');
    els.valHeight = $('val-height');
    els.valDepth = $('val-depth');

    els.sectionDistribution = $('section-distribution');
    els.ctrlDrawers = $('ctrl-drawers');
    els.ctrlDoors = $('ctrl-doors');
    els.ctrlShelves = $('ctrl-shelves');
    els.ctrlDividers = $('ctrl-dividers');
    els.valDrawers = $('val-drawers');
    els.valDoors = $('val-doors');
    els.valShelves = $('val-shelves');
    els.valDividers = $('val-dividers');
    els.wrapDividerSliders = $('wrap-divider-sliders');
    els.wrapDividerRatio = $('wrap-divider-ratio');
    els.wrapShelfBias = $('wrap-shelf-bias');
    els.sliderDividerRatio = $('slider-divider-ratio');
    els.valDividerRatio = $('val-divider-ratio');
    els.sliderShelfBias = $('slider-shelf-bias');
    els.valShelfBias = $('val-shelf-bias');
    els.wrapChkSlats = $('wrap-chk-slats');
    els.chkSlats = $('chk-slats');
    els.wrapChkMirror = $('wrap-chk-mirror');
    els.chkMirror = $('chk-mirror');

    els.btnSyncFinishes = $('btn-sync-finishes');
    els.lblBodyFinish = $('lbl-body-finish');
    els.lblFrontFinish = $('lbl-front-finish');
    els.swatchesBody = $('swatches-body');
    els.swatchesFront = $('swatches-front');
    els.ctrlBaseWrap = $('ctrl-base-wrap');
    els.selBase = $('sel-base');
    els.selHardware = $('sel-hardware');
    els.ctrlHardwareWrap = $('ctrl-hardware-wrap');

    els.quotePrice = $('quote-price');
    els.quoteRange = $('quote-range');
    els.quoteLeadTime = $('quote-lead-time');
    els.quoteDetails = $('quote-details');
    els.quoteDisclaimer = $('quote-disclaimer');
    els.internalBomBox = $('internal-bom-box');

    els.btnOrderNow = $('btn-order-now');
    els.btnAddCart = $('btn-add-cart');
    els.btnShareDesign = $('btn-share-design');
    els.trustBoardTitle = $('trust-board-title');
    els.trustBrandsSub = $('trust-brands-sub');
    els.footerBrandLine = $('footer-brand-line');
    els.footerCityLine = $('footer-city-line');
    els.footerWaLink = $('footer-wa-link');
    els.btnFooterOwner = $('btn-footer-owner');
    els.lblClientCity = $('lbl-client-city');
    els.lblOwnBoardPrice = $('lbl-own-board-price');
    els.lblOwnDeposit = $('lbl-own-deposit');
    els.pdfClientName = $('pdf-client-name');
    els.ownerTeamManage = $('owner-team-manage');

    els.drawerCart = $('drawer-cart');
    els.cartItemsList = $('cart-items-list');
    els.previewCardWrap = $('preview-card-wrap');
    els.cartPreviewImg = $('cart-preview-img');
    els.btnDownloadPreview = $('btn-download-preview');
    els.clientName = $('client-name');
    els.clientCity = $('client-city');
    els.clientAccess = $('client-access');
    els.clientNote = $('client-note');
    els.waPreview = $('wa-preview');
    els.btnCopyWaMsg = $('btn-copy-wa-msg');
    els.btnSendWaShare = $('btn-send-wa-share');

    els.drawerOwner = $('drawer-owner');
    els.ownerSessionSub = $('owner-session-sub');
    els.ownerAuthGate = $('owner-auth-gate');
    els.ownerWorkspace = $('owner-workspace');
    els.authDemoPin = $('auth-demo-pin');
    els.btnAuthDemo = $('btn-auth-demo');
    els.authEmail = $('auth-email');
    els.authPass = $('auth-pass');
    els.btnAuthLogin = $('btn-auth-login');
    els.btnAuthRegister = $('btn-auth-register');
    els.authErrorMsg = $('auth-error-msg');

    els.scannerFileInput = $('scanner-file-input');
    els.scannerStatus = $('scanner-status');
    els.scannerResultBox = $('scanner-result-box');
    els.scanThumbImg = $('scan-thumb-img');
    els.scanModelName = $('scan-model-name');
    els.scanNote = $('scan-note');
    els.scanFamily = $('scan-family');
    els.scanUseRealPhoto = $('scan-use-real-photo');
    els.btnScanPreview3d = $('btn-scan-preview-3d');
    els.btnScanPublish = $('btn-scan-publish');

    els.voiceCmdInput = $('voice-cmd-input');
    els.btnVoiceApply = $('btn-voice-apply');
    els.btnVoiceMic = $('btn-voice-mic');
    els.voiceStatus = $('voice-status');
    els.chkClientMode = $('chk-client-mode');
    els.tallerBomSummary = $('taller-bom-summary');
    els.btnExportPdf = $('btn-export-pdf');

    els.ownLogoInput = $('own-logo-input');
    els.btnClearLogo = $('btn-clear-logo');
    els.ownName = $('own-name');
    els.ownCity = $('own-city');
    els.ownWa = $('own-wa');
    els.ownCurrency = $('own-currency');
    els.ownBoardPrice = $('own-board-price');
    els.ownMargin = $('own-margin');
    els.ownDeposit = $('own-deposit');
    els.ownGeminiKey = $('own-gemini-key');
    els.ownIndexBadge = $('own-index-badge');
    els.ownWoodPricesGrid = $('own-wood-prices-grid');
    els.btnSaveStore = $('btn-save-store');

    els.croqClient = $('croq-client');
    els.croqRoom = $('croq-room');
    els.croqWallW = $('croq-wall-w');
    els.croqWallH = $('croq-wall-h');
    els.croquisToolbar = $('croquis-toolbar');
    els.btnCroqUndo = $('btn-croq-undo');
    els.btnCroqClear = $('btn-croq-clear');
    els.croquisCanvas = $('croquis-canvas');
    els.croqNotes = $('croq-notes');
    els.croqBoardsBadge = $('croq-boards-badge');
    els.croqCutlistTable = $('croq-cutlist-table');
    els.btnCroqSave = $('btn-croq-save');
    els.btnCroqPdf = $('btn-croq-pdf');
    els.croqJobsList = $('croq-jobs-list');
    els.btnResetIndex = $('btn-reset-index');
    els.btnCopyStoreLink = $('btn-copy-store-link');

    els.ownCustomName = $('own-custom-name');
    els.btnSaveCustomModel = $('btn-save-custom-model');
    els.ownerModelsList = $('owner-models-list');
    els.teamList = $('team-list');
    els.teamEmail = $('team-email');
    els.teamPass = $('team-pass');
    els.btnAddTeam = $('btn-add-team');
    els.btnLogout = $('btn-logout');

    els.toast = $('toast');
  }

  function init() {
    cacheElements();
    loadPersistedState();
    applyBrandHeader();
    updateCartBadge();
    renderRoomsGrid();
    renderCatalogGrid();
    renderConfiguratorControls();
    bindEvents();
    if (state.initialDeepLinkModel) {
      setView('configurator');
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(window);
