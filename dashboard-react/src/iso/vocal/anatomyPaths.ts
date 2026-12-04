// Pure SVG path generators for the dual-panel live vocal anatomy view:
//   - Left panel: sagittal cutaway of head, palate, tongue, lips, airway, larynx, and trachea.
//   - Right panel: top-down laryngoscopic view of the epiglottis, false folds, true V-shaped
//     vocal folds, glottis, and pivoting arytenoid cartilages.
// No DOM, no side effects, no hex colors — styled exclusively via CSS classes in ../iso.css.

export const WIDTH = 640;
export const HEIGHT = 340;

export const LENS_CX = 495;
export const LENS_CY = 166;
export const LENS_R = 104;

export function clamp01(value: number): number {
  if (value <= 0) return 0;
  if (value >= 1) return 1;
  return value;
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * clamp01(t);
}

function fmt(n: number): string {
  return n.toFixed(1);
}

// ---- Left Panel: Static Sagittal Anatomy (Head facing right, x ≈ 54..294) ----

export const HEAD_CONTOUR = [
  "M 192 316",
  "L 193 242",
  "C 194 222, 198 212, 206 208",
  "L 252 206",
  "C 266 205, 274 196, 272 184",
  "C 271 178, 267 174, 265 170",
  "L 246 164",
  "C 242 158, 242 148, 248 142",
  "L 268 139",
  "C 272 132, 273 126, 272 122",
  "L 291 116",
  "C 295 113, 294 108, 289 102",
  "L 268 78",
  "C 264 60, 254 44, 232 34",
  "C 194 18, 128 18, 92 40",
  "C 58 60, 48 104, 62 146",
  "C 72 174, 82 202, 82 240",
  "L 78 316",
  "Z",
].join(" ");

export const NASAL_CAVITY = [
  "M 269 121",
  "C 256 105, 224 94, 184 96",
  "C 152 98, 134 110, 129 128",
  "C 142 124, 158 118, 178 116",
  "C 214 114, 244 118, 266 125",
  "Z",
].join(" ");

export const HARD_PALATE = [
  "M 258 136",
  "C 244 126, 216 120, 186 122",
  "L 186 129",
  "C 214 128, 240 133, 254 140",
  "Z",
].join(" ");

export const SOFT_PALATE = [
  "M 186 122",
  "C 168 124, 156 134, 152 148",
  "C 151 151, 156 153, 159 149",
  "C 164 139, 174 132, 186 129",
  "Z",
].join(" ");

// Subtle cervical vertebrae hints behind the posterior pharyngeal wall
export const SPINE_HINTS: string[] = [
  "M 96 142 h 16 a 3 3 0 0 1 3 3 v 14 a 3 3 0 0 1 -3 3 h -16 a 3 3 0 0 1 -3 -3 v -14 a 3 3 0 0 1 3 -3 z",
  "M 95 168 h 17 a 3 3 0 0 1 3 3 v 15 a 3 3 0 0 1 -3 3 h -17 a 3 3 0 0 1 -3 -3 v -15 a 3 3 0 0 1 3 -3 z",
  "M 94 195 h 18 a 3 3 0 0 1 3 3 v 15 a 3 3 0 0 1 -3 3 h -18 a 3 3 0 0 1 -3 -3 v -15 a 3 3 0 0 1 3 -3 z",
  "M 93 222 h 18 a 3 3 0 0 1 3 3 v 16 a 3 3 0 0 1 -3 3 h -18 a 3 3 0 0 1 -3 -3 v -16 a 3 3 0 0 1 3 -3 z",
  "M 92 250 h 18 a 3 3 0 0 1 3 3 v 16 a 3 3 0 0 1 -3 3 h -18 a 3 3 0 0 1 -3 -3 v -16 a 3 3 0 0 1 3 -3 z",
  "M 91 278 h 18 a 3 3 0 0 1 3 3 v 16 a 3 3 0 0 1 -3 3 h -18 a 3 3 0 0 1 -3 -3 v -16 a 3 3 0 0 1 3 -3 z",
];

// Vertical larynx-height gauge ticks outside the front of the neck
export const NECK_SCALE_TICKS: string = Array.from({ length: 7 }, (_, i) => {
  const y = 208 + i * 8;
  const len = i === 3 ? 11 : 6;
  return `M 205 ${y} h ${len}`;
}).join(" ");

