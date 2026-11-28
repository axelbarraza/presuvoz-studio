/**
 * PresuVoz Studio — Autenticación Multi-Usuario Local (SHA-256 con Salt)
 * Soporta registro de cuentas por carpintería, equipo de vendedores, ?email= y Acceso Demo PIN 1234.
 */
(function (global) {
  'use strict';

  const SR = (global.Showroom3D = global.Showroom3D || {});
  const ACC_KEY = 'pv_studio_accounts_v1';
  const SESS_KEY = 'pv_studio_session_v1';

  function sha256(str) {
    const bytes = new TextEncoder().encode(String(str));
    const K = new Uint32Array([
      0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
      0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
      0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
      0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
      0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
      0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
      0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
      0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
    ]);
    const H = new Uint32Array([
      0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
    ]);
    const bitLen = bytes.length * 8;
    const paddedLen = Math.ceil((bytes.length + 9) / 64) * 64;
    const msg = new Uint8Array(paddedLen);
    msg.set(bytes);
    msg[bytes.length] = 0x80;
    const view = new DataView(msg.buffer);
    view.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000), false);
    view.setUint32(paddedLen - 4, bitLen >>> 0, false);

    const w = new Uint32Array(64);
    for (let i = 0; i < paddedLen; i += 64) {
      for (let t = 0; t < 16; t++) w[t] = view.getUint32(i + t * 4, false);
      for (let t = 16; t < 64; t++) {
        const s0 = ((w[t - 15] >>> 7) | (w[t - 15] << 25)) ^ ((w[t - 15] >>> 18) | (w[t - 15] << 14)) ^ (w[t - 15] >>> 3);
        const s1 = ((w[t - 2] >>> 17) | (w[t - 2] << 15)) ^ ((w[t - 2] >>> 19) | (w[t - 2] << 13)) ^ (w[t - 2] >>> 10);
        w[t] = (w[t - 16] + s0 + w[t - 7] + s1) >>> 0;
      }
      let [a, b, c, d, e, f, g, h] = H;
      for (let t = 0; t < 64; t++) {
        const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
        const ch = (e & f) ^ (~e & g);
        const temp1 = (h + S1 + ch + K[t] + w[t]) >>> 0;
        const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
        const maj = (a & b) ^ (a & c) ^ (b & c);
        const temp2 = (S0 + maj) >>> 0;
        h = g; g = f; f = e; e = (d + temp1) >>> 0;
        d = c; c = b; b = a; a = (temp1 + temp2) >>> 0;
      }
      H[0] = (H[0] + a) >>> 0; H[1] = (H[1] + b) >>> 0; H[2] = (H[2] + c) >>> 0; H[3] = (H[3] + d) >>> 0;
      H[4] = (H[4] + e) >>> 0; H[5] = (H[5] + f) >>> 0; H[6] = (H[6] + g) >>> 0; H[7] = (H[7] + h) >>> 0;
    }
    return Array.from(H).map((x) => x.toString(16).padStart(8, '0')).join('');
  }

  function loadAccounts() {
    try {
      const raw = localStorage.getItem(ACC_KEY);
      const list = raw ? JSON.parse(raw) : [];
      return Array.isArray(list) ? list : [];
    } catch (_) {
      return [];
    }
  }

  function saveAccounts(list) {
    try {
      localStorage.setItem(ACC_KEY, JSON.stringify(list));
    } catch (_) {}
  }

  function getSession() {
    try {
      const raw = localStorage.getItem(SESS_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (_) {
      return null;
    }
  }

  function saveSession(sess) {
    try {
      if (sess) localStorage.setItem(SESS_KEY, JSON.stringify(sess));
      else localStorage.removeItem(SESS_KEY);
    } catch (_) {}
  }

  function slugify(text) {
    return String(text || 'taller')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 28) || 'taller';
  }

  function registerOwner(email, password, workshopName, city) {
    const cleanEmail = String(email || '').trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      throw new Error('Ingresá un email válido.');
    }
    if (!password || String(password).length < 4) {
      throw new Error('La clave debe tener al menos 4 caracteres.');
    }
    const accounts = loadAccounts();
    if (accounts.some((a) => a.email === cleanEmail)) {
      throw new Error('Ya existe una cuenta registrada con ese correo.');
    }
    const salt = `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
    const passHash = sha256(`${salt}:${password}`);
    const tenantSlug = slugify(cleanEmail.split('@')[0] + '_' + (workshopName || 'taller'));
    const acc = {
      id: `u_${Date.now()}`,
      email: cleanEmail,
      workshopName: String(workshopName || 'Mi Carpintería').trim(),
      city: String(city || 'Argentina').trim(),
      role: 'owner',
      tenantSlug,
      salt,
      passHash,
      createdAt: new Date().toISOString(),
    };
    accounts.push(acc);
    saveAccounts(accounts);
    const sess = {
      email: acc.email,
      workshopName: acc.workshopName,
      city: acc.city,
      role: acc.role,
      tenantSlug: acc.tenantSlug,
      isDemo: false,
    };
    saveSession(sess);
    return sess;
  }

  function loginOwner(email, password) {
    const cleanEmail = String(email || '').trim().toLowerCase();
    const accounts = loadAccounts();
    const acc = accounts.find((a) => a.email === cleanEmail);
    if (!acc) {
      throw new Error('No encontramos una cuenta con ese email.');
    }
    if (sha256(`${acc.salt}:${password}`) !== acc.passHash) {
      throw new Error('Contraseña incorrecta.');
    }
    const sess = {
      email: acc.email,
      workshopName: acc.workshopName,
      city: acc.city,
      role: acc.role,
      tenantSlug: acc.tenantSlug,
      isDemo: false,
    };
    saveSession(sess);
    return sess;
  }

  function loginWithDemoPin(pin, fallbackWorkshop, fallbackCity) {
    if (String(pin || '').trim() !== '1234') {
      throw new Error('PIN demo incorrecto (probá 1234).');
    }
    const sess = {
      email: 'demo@presuvoz.studio',
      workshopName: fallbackWorkshop || 'Atelier Roble',
      city: fallbackCity || 'Rosario',
      role: 'owner',
      tenantSlug: 'demo',
      isDemo: true,
    };
    saveSession(sess);
    return sess;
  }

  function addTeamMember(email, password, roleLabel) {
    const current = getSession();
    if (!current) throw new Error('Iniciá sesión primero.');
    const cleanEmail = String(email || '').trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) throw new Error('Email de vendedor inválido.');
    if (!password || String(password).length < 4) throw new Error('Clave mínima 4 caracteres.');
    const accounts = loadAccounts();
    if (accounts.some((a) => a.email === cleanEmail)) throw new Error('Ese correo ya existe.');
    const salt = `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
    accounts.push({
      id: `u_${Date.now()}`,
      email: cleanEmail,
      workshopName: current.workshopName,
      city: current.city,
      role: roleLabel || 'vendedor',
      tenantSlug: current.tenantSlug,
      salt,
      passHash: sha256(`${salt}:${password}`),
      createdAt: new Date().toISOString(),
    });
    saveAccounts(accounts);
    return listTeamMembers();
  }

  function listTeamMembers() {
    const current = getSession();
    if (!current || current.isDemo) return [];
    return loadAccounts()
      .filter((a) => a.tenantSlug === current.tenantSlug)
      .map((a) => ({ email: a.email, role: a.role, createdAt: a.createdAt }));
  }

  function logout() {
    saveSession(null);
  }

  SR.Auth = {
    getSession,
    registerOwner,
    loginOwner,
    loginWithDemoPin,
    addTeamMember,
    listTeamMembers,
    logout,
  };
})(window);
