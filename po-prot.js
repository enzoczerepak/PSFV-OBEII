/* PSFV-OBE II · Protocolo de validación de postes de Trina (pull out test), compartido por el programa y la app de campo.
   Cargas, largos de hincado, criterios de aceptación y criterio de reemplazo cuando una hinca falla. */
// ---------- Protocolo de validación de postes Trina CIV-PR-26050-2202-0B (PPV-498P26050 rev. B, 24/07/2026) ----------
// Cargas por tipo de fila (Outer / Border / Inner) y función del poste (motor, reforzado, damper, estándar). Son las mismas en suelo
// normal y blando (nota *** del protocolo). [sección, momento kNm, corte kN, F1 a 0,10 m (kN), F2 a 1,10 m (kN), compresión Fc (kN)] por escalón 25/50/75/100 %.
var PO_DOC = 'CIV-PR-26050-2202-0B';
var PO_CARGAS = {
  '1P52|Outer|M': ['8.1.1', 11.33, 6.34, [1.0, 2.0, 3.0, 4.0], [2.6, 5.2, 7.7, 10.3], [2.6, 5.2, 7.8, 10.46]],
  '1P52|Outer|R': ['8.1.2', 9.03, 5.42, [0.7, 1.4, 2.1, 2.8], [2.1, 4.1, 6.2, 8.2], [2.9, 5.9, 8.8, 11.8]],
  '1P52|Outer|D': ['8.1.3', 8.0, 4.8, [0.6, 1.2, 1.9, 2.5], [1.8, 3.6, 5.5, 7.3], [2.6, 5.2, 7.8, 10.35]],
  '1P52|Outer|S': ['8.1.4', 8.15, 4.89, [0.6, 1.3, 1.9, 2.5], [1.9, 3.7, 5.6, 7.4], [2.6, 5.1, 7.7, 10.21]],
  '1P52|Border|M': ['8.2.1', 7.59, 3.2, [0.9, 1.8, 2.8, 3.7], [1.7, 3.4, 5.2, 6.9], [2.95, 5.89, 8.84, 5.23]],
  '1P52|Border|R': ['8.2.2', 7.99, 4.79, [0.6, 1.2, 1.9, 2.5], [1.8, 3.6, 5.4, 7.3], [2.6, 5.3, 7.9, 10.59]],
  '1P52|Border|D': ['8.2.3', 6.98, 4.18, [0.5, 1.1, 1.6, 2.2], [1.6, 3.2, 4.8, 6.3], [2.3, 4.6, 6.9, 9.16]],
  '1P52|Border|S': ['8.2.4', 5.72, 3.43, [0.4, 0.9, 1.3, 1.8], [1.3, 2.6, 3.9, 5.2], [2.0, 3.9, 5.9, 7.86]],
  '1P52|Inner|M': ['8.3.1', 4.67, 2.46, [0.4, 0.9, 1.3, 1.8], [1.1, 2.1, 3.2, 4.2], [1.2, 2.4, 3.6, 4.76]],
  '1P52|Inner|R': ['8.3.2', 3.69, 2.21, [0.3, 0.6, 0.9, 1.1], [0.8, 1.7, 2.5, 3.4], [1.7, 3.5, 5.2, 6.98]],
  '1P52|Inner|D': ['8.3.3', 3.29, 1.97, [0.3, 0.5, 0.8, 1.0], [0.7, 1.5, 2.2, 3.0], [1.5, 3.1, 4.6, 6.13]],
  '1P52|Inner|S': ['8.3.4', 3.65, 2.19, [0.3, 0.6, 0.8, 1.1], [0.8, 1.7, 2.5, 3.3], [1.5, 3.0, 4.5, 5.97]],
  '1P26|Outer|M': ['8.4.1', 5.57, 6.55, [0.4, 0.7, 1.1, 1.5], [1.3, 2.5, 3.8, 5.1], [3.0, 6.0, 9.0, 11.96]],
  '1P26|Outer|S': ['8.4.2', 9.54, 5.72, [0.7, 1.5, 2.2, 3.0], [2.2, 4.3, 6.5, 8.7], [3.0, 6.0, 9.0, 12.01]],
  '1P26|Border|M': ['8.5.1', 7.45, 3.4, [0.8, 1.7, 2.5, 3.4], [1.7, 3.4, 5.1, 6.8], [1.6, 3.1, 4.7, 6.26]],
  '1P26|Border|S': ['8.5.2', 8.48, 5.08, [0.7, 1.3, 2.0, 2.6], [1.9, 3.9, 5.8, 7.7], [2.6, 5.3, 7.9, 10.6]],
};
// largo mínimo de hincado (MRL) y largo admisible (ARL), en m: [normal MRL, normal ARL, blando MRL, blando ARL] (tablas 1 a 4)
var PO_LARGOS = {
  '1P52|Outer|M': [2.0, 1.33, 2.3, 1.53], '1P52|Outer|R': [2.3, 1.53, 3.0, 2.0], '1P52|Outer|D': [2.0, 1.33, 2.6, 1.73], '1P52|Outer|S': [2.0, 1.33, 2.6, 1.73],
  '1P52|Border|M': [2.0, 1.33, 2.2, 1.47], '1P52|Border|R': [2.0, 1.33, 2.7, 1.8], '1P52|Border|D': [2.0, 1.33, 2.6, 1.73], '1P52|Border|S': [2.0, 1.33, 2.1, 1.4],
  '1P52|Inner|M': [2.0, 1.33, 1.8, 1.2], '1P52|Inner|R': [2.0, 1.33, 1.8, 1.2], '1P52|Inner|D': [2.0, 1.33, 1.8, 1.2], '1P52|Inner|S': [2.0, 1.33, 1.8, 1.2],
  '1P26|Outer|M': [2.0, 1.33, 2.9, 1.93], '1P26|Outer|S': [2.0, 1.33, 3.0, 2.0], '1P26|Border|M': [2.0, 1.33, 2.2, 1.47], '1P26|Border|S': [2.0, 1.33, 1.8, 1.2],
};
var PO_ROL = { M: 'Motor', R: 'Reforzado', D: 'Damper', S: 'Estándar' };
var PO_FILA = { Outer: 'exterior', Border: 'borde', Inner: 'interior' };
var PO_LIM = { h: 15, hr: 7, v: 7 }; // mm: horizontal en cualquier escalón, permanente al descargar, vertical en cualquier escalón (punto 7)
// Criterio ante una falla (protocolo, punto 2 «Acceptance criteria for the different areas», pasos 4 a 9):
//  · la hinca que no cumple se repara con una solución alternativa (supervisada por Trina) y se informa a Trina;
//  · se ensayan las 2 hincas del mismo tipo más cercanas;
//  · si alguna de esas también falla, se ensayan: la más cercana del mismo tipo en su propia fila y la más cercana
//    de cada una de las 2 filas contiguas; y así hasta que todos los ensayos den bien;
//  · el área queda validada cuando todos los ensayos dan bien y todas las hincas que fallaron están reparadas;
//  · de las hincas con fundación alternativa se ensaya al menos una por tipo y zona.
var PO_CRITERIO = [
  'La hinca que no cumple se repara con una solución alternativa supervisada por Trina, y se informa a Trina.',
  'Se ensayan las 2 hincas del mismo tipo más cercanas a la que falló.',
  'Si una de esas también falla: se ensaya la más cercana del mismo tipo en su propia fila y la más cercana de cada una de las 2 filas contiguas. Se repite hasta que todos los ensayos den bien.',
  'El área queda validada cuando todos los ensayos dan bien y todas las hincas que fallaron están reparadas.',
  'De las hincas reparadas con fundación alternativa se ensaya al menos una por tipo y sector.',
];
// función del poste según su posición: en 1P52 las puntas son damper y las segundas desde cada punta, reforzadas (matriz Trina); el motor, por código
function poRolN(tt, n, pos, cod) {
  if (/MS\d-/.test(cod || '')) return 'M'; if (tt !== '1P52') return 'S';
  const i = pos - 1; return i === 0 || i === n - 1 ? 'D' : i === 1 || i === n - 2 ? 'R' : 'S';
}
// cargas y largos de una hinca (t: tracker del plano, n: hincas del tracker, pos: 1 = norte)
function poProtT(t, n, pos, cod) {
  const k = `${t.t}|${t.z || 'Outer'}|${poRolN(t.t, n, pos, cod)}`, c = PO_CARGAS[k]; if (!c) return null;
  const lg = PO_LARGOS[k] || [], blando = (t.sl || 'N') === 'B';
  return { k, rol: k.split('|')[2], tipo: `${t.t} ${PO_FILA[t.z || 'Outer'] || t.z} · ${PO_ROL[k.split('|')[2]]}`, sec: c[0], M: c[1], V: c[2], F1: c[3], F2: c[4], Fc: c[5], blando, mrl: blando ? lg[2] : lg[0], arl: blando ? lg[3] : lg[1] };
}
// las cargas del protocolo están en kN; en obra se leen en kgf (1 kN = 101,97 kgf)
var PO_KGF = 101.97;
var poKg = (kN) => Math.round(Number(kN) * PO_KGF);
var poKgTxt = (kN) => poKg(kN).toLocaleString('es-AR');
var poNum = (v) => (v === '' || v == null ? null : Number(String(v).replace(',', '.')));
var poOkN = (v) => { const n = poNum(v); return n != null && Number.isFinite(n); };
var poF1 = (v) => Number(v).toLocaleString('es-AR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
// resultado según el protocolo: H ≤ 15 mm en cada escalón y ≤ 7 mm permanente al descargar; V ≤ 7 mm en cada escalón.
// Falla apenas un valor se pasa; aprueba solo con los 4 escalones H, el permanente y los 4 escalones V cargados (comp).
function poEval(x) {
  const H = (x.h || []).filter(poOkN).map(poNum), V = (x.v || []).filter(poOkN).map(poNum), hr = poOkN(x.hr) ? poNum(x.hr) : null;
  if (!H.length && !V.length && hr == null) return null;
  const mot = []; if (H.some((v) => v > PO_LIM.h)) mot.push(`horizontal ${poF1(Math.max(...H))} mm > ${PO_LIM.h}`); if (hr != null && hr > PO_LIM.hr) mot.push(`permanente ${poF1(hr)} mm > ${PO_LIM.hr}`); if (V.some((v) => v > PO_LIM.v)) mot.push(`vertical ${poF1(Math.max(...V))} mm > ${PO_LIM.v}`);
  const comp = (x.h || []).filter(poOkN).length === 4 && hr != null && (x.v || []).filter(poOkN).length === 4;
  return { ok: !mot.length, mot, comp, res: mot.length ? 'no' : comp ? 'ok' : '', hMax: H.length ? Math.max(...H) : null, vMax: V.length ? Math.max(...V) : null, hr };
}
// aviso por largo hincado (protocolo, punto 1): bajo el ARL necesita solución alternativa de Trina; entre ARL y MRL es un rechazo de hincado
function poAvisoLargo(lh, P) {
  const l = poNum(lh); if (l == null || !P) return '';
  return l < P.arl ? `Largo hincado ${poF1(l)} m menor que el ARL (${poF1(P.arl)} m): requiere solución alternativa supervisada por Trina` : l < P.mrl ? `Largo hincado ${poF1(l)} m menor que el MRL (${poF1(P.mrl)} m): hinca con rechazo, validar por zona según el protocolo` : '';
}
if (typeof module !== 'undefined') module.exports = { PO_CARGAS, PO_LARGOS, poEval, poRolN };
