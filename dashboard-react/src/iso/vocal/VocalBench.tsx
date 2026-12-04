import * as React from "react";
import { IsoFigure, Plate } from "../draw";
import { asksForStillness, follow, useLoop, useReadout } from "../live";
import type { LiveRange } from "../../live/livePitch";
import { t } from "../../i18n";
import "../iso.css";
import {
  EPIGLOTTIS_TOP,
  FALSE_FOLD_LEFT,
  FALSE_FOLD_RIGHT,
  HARD_PALATE,
  HEAD_CONTOUR,
  HEIGHT,
  LENS_CX,
  LENS_CY,
  LENS_R,
  LENS_TICKS,
  NASAL_CAVITY,
  NECK_SCALE_TICKS,
  SOFT_PALATE,
  SPINE_HINTS,
  SUBGLOTTIC_RINGS,
  WIDTH,
  airflowPath,
  airwayPath,
  arytenoidPaths,
  connectorPath,
  epiglottisPath,
  glotticOpeningPath,
  larynxCartilagePath,
  larynxOffsetY,
  larynxPointerPath,
  leftVocalFoldPath,
  lowerLipPath,
  rightVocalFoldPath,
  sagittalVocalFoldLine,
  tonguePath,
  trachealRingsPath,
  upperLipPath,
  vocalLigamentLines,
} from "./anatomyPaths";
import { formatPoseReadout, poseFromLive } from "./model";