// ---- Left Panel: Dynamic Sagittal Geometry (driven by brightness 0..1) ----

export function larynxOffsetY(brightness: number): number {
  // Low/dark resonance lowers the larynx (+13 px); bright resonance elevates it (-13 px).
  return lerp(13, -13, brightness);
}

export function airwayPath(brightness: number): string {
  const b = clamp01(brightness);
  const dy = larynxOffsetY(b);
  const backWallX = lerp(124, 134, b); // Pharynx narrows slightly as tongue/walls brighten
  const lipOpen = lerp(7.5, 4.5, b);
  const mouthMidY = 152;
  const glottisY = 232 + dy;

  return [
    `M 272 ${fmt(mouthMidY - lipOpen)}`,
    `C 254 134, 216 128, 184 129`,
    `C 162 129, 148 118, 132 126`,
    `C 122 138, ${fmt(backWallX)} 172, ${fmt(backWallX + 4)} ${fmt(glottisY - 12)}`,
    `L ${fmt(backWallX + 8)} 316`,
    `L 168 316`,
    `L 172 ${fmt(glottisY + 18)}`,
    `C 175 ${fmt(glottisY - 8)}, 174 ${fmt(196 + dy * 0.4)}, 182 186`,
    `C 208 186, 248 180, 270 ${fmt(mouthMidY + lipOpen)}`,
    "Z",
  ].join(" ");
}

export function tonguePath(brightness: number): string {
  const b = clamp01(brightness);
  const dy = larynxOffsetY(b);
  const tipX = lerp(224, 250, b);
  const tipY = lerp(164, 152, b);
  const dorsumX = lerp(166, 204, b);
  const dorsumY = lerp(156, 136, b);
  const rootX = lerp(142, 156, b);
  const rootY = lerp(186, 174, b) + dy * 0.35;

  return [
    `M ${fmt(tipX)} ${fmt(tipY)}`,
    `C ${fmt(tipX - 8)} ${fmt(tipY - 10)}, ${fmt(dorsumX + 20)} ${fmt(dorsumY)}, ${fmt(dorsumX)} ${fmt(dorsumY)}`,
    `C ${fmt(dorsumX - 24)} ${fmt(dorsumY)}, ${fmt(rootX + 6)} ${fmt(rootY - 16)}, ${fmt(rootX)} ${fmt(rootY)}`,
    `C ${fmt(rootX + 10)} ${fmt(204 + dy * 0.25)}, 184 198, 224 188`,
    `C 242 182, ${fmt(tipX + 4)} ${fmt(tipY + 12)}, ${fmt(tipX)} ${fmt(tipY)}`,
    "Z",
  ].join(" ");
}

export function upperLipPath(brightness: number): string {
  const b = clamp01(brightness);
  const reach = lerp(279, 271, b);
  const base = lerp(266, 260, b);
  const bottomY = lerp(144.5, 147.5, b);

  return [
    `M ${fmt(base)} 137`,
    `C ${fmt(reach - 2)} 137, ${fmt(reach)} 141, ${fmt(reach - 1)} ${fmt(bottomY)}`,
    `C ${fmt(reach - 7)} ${fmt(bottomY + 1.5)}, ${fmt(base - 2)} ${fmt(bottomY)}, ${fmt(base - 6)} 141`,
    "Z",
  ].join(" ");
}

export function lowerLipPath(brightness: number): string {
  const b = clamp01(brightness);
  const reach = lerp(277, 269, b);
  const base = lerp(264, 258, b);
  const topY = lerp(159.5, 156.5, b);

  return [
    `M ${fmt(base - 6)} 164`,
    `C ${fmt(base - 2)} ${fmt(topY)}, ${fmt(reach - 7)} ${fmt(topY - 1.5)}, ${fmt(reach - 1)} ${fmt(topY)}`,
    `C ${fmt(reach)} 164, ${fmt(reach - 3)} 171, ${fmt(base)} 171`,
    "Z",
  ].join(" ");
}

