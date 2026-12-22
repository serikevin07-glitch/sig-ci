// IGTMAPSIG : calcul des longueurs, des surfaces et des périmètres, et les coordonnées UTM.
// Les coordonnées sont des listes [latitude, longitude] en degrés (celles du GPS, en WGS84).
// Les calculs tiennent compte de l'aplatissement de la Terre (ellipsoïde WGS84), comme QGIS.

const WGS84_A = 6378137;                    // rayon à l'équateur, en mètres
const WGS84_F = 1 / 298.257223563;          // aplatissement de la Terre
const WGS84_E2 = WGS84_F * (2 - WGS84_F);   // excentricité au carré
const WGS84_E = Math.sqrt(WGS84_E2);
const RAD = Math.PI / 180;                  // pour passer des degrés aux radians

// Distance entre deux points (formule de Lambert sur l'ellipsoïde), en mètres.
function distanceM(a, b) {
  const b1 = Math.atan((1 - WGS84_F) * Math.tan(a[0] * RAD)); // latitudes « réduites »
  const b2 = Math.atan((1 - WGS84_F) * Math.tan(b[0] * RAD));
  const dl = (b[1] - a[1]) * RAD;
  const h = Math.sin((b2 - b1) / 2) ** 2 + Math.cos(b1) * Math.cos(b2) * Math.sin(dl / 2) ** 2;
  const s = 2 * Math.asin(Math.min(1, Math.sqrt(h)));           // angle au centre de la Terre
  if (s === 0) return 0;
  const P = (b1 + b2) / 2, Q = (b2 - b1) / 2;
  const X = (s - Math.sin(s)) * (Math.sin(P) * Math.cos(Q)) ** 2 / Math.cos(s / 2) ** 2;
  const Y = (s + Math.sin(s)) * (Math.cos(P) * Math.sin(Q)) ** 2 / Math.sin(s / 2) ** 2;
  return WGS84_A * (s - WGS84_F / 2 * (X + Y));
}

// Longueur d'une ligne, en mètres.
function longueurM(coords) {
  let total = 0;
  for (let i = 1; i < coords.length; i++) total += distanceM(coords[i - 1], coords[i]);
  return total;
}

// Périmètre d'une zone (la ligne refermée), en mètres.
function perimetreM(coords) {
  return coords.length < 2 ? 0 : longueurM(coords) + distanceM(coords[coords.length - 1], coords[0]);
}

// Surface d'une zone, en mètres carrés.
// On passe par la latitude « authalique », qui conserve les surfaces de l'ellipsoïde sur une sphère.
function qAuthalique(sinLat) {
  const es = WGS84_E * sinLat;
  return (1 - WGS84_E2) * (sinLat / (1 - es * es) - Math.log((1 - es) / (1 + es)) / (2 * WGS84_E));
}
const Q_POLE = qAuthalique(1);
const RAYON_AUTHALIQUE = WGS84_A * Math.sqrt(Q_POLE / 2);
function surfaceM2(coords) {
  if (coords.length < 3) return 0;
  const sinAuth = c => qAuthalique(Math.sin(c[0] * RAD)) / Q_POLE;
  let s = 0;
  for (let i = 0; i < coords.length; i++) {
    const p1 = coords[i], p2 = coords[(i + 1) % coords.length];
    s += (p2[1] - p1[1]) * RAD * (2 + sinAuth(p1) + sinAuth(p2));
  }
  return Math.abs(s * RAYON_AUTHALIQUE * RAYON_AUTHALIQUE / 2);
}

// Affichage en français : m ou km ; m², ha ou km² (les deux entre 1 et 100 km²).
const nombreFr = (x, decimales) => x.toLocaleString('fr-FR', {maximumFractionDigits: decimales});
function texteLongueur(m) {
  return m < 1000 ? nombreFr(m, 0) + ' m' : nombreFr(m / 1000, 2) + ' km';
}
function texteSurface(m2) {
  if (m2 < 1e4) return nombreFr(m2, 0) + ' m²';
  const ha = nombreFr(m2 / 1e4, 2) + ' ha';
  if (m2 < 1e6) return ha;
  const km2 = nombreFr(m2 / 1e6, 2) + ' km²';
  return m2 < 1e8 ? ha + ' (' + km2 + ')' : km2;
}