export interface VocalBenchProps {
  hz: number | null;
  x: number | null;
  levelDb: number;
  range: LiveRange;
  active: boolean;
  xOnly?: boolean;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export function VocalBench(props: VocalBenchProps) {
  const { hz, x, levelDb, range, active, xOnly = false } = props;
  const { anchor, say } = useReadout<HTMLDivElement>();
  const rawId = React.useId();
  const safeId = rawId.replace(/[^a-zA-Z0-9_-]/g, "");
  const lensClipId = `vocal-lens-${safeId}`;
  const glottisClipId = `vocal-glottis-${safeId}`;

  // Interactive manual state used when mic/sim is idle so users can explore breath vs voicing.
  const manual = React.useRef({
    brightness: 0.5,
    pitchNorm: 0.45,
    breath: 0.45,
    voiced: false,
    dragging: false,
    moved: false,
    startX: 0,
    startY: 0,
    baseB: 0.5,
    baseP: 0.45,
  });

  const livePose = poseFromLive({ hz, x, levelDb, range, active, xOnly });
  const targetRef = React.useRef({
    brightness: livePose.brightness,
    pitchNorm: livePose.pitchNorm,
    breath: livePose.breath,
    voiced: livePose.voiced,
  });
  targetRef.current = active
    ? livePose
    : {
        brightness: manual.current.brightness,
        pitchNorm: manual.current.pitchNorm,
        breath: manual.current.voiced ? 0.65 : manual.current.breath,
        voiced: manual.current.voiced,
      };

  const hzRef = React.useRef(hz);
  hzRef.current = hz;

  const currentRef = React.useRef({
    brightness: targetRef.current.brightness,
    pitchNorm: targetRef.current.pitchNorm,
    breath: targetRef.current.breath,
    voicedMix: targetRef.current.voiced ? 1 : 0,
    phase: 0,
  });

  // Direct SVG element refs for smooth 60fps geometry updates without React re-renders.
  const airwayRef = React.useRef<SVGPathElement>(null);
  const tongueRef = React.useRef<SVGPathElement>(null);
  const upperLipRef = React.useRef<SVGPathElement>(null);
  const lowerLipRef = React.useRef<SVGPathElement>(null);
  const epiglottisRef = React.useRef<SVGPathElement>(null);
  const larynxCartRef = React.useRef<SVGPathElement>(null);
  const sagittalFoldRef = React.useRef<SVGPathElement>(null);
  const tracheaRef = React.useRef<SVGPathElement>(null);
  const pointerRef = React.useRef<SVGPathElement>(null);
  const airflowRef = React.useRef<SVGPathElement>(null);
  const connectorRef = React.useRef<SVGPathElement>(null);
  const larynxLabelRef = React.useRef<SVGTextElement>(null);

  const glottisRef = React.useRef<SVGPathElement>(null);
  const glottisClipRef = React.useRef<SVGPathElement>(null);
  const leftFoldRef = React.useRef<SVGPathElement>(null);
  const rightFoldRef = React.useRef<SVGPathElement>(null);
  const leftLigRef = React.useRef<SVGPathElement>(null);
  const rightLigRef = React.useRef<SVGPathElement>(null);
  const leftAryRef = React.useRef<SVGPathElement>(null);
  const rightAryRef = React.useRef<SVGPathElement>(null);
  const stateTextRef = React.useRef<SVGTextElement>(null);

  const labels = React.useMemo(
    () => ({
      idle: t("Idle"),
      dark: t("dark"),
      middle: t("middle"),
      bright: t("bright"),
      larynx: t("larynx"),
      voicedLabel: t("Voiced · adducted"),
      breathingLabel: t("Breathing · open V"),
    }),
    [],
  );

  const applyPose = React.useCallback(
    (b: number, p: number, br: number, voicedMix: number, phase: number, calm: boolean) => {
      // 1. Left panel: sagittal airway, articulators, larynx elevation & breath stream
      airwayRef.current?.setAttribute("d", airwayPath(b));
      tongueRef.current?.setAttribute("d", tonguePath(b));
      upperLipRef.current?.setAttribute("d", upperLipPath(b));
      lowerLipRef.current?.setAttribute("d", lowerLipPath(b));
      epiglottisRef.current?.setAttribute("d", epiglottisPath(b));
      larynxCartRef.current?.setAttribute("d", larynxCartilagePath(b));
      sagittalFoldRef.current?.setAttribute("d", sagittalVocalFoldLine(b));
      tracheaRef.current?.setAttribute("d", trachealRingsPath(b));
      pointerRef.current?.setAttribute("d", larynxPointerPath(b));
      airflowRef.current?.setAttribute("d", airflowPath(b));
      connectorRef.current?.setAttribute("d", connectorPath(b));

      if (larynxLabelRef.current) {
        larynxLabelRef.current.setAttribute("y", (223 + larynxOffsetY(b)).toFixed(1));
      }

      if (airflowRef.current) {
        const opacity = clamp(0.2 + br * 0.72, 0.2, 0.92);
        airflowRef.current.style.opacity = opacity.toFixed(2);
      }

      // 2. Right panel: top-down laryngoscopic true vocal folds, ligament & arytenoids
      const gPath = glotticOpeningPath(p, br, voicedMix);
      glottisRef.current?.setAttribute("d", gPath);
      glottisClipRef.current?.setAttribute("d", gPath);
      leftFoldRef.current?.setAttribute("d", leftVocalFoldPath(p, br, voicedMix));
      rightFoldRef.current?.setAttribute("d", rightVocalFoldPath(p, br, voicedMix));

      const lig = vocalLigamentLines(p, br, voicedMix);
      leftLigRef.current?.setAttribute("d", lig.left);
      rightLigRef.current?.setAttribute("d", lig.right);

      const jitter = !calm && voicedMix > 0.55 ? Math.sin(phase) * 0.65 * voicedMix : 0;
      leftLigRef.current?.setAttribute("transform", jitter ? `translate(${(-jitter).toFixed(2)} 0)` : "");
      rightLigRef.current?.setAttribute("transform", jitter ? `translate(${jitter.toFixed(2)} 0)` : "");

      const ary = arytenoidPaths(p, br, voicedMix);
      leftAryRef.current?.setAttribute("d", ary.left);
      rightAryRef.current?.setAttribute("d", ary.right);

      const isVoicedNow = voicedMix >= 0.5;
      if (stateTextRef.current) {
        stateTextRef.current.textContent = isVoicedNow ? labels.voicedLabel : labels.breathingLabel;
      }

      say(
        formatPoseReadout(
          hzRef.current,
          { brightness: b, pitchNorm: p, breath: br, voiced: isVoicedNow },
          labels,
        ),
      );
    },
    [labels, say],
  );

  const kick = useLoop(
    React.useCallback(
      (dt, calm) => {
        const tgt = targetRef.current;
        const cur = currentRef.current;
        const targetVoicedMix = tgt.voiced ? 1 : 0;

        const nextB = follow(cur.brightness, tgt.brightness, dt, 0.14, calm);
        const nextP = follow(cur.pitchNorm, tgt.pitchNorm, dt, 0.12, calm);
        const nextBr = follow(cur.breath, tgt.breath, dt, 0.1, calm);
        const nextV = follow(cur.voicedMix, targetVoicedMix, dt, 0.08, calm);

        cur.brightness = nextB;
        cur.pitchNorm = nextP;
        cur.breath = nextBr;
        cur.voicedMix = nextV;
        if (!calm && nextV > 0.55) {
          cur.phase += dt * (28 + nextP * 26);
        }

        applyPose(nextB, nextP, nextBr, nextV, cur.phase, calm);

        const moving =
          Math.abs(nextB - tgt.brightness) > 0.001 ||
          Math.abs(nextP - tgt.pitchNorm) > 0.001 ||
          Math.abs(nextBr - tgt.breath) > 0.001 ||
          Math.abs(nextV - targetVoicedMix) > 0.002;
        return moving || (!calm && nextV > 0.55);
      },
      [applyPose],
    ),
    true,
  );

  React.useEffect(() => {
    kick();
  }, [hz, x, levelDb, range, active, xOnly, kick]);

  function onPointerDown(e: React.PointerEvent<HTMLDivElement>) {
    if (active) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    manual.current.dragging = true;
    manual.current.moved = false;
    manual.current.startX = e.clientX;
    manual.current.startY = e.clientY;
    manual.current.baseB = manual.current.brightness;
    manual.current.baseP = manual.current.pitchNorm;
  }

  function onPointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (!manual.current.dragging || active) return;
    const dx = e.clientX - manual.current.startX;
    const dy = e.clientY - manual.current.startY;
    if (Math.hypot(dx, dy) > 4) manual.current.moved = true;
    manual.current.brightness = clamp(manual.current.baseB + dx / 180, 0, 1);
    manual.current.pitchNorm = clamp(manual.current.baseP - dy / 140, 0, 1);
    kick();
  }