export function epiglottisPath(brightness: number): string {
  const dy = larynxOffsetY(brightness);
  return [
    `M 168 ${fmt(214 + dy)}`,
    `C 162 ${fmt(200 + dy)}, 154 ${fmt(188 + dy)}, 148 ${fmt(180 + dy)}`,
    `C 145 ${fmt(177 + dy)}, 150 ${fmt(174 + dy)}, 155 ${fmt(178 + dy)}`,
    `C 164 ${fmt(186 + dy)}, 171 ${fmt(199 + dy)}, 174 ${fmt(212 + dy)}`,
    "Z",
  ].join(" ");
}

export function larynxCartilagePath(brightness: number): string {
  const dy = larynxOffsetY(brightness);
  // Thyroid cartilage shield + posterior cricoid silhouette surrounding the glottis
  return [
    `M 176 ${fmt(212 + dy)}`,
    `L 185 ${fmt(224 + dy)}`,
    `L 182 ${fmt(252 + dy)}`,
    `L 140 ${fmt(252 + dy)}`,
    `L 137 ${fmt(222 + dy)}`,
    `C 148 ${fmt(216 + dy)}, 164 ${fmt(212 + dy)}, 176 ${fmt(212 + dy)}`,
    "Z",
  ].join(" ");
}

export function sagittalVocalFoldLine(brightness: number): string {
  const dy = larynxOffsetY(brightness);
  const y = 232 + dy;
  return `M 141 ${fmt(y)} L 179 ${fmt(y)}`;
}

export function trachealRingsPath(brightness: number): string {
  const dy = larynxOffsetY(brightness) * 0.35;
  const ys = [264, 275, 286, 297, 308];
  return ys
    .map((baseY) => {
      const y = baseY + dy;
      return `M 140 ${fmt(y)} h 30`;
    })
    .join(" ");
}

export function larynxPointerPath(brightness: number): string {
  const y = 232 + larynxOffsetY(brightness);
  return `M 203 ${fmt(y)} L 214 ${fmt(y - 3)} L 214 ${fmt(y + 3)} Z`;
}

export function airflowPath(brightness: number): string {
  const b = clamp01(brightness);
  const dy = larynxOffsetY(b);
  const glottisY = 232 + dy;
  const pharynxX = lerp(136, 146, b);
  const archY = lerp(140, 129, b);

  return [
    `M 155 314`,
    `C 155 278, 156 ${fmt(glottisY + 18)}, 156 ${fmt(glottisY)}`,
    `C 156 ${fmt(glottisY - 26)}, ${fmt(pharynxX)} 192, ${fmt(pharynxX + 4)} 156`,
    `C ${fmt(pharynxX + 8)} ${fmt(archY)}, 216 ${fmt(archY)}, 248 148`,
    `L 296 152`,
  ].join(" ");
}

export function connectorPath(brightness: number): string {
  const glottisY = 232 + larynxOffsetY(brightness);
  const kneeX = 336;
  const targetX = LENS_CX - LENS_R - 4;
  return `M 183 ${fmt(glottisY)} L ${kneeX} ${fmt(glottisY)} L ${fmt(targetX)} ${fmt(LENS_CY)}`;
}

// ---- Right Panel: Static & Dynamic Top-Down Laryngoscopic View ----

export const LENS_TICKS: string = [0, 90, 180, 270]
  .map((deg) => {
    const rad = (deg * Math.PI) / 180;
    const x1 = LENS_CX + Math.cos(rad) * (LENS_R - 5);
    const y1 = LENS_CY + Math.sin(rad) * (LENS_R - 5);
    const x2 = LENS_CX + Math.cos(rad) * (LENS_R + 4);
    const y2 = LENS_CY + Math.sin(rad) * (LENS_R + 4);
    return `M ${fmt(x1)} ${fmt(y1)} L ${fmt(x2)} ${fmt(y2)}`;
  })
  .join(" ");

// Epiglottis rim along the anterior (top) edge of the laryngoscopic view
export const EPIGLOTTIS_TOP = [
  `M ${LENS_CX - 64} ${LENS_CY - 62}`,
  `C ${LENS_CX - 36} ${LENS_CY - 92}, ${LENS_CX + 36} ${LENS_CY - 92}, ${LENS_CX + 64} ${LENS_CY - 62}`,
  `C ${LENS_CX + 46} ${LENS_CY - 52}, ${LENS_CX + 26} ${LENS_CY - 66}, ${LENS_CX} ${LENS_CY - 68}`,
  `C ${LENS_CX - 26} ${LENS_CY - 66}, ${LENS_CX - 46} ${LENS_CY - 52}, ${LENS_CX - 64} ${LENS_CY - 62}`,
  "Z",
].join(" ");

