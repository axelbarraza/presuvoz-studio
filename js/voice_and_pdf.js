/**
 * PresuVoz Studio — Parser de Voz / Texto Natural AR & CL + Exportador PDF A4 con Logo y Firma.
 */
(function (global) {
  'use strict';

  const SR = (global.Showroom3D = global.Showroom3D || {});

  function parseSpanishFurnitureCommand(rawText) {
    const t = String(rawText || '').trim().toLowerCase();
    if (!t) return null;

    let itemId = null;
    if (/varillad/.test(t) && /respald|cama|cabec/.test(t)) {
      itemId = 'respaldo_cama';
    } else if (/varillad/.test(t) || (/rack|mueble\s*tv/.test(t) && /flotante|liston|panel/.test(t))) {
      itemId = 'rack_varillado';
    } else if (/rack|tv|tele/.test(t)) {
      itemId = 'rack_tv';
    } else if (/bajo\s*mesada|bajomesada|mueble\s*base|cubierta|cocina/.test(t)) {
      itemId = 'bajo_mesada';
    } else if (/alacena|a[eé]rea|mueble\s*a[eé]reo|mural/.test(t)) {
      itemId = 'alacena';
    } else if (/isla/.test(t) && /vestidor/.test(t)) {
      itemId = 'isla_vestidor';
    } else if (/isla|desayunador|barra/.test(t)) {
      itemId = 'isla_cocina';
    } else if (/torre.*horno|horno|microondas/.test(t)) {
      itemId = 'torre_horno';
    } else if (/despensero/.test(t)) {
      itemId = 'despensero_cocina';
    } else if (/zapatero/.test(t)) {
      itemId = 'zapatero_torre';
    } else if (/vestidor.*doble/.test(t)) {
      itemId = 'vestidor_doble';
    } else if (/vestidor|walk/.test(t)) {
      itemId = 'vestidor';
    } else if (/batiente|abatible/.test(t)) {
      itemId = 'placard_batiente';
    } else if (/placard|cl[oó]set|ropero|armario|corrediz|corredera/.test(t)) {
      itemId = 'placard_corredizo';
    } else if (/doble.*bacha|vanitor.*doble/.test(t)) {
      itemId = 'vanitory_doble';
    } else if (/botiqu[ií]n/.test(t)) {
      itemId = 'botiquin_espejo';
    } else if (/tolva/.test(t)) {
      itemId = 'tolva_bano';
    } else if (/lavadero/.test(t)) {
      itemId = 'mueble_lavadero';
    } else if (/vanitory|vanitorio|lavamanos|ba[ñn]o/.test(t)) {
      itemId = 'vanitory';
    } else if (/mesa.*luz|velador/.test(t)) {
      itemId = 'mesa_luz';
    } else if (/respaldo|cabecero/.test(t)) {
      itemId = 'respaldo_cama';
    } else if (/c[oó]moda|cajonera/.test(t)) {
      itemId = 'comoda';
    } else if (/cubos/.test(t)) {
      itemId = 'estanteria_cubos';
    } else if (/biblioteca|estanter/.test(t)) {
      itemId = 'biblioteca';
    } else if (/archivador/.test(t)) {
      itemId = 'archivador_oficina';
    } else if (/escritorio.*l\b/.test(t)) {
      itemId = 'escritorio_l';
    } else if (/escritorio|oficina|estudio/.test(t)) {
      itemId = 'escritorio';
    } else if (/aparador|vajillero/.test(t)) {
      itemId = 'vajillero_aparador';
    } else if (/ratona|centro/.test(t)) {
      itemId = 'mesa_ratona';
    } else if (/mesa|comedor/.test(t)) {
      itemId = 'mesa_comedor';
    }

    const patch = {};
    const toCm = (numStr, unit) => {
      const n = parseFloat(String(numStr).replace(',', '.'));
      if (!Number.isFinite(n)) return null;
      if (unit && /^m/i.test(unit)) return Math.round(n * 100);
      return n <= 3.5 && !unit ? Math.round(n * 100) : Math.round(n);
    };

    // Match triples like "2.2x0.85x0.6" or "200 por 60 por 40"
    const triple = t.match(/(\d+(?:[.,]\d+)?)\s*(?:m|metros?|cm)?\s*(?:x|×|\bpor\b)\s*(\d+(?:[.,]\d+)?)\s*(?:m|metros?|cm)?\s*(?:x|×|\bpor\b)\s*(\d+(?:[.,]\d+)?)\s*(m|metros?|cm)?/);
    if (triple) {
      const w = toCm(triple[1], triple[4] || (parseFloat(triple[1].replace(',', '.')) <= 3.5 ? 'm' : 'cm'));
      const h = toCm(triple[2], triple[4] || (parseFloat(triple[2].replace(',', '.')) <= 3.5 ? 'm' : 'cm'));
      const d = toCm(triple[3], triple[4] || (parseFloat(triple[3].replace(',', '.')) <= 3.5 ? 'm' : 'cm'));
      if (w) patch.width = w;
      if (h) patch.height = h;
      if (d) patch.depth = d;
    } else {
      const hMatch = t.match(/alto\s*(?:de\s+)?(\d+(?:[.,]\d+)?)\s*(m|metros?|cm)\b/);
      if (hMatch) {
        const h = toCm(hMatch[1], hMatch[2]);
        if (h) patch.height = h;
      }
      const dMatch = t.match(/prof(?:undidad)?\s*(?:de\s+)?(\d+(?:[.,]\d+)?)\s*(m|metros?|cm)\b/);
      if (dMatch) {
        const d = toCm(dMatch[1], dMatch[2]);
        if (d) patch.depth = d;
      }
      // Match ancho with OR without "de"/"ancho", avoiding tokens prefixed by alto/prof
      const stripped = t
        .replace(/alto\s*(?:de\s+)?\d+(?:[.,]\d+)?\s*(?:m|metros?|cm)\b/g, ' ')
        .replace(/prof(?:undidad)?\s*(?:de\s+)?\d+(?:[.,]\d+)?\s*(?:m|metros?|cm)\b/g, ' ');
      const wMatch = stripped.match(/(?:de\s+|ancho\s*(?:de\s+)?)?(\d+(?:[.,]\d+)?)\s*(m|metros?|cm)\b/);
      if (wMatch) {
        const w = toCm(wMatch[1], wMatch[2]);
        if (w) patch.width = w;
      }
    }

    const drMatch = t.match(/(\d+)\s*caj[oó]n(?:es)?/);
    if (drMatch) patch.drawers = parseInt(drMatch[1], 10);

    const doMatch = t.match(/(\d+)\s*puertas?/);
    if (doMatch) patch.doors = parseInt(doMatch[1], 10);

    const shMatch = t.match(/(\d+)\s*estantes?/);
    if (shMatch) patch.shelves = parseInt(shMatch[1], 10);

    const divMatch = t.match(/(\d+)\s*(?:divisor(?:es)?|separador(?:es)?)/);
    if (divMatch) patch.dividersCount = parseInt(divMatch[1], 10);

    if (/espejo/.test(t)) patch.mirror = true;
    if (/varillad/.test(t)) patch.slats = true;
    if (/flotante|colgad/.test(t)) patch.base = 'flotante';
    if (/hierro/.test(t)) patch.base = 'hierro';
    if (/z[oó]calo/.test(t)) patch.base = 'zocalo';

    const finHits = [];
    const finishRegexes = [
      ['roble_kendal', /roble/],
      ['nogal_terracota', /nogal|terracota/],
      ['paraiso', /para[ií]so/],
      ['olmo_finlandes', /olmo/],
      ['blanco_puro', /blanco/],
      ['arena_lino', /arena|beige|lino/],
      ['gris_grafito', /grafito|gris/],
      ['negro_mate', /negro/],
    ];
    for (const [fId, rx] of finishRegexes) {
      const m = t.match(rx);
      if (m) finHits.push({ idx: m.index, fId });
    }
    finHits.sort((a, b) => a.idx - b.idx);
    if (finHits.length === 1) {
      if (/frentes?/.test(t)) {
        patch.frontFinish = finHits[0].fId;
      } else {
        patch.bodyFinish = finHits[0].fId;
        patch.frontFinish = finHits[0].fId;
      }
    } else if (finHits.length >= 2) {
      patch.bodyFinish = finHits[0].fId;
      patch.frontFinish = finHits[1].fId;
    }

    return { itemId, patch };
  }

  function startVoiceDictation(onResult, onStatus, onError, currencyCode) {
    const SpeechRec = global.SpeechRecognition || global.webkitSpeechRecognition;
    if (!SpeechRec) {
      if (onError) onError('Tu navegador no soporta dictado por micrófono; escribí la medida en el cuadro de texto.');
      return null;
    }
    const rec = new SpeechRec();
    rec.lang = String(currencyCode || '').toUpperCase() === 'CLP' ? 'es-CL' : 'es-AR';
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    if (onStatus) onStatus('Escuchando… decí el mueble, medidas y color.');
    rec.onresult = (ev) => {
      const transcript = ev.results && ev.results[0] && ev.results[0][0] ? ev.results[0][0].transcript : '';
      if (onResult) onResult(transcript);
    };
    rec.onerror = (ev) => {
      if (onError) onError(`Error de micrófono (${ev.error || 'permiso'}). Escribí directo en la caja.`);
    };
    rec.onend = () => {
      if (onStatus) onStatus('');
    };
    rec.start();
    return rec;
  }

  function exportQuotePDF(item, calc, store, clientInfo, snapshotDataUrl) {
    const jspdfNs = global.jspdf;
    if (!jspdfNs || !jspdfNs.jsPDF) {
      throw new Error('Motor PDF local no disponible.');
    }
    const doc = new jspdfNs.jsPDF({ orientation: 'p', unit: 'mm', format: 'a4' });
    const cfg = calc.cfg;
    const loc = SR.getLocaleLabels ? SR.getLocaleLabels(store.currency) : {
      boardLabel: 'Placa 18mm', depositLabel: 'Seña', dateLocale: 'es-AR',
      ivaNote: 'Presupuesto orientativo sujeto a verificación técnica',
    };
    const displayName = SR.getDisplayItemName ? SR.getDisplayItemName(item, store.currency) : item.name;
    const bodyFin = SR.getFinish(cfg.bodyFinish).name;
    const frontFin = SR.getFinish(cfg.frontFinish).name;
    const baseName = (SR.BASE_STYLES[cfg.base] || {}).name || '';
    const hwName = (SR.HARDWARE_STYLES[cfg.hardware] || {}).name || '';

    // Cabecera limpia estudio
    doc.setFillColor(247, 247, 245);
    doc.rect(0, 0, 210, 38, 'F');
    doc.setDrawColor(74, 102, 66);
    doc.setLineWidth(0.7);
    doc.line(15, 38, 195, 38);

    let textStartX = 16;
    if (store.logoDataUrl && String(store.logoDataUrl).startsWith('data:image/')) {
      try {
        doc.addImage(store.logoDataUrl, store.logoDataUrl.includes('png') ? 'PNG' : 'JPEG', 15, 7, 24, 24);
        textStartX = 43;
      } catch (_) {}
    }

    doc.setTextColor(24, 24, 23);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(17);
    doc.text(String(store.storeName || 'Atelier Roble'), textStartX, 17);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(92, 88, 82);
    doc.text(`${store.city || 'Argentina'} · WhatsApp ${store.whatsapp || ''}`, textStartX, 24);
    doc.text('Presupuesto Oficial · Diseño 3D a Medida', textStartX, 30);

    const today = new Date().toLocaleDateString(loc.dateLocale || 'es-AR');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(74, 102, 66);
    doc.text(`Fecha: ${today}`, 194, 17, { align: 'right' });
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(92, 88, 82);
    doc.text(`Validez: ${store.quoteValidDays || 10} días`, 194, 24, { align: 'right' });

    // Datos cliente
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(24, 24, 23);
    doc.text('Cliente / Destino:', 16, 48);
    doc.setFont('helvetica', 'normal');
    doc.text(`${(clientInfo && clientInfo.name) || 'A confirmar'} — ${(clientInfo && clientInfo.city) || store.city || ''}`, 55, 48);

    // Snapshot 3D
    let cursorY = 54;
    if (snapshotDataUrl && String(snapshotDataUrl).startsWith('data:image/')) {
      try {
        doc.setDrawColor(231, 229, 224);
        doc.roundedRect(16, cursorY, 178, 88, 3, 3, 'S');
        doc.addImage(snapshotDataUrl, 'JPEG', 18, cursorY + 2, 174, 84);
        cursorY += 96;
      } catch (_) {
        cursorY += 6;
      }
    }

    // Especificaciones técnicas (sin exponer costos internos ni margen)
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.setTextColor(24, 24, 23);
    doc.text(`${displayName} — ${cfg.width} × ${cfg.height} × ${cfg.depth} cm`, 16, cursorY);
    cursorY += 8;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10.5);
    const rows = [
      ['Estructura', `${bodyFin} (${loc.boardLabel})`],
      ['Frentes / Puertas', `${frontFin}`],
      ['Base y Herrajes', `${baseName}${hwName ? ' · ' + hwName : ''}`],
      ['Distribución', `${cfg.drawers} cajones · ${cfg.doors} puertas · ${cfg.shelves} estantes${cfg.slats ? ' · Varillado' : ''}${cfg.mirror ? ' · Espejo' : ''}`],
      ['Plazo estimado', `${calc.leadDays} días hábiles desde aprobación y ${loc.depositLabel.toLowerCase()}`],
    ];

    rows.forEach(([k, v], i) => {
      if (i % 2 === 0) {
        doc.setFillColor(247, 247, 245);
        doc.rect(16, cursorY - 5, 178, 8, 'F');
      }
      doc.setFont('helvetica', 'bold');
      doc.text(k, 19, cursorY);
      doc.setFont('helvetica', 'normal');
      doc.text(v, 70, cursorY);
      cursorY += 8.5;
    });

    cursorY += 5;
    doc.setFillColor(74, 102, 66);
    doc.roundedRect(16, cursorY, 178, 22, 3, 3, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.text('INVERSIÓN TOTAL ESTIMADA', 22, cursorY + 8);
    doc.setFontSize(16);
    doc.text(calc.formattedEstimate, 188, cursorY + 9, { align: 'right' });
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.text(`Rango: ${calc.formattedLow} – ${calc.formattedHigh}  |  ${loc.depositLabel} (${calc.depositPct}%): ${calc.formattedDeposit}`, 22, cursorY + 16);

    cursorY += 30;
    doc.setTextColor(92, 88, 82);
    doc.setFontSize(9.5);
    const pdfNotes = `${String(store.pdfTerms || SR.DEFAULT_STORE.pdfTerms)} (${loc.ivaNote}.)`;
    const termsLines = doc.splitTextToSize(pdfNotes, 176);
    doc.text(termsLines, 16, cursorY);

    // Firma cliente
    doc.setDrawColor(160, 155, 148);
    doc.line(16, 266, 92, 266);
    doc.line(116, 266, 194, 266);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(60, 56, 52);
    doc.text('CONFORMIDAD Y ACEPTACIÓN DEL CLIENTE', 16, 272);
    doc.text(`${String(store.storeName || 'Taller').toUpperCase()} — FIRMA / ACLARACIÓN`, 116, 272);

    const safeSlug = String(item.name || 'mueble').toLowerCase().replace(/[^a-z0-9]+/g, '_');
    doc.save(`Presupuesto_${safeSlug}_${cfg.width}x${cfg.height}cm.pdf`);
  }

  function exportBlueprintPDF(jobMeta, item, calc, cutlist, store, croquisDataUrl, snapshot3dDataUrl) {
    const jspdfNs = global.jspdf;
    if (!jspdfNs || !jspdfNs.jsPDF) {
      throw new Error('Motor PDF local no disponible.');
    }
    const doc = new jspdfNs.jsPDF({ orientation: 'p', unit: 'mm', format: 'a4' });
    const cfg = calc.cfg;
    const loc = SR.getLocaleLabels ? SR.getLocaleLabels(store.currency) : { boardLabel: 'Placa 18mm', dateLocale: 'es-AR' };
    const displayName = SR.getDisplayItemName ? SR.getDisplayItemName(item, store.currency) : item.name;
    const meta = jobMeta || {};

    // Cabecera técnica de taller
    doc.setFillColor(24, 24, 23);
    doc.rect(0, 0, 210, 30, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(15);
    doc.text(`${String(store.storeName || 'Atelier Roble')} — PLANO TÉCNICO Y DESPIECE`, 14, 13);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(200, 220, 195);
    doc.text(
      `Obra / Cliente: ${meta.client || 'A confirmar'}  |  Ambiente: ${meta.room || item.category}  |  Pared: ${meta.wallW || 320} × ${meta.wallH || 260} cm`,
      14,
      22
    );

    // Croquis 2D + Render 3D lado a lado
    let y = 36;
    if (croquisDataUrl && croquisDataUrl.startsWith('data:image/')) {
      try {
        doc.setDrawColor(210, 206, 198);
        doc.roundedRect(14, y, 114, 68, 2, 2, 'S');
        doc.addImage(croquisDataUrl, 'JPEG', 15, y + 1, 112, 66);
      } catch (_) {}
    }
    if (snapshot3dDataUrl && snapshot3dDataUrl.startsWith('data:image/')) {
      try {
        doc.setDrawColor(210, 206, 198);
        doc.roundedRect(132, y, 64, 68, 2, 2, 'S');
        doc.addImage(snapshot3dDataUrl, 'JPEG', 133, y + 8, 62, 46);
        doc.setTextColor(60, 56, 52);
        doc.setFontSize(8.5);
        doc.text(`${cfg.width} × ${cfg.height} × ${cfg.depth} cm`, 164, y + 61, { align: 'center' });
      } catch (_) {}
    }

    y += 76;
    doc.setTextColor(24, 24, 23);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.text(`${displayName} · Despiece de Corte (${calc.boardsCount} ${loc.boardLabel})`, 14, y);
    y += 6;

    // Header tabla
    doc.setFillColor(74, 102, 66);
    doc.rect(14, y, 182, 7.5, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(8.5);
    doc.text('PIEZA', 16, y + 5);
    doc.text('CANT.', 78, y + 5);
    doc.text('MEDIDA (CM)', 94, y + 5);
    doc.text('MATERIAL / TAPACANTO', 132, y + 5);
    y += 8.5;

    doc.setTextColor(24, 24, 23);
    doc.setFont('helvetica', 'normal');
    (cutlist || []).slice(0, 14).forEach((row, idx) => {
      if (idx % 2 === 0) {
        doc.setFillColor(247, 247, 245);
        doc.rect(14, y - 4, 182, 7, 'F');
      }
      doc.setFont('helvetica', 'bold');
      doc.text(String(row.part).slice(0, 34), 16, y);
      doc.setFont('helvetica', 'normal');
      doc.text(String(row.qty), 81, y);
      doc.text(`${row.widthCm} × ${row.heightCm}`, 94, y);
      doc.text(`${String(row.material).slice(0, 22)} · ${row.edgeBanding}`, 132, y);
      y += 7;
    });

    if (meta.notes) {
      y += 4;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.text('Notas de Relevamiento en Obra:', 14, y);
      y += 5;
      doc.setFont('helvetica', 'normal');
      doc.text(doc.splitTextToSize(String(meta.notes), 180), 14, y);
    }

    // Resumen económico discreto para uso taller
    doc.setFillColor(242, 245, 240);
    doc.roundedRect(14, 260, 182, 22, 2, 2, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(24, 24, 23);
    doc.text(`Total Sugerido Cliente: ${calc.formattedEstimate}  |  Costo Taller: ${calc.formattedCostTotal}  |  Margen: ${calc.formattedProfit}`, 18, 273);

    const safeSlug = String(meta.client || item.name || 'plano').toLowerCase().replace(/[^a-z0-9]+/g, '_');
    doc.save(`Plano_Despiece_${safeSlug}_${cfg.width}x${cfg.height}cm.pdf`);
  }

  SR.Workshop = {
    parseSpanishFurnitureCommand,
    startVoiceDictation,
    exportQuotePDF,
    exportBlueprintPDF,
  };
})(window);
