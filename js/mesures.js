// SIG CI : calcul des longueurs, des surfaces et des périmètres.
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