// Paired ventricular (false vocal) folds flanking the true folds laterally
export const FALSE_FOLD_LEFT = [
  `M ${LENS_CX - 14} ${LENS_CY - 62}`,
  `C ${LENS_CX - 64} ${LENS_CY - 50}, ${LENS_CX - 82} ${LENS_CY - 6}, ${LENS_CX - 70} ${LENS_CY + 44}`,
  `C ${LENS_CX - 56} ${LENS_CY + 52}, ${LENS_CX - 44} ${LENS_CY + 42}, ${LENS_CX - 46} ${LENS_CY + 14}`,
  `C ${LENS_CX - 48} ${LENS_CY - 16}, ${LENS_CX - 34} ${LENS_CY - 46}, ${LENS_CX - 14} ${LENS_CY - 62}`,
  "Z",
].join(" ");

export const FALSE_FOLD_RIGHT = [
  `M ${LENS_CX + 14} ${LENS_CY - 62}`,
  `C ${LENS_CX + 64} ${LENS_CY - 50}, ${LENS_CX + 82} ${LENS_CY - 6}, ${LENS_CX + 70} ${LENS_CY + 44}`,
  `C ${LENS_CX + 56} ${LENS_CY + 52}, ${LENS_CX + 44} ${LENS_CY + 42}, ${LENS_CX + 46} ${LENS_CY + 14}`,
  `C ${LENS_CX + 48} ${LENS_CY - 16}, ${LENS_CX + 34} ${LENS_CY - 46}, ${LENS_CX + 14} ${LENS_CY - 62}`,
  "Z",
].join(" ");

export const SUBGLOTTIC_RINGS: string = [18, 28, 38]
  .map((rx, idx) => {
    const ry = rx * 0.72;
    const cy = LENS_CY + 4 + idx * 3;
    return [
      `M ${fmt(LENS_CX - rx)} ${fmt(cy)}`,
      `A ${fmt(rx)} ${fmt(ry)} 0 1 0 ${fmt(LENS_CX + rx)} ${fmt(cy)}`,
      `A ${fmt(rx)} ${fmt(ry)} 0 1 0 ${fmt(LENS_CX - rx)} ${fmt(cy)}`,
    ].join(" ");
  })
  .join(" ");

interface GlottisMetrics {
  antY: number;
  postY: number;
  antGap: number;
  postGap: number;
  foldBulk: number;
  aryOffset: number;
}

function glottisMetrics(pitchNorm: number, breath: number, voiced: boolean | number): GlottisMetrics {
  const p = clamp01(pitchNorm);
  const b = clamp01(breath);
  const adduction = typeof voiced === "number" ? clamp01(voiced) : voiced ? 1 : 0;

  // Higher pitch lengthens the vocal folds anteriorly-posteriorly and slims fold bulk.
  const antY = LENS_CY - lerp(44, 57, p);
  const postY = LENS_CY + lerp(30, 42, p);
  const foldBulk = lerp(17.5, 10.5, p);

  // Breathing: wide posterior V opening; Voiced: adducted midline slit.
  const breathOpen = lerp(18, 28, b);
  const slit = lerp(1.4, 2.4, b * 0.4);
  const antGap = lerp(2.2, 0.9, adduction);
  const postGap = lerp(breathOpen, slit, adduction);

  return {
    antY,
    postY,
    antGap,
    postGap,
    foldBulk,
    aryOffset: postGap + lerp(3, 2.5, adduction),
  };
}

export function glotticOpeningPath(pitchNorm: number, breath: number, voiced: boolean | number): string {
  const m = glottisMetrics(pitchNorm, breath, voiced);
  const midY = (m.antY + m.postY) * 0.5;
  const adduction = typeof voiced === "number" ? clamp01(voiced) : voiced ? 1 : 0;
  const bow = lerp(2.5, 0.8, adduction);
  const midGap = (m.antGap + m.postGap) * 0.5 + bow;

  return [
    `M ${fmt(LENS_CX - m.antGap)} ${fmt(m.antY)}`,
    `Q ${fmt(LENS_CX - midGap)} ${fmt(midY)}, ${fmt(LENS_CX - m.postGap)} ${fmt(m.postY)}`,
    `L ${fmt(LENS_CX + m.postGap)} ${fmt(m.postY)}`,
    `Q ${fmt(LENS_CX + midGap)} ${fmt(midY)}, ${fmt(LENS_CX + m.antGap)} ${fmt(m.antY)}`,
    "Z",
  ].join(" ");
}

