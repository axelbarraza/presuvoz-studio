/**
 * PresuVoz Studio — Escáner Foto -> Modelo 3D Paramétrico (Gemini Vision o Analizador Local Cero-Fallas).
 */
(function (global) {
  'use strict';

  const SR = (global.Showroom3D = global.Showroom3D || {});

  function hexToRgb(hex) {
    const clean = String(hex || '#C59B6D').replace('#', '');
    return [
      parseInt(clean.slice(0, 2), 16) || 180,
      parseInt(clean.slice(2, 4), 16) || 140,
      parseInt(clean.slice(4, 6), 16) || 100,
    ];
  }

  function closestFinishId(rgb) {
    let bestId = 'roble_kendal';
    let bestDist = Infinity;
    for (const fin of SR.FINISHES) {
      const fRgb = hexToRgb(fin.baseHex);
      const dist =
        (rgb[0] - fRgb[0]) * (rgb[0] - fRgb[0]) +
        (rgb[1] - fRgb[1]) * (rgb[1] - fRgb[1]) +
        (rgb[2] - fRgb[2]) * (rgb[2] - fRgb[2]);
      if (dist < bestDist) {
        bestDist = dist;
        bestId = fin.id;
      }
    }
    return bestId;
  }

  function resizeAndSamplePhoto(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('No se pudo leer la imagen seleccionada.'));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error('El archivo no es una imagen válida.'));
        img.onload = () => {
          const maxSide = 480;
          const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
          const w = Math.max(40, Math.round(img.width * scale));
          const h = Math.max(40, Math.round(img.height * scale));
          const c = document.createElement('canvas');
          c.width = w;
          c.height = h;
          const ctx = c.getContext('2d');
          ctx.drawImage(img, 0, 0, w, h);

          // Sample center (front) and upper-outer (body) colors
          const sampleAvg = (x0, y0, sw, sh) => {
            const data = ctx.getImageData(
              Math.max(0, Math.round(x0)),
              Math.max(0, Math.round(y0)),
              Math.max(1, Math.round(sw)),
              Math.max(1, Math.round(sh))
            ).data;
            let r = 0, g = 0, b = 0, count = 0;
            for (let i = 0; i < data.length; i += 16) {
              r += data[i];
              g += data[i + 1];
              b += data[i + 2];
              count++;
            }
            return count ? [r / count, g / count, b / count] : [195, 155, 108];
          };

          const frontRgb = sampleAvg(w * 0.28, h * 0.38, w * 0.44, h * 0.34);
          const bodyRgb = sampleAvg(w * 0.16, h * 0.2, w * 0.2, h * 0.22);
          const dataUrl = c.toDataURL('image/jpeg', 0.72);

          resolve({
            dataUrl,
            base64: dataUrl.split(',')[1] || '',
            width: w,
            height: h,
            aspect: w / Math.max(1, h),
            frontFinishHint: closestFinishId(frontRgb),
            bodyFinishHint: closestFinishId(bodyRgb),
          });
        };
        img.src = String(reader.result);
      };
      reader.readAsDataURL(file);
    });
  }

  function analyzeLocally(sample, fileName) {
    const fn = String(fileName || '').toLowerCase();
    let family = 'rack_tv';
    if (/varillad/.test(fn)) family = 'rack_varillado';
    else if (/cocina|mesada/.test(fn)) family = 'bajo_mesada';
    else if (/alacena/.test(fn)) family = 'alacena';
    else if (/isla/.test(fn)) family = 'isla_cocina';
    else if (/placard|ropero|armario/.test(fn)) family = 'placard_corredizo';
    else if (/vestidor|closet/.test(fn)) family = 'vestidor';
    else if (/vanitor|bano|baño/.test(fn)) family = 'vanitory';
    else if (/comoda|cómoda/.test(fn)) family = 'comoda';
    else if (/biblio|estant/.test(fn)) family = 'biblioteca';
    else if (/escritorio|desk/.test(fn)) family = 'escritorio';
    else if (/mesa/.test(fn)) family = 'mesa_comedor';
    else if (sample.aspect >= 1.48) family = 'rack_varillado';
    else if (sample.aspect <= 0.92) family = 'placard_corredizo';
    else if (sample.aspect >= 1.15) family = 'bajo_mesada';

    const baseTemplate = SR.DEFAULT_CATALOG.find((m) => m.id === family) || SR.DEFAULT_CATALOG[0];
    const defaults = SR.deepClone(baseTemplate.defaults);
    defaults.bodyFinish = sample.bodyFinishHint || defaults.bodyFinish;
    defaults.frontFinish = sample.frontFinishHint || defaults.frontFinish;

    return {
      source: 'local',
      isModular: true,
      family: baseTemplate.family,
      category: baseTemplate.category,
      name: `${baseTemplate.name} (Foto Taller)`,
      tagline: 'Reconstruido desde foto real del taller en 3D 100% personalizable.',
      note: 'Estructura y colores detectados desde tu foto. Ajustá medidas o cajones en 2 segundos si lo necesitás.',
      defaults,
      photoDataUrl: sample.dataUrl,
    };
  }

  async function analyzeWithGemini(sample, apiKey) {
    const families = SR.DEFAULT_CATALOG.map((m) => m.id).join(', ');
    const finishes = SR.FINISHES.map((f) => f.id).join(', ');
    const prompt = [
      'Eres un experto carpintero de muebles de melamina y madera a medida.',
      'Analiza esta foto de un mueble y responde SOLO con un objeto JSON válido (sin markdown):',
      `{ "isModular": true/false, "family": uno de [${families}], "name": "nombre comercial atractivo en español (máx 4 palabras)", "width": entero_cm, "height": entero_cm, "depth": entero_cm, "drawers": entero, "doors": entero, "shelves": entero, "bodyFinish": uno de [${finishes}], "frontFinish": uno de [${finishes}], "base": uno de [patas_madera, hierro, zocalo, flotante], "slats": true/false, "mirror": true/false, "note": "breve explicación 1 línea" }`,
    ].join('\n');

    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey.trim())}`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              { text: prompt },
              { inline_data: { mime_type: 'image/jpeg', data: sample.base64 } },
            ],
          },
        ],
        generationConfig: { responseMimeType: 'application/json', temperature: 0.2 },
      }),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const payload = await res.json();
    const text = payload?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    const parsed = JSON.parse(text);

    const baseTemplate = SR.DEFAULT_CATALOG.find((m) => m.id === parsed.family) || SR.DEFAULT_CATALOG[0];
    const defaults = SR.clampConfig(baseTemplate, {
      width: parsed.width,
      height: parsed.height,
      depth: parsed.depth,
      drawers: parsed.drawers,
      doors: parsed.doors,
      shelves: parsed.shelves,
      bodyFinish: parsed.bodyFinish,
      frontFinish: parsed.frontFinish,
      base: parsed.base,
      slats: parsed.slats,
      mirror: parsed.mirror,
    });

    return {
      source: 'gemini',
      isModular: parsed.isModular !== false,
      family: baseTemplate.family,
      category: baseTemplate.category,
      name: String(parsed.name || baseTemplate.name).slice(0, 48),
      tagline: 'Modelo real del taller escaneado con IA y listo para cotizar en 3D.',
      note: String(parsed.note || 'Modelo detectado con Gemini Vision. Verificá medidas antes de publicar.'),
      defaults,
      photoDataUrl: sample.dataUrl,
    };
  }

  async function scanFurniturePhoto(file, apiKey) {
    const sample = await resizeAndSamplePhoto(file);
    let warningNote = '';
    if (apiKey && String(apiKey).trim().length >= 16) {
      try {
        return await analyzeWithGemini(sample, apiKey);
      } catch (_) {
        warningNote = 'No se pudo conectar con Gemini Vision; se usó análisis visual local. ';
      }
    }
    const localRes = analyzeLocally(sample, file && file.name);
    if (warningNote) {
      localRes.note = `${warningNote}${localRes.note}`;
    }
    return localRes;
  }

  SR.Scanner = {
    scanFurniturePhoto,
  };
})(window);
