/**
 * PresuVoz — Catálogo Élite de 30 Familias Modulares AR/CL (5 por ambiente),
 * Acabados Faplac/Masisa con Precios Editables, Divisores Custom, Despiece y Motor Dual.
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
    { id: 'Living', name: 'Living & TV', subtitle: 'Racks, Varillados, Mesas y Aparadores', img: 'assets/cat_living.jpg' },
    { id: 'Cocina', name: 'Cocina', subtitle: 'Bajo Mesadas, Alacenas, Islas y Torres', img: 'assets/cat_cocina.jpg' },
    { id: 'Dormitorio', name: 'Dormitorio', subtitle: 'Placards, Cómodas, Respaldos y Mesitas', img: 'assets/cat_dormitorio.jpg' },
    { id: 'Vestidores', name: 'Vestidores', subtitle: 'Walk-In, Islas, Zapateros y Cajoneras', img: 'assets/cat_vestidores.jpg' },
    { id: 'Baño', name: 'Baño', subtitle: 'Vanitorys Simples/Dobles y Lavadero', img: 'assets/cat_bano.jpg' },
    { id: 'Home Office', name: 'Home Office', subtitle: 'Escritorios, Bibliotecas y Cubos', img: 'assets/cat_office.jpg' },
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
    storeTagline: 'PresuVoz · Catálogo 3D a Medida y Presupuestador',
    city: 'Rosario',
    whatsapp: '5493410000000',
    currency: 'ARS',
    boardPrice: 78000,
    finishPriceOverrides: {},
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

  function makeModel(cfg) {
    return Object.assign(
      {
        popular: false,
        featured: false,
        enabled: true,
        isCustom: false,
        hasSlats: false,
        hasMirror: false,
        hasCountertop: false,
        structuralWidthThreshold: 165,
        priceMultiplier: 1.06,
        leadDays: 14,
      },
      cfg,
      {
        bounds: Object.assign(
          { widthMin: 80, widthMax: 240, heightMin: 45, heightMax: 220, depthMin: 30, depthMax: 65, step: 5, maxDrawers: 4, maxDoors: 4, maxShelves: 5, maxDividers: 4 },
          cfg.bounds || {}
        ),
        defaults: Object.assign(
          {
            width: 160,
            height: 85,
            depth: 45,
            drawers: 2,
            doors: 2,
            shelves: 1,
            dividersCount: 1,
            dividerRatio: 0.5,
            shelfBias: 0.5,
            bodyFinish: 'roble_kendal',
            frontFinish: 'blanco_puro',
            hardware: 'unero',
            base: 'zocalo',
            slats: false,
            mirror: false,
          },
          cfg.defaults || {}
        ),
        features: Object.assign(
          { hasDrawers: true, hasDoors: true, hasShelves: true, hasDividers: true, hasBase: true, hasHardware: true, hasSlats: false, hasMirror: false },
          cfg.features || {}
        ),
      }
    );
  }

  /* ======================== 30 MODELOS PARAMÉTRICOS (5 POR AMBIENTE) ======================== */
  const DEFAULT_CATALOG = [
    // ---------- LIVING (5) ----------
    makeModel({
      id: 'rack_varillado',
      family: 'rack_varillado',
      category: 'Living',
      name: 'Rack TV Flotante con Varillado',
      tagline: 'Respaldo completo en listones verticales acústicos y consola suspendida con cajones.',
      badge: 'Tendencia',
      popular: true,
      featured: true,
      hasSlats: true,
      bounds: { widthMin: 140, widthMax: 280, heightMin: 110, heightMax: 220, depthMin: 30, depthMax: 45, step: 5, maxDrawers: 4, maxDoors: 2, maxShelves: 2, maxDividers: 3 },
      defaults: { width: 200, height: 140, depth: 35, drawers: 3, doors: 0, shelves: 1, dividersCount: 2, dividerRatio: 0.5, shelfBias: 0.5, bodyFinish: 'roble_kendal', frontFinish: 'gris_grafito', hardware: 'unero', base: 'flotante', slats: true, mirror: false },
      features: { hasDrawers: true, hasDoors: true, hasShelves: true, hasDividers: true, hasBase: true, hasHardware: true, hasSlats: true },
      structuralWidthThreshold: 190,
      priceMultiplier: 1.15,
      leadDays: 16,
    }),
    makeModel({
      id: 'rack_tv',
      family: 'rack_tv',
      category: 'Living',
      name: 'Rack TV Nórdico',
      tagline: 'Módulo bajo minimalista con cajones telescópicos y vano abierto para consolas.',
      badge: 'Más Pedido',
      popular: true,
      featured: true,
      bounds: { widthMin: 120, widthMax: 260, heightMin: 45, heightMax: 75, depthMin: 35, depthMax: 50, step: 5, maxDrawers: 4, maxDoors: 4, maxShelves: 2, maxDividers: 3 },
      defaults: { width: 180, height: 55, depth: 40, drawers: 2, doors: 2, shelves: 1, dividersCount: 2, dividerRatio: 0.45, shelfBias: 0.5, bodyFinish: 'blanco_puro', frontFinish: 'roble_kendal', hardware: 'unero', base: 'patas_madera', slats: false },
      features: { hasDrawers: true, hasDoors: true, hasShelves: true, hasDividers: true, hasBase: true, hasHardware: true, hasSlats: true },
      structuralWidthThreshold: 190,
      priceMultiplier: 1.02,
      leadDays: 14,
    }),
    makeModel({
      id: 'mesa_comedor',
      family: 'mesa_comedor',
      category: 'Living',
      name: 'Mesa Comedor Maciza 36mm',
      tagline: 'Tapa engrosada biselada de 36 mm y base estructural en madera o hierro.',
      badge: 'A Medida',
      bounds: { widthMin: 130, widthMax: 260, heightMin: 75, heightMax: 80, depthMin: 80, depthMax: 110, step: 5, maxDrawers: 0, maxDoors: 0, maxShelves: 0, maxDividers: 0 },
      defaults: { width: 180, height: 75, depth: 95, drawers: 0, doors: 0, shelves: 0, dividersCount: 0, dividerRatio: 0.5, shelfBias: 0.5, bodyFinish: 'roble_kendal', frontFinish: 'roble_kendal', hardware: 'unero', base: 'hierro' },
      features: { hasDrawers: false, hasDoors: false, hasShelves: false, hasDividers: false, hasBase: true, hasHardware: false },
      structuralWidthThreshold: 210,
      priceMultiplier: 1.12,
      leadDays: 14,
    }),
    makeModel({
      id: 'mesa_ratona',
      family: 'mesa_ratona',
      category: 'Living',
      name: 'Mesa Ratona Doble Nivel',
      tagline: 'Mesa de centro con estante inferior pasante y patas de hierro o madera torneada.',
      badge: 'Tendencia',
      featured: true,
      bounds: { widthMin: 80, widthMax: 150, heightMin: 35, heightMax: 50, depthMin: 50, depthMax: 85, step: 5, maxDrawers: 2, maxDoors: 0, maxShelves: 1, maxDividers: 1 },
      defaults: { width: 110, height: 42, depth: 65, drawers: 1, doors: 0, shelves: 1, dividersCount: 1, dividerRatio: 0.5, shelfBias: 0.4, bodyFinish: 'paraiso', frontFinish: 'gris_grafito', hardware: 'unero', base: 'hierro' },
      features: { hasDrawers: true, hasDoors: false, hasShelves: true, hasDividers: true, hasBase: true, hasHardware: true },
      structuralWidthThreshold: 140,
      priceMultiplier: 0.96,
      leadDays: 10,
    }),
    makeModel({
      id: 'vajillero_aparador',
      family: 'vajillero_aparador',
      category: 'Living',
      name: 'Aparador Vajillero de Diseño',
      tagline: 'Módulo medio para comedor o living con puertas de apertura suave y cajones centrales.',
      badge: 'A Medida',
      popular: true,
      bounds: { widthMin: 120, widthMax: 240, heightMin: 75, heightMax: 110, depthMin: 38, depthMax: 52, step: 5, maxDrawers: 4, maxDoors: 4, maxShelves: 3, maxDividers: 3 },
      defaults: { width: 160, height: 85, depth: 42, drawers: 3, doors: 2, shelves: 2, dividersCount: 2, dividerRatio: 0.45, shelfBias: 0.5, bodyFinish: 'nogal_terracota', frontFinish: 'arena_lino', hardware: 'bronce', base: 'patas_madera', slats: true },
      features: { hasDrawers: true, hasDoors: true, hasShelves: true, hasDividers: true, hasBase: true, hasHardware: true, hasSlats: true },
      structuralWidthThreshold: 150,
      priceMultiplier: 1.1,
      leadDays: 16,
    }),

    // ---------- COCINA (5) ----------
    makeModel({
      id: 'bajo_mesada',
      family: 'bajo_mesada',
      category: 'Cocina',
      name: 'Bajo Mesada Modular',
      tagline: 'Melamina 18mm con perfil gola aluminio, cajonera triple y mesada cuarzo.',
      badge: 'Más Pedido',
      popular: true,
      featured: true,
      hasCountertop: true,
      bounds: { widthMin: 120, widthMax: 300, heightMin: 75, heightMax: 95, depthMin: 55, depthMax: 65, step: 5, maxDrawers: 4, maxDoors: 5, maxShelves: 2, maxDividers: 4 },
      defaults: { width: 200, height: 85, depth: 60, drawers: 3, doors: 3, shelves: 1, dividersCount: 2, dividerRatio: 0.4, shelfBias: 0.5, bodyFinish: 'blanco_puro', frontFinish: 'arena_lino', hardware: 'gola', base: 'zocalo' },
      features: { hasDrawers: true, hasDoors: true, hasShelves: true, hasDividers: true, hasBase: true, hasHardware: true },
      structuralWidthThreshold: 160,
      priceMultiplier: 1.18,
      leadDays: 18,
    }),
    makeModel({
      id: 'alacena',
      family: 'alacena',
      category: 'Cocina',
      name: 'Alacena Aérea de Cocina',
      tagline: 'Módulo superior colgado de gran capacidad con puertas cierre suave y divisores.',
      badge: 'A Medida',
      featured: true,
      bounds: { widthMin: 100, widthMax: 280, heightMin: 50, heightMax: 95, depthMin: 30, depthMax: 40, step: 5, maxDrawers: 0, maxDoors: 5, maxShelves: 3, maxDividers: 4 },
      defaults: { width: 180, height: 70, depth: 35, drawers: 0, doors: 4, shelves: 2, dividersCount: 2, dividerRatio: 0.5, shelfBias: 0.5, bodyFinish: 'blanco_puro', frontFinish: 'roble_kendal', hardware: 'unero', base: 'flotante' },
      features: { hasDrawers: false, hasDoors: true, hasShelves: true, hasDividers: true, hasBase: false, hasHardware: true },
      structuralWidthThreshold: 150,
      priceMultiplier: 1.05,
      leadDays: 14,
    }),
    makeModel({
      id: 'isla_cocina',
      family: 'isla_cocina',
      category: 'Cocina',
      name: 'Isla Desayunador',
      tagline: 'Voladizo trasero para banquetas, cajones profundos, panel varillado y mesada amplia.',
      badge: 'Tendencia',
      popular: true,
      hasCountertop: true,
      hasSlats: true,
      bounds: { widthMin: 120, widthMax: 240, heightMin: 85, heightMax: 95, depthMin: 70, depthMax: 100, step: 5, maxDrawers: 4, maxDoors: 4, maxShelves: 3, maxDividers: 3 },
      defaults: { width: 160, height: 90, depth: 80, drawers: 3, doors: 2, shelves: 2, dividersCount: 1, dividerRatio: 0.5, shelfBias: 0.5, bodyFinish: 'gris_grafito', frontFinish: 'roble_kendal', hardware: 'bronce', base: 'zocalo', slats: true },
      features: { hasDrawers: true, hasDoors: true, hasShelves: true, hasDividers: true, hasBase: true, hasHardware: true, hasSlats: true },
      structuralWidthThreshold: 155,
      priceMultiplier: 1.22,
      leadDays: 18,
    }),
    makeModel({
      id: 'torre_horno',
      family: 'torre_horno',
      category: 'Cocina',
      name: 'Torre Horno y Microondas',
      tagline: 'Columna piso-techo con nichos ventilados para horno empotrado, microondas y guardado.',
      badge: 'Tendencia',
      popular: true,
      bounds: { widthMin: 60, widthMax: 110, heightMin: 195, heightMax: 250, depthMin: 55, depthMax: 65, step: 5, maxDrawers: 2, maxDoors: 2, maxShelves: 3, maxDividers: 1 },
      defaults: { width: 70, height: 220, depth: 60, drawers: 2, doors: 2, shelves: 2, dividersCount: 0, dividerRatio: 0.5, shelfBias: 0.5, bodyFinish: 'blanco_puro', frontFinish: 'gris_grafito', hardware: 'gola', base: 'zocalo' },
      features: { hasDrawers: true, hasDoors: true, hasShelves: true, hasDividers: false, hasBase: true, hasHardware: true },
      structuralWidthThreshold: 120,
      priceMultiplier: 1.16,
      leadDays: 18,
    }),
    makeModel({
      id: 'despensero_cocina',
      family: 'despensero_cocina',
      category: 'Cocina',
      name: 'Despensero Alto Multiuso',
      tagline: 'Armario vertical de cocina o lavadero con estantes regulables y escobillero.',
      badge: 'A Medida',
      bounds: { widthMin: 50, widthMax: 120, heightMin: 180, heightMax: 240, depthMin: 35, depthMax: 60, step: 5, maxDrawers: 2, maxDoors: 2, maxShelves: 6, maxDividers: 2 },
      defaults: { width: 80, height: 210, depth: 45, drawers: 0, doors: 2, shelves: 5, dividersCount: 1, dividerRatio: 0.45, shelfBias: 0.5, bodyFinish: 'blanco_puro', frontFinish: 'arena_lino', hardware: 'negro', base: 'zocalo' },
      features: { hasDrawers: true, hasDoors: true, hasShelves: true, hasDividers: true, hasBase: true, hasHardware: true },
      structuralWidthThreshold: 100,
      priceMultiplier: 1.06,
      leadDays: 14,
    }),

    // ---------- DORMITORIO (5) ----------
    makeModel({
      id: 'placard_corredizo',
      family: 'placard_corredizo',
      category: 'Dormitorio',
      name: 'Placard Puertas Corredizas',
      tagline: 'Rieles aluminio anodizado piso-techo, baulera, divisores regulables y espejo opcional.',
      badge: 'Más Pedido',
      popular: true,
      featured: true,
      hasMirror: true,
      bounds: { widthMin: 140, widthMax: 300, heightMin: 190, heightMax: 260, depthMin: 55, depthMax: 65, step: 5, maxDrawers: 6, maxDoors: 4, maxShelves: 6, maxDividers: 3 },
      defaults: { width: 200, height: 220, depth: 60, drawers: 3, doors: 3, shelves: 4, dividersCount: 2, dividerRatio: 0.5, shelfBias: 0.5, bodyFinish: 'roble_kendal', frontFinish: 'blanco_puro', hardware: 'negro', base: 'zocalo', mirror: true },
      features: { hasDrawers: true, hasDoors: true, hasShelves: true, hasDividers: true, hasBase: true, hasHardware: true, hasMirror: true },
      structuralWidthThreshold: 180,
      priceMultiplier: 1.2,
      leadDays: 21,
    }),
    makeModel({
      id: 'comoda',
      family: 'comoda',
      category: 'Dormitorio',
      name: 'Cómoda Minimalista',
      tagline: 'Frentes continuos con correderas telescópicas reforzadas y vetas alineadas.',
      badge: 'A Medida',
      bounds: { widthMin: 80, widthMax: 180, heightMin: 75, heightMax: 120, depthMin: 40, depthMax: 55, step: 5, maxDrawers: 6, maxDoors: 0, maxShelves: 0, maxDividers: 2 },
      defaults: { width: 110, height: 90, depth: 45, drawers: 4, doors: 0, shelves: 0, dividersCount: 1, dividerRatio: 0.5, shelfBias: 0.5, bodyFinish: 'olmo_finlandes', frontFinish: 'blanco_puro', hardware: 'unero', base: 'patas_madera' },
      features: { hasDrawers: true, hasDoors: false, hasShelves: false, hasDividers: true, hasBase: true, hasHardware: true },
      structuralWidthThreshold: 130,
      priceMultiplier: 1.04,
      leadDays: 14,
    }),
    makeModel({
      id: 'mesa_luz',
      family: 'mesa_luz',
      category: 'Dormitorio',
      name: 'Mesa de Luz Flotante / Nórdica',
      tagline: 'Mesa de noche compacta con cajones suaves y nicho superior para celular y libros.',
      badge: 'Más Pedido',
      popular: true,
      bounds: { widthMin: 40, widthMax: 75, heightMin: 35, heightMax: 65, depthMin: 32, depthMax: 45, step: 5, maxDrawers: 3, maxDoors: 1, maxShelves: 1, maxDividers: 0 },
      defaults: { width: 50, height: 52, depth: 38, drawers: 2, doors: 0, shelves: 1, dividersCount: 0, dividerRatio: 0.5, shelfBias: 0.5, bodyFinish: 'roble_kendal', frontFinish: 'arena_lino', hardware: 'unero', base: 'patas_madera' },
      features: { hasDrawers: true, hasDoors: true, hasShelves: true, hasDividers: false, hasBase: true, hasHardware: true },
      structuralWidthThreshold: 90,
      priceMultiplier: 0.92,
      leadDays: 10,
    }),
    makeModel({
      id: 'respaldo_cama',
      family: 'respaldo_cama',
      category: 'Dormitorio',
      name: 'Respaldo Varillado con Mesitas',
      tagline: 'Cabecero arquitectónico en listones con dos mesas de luz suspendidas integradas.',
      badge: 'Tendencia',
      featured: true,
      hasSlats: true,
      bounds: { widthMin: 180, widthMax: 300, heightMin: 105, heightMax: 155, depthMin: 30, depthMax: 42, step: 5, maxDrawers: 2, maxDoors: 0, maxShelves: 1, maxDividers: 2 },
      defaults: { width: 250, height: 120, depth: 35, drawers: 2, doors: 0, shelves: 0, dividersCount: 2, dividerRatio: 0.5, shelfBias: 0.5, bodyFinish: 'paraiso', frontFinish: 'blanco_puro', hardware: 'unero', base: 'flotante', slats: true },
      features: { hasDrawers: true, hasDoors: false, hasShelves: true, hasDividers: false, hasBase: false, hasHardware: true, hasSlats: true },
      structuralWidthThreshold: 220,
      priceMultiplier: 1.15,
      leadDays: 16,
    }),
    makeModel({
      id: 'placard_batiente',
      family: 'placard_batiente',
      category: 'Dormitorio',
      name: 'Placard Puertas Batientes',
      tagline: 'Armario clásico piso-techo con puertas de abrir cierre suave, baulera y cajones internos.',
      badge: 'A Medida',
      bounds: { widthMin: 100, widthMax: 260, heightMin: 195, heightMax: 260, depthMin: 50, depthMax: 62, step: 5, maxDrawers: 4, maxDoors: 5, maxShelves: 6, maxDividers: 3 },
      defaults: { width: 160, height: 225, depth: 55, drawers: 3, doors: 4, shelves: 4, dividersCount: 2, dividerRatio: 0.5, shelfBias: 0.5, bodyFinish: 'blanco_puro', frontFinish: 'roble_kendal', hardware: 'negro', base: 'zocalo' },
      features: { hasDrawers: true, hasDoors: true, hasShelves: true, hasDividers: true, hasBase: true, hasHardware: true },
      structuralWidthThreshold: 140,
      priceMultiplier: 1.16,
      leadDays: 18,
    }),

    // ---------- VESTIDORES (5) ----------
    makeModel({
      id: 'vestidor',
      family: 'vestidor',
      category: 'Vestidores',
      name: 'Vestidor Abierto Walk-In',
      tagline: 'Diseño sin puertas con doble barral cromado, zapatero y cajonera central.',
      badge: 'Tendencia',
      popular: true,
      featured: true,
      bounds: { widthMin: 140, widthMax: 300, heightMin: 195, heightMax: 260, depthMin: 45, depthMax: 60, step: 5, maxDrawers: 6, maxDoors: 0, maxShelves: 8, maxDividers: 3 },
      defaults: { width: 220, height: 220, depth: 55, drawers: 4, doors: 0, shelves: 6, dividersCount: 2, dividerRatio: 0.5, shelfBias: 0.5, bodyFinish: 'nogal_terracota', frontFinish: 'arena_lino', hardware: 'bronce', base: 'zocalo' },
      features: { hasDrawers: true, hasDoors: false, hasShelves: true, hasDividers: true, hasBase: true, hasHardware: true },
      structuralWidthThreshold: 150,
      priceMultiplier: 1.12,
      leadDays: 18,
    }),
    makeModel({
      id: 'vestidor_doble',
      family: 'vestidor_doble',
      category: 'Vestidores',
      name: 'Vestidor Doble Barral XL',
      tagline: 'Módulo amplio de 3 cuerpos con triple colgado, baulera alta y estantes centrales.',
      badge: 'Más Pedido',
      popular: true,
      bounds: { widthMin: 180, widthMax: 320, heightMin: 205, heightMax: 265, depthMin: 50, depthMax: 60, step: 5, maxDrawers: 6, maxDoors: 0, maxShelves: 8, maxDividers: 3 },
      defaults: { width: 250, height: 235, depth: 55, drawers: 4, doors: 0, shelves: 5, dividersCount: 2, dividerRatio: 0.5, shelfBias: 0.5, bodyFinish: 'roble_kendal', frontFinish: 'arena_lino', hardware: 'unero', base: 'zocalo' },
      features: { hasDrawers: true, hasDoors: false, hasShelves: true, hasDividers: true, hasBase: true, hasHardware: true },
      structuralWidthThreshold: 165,
      priceMultiplier: 1.16,
      leadDays: 20,
    }),
    makeModel({
      id: 'zapatero_torre',
      family: 'zapatero_torre',
      category: 'Vestidores',
      name: 'Torre Zapatero y Carteras',
      tagline: 'Columna vertical con estantes inclinados exhibidores e iluminación interior opcional.',
      badge: 'Tendencia',
      featured: true,
      bounds: { widthMin: 55, widthMax: 130, heightMin: 180, heightMax: 250, depthMin: 32, depthMax: 48, step: 5, maxDrawers: 3, maxDoors: 0, maxShelves: 8, maxDividers: 1 },
      defaults: { width: 85, height: 215, depth: 38, drawers: 2, doors: 0, shelves: 6, dividersCount: 1, dividerRatio: 0.5, shelfBias: 0.5, bodyFinish: 'arena_lino', frontFinish: 'nogal_terracota', hardware: 'bronce', base: 'zocalo' },
      features: { hasDrawers: true, hasDoors: false, hasShelves: true, hasDividers: true, hasBase: true, hasHardware: true },
      structuralWidthThreshold: 95,
      priceMultiplier: 1.05,
      leadDays: 14,
    }),
    makeModel({
      id: 'isla_vestidor',
      family: 'isla_vestidor',
      category: 'Vestidores',
      name: 'Isla Central de Vestidor',
      tagline: 'Cajonera doble faz con bandeja superior vidriada para relojes, joyas y accesorios.',
      badge: 'Tendencia',
      bounds: { widthMin: 90, widthMax: 190, heightMin: 80, heightMax: 95, depthMin: 55, depthMax: 85, step: 5, maxDrawers: 6, maxDoors: 0, maxShelves: 2, maxDividers: 2 },
      defaults: { width: 130, height: 85, depth: 65, drawers: 4, doors: 0, shelves: 1, dividersCount: 1, dividerRatio: 0.5, shelfBias: 0.5, bodyFinish: 'gris_grafito', frontFinish: 'roble_kendal', hardware: 'bronce', base: 'zocalo' },
      features: { hasDrawers: true, hasDoors: false, hasShelves: true, hasDividers: true, hasBase: true, hasHardware: true },
      structuralWidthThreshold: 120,
      priceMultiplier: 1.18,
      leadDays: 16,
    }),
    makeModel({
      id: 'modulo_cajonera_vestidor',
      family: 'modulo_cajonera_vestidor',
      category: 'Vestidores',
      name: 'Módulo Cajonera Vestidor',
      tagline: 'Torre combinada de 5 cajones sin tirador arriba y nichos abiertos para doblado.',
      badge: 'A Medida',
      bounds: { widthMin: 60, widthMax: 140, heightMin: 160, heightMax: 240, depthMin: 42, depthMax: 55, step: 5, maxDrawers: 6, maxDoors: 0, maxShelves: 5, maxDividers: 1 },
      defaults: { width: 90, height: 210, depth: 48, drawers: 5, doors: 0, shelves: 3, dividersCount: 0, dividerRatio: 0.5, shelfBias: 0.5, bodyFinish: 'olmo_finlandes', frontFinish: 'blanco_puro', hardware: 'unero', base: 'zocalo' },
      features: { hasDrawers: true, hasDoors: false, hasShelves: true, hasDividers: true, hasBase: true, hasHardware: true },
      structuralWidthThreshold: 100,
      priceMultiplier: 1.06,
      leadDays: 14,
    }),

    // ---------- BAÑO (5) ----------
    makeModel({
      id: 'vanitory',
      family: 'vanitory',
      category: 'Baño',
      name: 'Vanitory Flotante de Baño',
      tagline: 'Placa resistente a humedad, mesada blanca y bacha de apoyo cerámica incluida en 3D.',
      badge: 'Tendencia',
      popular: true,
      featured: true,
      hasCountertop: true,
      hasSlats: true,
      bounds: { widthMin: 60, widthMax: 160, heightMin: 45, heightMax: 75, depthMin: 40, depthMax: 55, step: 5, maxDrawers: 4, maxDoors: 2, maxShelves: 1, maxDividers: 1 },
      defaults: { width: 90, height: 55, depth: 45, drawers: 2, doors: 0, shelves: 0, dividersCount: 1, dividerRatio: 0.5, shelfBias: 0.5, bodyFinish: 'roble_kendal', frontFinish: 'roble_kendal', hardware: 'negro', base: 'flotante', slats: true },
      features: { hasDrawers: true, hasDoors: true, hasShelves: false, hasDividers: true, hasBase: true, hasHardware: true, hasSlats: true },
      structuralWidthThreshold: 120,
      priceMultiplier: 1.14,
      leadDays: 12,
    }),
    makeModel({
      id: 'vanitory_doble',
      family: 'vanitory_doble',
      category: 'Baño',
      name: 'Vanitory Doble Bacha XL',
      tagline: 'Módulo principal para baño en suite con doble bacha cerámica, griferías y 4 cajones.',
      badge: 'Tendencia',
      popular: true,
      hasCountertop: true,
      bounds: { widthMin: 120, widthMax: 220, heightMin: 48, heightMax: 80, depthMin: 44, depthMax: 55, step: 5, maxDrawers: 4, maxDoors: 4, maxShelves: 1, maxDividers: 2 },
      defaults: { width: 150, height: 58, depth: 48, drawers: 4, doors: 0, shelves: 0, dividersCount: 1, dividerRatio: 0.5, shelfBias: 0.5, bodyFinish: 'paraiso', frontFinish: 'blanco_puro', hardware: 'unero', base: 'flotante' },
      features: { hasDrawers: true, hasDoors: true, hasShelves: false, hasDividers: true, hasBase: true, hasHardware: true },
      structuralWidthThreshold: 140,
      priceMultiplier: 1.24,
      leadDays: 16,
    }),
    makeModel({
      id: 'tolva_bano',
      family: 'tolva_bano',
      category: 'Baño',
      name: 'Columna / Tolva de Baño',
      tagline: 'Organizador vertical angosto para toallas con puerta superior y cesto inferior.',
      badge: 'A Medida',
      bounds: { widthMin: 35, widthMax: 75, heightMin: 130, heightMax: 195, depthMin: 30, depthMax: 42, step: 5, maxDrawers: 2, maxDoors: 2, maxShelves: 4, maxDividers: 0 },
      defaults: { width: 45, height: 165, depth: 35, drawers: 1, doors: 1, shelves: 3, dividersCount: 0, dividerRatio: 0.5, shelfBias: 0.5, bodyFinish: 'roble_kendal', frontFinish: 'blanco_puro', hardware: 'negro', base: 'flotante' },
      features: { hasDrawers: true, hasDoors: true, hasShelves: true, hasDividers: false, hasBase: true, hasHardware: true },
      structuralWidthThreshold: 80,
      priceMultiplier: 0.98,
      leadDays: 12,
    }),
    makeModel({
      id: 'botiquin_espejo',
      family: 'botiquin_espejo',
      category: 'Baño',
      name: 'Botiquín Aéreo con Espejo',
      tagline: 'Gabinete colgante sobre bacha con frente espejado y repisa inferior abierta.',
      badge: 'Más Pedido',
      hasMirror: true,
      bounds: { widthMin: 60, widthMax: 150, heightMin: 60, heightMax: 95, depthMin: 15, depthMax: 25, step: 5, maxDrawers: 0, maxDoors: 3, maxShelves: 3, maxDividers: 2 },
      defaults: { width: 90, height: 75, depth: 18, drawers: 0, doors: 2, shelves: 2, dividersCount: 1, dividerRatio: 0.5, shelfBias: 0.5, bodyFinish: 'roble_kendal', frontFinish: 'blanco_puro', hardware: 'unero', base: 'flotante', mirror: true },
      features: { hasDrawers: false, hasDoors: true, hasShelves: true, hasDividers: true, hasBase: false, hasHardware: true, hasMirror: true },
      structuralWidthThreshold: 110,
      priceMultiplier: 1.04,
      leadDays: 12,
    }),
    makeModel({
      id: 'mueble_lavadero',
      family: 'mueble_lavadero',
      category: 'Baño',
      name: 'Mueble Organizador Lavadero',
      tagline: 'Módulo de guardado para lavarropas, productos de limpieza y estantes altos.',
      badge: 'A Medida',
      bounds: { widthMin: 70, widthMax: 180, heightMin: 80, heightMax: 220, depthMin: 50, depthMax: 65, step: 5, maxDrawers: 2, maxDoors: 3, maxShelves: 3, maxDividers: 2 },
      defaults: { width: 120, height: 90, depth: 60, drawers: 1, doors: 2, shelves: 2, dividersCount: 1, dividerRatio: 0.5, shelfBias: 0.5, bodyFinish: 'blanco_puro', frontFinish: 'arena_lino', hardware: 'gola', base: 'zocalo' },
      features: { hasDrawers: true, hasDoors: true, hasShelves: true, hasDividers: true, hasBase: true, hasHardware: true },
      structuralWidthThreshold: 140,
      priceMultiplier: 1.06,
      leadDays: 14,
    }),

    // ---------- HOME OFFICE (5) ----------
    makeModel({
      id: 'escritorio',
      family: 'escritorio',
      category: 'Home Office',
      name: 'Escritorio Estudio Pro',
      tagline: 'Tapa doble de 36 mm con cajonera integrada para trabajo diario.',
      badge: 'Más Pedido',
      popular: true,
      featured: true,
      bounds: { widthMin: 110, widthMax: 220, heightMin: 70, heightMax: 80, depthMin: 55, depthMax: 80, step: 5, maxDrawers: 4, maxDoors: 0, maxShelves: 0, maxDividers: 0 },
      defaults: { width: 150, height: 75, depth: 65, drawers: 3, doors: 0, shelves: 0, dividersCount: 0, dividerRatio: 0.5, shelfBias: 0.5, bodyFinish: 'paraiso', frontFinish: 'gris_grafito', hardware: 'unero', base: 'hierro' },
      features: { hasDrawers: true, hasDoors: false, hasShelves: false, hasDividers: false, hasBase: true, hasHardware: true },
      structuralWidthThreshold: 170,
      priceMultiplier: 1.05,
      leadDays: 12,
    }),
    makeModel({
      id: 'biblioteca',
      family: 'biblioteca',
      category: 'Home Office',
      name: 'Biblioteca Arquitectónica',
      tagline: 'Estantería alta con guardado inferior cerrado y divisores móviles en 3D.',
      badge: 'A Medida',
      featured: true,
      bounds: { widthMin: 80, widthMax: 220, heightMin: 150, heightMax: 240, depthMin: 30, depthMax: 45, step: 5, maxDrawers: 0, maxDoors: 4, maxShelves: 7, maxDividers: 3 },
      defaults: { width: 140, height: 195, depth: 35, drawers: 0, doors: 2, shelves: 5, dividersCount: 2, dividerRatio: 0.5, shelfBias: 0.5, bodyFinish: 'nogal_terracota', frontFinish: 'nogal_terracota', hardware: 'bronce', base: 'hierro' },
      features: { hasDrawers: false, hasDoors: true, hasShelves: true, hasDividers: true, hasBase: true, hasHardware: true },
      structuralWidthThreshold: 145,
      priceMultiplier: 1.06,
      leadDays: 15,
    }),
    makeModel({
      id: 'escritorio_l',
      family: 'escritorio_l',
      category: 'Home Office',
      name: 'Escritorio Ejecutivo en L',
      tagline: 'Puesto gerencial con ala lateral de guardado, puertas y cajonera archivadora.',
      badge: 'Tendencia',
      popular: true,
      bounds: { widthMin: 140, widthMax: 240, heightMin: 72, heightMax: 80, depthMin: 60, depthMax: 85, step: 5, maxDrawers: 4, maxDoors: 2, maxShelves: 2, maxDividers: 1 },
      defaults: { width: 180, height: 75, depth: 70, drawers: 3, doors: 1, shelves: 1, dividersCount: 1, dividerRatio: 0.5, shelfBias: 0.5, bodyFinish: 'nogal_terracota', frontFinish: 'negro_mate', hardware: 'negro', base: 'hierro' },
      features: { hasDrawers: true, hasDoors: true, hasShelves: true, hasDividers: true, hasBase: true, hasHardware: true },
      structuralWidthThreshold: 180,
      priceMultiplier: 1.2,
      leadDays: 16,
    }),
    makeModel({
      id: 'archivador_oficina',
      family: 'archivador_oficina',
      category: 'Home Office',
      name: 'Cajonera Archivador de Estudio',
      tagline: 'Módulo bajo escritorio o impresora con 4 cajones telescópicos reforzados.',
      badge: 'Más Pedido',
      bounds: { widthMin: 45, widthMax: 100, heightMin: 60, heightMax: 95, depthMin: 42, depthMax: 58, step: 5, maxDrawers: 5, maxDoors: 0, maxShelves: 1, maxDividers: 1 },
      defaults: { width: 55, height: 72, depth: 48, drawers: 4, doors: 0, shelves: 0, dividersCount: 0, dividerRatio: 0.5, shelfBias: 0.5, bodyFinish: 'gris_grafito', frontFinish: 'roble_kendal', hardware: 'gola', base: 'zocalo' },
      features: { hasDrawers: true, hasDoors: false, hasShelves: true, hasDividers: true, hasBase: true, hasHardware: true },
      structuralWidthThreshold: 90,
      priceMultiplier: 0.96,
      leadDays: 10,
    }),
    makeModel({
      id: 'estanteria_cubos',
      family: 'estanteria_cubos',
      category: 'Home Office',
      name: 'Estantería Modular de Cubos',
      tagline: 'Retícula geométrica asimétrica ideal para libros, vinilos o divisor de ambientes.',
      badge: 'Tendencia',
      bounds: { widthMin: 90, widthMax: 220, heightMin: 110, heightMax: 220, depthMin: 30, depthMax: 42, step: 5, maxDrawers: 2, maxDoors: 2, maxShelves: 6, maxDividers: 4 },
      defaults: { width: 150, height: 150, depth: 34, drawers: 0, doors: 2, shelves: 4, dividersCount: 3, dividerRatio: 0.5, shelfBias: 0.5, bodyFinish: 'olmo_finlandes', frontFinish: 'blanco_puro', hardware: 'unero', base: 'patas_madera' },
      features: { hasDrawers: true, hasDoors: true, hasShelves: true, hasDividers: true, hasBase: true, hasHardware: true },
      structuralWidthThreshold: 140,
      priceMultiplier: 1.04,
      leadDays: 14,
    }),
  ];

  function deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function getFinish(finishId) {
    return FINISH_MAP[finishId] || FINISHES[0];
  }

  function getFinishPriceFactor(finishId, storeSettings) {
    const fin = getFinish(finishId);
    const overrides = storeSettings && storeSettings.finishPriceOverrides;
    if (overrides && Number.isFinite(Number(overrides[fin.id])) && Number(overrides[fin.id]) > 0) {
      return Number(overrides[fin.id]);
    }
    return fin.priceFactor;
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

  function clampRatio(val, fallback) {
    const n = Number(val);
    if (!Number.isFinite(n)) return fallback;
    const clamped = Math.max(0.25, Math.min(0.75, n));
    return Math.round(clamped * 20) / 20;
  }

  function clampConfig(item, rawCfg) {
    const b = item.bounds || {};
    const d = item.defaults || {};
    const f = item.features || {};
    const step = b.step || 5;

    const width = clampStep(rawCfg && rawCfg.width !== undefined ? rawCfg.width : d.width, b.widthMin || 40, b.widthMax || 320, step);
    const height = clampStep(rawCfg && rawCfg.height !== undefined ? rawCfg.height : d.height, b.heightMin || 35, b.heightMax || 265, step);
    const depth = clampStep(rawCfg && rawCfg.depth !== undefined ? rawCfg.depth : d.depth, b.depthMin || 15, b.depthMax || 110, step);

    const drawers = f.hasDrawers
      ? clampStep(rawCfg && rawCfg.drawers !== undefined ? rawCfg.drawers : d.drawers, 0, b.maxDrawers || 6, 1)
      : 0;
    const doors = f.hasDoors
      ? clampStep(rawCfg && rawCfg.doors !== undefined ? rawCfg.doors : d.doors, 0, b.maxDoors || 5, 1)
      : 0;
    const shelves = f.hasShelves
      ? clampStep(rawCfg && rawCfg.shelves !== undefined ? rawCfg.shelves : d.shelves, 0, b.maxShelves || 8, 1)
      : 0;
    const dividersCount = f.hasDividers !== false
      ? clampStep(
          rawCfg && rawCfg.dividersCount !== undefined ? rawCfg.dividersCount : (d.dividersCount !== undefined ? d.dividersCount : 1),
          0,
          b.maxDividers !== undefined ? b.maxDividers : 4,
          1
        )
      : 0;

    const dividerRatio = clampRatio(rawCfg && rawCfg.dividerRatio !== undefined ? rawCfg.dividerRatio : d.dividerRatio, 0.5);
    const shelfBias = clampRatio(rawCfg && rawCfg.shelfBias !== undefined ? rawCfg.shelfBias : d.shelfBias, 0.5);

    const bodyFinish = FINISH_MAP[rawCfg && rawCfg.bodyFinish] ? rawCfg.bodyFinish : d.bodyFinish;
    const frontFinish = FINISH_MAP[rawCfg && rawCfg.frontFinish] ? rawCfg.frontFinish : d.frontFinish;
    const hardware = HARDWARE_STYLES[rawCfg && rawCfg.hardware] ? rawCfg.hardware : d.hardware;
    const base = BASE_STYLES[rawCfg && rawCfg.base] ? rawCfg.base : d.base;
    const slats = Boolean(f.hasSlats && (rawCfg && rawCfg.slats !== undefined ? rawCfg.slats : d.slats));
    const mirror = Boolean(f.hasMirror && (rawCfg && rawCfg.mirror !== undefined ? rawCfg.mirror : d.mirror));

    return {
      width,
      height,
      depth,
      drawers,
      doors,
      shelves,
      dividersCount,
      dividerRatio,
      shelfBias,
      bodyFinish,
      frontFinish,
      hardware,
      base,
      slats,
      mirror,
    };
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
        placard_batiente: 'Clóset Puertas Abatibles',
        bajo_mesada: 'Mueble Base de Cocina',
        alacena: 'Mueble Aéreo de Cocina',
        vanitory: 'Vanitorio Flotante de Baño',
        vanitory_doble: 'Vanitorio Doble Cubierta XL',
        mesa_ratona: 'Mesa de Centro Doble Nivel',
        mesa_luz: 'Velador Flotante / Nórdico',
        tolva_bano: 'Columna Organizadora de Baño',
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

    const threshold = item.structuralWidthThreshold || 165;
    const structuralDividers = cfg.width > threshold ? Math.max(1, Math.floor((cfg.width - 10) / threshold)) : 0;
    const extraDividers = Math.max(cfg.dividersCount || 0, structuralDividers);

    let areaSqm = 0;
    if (item.family === 'mesa_comedor' || item.family === 'mesa_ratona') {
      areaSqm = wM * dM * (item.family === 'mesa_ratona' ? 2.1 : 2.05) + (wM + dM) * 0.14;
    } else if (item.family === 'escritorio' || item.family === 'escritorio_l') {
      const topArea = wM * dM * (item.family === 'escritorio_l' ? 2.35 : 1.9);
      const boxArea = cfg.drawers > 0 ? 0.55 * 0.6 * 4 + cfg.drawers * 0.25 : 0;
      areaSqm = topArea + boxArea;
    } else if (item.family === 'rack_varillado' || item.family === 'respaldo_cama') {
      const consoleH = Math.min(0.45, hM * 0.34);
      const topBottom = wM * dM * 2;
      const sides = consoleH * dM * (2 + extraDividers);
      const panelBack = cfg.slats ? wM * (hM - consoleH) * 1.45 : wM * consoleH * 0.7;
      const drawersArea = cfg.drawers * (0.45 * dM * 2.5 + 0.35 * 0.2);
      const doorsArea = cfg.doors > 0 ? wM * consoleH * 0.55 : 0;
      areaSqm = topBottom + sides + panelBack + drawersArea + doorsArea;
    } else {
      const topBottom = wM * dM * 2;
      const sides = hM * dM * (2 + extraDividers * 0.85);
      const backPanel = wM * hM * 0.65;
      const shelvesArea = cfg.shelves * (wM * dM * 0.88);
      const doorsArea = cfg.doors > 0 ? wM * hM * 0.62 : 0;
      const drawersArea = cfg.drawers * (0.45 * dM * 2.6 + 0.35 * 0.22);
      const counterBonus =
        item.family === 'bajo_mesada' || item.family === 'isla_cocina' || item.family === 'vanitory' || item.family === 'vanitory_doble'
          ? wM * dM * 1.3
          : 0;
      areaSqm = topBottom + sides + backPanel + shelvesArea + doorsArea + drawersArea + counterBonus;
    }

    if (cfg.slats && item.family !== 'rack_varillado' && item.family !== 'respaldo_cama') {
      areaSqm += wM * hM * 0.35;
    }

    const usableBoardSqm = loc.usableBoardSqm;
    const exactBoards = Math.max(0.55, areaSqm / usableBoardSqm);
    const boardsCount = Math.max(1, Math.ceil(exactBoards * 2) / 2);

    const bodyFactor = getFinishPriceFactor(cfg.bodyFinish, store);
    const frontFactor = getFinishPriceFactor(cfg.frontFinish, store);
    const avgFinishFactor = bodyFactor * 0.55 + frontFactor * 0.45;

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
    const vanitySinkFactor = item.family === 'vanitory' ? 0.72 : item.family === 'vanitory_doble' ? 1.25 : 0;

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
    if (cfg.dividersCount > 0) hwParts.push(`${cfg.dividersCount} separador(es)`);
    if (cfg.mirror) hwParts.push('Puerta con espejo');
    if (cfg.slats) hwParts.push('Panel varillado acústico');
    if (item.family === 'vanitory') hwParts.push(loc.isCL ? 'Cubierta + lavamanos' : 'Mesada + bacha cerámica');
    if (item.family === 'vanitory_doble') hwParts.push('Mesada doble + 2 bachas cerámicas');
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

  /* ==================== TABLA DE DESPIECE REAL (PARA CROQUIS Y PLANOS) ==================== */
  function generateCutlist(item, rawCfg, storeSettings) {
    const cfg = clampConfig(item, rawCfg);
    const bodyFin = getFinish(cfg.bodyFinish).name;
    const frontFin = getFinish(cfg.frontFinish).name;
    const loc = getLocaleLabels(storeSettings && storeSettings.currency);
    const W = cfg.width;
    const H = cfg.height;
    const D = cfg.depth;
    const baseDeduction = cfg.base === 'zocalo' ? 9 : cfg.base === 'flotante' ? 0 : 14;
    const boxH = Math.max(25, H - baseDeduction);
    const innerW = Math.max(20, W - 4);
    const innerD = Math.max(15, D - 2);
    const pieces = [];

    if (item.family === 'mesa_comedor' || item.family === 'mesa_ratona') {
      pieces.push({ part: 'Tapa engrosada (36 mm)', qty: 1, widthCm: W, heightCm: D, material: frontFin, edgeBanding: '4 lados ABS 2mm' });
      pieces.push({ part: 'Regrueso perimetral', qty: 2, widthCm: W, heightCm: 8, material: frontFin, edgeBanding: '1 largo' });
      if (item.family === 'mesa_ratona' && cfg.shelves > 0) {
        pieces.push({ part: 'Estante inferior', qty: 1, widthCm: Math.max(40, W - 12), heightCm: Math.max(30, D - 10), material: bodyFin, edgeBanding: '4 lados' });
      }
      return pieces;
    }

    pieces.push({ part: 'Laterales cuerpo', qty: 2, widthCm: boxH, heightCm: D, material: `${bodyFin} (${loc.boardLabel})`, edgeBanding: '1 largo frontal' });
    pieces.push({ part: 'Tapa superior y Piso', qty: 2, widthCm: innerW, heightCm: D, material: `${bodyFin} (${loc.boardLabel})`, edgeBanding: '1 largo frontal' });

    const divs = Math.max(cfg.dividersCount || 0, item.structuralWidthThreshold && W > item.structuralWidthThreshold ? 1 : 0);
    if (divs > 0) {
      pieces.push({ part: `Divisores verticales (eje ${Math.round(cfg.dividerRatio * 100)}%)`, qty: divs, widthCm: Math.max(20, boxH - 4), heightCm: innerD, material: bodyFin, edgeBanding: '1 largo frontal' });
    }

    if (cfg.shelves > 0) {
      const spanW = divs > 0 ? Math.round((innerW * (1 - cfg.dividerRatio)) / Math.max(1, divs)) : innerW;
      pieces.push({ part: `Estantes internos (altura ${Math.round(cfg.shelfBias * 100)}%)`, qty: cfg.shelves, widthCm: Math.max(20, spanW - 1), heightCm: innerD - 1, material: bodyFin, edgeBanding: '1 largo frontal' });
    }

    if (cfg.doors > 0) {
      const doorW = Math.max(24, Math.round((W - 1) / cfg.doors));
      pieces.push({ part: cfg.mirror ? 'Frentes puerta / espejo' : 'Frentes de puerta', qty: cfg.doors, widthCm: boxH - 1, heightCm: doorW, material: frontFin, edgeBanding: '4 lados ABS' });
    }

    if (cfg.drawers > 0) {
      const bayW = divs > 0 ? Math.max(30, Math.round(innerW * cfg.dividerRatio) - 1) : innerW;
      const frontH = Math.max(14, Math.min(24, Math.round((boxH - 6) / Math.max(2, cfg.drawers))));
      pieces.push({ part: 'Frentes de cajón', qty: cfg.drawers, widthCm: bayW, heightCm: frontH, material: frontFin, edgeBanding: '4 lados ABS' });
      pieces.push({ part: 'Laterales caja cajón', qty: cfg.drawers * 2, widthCm: Math.max(25, innerD - 5), heightCm: Math.max(10, frontH - 4), material: 'Blanco 15/18mm', edgeBanding: '1 largo sup.' });
    }

    if (cfg.slats) {
      pieces.push({ part: 'Listones varillado acústico', qty: Math.max(10, Math.floor(W / 5)), widthCm: Math.max(50, Math.round(H * 0.65)), heightCm: 3, material: bodyFin, edgeBanding: '2 largos' });
    }

    pieces.push({ part: 'Fondo ranurado (3 mm)', qty: 1, widthCm: W - 1, heightCm: boxH - 1, material: 'Fibroplus Blanco/Madera', edgeBanding: 'Sin tapacanto' });
    return pieces;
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
      div: String(cfg.dividersCount),
      drat: String(cfg.dividerRatio),
      sbias: String(cfg.shelfBias),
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
  SR.getFinishPriceFactor = getFinishPriceFactor;
  SR.getCurrencyMeta = getCurrencyMeta;
  SR.getLocaleLabels = getLocaleLabels;
  SR.getDisplayItemName = getDisplayItemName;
  SR.clampConfig = clampConfig;
  SR.formatMoney = formatMoney;
  SR.calculateEstimate = calculateEstimate;
  SR.generateCutlist = generateCutlist;
  SR.buildPresuVozHandoffUrl = buildPresuVozHandoffUrl;
})(window);
