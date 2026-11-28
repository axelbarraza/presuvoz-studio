/**
 * PresuVoz Studio — Catálogo Élite de 12 Familias Modulares AR/CL,
 * Acabados Faplac/Masisa, Reglas Estructurales y Motor Dual (Orientativo + BOM Taller).
 */
(function (global) {
  'use strict';

  const SR = (global.Showroom3D = global.Showroom3D || {});

  const CURRENCIES = {
    ARS: { code: 'ARS', symbol: '$', suffix: '', defaultBoardPrice: 78000, roundStep: 1000, label: 'Peso Argentino ($ ARS)' },
    CLP: { code: 'CLP', symbol: '$', suffix: ' CLP', defaultBoardPrice: 68000, roundStep: 1000, label: 'Peso Chileno ($ CLP)' },
    USD: { code: 'USD', symbol: 'US$', suffix: '', defaultBoardPrice: 72, roundStep: 5, label: 'Dólar (US$)' },
  };

  const ROOM_CATEGORIES = [
    { id: 'Living', name: 'Living & TV', subtitle: 'Racks, Varillados y Mesas', img: 'assets/cat_living.jpg' },
    { id: 'Cocina', name: 'Cocina', subtitle: 'Bajo Mesadas, Alacenas e Islas', img: 'assets/cat_cocina.jpg' },
    { id: 'Dormitorio', name: 'Dormitorio', subtitle: 'Placards Corredizos y Cómodas', img: 'assets/cat_dormitorio.jpg' },
    { id: 'Vestidores', name: 'Vestidores', subtitle: 'Walk-In Abiertos y Zapateros', img: 'assets/cat_vestidores.jpg' },
    { id: 'Baño', name: 'Baño', subtitle: 'Vanitorys Flotantes Hidrófugos', img: 'assets/cat_bano.jpg' },
    { id: 'Home Office', name: 'Home Office', subtitle: 'Escritorios y Bibliotecas', img: 'assets/cat_office.jpg' },
  ];

  const FINISHES = [
    { id: 'roble_kendal', name: 'Roble Kendal', brandHint: 'Faplac / Vesto', tone: 'Cálido', baseHex: '#C59B6D', grainHex: '#8E643B', grain: 'oak', priceFactor: 1.06 },
    { id: 'nogal_terracota', name: 'Nogal Terracota', brandHint: 'Masisa / Faplac', tone: 'Profundo', baseHex: '#6F4930', grainHex: '#442917', grain: 'walnut', priceFactor: 1.12 },
    { id: 'paraiso', name: 'Paraíso Natural', brandHint: 'Enchapado / Madera', tone: 'Natural', baseHex: '#D8B88C', grainHex: '#A77E4D', grain: 'paraiso', priceFactor: 1.1 },
    { id: 'olmo_finlandes', name: 'Olmo Finlandés', brandHint: 'Nordic Ash', tone: 'Nórdico', baseHex: '#B8A896', grainHex: '#8A7865', grain: 'oak', priceFactor: 1.06 },
    { id: 'blanco_puro', name: 'Blanco Puro', brandHint: 'Mate Arquitectónico', tone: 'Mate', baseHex: '#F4F3EF', grainHex: '#DFDDD5', grain: 'matte', priceFactor: 1.0 },
    { id: 'arena_lino', name: 'Arena Lino', brandHint: 'Textil Suave', tone: 'Mate', baseHex: '#DDD6C8', grainHex: '#BEB5A3', grain: 'matte', priceFactor: 1.05 },
    { id: 'gris_grafito', name: 'Gris Grafito', brandHint: 'Satinado Oscuro', tone: 'Satinado', baseHex: '#4A4D52', grainHex: '#33363B', grain: 'satin', priceFactor: 1.08 },
    { id: 'negro_mate', name: 'Negro Mate', brandHint: 'Supermatte', tone: 'Satinado', baseHex: '#222427', grainHex: '#151618', grain: 'satin', priceFactor: 1.12 },
  ];

  const FINISH_MAP = Object.fromEntries(FINISHES.map((f) => [f.id, f]));

  const HARDWARE_STYLES = {
    unero: { id: 'unero', name: 'Corte 45° / Sin tirador', factor: 1.0 },
    gola: { id: 'gola', name: 'Perfil Gola Aluminio', factor: 1.06 },
    negro: { id: 'negro', name: 'Perfil Negro Mate', factor: 1.05 },
    bronce: { id: 'bronce', name: 'Bronce Cepillado', factor: 1.08 },
  };

  const BASE_STYLES = {
    patas_madera: { id: 'patas_madera', name: 'Patas Madera', sheetFactor: 0.36 },
    hierro: { id: 'hierro', name: 'Base Hierro Negro', sheetFactor: 0.56 },
    zocalo: { id: 'zocalo', name: 'Zócalo al Piso', sheetFactor: 0.18 },
    flotante: { id: 'flotante', name: 'Flotante (Anclaje Pared)', sheetFactor: 0.28 },
  };

  const DEFAULT_STORE = {
    storeName: 'Atelier Roble',
    storeTagline: 'Carpintería de Diseño · Muebles a Medida en 3D',
    city: 'Rosario',
    whatsapp: '5493410000000',
    currency: 'ARS',
    boardPrice: 78000,
    marginPct: 45,
    depositPct: 50,
    quoteValidDays: 10,
    priceIndex: 1.0,
    extraLeadDays: 0,
    logoDataUrl: '',
    pdfTerms: 'Presupuesto orientativo válido por 10 días. Seña 50% para congelar placas e iniciar fabricación.',
    geminiKey: '',
    ownerPin: '1234',
    presuvozBaseUrl: 'https://axelbarraza.github.io/presuvoz-studio',
  };

  const DEFAULT_CATALOG = [
    {
      id: 'rack_varillado',
      family: 'rack_varillado',
      category: 'Living',
      name: 'Rack TV Flotante con Varillado',
      tagline: 'Respaldo completo en listones verticales acústicos y consola suspendida con cajones.',
      badge: 'Tendencia',
      popular: true,
      featured: true,
      enabled: true,
      isCustom: false,
      hasSlats: true,
      hasMirror: false,
      hasCountertop: false,
      bounds: { widthMin: 140, widthMax: 280, heightMin: 110, heightMax: 220, depthMin: 30, depthMax: 45, step: 5, maxDrawers: 4, maxDoors: 2, maxShelves: 2 },
      defaults: { width: 200, height: 140, depth: 35, drawers: 3, doors: 0, shelves: 1, bodyFinish: 'roble_kendal', frontFinish: 'gris_grafito', hardware: 'unero', base: 'flotante', slats: true, mirror: false },
      features: { hasDrawers: true, hasDoors: true, hasShelves: true, hasBase: true, hasHardware: true, hasSlats: true },
      structuralWidthThreshold: 190,
      priceMultiplier: 1.15,
      leadDays: 16,
    },
    {
      id: 'rack_tv',
      family: 'rack_tv',
      category: 'Living',
      name: 'Rack TV Nórdico',
      tagline: 'Módulo bajo minimalista con cajones telescópicos y vano abierto para consolas.',
      badge: 'Más Pedido',
      popular: true,
      featured: true,
      enabled: true,
      isCustom: false,
      hasSlats: false,
      hasMirror: false,
      hasCountertop: false,
      bounds: { widthMin: 120, widthMax: 260, heightMin: 45, heightMax: 75, depthMin: 35, depthMax: 50, step: 5, maxDrawers: 4, maxDoors: 4, maxShelves: 2 },
      defaults: { width: 180, height: 55, depth: 40, drawers: 2, doors: 2, shelves: 1, bodyFinish: 'blanco_puro', frontFinish: 'roble_kendal', hardware: 'unero', base: 'patas_madera', slats: false, mirror: false },
      features: { hasDrawers: true, hasDoors: true, hasShelves: true, hasBase: true, hasHardware: true, hasSlats: true },
      structuralWidthThreshold: 190,
      priceMultiplier: 1.02,
      leadDays: 14,
    },
    {
      id: 'bajo_mesada',
      family: 'bajo_mesada',
      category: 'Cocina',
      name: 'Bajo Mesada Modular',
      tagline: 'Melamina 18mm con perfil gola aluminio, cajonera triple y mesada cuarzo.',
      badge: 'Más Pedido',
      popular: true,
      featured: true,
      enabled: true,
      isCustom: false,
      hasSlats: false,
      hasMirror: false,
      hasCountertop: true,
      bounds: { widthMin: 120, widthMax: 300, heightMin: 75, heightMax: 95, depthMin: 55, depthMax: 65, step: 5, maxDrawers: 4, maxDoors: 5, maxShelves: 2 },
      defaults: { width: 200, height: 85, depth: 60, drawers: 3, doors: 3, shelves: 1, bodyFinish: 'blanco_puro', frontFinish: 'arena_lino', hardware: 'gola', base: 'zocalo', slats: false, mirror: false },
      features: { hasDrawers: true, hasDoors: true, hasShelves: true, hasBase: true, hasHardware: true },
      structuralWidthThreshold: 160,
      priceMultiplier: 1.18,
      leadDays: 18,
    },
    {
      id: 'alacena',
      family: 'alacena',
      category: 'Cocina',
      name: 'Alacena Aérea de Cocina',
      tagline: 'Módulo superior colgado de gran capacidad con puertas de cierre suave y estantes.',
      badge: 'A Medida',
      popular: false,
      featured: true,
      enabled: true,
      isCustom: false,
      hasSlats: false,
      hasMirror: false,
      hasCountertop: false,
      bounds: { widthMin: 100, widthMax: 280, heightMin: 50, heightMax: 90, depthMin: 30, depthMax: 40, step: 5, maxDrawers: 0, maxDoors: 5, maxShelves: 3 },
      defaults: { width: 180, height: 70, depth: 35, drawers: 0, doors: 4, shelves: 2, bodyFinish: 'blanco_puro', frontFinish: 'roble_kendal', hardware: 'unero', base: 'flotante', slats: false, mirror: false },
      features: { hasDrawers: false, hasDoors: true, hasShelves: true, hasBase: false, hasHardware: true },
      structuralWidthThreshold: 150,
      priceMultiplier: 1.05,
      leadDays: 14,
    },
    {
      id: 'isla_cocina',
      family: 'isla_cocina',
      category: 'Cocina',
      name: 'Isla Desayunador',
      tagline: 'Voladizo trasero para banquetas, cajones profundos y mesada amplia.',
      badge: 'Tendencia',
      popular: true,
      featured: false,
      enabled: true,
      isCustom: false,
      hasSlats: false,
      hasMirror: false,
      hasCountertop: true,
      bounds: { widthMin: 120, widthMax: 240, heightMin: 85, heightMax: 95, depthMin: 70, depthMax: 100, step: 5, maxDrawers: 4, maxDoors: 4, maxShelves: 3 },
      defaults: { width: 160, height: 90, depth: 80, drawers: 3, doors: 2, shelves: 2, bodyFinish: 'gris_grafito', frontFinish: 'roble_kendal', hardware: 'bronce', base: 'zocalo', slats: true, mirror: false },
      features: { hasDrawers: true, hasDoors: true, hasShelves: true, hasBase: true, hasHardware: true, hasSlats: true },
      structuralWidthThreshold: 155,
      priceMultiplier: 1.22,
      leadDays: 18,
    },
    {
      id: 'placard_corredizo',
      family: 'placard_corredizo',
      category: 'Dormitorio',
      name: 'Placard Puertas Corredizas',
      tagline: 'Rieles aluminio anodizado piso-techo, baulera, cajonera y espejo opcional.',
      badge: 'Más Pedido',
      popular: true,
      featured: true,
      enabled: true,
      isCustom: false,
      hasSlats: false,
      hasMirror: true,
      hasCountertop: false,
      bounds: { widthMin: 140, widthMax: 300, heightMin: 190, heightMax: 260, depthMin: 55, depthMax: 65, step: 5, maxDrawers: 6, maxDoors: 4, maxShelves: 6 },
      defaults: { width: 200, height: 220, depth: 60, drawers: 3, doors: 3, shelves: 4, bodyFinish: 'roble_kendal', frontFinish: 'blanco_puro', hardware: 'negro', base: 'zocalo', slats: false, mirror: true },
      features: { hasDrawers: true, hasDoors: true, hasShelves: true, hasBase: true, hasHardware: true, hasMirror: true },
      structuralWidthThreshold: 180,
      priceMultiplier: 1.2,
      leadDays: 21,
    },
    {
      id: 'vestidor',
      family: 'vestidor',
      category: 'Vestidores',
      name: 'Vestidor Abierto Walk-In',
      tagline: 'Diseño sin puertas con doble barral cromado, zapatero inclinado y cajonera central.',
      badge: 'Tendencia',
      popular: true,
      featured: true,
      enabled: true,
      isCustom: false,
      hasSlats: false,
      hasMirror: false,
      hasCountertop: false,
      bounds: { widthMin: 140, widthMax: 300, heightMin: 195, heightMax: 260, depthMin: 45, depthMax: 60, step: 5, maxDrawers: 6, maxDoors: 0, maxShelves: 8 },
      defaults: { width: 220, height: 220, depth: 55, drawers: 4, doors: 0, shelves: 6, bodyFinish: 'nogal_terracota', frontFinish: 'arena_lino', hardware: 'bronce', base: 'zocalo', slats: false, mirror: false },
      features: { hasDrawers: true, hasDoors: false, hasShelves: true, hasBase: true, hasHardware: true },
      structuralWidthThreshold: 150,
      priceMultiplier: 1.12,
      leadDays: 18,
    },
    {
      id: 'vanitory',
      family: 'vanitory',
      category: 'Baño',
      name: 'Vanitory Flotante de Baño',
      tagline: 'Placa resistente a humedad, mesada blanca y bacha de apoyo cerámica incluida en vista 3D.',
      badge: 'Tendencia',
      popular: true,
      featured: true,
      enabled: true,
      isCustom: false,
      hasSlats: false,
      hasMirror: false,
      hasCountertop: true,
      bounds: { widthMin: 60, widthMax: 160, heightMin: 45, heightMax: 75, depthMin: 40, depthMax: 55, step: 5, maxDrawers: 4, maxDoors: 2, maxShelves: 1 },
      defaults: { width: 90, height: 55, depth: 45, drawers: 2, doors: 0, shelves: 0, bodyFinish: 'roble_kendal', frontFinish: 'roble_kendal', hardware: 'negro', base: 'flotante', slats: true, mirror: false },
      features: { hasDrawers: true, hasDoors: true, hasShelves: false, hasBase: true, hasHardware: true, hasSlats: true },
      structuralWidthThreshold: 120,
      priceMultiplier: 1.14,
      leadDays: 12,
    },
    {
      id: 'comoda',
      family: 'comoda',
      category: 'Dormitorio',
      name: 'Cómoda Minimalista',
      tagline: 'Frentes continuos con correderas telescópicas reforzadas y vetas alineadas.',
      badge: 'A Medida',
      popular: false,
      featured: false,
      enabled: true,
      isCustom: false,
      hasSlats: false,
      hasMirror: false,
      hasCountertop: false,
      bounds: { widthMin: 80, widthMax: 180, heightMin: 75, heightMax: 120, depthMin: 40, depthMax: 55, step: 5, maxDrawers: 6, maxDoors: 0, maxShelves: 0 },
      defaults: { width: 110, height: 90, depth: 45, drawers: 4, doors: 0, shelves: 0, bodyFinish: 'olmo_finlandes', frontFinish: 'blanco_puro', hardware: 'unero', base: 'patas_madera', slats: false, mirror: false },
      features: { hasDrawers: true, hasDoors: false, hasShelves: false, hasBase: true, hasHardware: true },
      structuralWidthThreshold: 140,
      priceMultiplier: 1.04,
      leadDays: 14,
    },
    {
      id: 'biblioteca',
      family: 'biblioteca',
      category: 'Home Office',
      name: 'Biblioteca Arquitectónica',
      tagline: 'Estantería alta con guardado inferior cerrado y nichos simétricos.',
      badge: 'A Medida',
      popular: false,
      featured: false,
      enabled: true,
      isCustom: false,
      hasSlats: false,
      hasMirror: false,
      hasCountertop: false,
      bounds: { widthMin: 80, widthMax: 220, heightMin: 150, heightMax: 240, depthMin: 30, depthMax: 45, step: 5, maxDrawers: 0, maxDoors: 4, maxShelves: 7 },
      defaults: { width: 140, height: 195, depth: 35, drawers: 0, doors: 2, shelves: 5, bodyFinish: 'nogal_terracota', frontFinish: 'nogal_terracota', hardware: 'bronce', base: 'hierro', slats: false, mirror: false },
      features: { hasDrawers: false, hasDoors: true, hasShelves: true, hasBase: true, hasHardware: true },
      structuralWidthThreshold: 145,
      priceMultiplier: 1.06,
      leadDays: 15,
    },
    {
      id: 'escritorio',
      family: 'escritorio',
      category: 'Home Office',
      name: 'Escritorio Estudio Pro',
      tagline: 'Tapa doble de 36 mm con cajonera integrada para trabajo diario.',
      badge: 'Más Pedido',
      popular: true,
      featured: true,
      enabled: true,
      isCustom: false,
      hasSlats: false,
      hasMirror: false,
      hasCountertop: false,
      bounds: { widthMin: 110, widthMax: 220, heightMin: 70, heightMax: 80, depthMin: 55, depthMax: 80, step: 5, maxDrawers: 4, maxDoors: 0, maxShelves: 0 },
      defaults: { width: 150, height: 75, depth: 65, drawers: 3, doors: 0, shelves: 0, bodyFinish: 'paraiso', frontFinish: 'gris_grafito', hardware: 'unero', base: 'hierro', slats: false, mirror: false },
      features: { hasDrawers: true, hasDoors: false, hasShelves: false, hasBase: true, hasHardware: true },
      structuralWidthThreshold: 170,
      priceMultiplier: 1.05,
      leadDays: 12,
    },
    {
      id: 'mesa_comedor',
      family: 'mesa_comedor',
      category: 'Living',
      name: 'Mesa Comedor Maciza 36mm',
      tagline: 'Tapa engrosada biselada de 36 mm y base estructural a elección.',
      badge: 'A Medida',
      popular: false,
      featured: false,
      enabled: true,
      isCustom: false,
      hasSlats: false,
      hasMirror: false,
      hasCountertop: false,
      bounds: { widthMin: 130, widthMax: 260, heightMin: 75, heightMax: 80, depthMin: 80, depthMax: 110, step: 5, maxDrawers: 0, maxDoors: 0, maxShelves: 0 },
      defaults: { width: 180, height: 75, depth: 95, drawers: 0, doors: 0, shelves: 0, bodyFinish: 'roble_kendal', frontFinish: 'roble_kendal', hardware: 'unero', base: 'hierro', slats: false, mirror: false },
      features: { hasDrawers: false, hasDoors: false, hasShelves: false, hasBase: true, hasHardware: false },
      structuralWidthThreshold: 210,
      priceMultiplier: 1.12,
      leadDays: 14,
    },
  ];

  function deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function getFinish(finishId) {
    return FINISH_MAP[finishId] || FINISHES[0];
  }

  function getCurrencyMeta(currencyCode) {
    return CURRENCIES[currencyCode] || CURRENCIES.ARS;
  }

  function clampStep(val, min, max, step) {
    const num = Number(val);
    if (!Number.isFinite(num)) return min;
    const clamped = Math.max(min, Math.min(max, num));
    if (!step || step <= 1) return Math.round(clamped);
    return Math.round(clamped / step) * step;
  }

  function clampConfig(item, rawCfg) {
    const b = item.bounds || {};
    const d = item.defaults || {};
    const f = item.features || {};
    const step = b.step || 5;

    const width = clampStep(rawCfg && rawCfg.width !== undefined ? rawCfg.width : d.width, b.widthMin || 60, b.widthMax || 300, step);
    const height = clampStep(rawCfg && rawCfg.height !== undefined ? rawCfg.height : d.height, b.heightMin || 45, b.heightMax || 260, step);
    const depth = clampStep(rawCfg && rawCfg.depth !== undefined ? rawCfg.depth : d.depth, b.depthMin || 30, b.depthMax || 110, step);

    const drawers = f.hasDrawers
      ? clampStep(rawCfg && rawCfg.drawers !== undefined ? rawCfg.drawers : d.drawers, 0, b.maxDrawers || 6, 1)
      : 0;
    const doors = f.hasDoors
      ? clampStep(rawCfg && rawCfg.doors !== undefined ? rawCfg.doors : d.doors, 0, b.maxDoors || 5, 1)
      : 0;
    const shelves = f.hasShelves
      ? clampStep(rawCfg && rawCfg.shelves !== undefined ? rawCfg.shelves : d.shelves, 0, b.maxShelves || 8, 1)
      : 0;

    const bodyFinish = FINISH_MAP[rawCfg && rawCfg.bodyFinish] ? rawCfg.bodyFinish : d.bodyFinish;
    const frontFinish = FINISH_MAP[rawCfg && rawCfg.frontFinish] ? rawCfg.frontFinish : d.frontFinish;
    const hardware = HARDWARE_STYLES[rawCfg && rawCfg.hardware] ? rawCfg.hardware : d.hardware;
    const base = BASE_STYLES[rawCfg && rawCfg.base] ? rawCfg.base : d.base;
    const slats = Boolean(f.hasSlats && (rawCfg && rawCfg.slats !== undefined ? rawCfg.slats : d.slats));
    const mirror = Boolean(f.hasMirror && (rawCfg && rawCfg.mirror !== undefined ? rawCfg.mirror : d.mirror));

    return { width, height, depth, drawers, doors, shelves, bodyFinish, frontFinish, hardware, base, slats, mirror };
  }

  function getLocaleLabels(currencyCode) {
    const code = String(currencyCode || 'ARS').toUpperCase();
    if (code === 'CLP') {
      return {
        isCL: true,
        boardLabel: 'Tablero 18mm',
        depositLabel: 'Abono',
        cityLabel: 'Comuna / Ciudad',
        brandsLabel: 'Masisa / Vesto / Arauco',
        usableBoardSqm: 4.46 / 1.15,
        dateLocale: 'es-CL',
        voiceLang: 'es-CL',
        ivaNote: 'Valor referencial (consultar IVA y despacho/instalación)',
        shortDisclaimer: 'Valor referencial · Consultar IVA y despacho',
      };
    }
    return {
      isCL: false,
      boardLabel: 'Placa 18mm',
      depositLabel: 'Seña',
      cityLabel: 'Barrio / Ciudad',
      brandsLabel: 'Faplac / Masisa / Vesto',
      usableBoardSqm: 5.03 / 1.15,
      dateLocale: 'es-AR',
      voiceLang: 'es-AR',
      ivaNote: 'Presupuesto orientativo sujeto a verificación técnica',
      shortDisclaimer: 'Presupuesto orientativo sujeto a verificación',
    };
  }

  function getDisplayItemName(item, currencyCode) {
    if (!item) return '';
    const loc = getLocaleLabels(currencyCode);
    if (loc.isCL && !item.isCustom) {
      const clNames = {
        placard_corredizo: 'Clóset Puertas Correderas',
        bajo_mesada: 'Mueble Base de Cocina',
        alacena: 'Mueble Aéreo de Cocina',
        vanitory: 'Vanitorio Flotante de Baño',
      };
      if (clNames[item.id]) return clNames[item.id];
    }
    return item.name;
  }

  function formatMoney(value, currencyCode) {
    const meta = getCurrencyMeta(currencyCode);
    const rounded = Math.max(0, Math.round(Number(value) || 0));
    const locale = meta.code === 'USD' ? 'en-US' : 'es-AR';
    return `${meta.symbol}${rounded.toLocaleString(locale)}${meta.suffix}`;
  }

  function calculateEstimate(item, rawCfg, storeSettings) {
    const cfg = clampConfig(item, rawCfg);
    const store = Object.assign({}, DEFAULT_STORE, storeSettings || {});
    const meta = getCurrencyMeta(store.currency);
    const loc = getLocaleLabels(store.currency);

    const wM = cfg.width / 100;
    const hM = cfg.height / 100;
    const dM = cfg.depth / 100;

    const threshold = item.structuralWidthThreshold || 160;
    const structuralDividers = cfg.width > threshold ? Math.max(1, Math.floor((cfg.width - 10) / threshold)) : 0;

    let areaSqm = 0;
    if (item.family === 'mesa_comedor') {
      areaSqm = wM * dM * 2.05 + (wM + dM) * 0.14;
    } else if (item.family === 'escritorio') {
      const topArea = wM * dM * 1.9;
      const boxArea = cfg.drawers > 0 ? 0.55 * 0.6 * 4 + cfg.drawers * 0.25 : 0;
      areaSqm = topArea + boxArea;
    } else if (item.family === 'rack_varillado') {
      const consoleH = Math.min(0.45, hM * 0.34);
      const topBottom = wM * dM * 2;
      const sides = consoleH * dM * (2 + structuralDividers);
      const panelBack = cfg.slats ? wM * (hM - consoleH) * 1.45 : wM * consoleH * 0.7;
      const drawersArea = cfg.drawers * (0.45 * dM * 2.5 + 0.35 * 0.2);
      const doorsArea = cfg.doors > 0 ? wM * consoleH * 0.55 : 0;
      areaSqm = topBottom + sides + panelBack + drawersArea + doorsArea;
    } else {
      const topBottom = wM * dM * 2;
      const sides = hM * dM * (2 + structuralDividers);
      const backPanel = wM * hM * 0.65;
      const shelvesArea = cfg.shelves * (wM * dM * 0.88);
      const doorsArea = cfg.doors > 0 ? wM * hM * 0.62 : 0;
      const drawersArea = cfg.drawers * (0.45 * dM * 2.6 + 0.35 * 0.22);
      const counterBonus = (item.family === 'bajo_mesada' || item.family === 'isla_cocina' || item.family === 'vanitory') ? wM * dM * 1.3 : 0;
      areaSqm = topBottom + sides + backPanel + shelvesArea + doorsArea + drawersArea + counterBonus;
    }

    if (cfg.slats && item.family !== 'rack_varillado') {
      areaSqm += wM * hM * 0.35;
    }

    const usableBoardSqm = loc.usableBoardSqm;
    const exactBoards = Math.max(0.65, areaSqm / usableBoardSqm);
    const boardsCount = Math.max(1, Math.ceil(exactBoards * 2) / 2);

    const bodyFin = getFinish(cfg.bodyFinish);
    const frontFin = getFinish(cfg.frontFinish);
    const avgFinishFactor = bodyFin.priceFactor * 0.55 + frontFin.priceFactor * 0.45;

    const boardPrice = Math.max(1, Number(store.boardPrice) || meta.defaultBoardPrice);
    const indexMultiplier = Math.max(0.5, Number(store.priceIndex) || 1.0);
    const boardsCost = exactBoards * boardPrice * avgFinishFactor * indexMultiplier;

    const hwStyle = HARDWARE_STYLES[cfg.hardware] || HARDWARE_STYLES.unero;
    const baseStyle = BASE_STYLES[cfg.base] || BASE_STYLES.patas_madera;
    const hingesCount = item.family === 'placard_corredizo' ? 0 : cfg.doors * (cfg.height >= 140 ? 4 : 2);
    const slidesPairs = cfg.drawers;
    const handlesCount = hwStyle.id === 'unero' ? 0 : cfg.doors + cfg.drawers;
    const slidingKitFactor = item.family === 'placard_corredizo' ? 0.95 : 0;
    const mirrorFactor = cfg.mirror ? 0.65 : 0;
    const vanitySinkFactor = item.family === 'vanitory' ? 0.72 : 0;

    const hardwareCost =
      (slidesPairs * 0.24 * boardPrice +
        hingesCount * 0.06 * boardPrice +
        handlesCount * 0.075 * boardPrice +
        baseStyle.sheetFactor * boardPrice +
        slidingKitFactor * boardPrice +
        mirrorFactor * boardPrice +
        vanitySinkFactor * boardPrice) *
      hwStyle.factor *
      indexMultiplier;

    const costTotal = (boardsCost + hardwareCost) * (item.priceMultiplier || 1.0);
    const laborCost = costTotal * 0.42;
    const shopCost = costTotal + laborCost;
    const marginPct = Math.max(10, Math.min(200, Number(store.marginPct) || 45));
    const marginMultiplier = 1 + marginPct / 100;

    const rawPrice = shopCost * marginMultiplier;
    const step = meta.roundStep || 1000;
    const estimate = Math.max(step, Math.round(rawPrice / step) * step);
    const rangeLow = Math.max(step, Math.round((estimate * 0.93) / step) * step);
    const rangeHigh = Math.max(step, Math.round((estimate * 1.07) / step) * step);
    const depositPct = Math.max(10, Math.min(100, Number(store.depositPct) || 50));
    const depositAmount = Math.round((estimate * depositPct) / 100 / step) * step;
    const profitAmount = Math.max(0, estimate - Math.round(shopCost));
    const leadDays = Math.max(5, (item.leadDays || 14) + (Number(store.extraLeadDays) || 0));

    let structuralNote = '';
    if (structuralDividers > 0) {
      structuralNote =
        structuralDividers === 1
          ? `Parante estructural agregado por ancho > ${threshold} cm`
          : `${structuralDividers} parantes estructurales agregados por ancho > ${threshold} cm`;
    }

    const hwParts = [];
    if (slidesPairs > 0) hwParts.push(`${slidesPairs} pares correderas telescópicas`);
    if (item.family === 'placard_corredizo') hwParts.push('Kit rieles aluminio piso-techo');
    if (hingesCount > 0) hwParts.push(`${hingesCount} bisagras cierre suave`);
    if (cfg.mirror) hwParts.push('Puerta con espejo');
    if (cfg.slats) hwParts.push('Panel varillado acústico');
    if (item.family === 'vanitory') hwParts.push(loc.isCL ? 'Cubierta + lavamanos' : 'Mesada + bacha cerámica');
    hwParts.push(baseStyle.name);
    const hardwareSummary = hwParts.join(' · ');

    return {
      cfg,
      estimate,
      rangeLow,
      rangeHigh,
      boardsCount,
      structuralDividers,
      structuralNote,
      hardwareSummary,
      leadDays,
      boardsCost: Math.round(boardsCost),
      hardwareCost: Math.round(hardwareCost),
      laborCost: Math.round(laborCost),
      costTotal: Math.round(shopCost),
      profitAmount,
      depositPct,
      depositAmount,
      formattedEstimate: formatMoney(estimate, store.currency),
      formattedLow: formatMoney(rangeLow, store.currency),
      formattedHigh: formatMoney(rangeHigh, store.currency),
      formattedCostTotal: formatMoney(shopCost, store.currency),
      formattedProfit: formatMoney(profitAmount, store.currency),
      formattedDeposit: formatMoney(depositAmount, store.currency),
    };
  }

  function buildPresuVozHandoffUrl(item, calc, store) {
    const rawBase =
      global.location && String(global.location.protocol || '').startsWith('http')
        ? global.location.href.split('?')[0]
        : 'https://axelbarraza.github.io/presuvoz-studio/';
    const base = String(rawBase).replace(/\/+$/, '');
    const cfg = calc.cfg;
    const params = new URLSearchParams({
      n: store.storeName || DEFAULT_STORE.storeName,
      c: store.city || DEFAULT_STORE.city,
      wa: String(store.whatsapp || '').replace(/\D/g, ''),
      cur: String(store.currency || DEFAULT_STORE.currency),
      model: item.id,
      w: String(cfg.width),
      h: String(cfg.height),
      d: String(cfg.depth),
      bf: cfg.bodyFinish,
      ff: cfg.frontFinish,
      dr: String(cfg.drawers),
      do: String(cfg.doors),
      sh: String(cfg.shelves),
      base: String(cfg.base),
      hw: String(cfg.hardware),
      slats: cfg.slats ? '1' : '0',
      mirror: cfg.mirror ? '1' : '0',
    });
    return `${base}/?${params.toString()}`;
  }

  SR.CURRENCIES = CURRENCIES;
  SR.ROOM_CATEGORIES = ROOM_CATEGORIES;
  SR.FINISHES = FINISHES;
  SR.FINISH_MAP = FINISH_MAP;
  SR.HARDWARE_STYLES = HARDWARE_STYLES;
  SR.BASE_STYLES = BASE_STYLES;
  SR.DEFAULT_STORE = deepClone(DEFAULT_STORE);
  SR.DEFAULT_CATALOG = deepClone(DEFAULT_CATALOG);
  SR.deepClone = deepClone;
  SR.getFinish = getFinish;
  SR.getCurrencyMeta = getCurrencyMeta;
  SR.getLocaleLabels = getLocaleLabels;
  SR.getDisplayItemName = getDisplayItemName;
  SR.clampConfig = clampConfig;
  SR.formatMoney = formatMoney;
  SR.calculateEstimate = calculateEstimate;
  SR.buildPresuVozHandoffUrl = buildPresuVozHandoffUrl;
})(window);