// ---------- Les coordonnées UTM (projection de Mercator transverse universelle, WGS 84) ----------
// La Côte d'Ivoire est à cheval sur deux fuseaux : 29N à l'ouest de la longitude 6° Ouest, 30N à l'est
// (EPSG:32629 et EPSG:32630). X (vers l'est) et Y (vers le nord) sont en mètres.
// Formules de Krüger à l'ordre 6 (Karney 2011) : précises au millimètre, comme QGIS.
const UTM_K0 = 0.9996;
const UTM_N = WGS84_F / (2 - WGS84_F);
const UTM_A = WGS84_A / (1 + UTM_N) * (1 + UTM_N ** 2 / 4 + UTM_N ** 4 / 64 + UTM_N ** 6 / 256);
const UTM_ALPHA = (n => [
  n / 2 - 2 * n ** 2 / 3 + 5 * n ** 3 / 16 + 41 * n ** 4 / 180 - 127 * n ** 5 / 288 + 7891 * n ** 6 / 37800,
  13 * n ** 2 / 48 - 3 * n ** 3 / 5 + 557 * n ** 4 / 1440 + 281 * n ** 5 / 630 - 1983433 * n ** 6 / 1935360,
  61 * n ** 3 / 240 - 103 * n ** 4 / 140 + 15061 * n ** 5 / 26880 + 167603 * n ** 6 / 181440,
  49561 * n ** 4 / 161280 - 179 * n ** 5 / 168 + 6601661 * n ** 6 / 7257600,
  34729 * n ** 5 / 80640 - 3418889 * n ** 6 / 1995840,
  212378941 * n ** 6 / 319334400])(UTM_N);
const UTM_BETA = (n => [
  n / 2 - 2 * n ** 2 / 3 + 37 * n ** 3 / 96 - n ** 4 / 360 - 81 * n ** 5 / 512 + 96199 * n ** 6 / 604800,
  n ** 2 / 48 + n ** 3 / 15 - 437 * n ** 4 / 1440 + 46 * n ** 5 / 105 - 1118711 * n ** 6 / 3870720,
  17 * n ** 3 / 480 - 37 * n ** 4 / 840 - 209 * n ** 5 / 4480 + 5569 * n ** 6 / 90720,
  4397 * n ** 4 / 161280 - 11 * n ** 5 / 504 - 830251 * n ** 6 / 7257600,
  4583 * n ** 5 / 161280 - 108847 * n ** 6 / 3991680,
  20648693 * n ** 6 / 638668800])(UTM_N);

// Le fuseau d'une longitude : 29 de 12° O à 6° O, 30 de 6° O à 0°.
const fuseauUTM = lng => Math.min(60, Math.floor((lng + 180) / 6) + 1);
// Le méridien au centre du fuseau, en degrés : -9° pour le 29, -3° pour le 30.
const meridienUTM = fuseau => fuseau * 6 - 183;
// La tangente de la latitude « conforme », qui sert aux formules dans les deux sens.
function tauConforme(tau) {
  const sigma = Math.sinh(WGS84_E * Math.atanh(WGS84_E * tau / Math.sqrt(1 + tau * tau)));
  return tau * Math.sqrt(1 + sigma * sigma) - sigma * Math.sqrt(1 + tau * tau);
}

// Degrés → UTM : {fuseau, nord, x, y}. Le fuseau peut être imposé (par exemple 30 pour tout le pays).
function versUTM(lat, lng, fuseau = fuseauUTM(lng)) {
  const lam = (lng - meridienUTM(fuseau)) * RAD;
  const tauP = tauConforme(Math.tan(lat * RAD));
  const xiP = Math.atan2(tauP, Math.cos(lam)), etaP = Math.asinh(Math.sin(lam) / Math.sqrt(tauP * tauP + Math.cos(lam) ** 2));
  let xi = xiP, eta = etaP;
  UTM_ALPHA.forEach((a, i) => {
    const j = 2 * (i + 1);
    xi += a * Math.sin(j * xiP) * Math.cosh(j * etaP);
    eta += a * Math.cos(j * xiP) * Math.sinh(j * etaP);
  });
  return {fuseau, nord: lat >= 0, x: 500000 + UTM_K0 * UTM_A * eta, y: UTM_K0 * UTM_A * xi + (lat < 0 ? 10000000 : 0)};
}