  function onPointerUp(e: React.PointerEvent<HTMLDivElement>) {
    if (!manual.current.dragging) return;
    manual.current.dragging = false;
    if (!active && !manual.current.moved) {
      manual.current.voiced = !manual.current.voiced;
      kick();
    }
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLDivElement>) {
    if (active) return;
    const step = 0.08;
    if (e.key === "ArrowRight") manual.current.brightness = clamp(manual.current.brightness + step, 0, 1);
    else if (e.key === "ArrowLeft") manual.current.brightness = clamp(manual.current.brightness - step, 0, 1);
    else if (e.key === "ArrowUp") manual.current.pitchNorm = clamp(manual.current.pitchNorm + step, 0, 1);
    else if (e.key === "ArrowDown") manual.current.pitchNorm = clamp(manual.current.pitchNorm - step, 0, 1);
    else if (e.key === " " || e.key === "Enter") manual.current.voiced = !manual.current.voiced;
    else return;
    e.preventDefault();
    kick();
  }

  const init = currentRef.current;
  const initLig = vocalLigamentLines(init.pitchNorm, init.breath, init.voicedMix);
  const initAry = arytenoidPaths(init.pitchNorm, init.breath, init.voicedMix);
  const initialReadout = formatPoseReadout(hz, livePose, labels);
  const calmInit = asksForStillness();