function buildVocalFold(side: -1 | 1, m: GlottisMetrics): string {
  const midY = (m.antY + m.postY) * 0.5;
  const antInnerX = LENS_CX + side * m.antGap;
  const postInnerX = LENS_CX + side * m.postGap;
  const midInnerX = LENS_CX + side * ((m.antGap + m.postGap) * 0.5);

  const postOuterX = LENS_CX + side * (m.postGap + m.foldBulk + 5);
  const midOuterX = LENS_CX + side * ((m.antGap + m.postGap) * 0.5 + m.foldBulk + 4);
  const antOuterX = LENS_CX + side * (m.antGap + m.foldBulk * 0.55);

  return [
    `M ${fmt(antInnerX)} ${fmt(m.antY)}`,
    `C ${fmt(midInnerX)} ${fmt(midY - 8)}, ${fmt(midInnerX)} ${fmt(midY + 8)}, ${fmt(postInnerX)} ${fmt(m.postY)}`,
    `L ${fmt(postOuterX)} ${fmt(m.postY + 3)}`,
    `C ${fmt(midOuterX + side * 4)} ${fmt(midY + 6)}, ${fmt(midOuterX)} ${fmt(midY - 12)}, ${fmt(antOuterX)} ${fmt(m.antY - 1)}`,
    "Z",
  ].join(" ");
}

export function leftVocalFoldPath(pitchNorm: number, breath: number, voiced: boolean | number): string {
  return buildVocalFold(-1, glottisMetrics(pitchNorm, breath, voiced));
}

export function rightVocalFoldPath(pitchNorm: number, breath: number, voiced: boolean | number): string {
  return buildVocalFold(1, glottisMetrics(pitchNorm, breath, voiced));
}

export function vocalLigamentLines(
  pitchNorm: number,
  breath: number,
  voiced: boolean | number,
): { left: string; right: string } {
  const m = glottisMetrics(pitchNorm, breath, voiced);
  const midY = (m.antY + m.postY) * 0.5;
  const midX = (m.antGap + m.postGap) * 0.5;

  return {
    left: `M ${fmt(LENS_CX - m.antGap)} ${fmt(m.antY)} Q ${fmt(LENS_CX - midX)} ${fmt(midY)}, ${fmt(LENS_CX - m.postGap)} ${fmt(m.postY)}`,
    right: `M ${fmt(LENS_CX + m.antGap)} ${fmt(m.antY)} Q ${fmt(LENS_CX + midX)} ${fmt(midY)}, ${fmt(LENS_CX + m.postGap)} ${fmt(m.postY)}`,
  };
}

function buildArytenoid(side: -1 | 1, m: GlottisMetrics): string {
  const tipX = LENS_CX + side * m.postGap;
  const tipY = m.postY - 2;
  const baseCx = LENS_CX + side * (m.aryOffset + 8);
  const baseCy = m.postY + 15;

  return [
    `M ${fmt(tipX)} ${fmt(tipY)}`,
    `C ${fmt(tipX + side * 12)} ${fmt(tipY + 2)}, ${fmt(baseCx + side * 10)} ${fmt(baseCy - 4)}, ${fmt(baseCx + side * 6)} ${fmt(baseCy + 7)}`,
    `C ${fmt(baseCx - side * 4)} ${fmt(baseCy + 11)}, ${fmt(tipX - side * 2)} ${fmt(baseCy + 4)}, ${fmt(tipX)} ${fmt(tipY)}`,
    "Z",
  ].join(" ");
}

export function arytenoidPaths(
  pitchNorm: number,
  breath: number,
  voiced: boolean | number,
): { left: string; right: string } {
  const m = glottisMetrics(pitchNorm, breath, voiced);
  return {
    left: buildArytenoid(-1, m),
    right: buildArytenoid(1, m),
  };
}