// UTM → degrés : [latitude, longitude].
function depuisUTM(fuseau, x, y, nord = true) {
  const eta = (x - 500000) / (UTM_K0 * UTM_A), xi = (nord ? y : y - 10000000) / (UTM_K0 * UTM_A);
  let xiP = xi, etaP = eta;
  UTM_BETA.forEach((b, i) => {
    const j = 2 * (i + 1);
    xiP -= b * Math.sin(j * xi) * Math.cosh(j * eta);
    etaP -= b * Math.cos(j * xi) * Math.sinh(j * eta);
  });
  const tauP = Math.sin(xiP) / Math.sqrt(Math.sinh(etaP) ** 2 + Math.cos(xiP) ** 2);
  let tau = tauP; // quelques pas de la méthode de Newton suffisent
  for (let i = 0; i < 5; i++) {
    const tauI = tauConforme(tau);
    tau += (tauP - tauI) / Math.sqrt(1 + tauI * tauI) * (1 + (1 - WGS84_E2) * tau * tau) / ((1 - WGS84_E2) * Math.sqrt(1 + tau * tau));
  }
  return [Math.atan(tau) / RAD, meridienUTM(fuseau) + Math.atan2(Math.sinh(etaP), Math.cos(xiP)) / RAD];
}

// « 30N » ; « UTM 30N : X = 284 123 m · Y = 851 456 m » ; « 30N · X 284 123 · Y 851 456 » (dans la table)
const nomFuseau = u => u.fuseau + (u.nord ? 'N' : 'S');
function texteUTM(lat, lng) {
  const u = versUTM(lat, lng);
  return 'UTM ' + nomFuseau(u) + ' : X = ' + nombreFr(Math.round(u.x), 0) + ' m · Y = ' + nombreFr(Math.round(u.y), 0) + ' m';
}
function texteUTMCourt(lat, lng) {
  const u = versUTM(lat, lng);
  return nomFuseau(u) + ' · X ' + nombreFr(Math.round(u.x), 0) + ' · Y ' + nombreFr(Math.round(u.y), 0);
}

// ---------- Outils pour les analyses (zones tampons, point le plus proche) ----------
// Autour d'un lieu, on travaille sur un plan en mètres (x vers l'est, y vers le nord),
// avec les rayons de courbure de la Terre à cette latitude. Très précis jusqu'à quelques dizaines de km.
function rayonsLocaux(lat) { // [nord-sud, est-ouest], en mètres
  const s = Math.sin(lat * RAD), w = Math.sqrt(1 - WGS84_E2 * s * s);
  return [WGS84_A * (1 - WGS84_E2) / (w * w * w), WGS84_A / w];
}
function versPlan(origine, c) {
  const [M, N] = rayonsLocaux(origine[0]);
  return [(c[1] - origine[1]) * RAD * N * Math.cos(origine[0] * RAD), (c[0] - origine[0]) * RAD * M];
}
function depuisPlan(origine, xy) {
  const [M, N] = rayonsLocaux(origine[0]);
  return [origine[0] + xy[1] / M / RAD, origine[1] + xy[0] / (N * Math.cos(origine[0] * RAD)) / RAD];
}
// Le lieu du segment [a, b] le plus proche de p.
function procheSurSegment(p, a, b) {
  const [ax, ay] = versPlan(p, a), [bx, by] = versPlan(p, b);
  const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
  const t = l2 ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / l2)) : 0;
  return depuisPlan(p, [ax + t * dx, ay + t * dy]);
}
// Un cercle de rayon r (en mètres) autour de c, en n sommets.
function cercleAutour(c, r, n = 90) {
  const pts = [];
  for (let i = 0; i < n; i++) { const a = 2 * Math.PI * i / n; pts.push(depuisPlan(c, [r * Math.sin(a), r * Math.cos(a)])); }
  return pts;
}