  return (
    <div className="iso euphonia-iso">
      <Plate
        fig="Fig 1"
        title={t("Vocal tract & vocal folds")}
        hint={active ? t("Live voice driving anatomy") : t("Speak, drag, or click")}
        readout={initialReadout}
        keys={[
          { mark: "raised", label: t("True vocal folds (pitch stretch & closure)") },
          { mark: "lit", label: t("Tongue, lips & larynx height (dark ↔ bright)") },
          { mark: "blue", label: t("Breath airflow") },
        ]}
        caption={t(
          "Dual-view anatomy: side cutaway of tongue, palate, lips, and larynx height paired with top-down laryngoscopy of the true V-shaped vocal folds and arytenoids.",
        )}
      >
        <div
          ref={anchor}
          className="iso-stage"
          tabIndex={0}
          role="region"
          aria-label={t("Interactive vocal anatomy — drag or use arrow keys for resonance and pitch, Space to toggle voicing")}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onKeyDown={onKeyDown}
        >
          <IsoFigure width={WIDTH} height={HEIGHT} label={t("Live vocal tract and vocal folds")}>
            <defs>
              <clipPath id={lensClipId}>
                <circle cx={LENS_CX} cy={LENS_CY} r={LENS_R} />
              </clipPath>
              <clipPath id={glottisClipId}>
                <path
                  ref={glottisClipRef}
                  d={glotticOpeningPath(init.pitchNorm, init.breath, init.voicedMix)}
                />
              </clipPath>
            </defs>

            {/* Left panel: sagittal vocal tract cutaway */}
            <g key="sagittal">
              <text className="anat-label" x={54} y={24}>
                {t("Vocal tract (side)")}
              </text>

              <path className="anat-tissue" d={HEAD_CONTOUR} />
              {SPINE_HINTS.map((d, idx) => (
                <path key={idx} className="anat-spine" d={d} />
              ))}
              <path className="anat-nasal" d={NASAL_CAVITY} />
              <path ref={airwayRef} className="anat-airway" d={airwayPath(init.brightness)} />
              <path className="anat-palate" d={HARD_PALATE} />
              <path className="anat-palate" d={SOFT_PALATE} />

              <path ref={tongueRef} className="anat-tongue" d={tonguePath(init.brightness)} />
              <path ref={upperLipRef} className="anat-lip" d={upperLipPath(init.brightness)} />
              <path ref={lowerLipRef} className="anat-lip" d={lowerLipPath(init.brightness)} />

              <path ref={epiglottisRef} className="anat-epiglottis" d={epiglottisPath(init.brightness)} />
              <path ref={larynxCartRef} className="anat-cartilage" d={larynxCartilagePath(init.brightness)} />
              <path
                ref={sagittalFoldRef}
                className="anat-glottis-line"
                d={sagittalVocalFoldLine(init.brightness)}
              />
              <path ref={tracheaRef} className="anat-trachea" d={trachealRingsPath(init.brightness)} />

              {/* Larynx height scale & pointer */}
              <path className="anat-scale" d={NECK_SCALE_TICKS} />
              <path ref={pointerRef} className="anat-pointer" d={larynxPointerPath(init.brightness)} />

              {/* Breath stream */}
              <path
                ref={airflowRef}
                className="anat-airflow"
                style={{ opacity: calmInit ? 0.35 : 0.45 }}
                d={airflowPath(init.brightness)}
              />

              {/* Subtle anatomical cues */}
              <text className="anat-sublabel" x={184} y={178}>
                {t("Tongue")}
              </text>
              <text
                ref={larynxLabelRef}
                className="anat-sublabel"
                x={222}
                y={223 + larynxOffsetY(init.brightness)}
              >
                {t("Larynx")}
              </text>
            </g>

            {/* Callout bridge from sagittal glottis plane to laryngoscopy lens */}
            <path ref={connectorRef} className="anat-callout" d={connectorPath(init.brightness)} />

            {/* Right panel: top-down laryngoscopy of vocal folds */}
            <g key="laryngoscopy">
              <text className="anat-label" x={LENS_CX} y={32} textAnchor="middle">
                {t("Vocal folds (top view)")}
              </text>
              <text className="anat-sublabel" x={LENS_CX} y={LENS_CY - LENS_R - 10} textAnchor="middle">
                {t("Anterior")}
              </text>

              <g clipPath={`url(#${lensClipId})`}>
                <circle className="anat-lens-bg" cx={LENS_CX} cy={LENS_CY} r={LENS_R} />
                <path
                  ref={glottisRef}
                  className="anat-glottis-void"
                  d={glotticOpeningPath(init.pitchNorm, init.breath, init.voicedMix)}
                />
                <g clipPath={`url(#${glottisClipId})`}>
                  <path className="anat-subglottic" d={SUBGLOTTIC_RINGS} />
                </g>
                <path className="anat-epiglottis" d={EPIGLOTTIS_TOP} />
                <path className="anat-false-fold" d={FALSE_FOLD_LEFT} />
                <path className="anat-false-fold" d={FALSE_FOLD_RIGHT} />

                <path
                  ref={leftFoldRef}
                  className="anat-vocal-fold"
                  d={leftVocalFoldPath(init.pitchNorm, init.breath, init.voicedMix)}
                />
                <path
                  ref={rightFoldRef}
                  className="anat-vocal-fold"
                  d={rightVocalFoldPath(init.pitchNorm, init.breath, init.voicedMix)}
                />
                <path ref={leftLigRef} className="anat-ligament" d={initLig.left} />
                <path ref={rightLigRef} className="anat-ligament" d={initLig.right} />

                <path ref={leftAryRef} className="anat-arytenoid" d={initAry.left} />
                <path ref={rightAryRef} className="anat-arytenoid" d={initAry.right} />
              </g>

              <circle className="anat-lens-bezel" cx={LENS_CX} cy={LENS_CY} r={LENS_R} />
              <path className="anat-lens-ticks" d={LENS_TICKS} />

              <text className="anat-sublabel" x={LENS_CX} y={LENS_CY + LENS_R + 14} textAnchor="middle">
                {t("Posterior")}
              </text>
              <text
                ref={stateTextRef}
                className="anat-state-text"
                x={LENS_CX}
                y={LENS_CY + LENS_R + 30}
                textAnchor="middle"
              >
                {init.voicedMix >= 0.5 ? labels.voicedLabel : labels.breathingLabel}
              </text>
            </g>
          </IsoFigure>
        </div>
      </Plate>
    </div>
  );
}
