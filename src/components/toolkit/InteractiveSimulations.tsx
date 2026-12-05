import React, { useEffect, useRef, useState } from 'react';
import { useLanguage } from '../../context/LanguageContext';
import { Play, Pause, RotateCcw, Compass, Eye } from 'lucide-react';

export const InteractiveSimulations: React.FC = () => {
  const { t } = useLanguage();
  const [simMode, setSimMode] = useState<'projectile' | 'lens'>('projectile');

  // --- Simulator 1: Projectile Motion ---
  const [speed, setSpeed] = useState(28); // m/s
  const [angleDeg, setAngleDeg] = useState(45); // degrees
  const [running, setRunning] = useState(false);
  const [simTime, setSimTime] = useState(0);
  const rafRef = useRef<number | null>(null);
  const lastFrameRef = useRef<number | null>(null);

  const g = 9.81;
  const rad = (angleDeg * Math.PI) / 180;
  const ux = speed * Math.cos(rad);
  const uy = speed * Math.sin(rad);
  const totalFlightTime = (2 * uy) / g;
  const maxRange = (speed * speed * Math.sin(2 * rad)) / g;
  const maxHeight = (uy * uy) / (2 * g);

  const clampedT = Math.min(simTime, totalFlightTime);
  const curX = ux * clampedT;
  const curY = Math.max(0, uy * clampedT - 0.5 * g * clampedT * clampedT);
  const curVx = ux;
  const curVy = uy - g * clampedT;

  useEffect(() => {
    if (!running || simMode !== 'projectile') return;
    lastFrameRef.current = performance.now();
    const tick = (now: number) => {
      const dt = ((now - (lastFrameRef.current || now)) / 1000) * 1.2;
      lastFrameRef.current = now;
      setSimTime(prev => {
        const next = prev + dt;
        if (next >= totalFlightTime) {
          setRunning(false);
          return totalFlightTime;
        }
        return next;
      });
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [running, simMode, totalFlightTime]);

  const resetProjectile = () => {
    setRunning(false);
    setSimTime(0);
  };

  // Map physics coordinates (max ~ 380m x 190m) into 560x240 SVG box
  const scaleX = maxRange > 0 ? Math.min(480 / Math.max(maxRange, 60), 7) : 5;
  const scaleY = maxHeight > 0 ? Math.min(180 / Math.max(maxHeight, 20), 7) : 5;
  const scale = Math.min(scaleX, scaleY);
  const svgOriginX = 45;
  const svgOriginY = 235;
  const toSvgX = (x: number) => svgOriginX + x * scale;
  const toSvgY = (y: number) => svgOriginY - y * scale;

  const pathPoints = Array.from({ length: 41 }, (_, idx) => {
    const ti = (totalFlightTime * idx) / 40;
    const px = ux * ti;
    const py = Math.max(0, uy * ti - 0.5 * g * ti * ti);
    return `${toSvgX(px).toFixed(1)},${toSvgY(py).toFixed(1)}`;
  }).join(' ');

  // --- Simulator 2: Thin Convex Lens Ray Tracer ---
  const [focalCm, setFocalCm] = useState(20); // +20 cm
  const [objDistCm, setObjDistCm] = useState(35); // u = -35 cm
  const uSigned = -objDistCm;
  const denom = uSigned + focalCm;
  const isAtFocus = Math.abs(denom) < 0.01;
  const vSigned = isAtFocus ? Infinity : (focalCm * uSigned) / denom;
  const magnification = isAtFocus ? Infinity : vSigned / uSigned;
  const powerDioptre = 100 / focalCm;

  // Map -100..+100 cm onto 0..600 px (3 px per cm, lens at x=300, axis at y=140)
  const pxPerCm = 3;
  const lensX = 300;
  const axisY = 140;
  const objH = 48;
  const objX = lensX + uSigned * pxPerCm;
  const imgX = Number.isFinite(vSigned) ? Math.max(25, Math.min(575, lensX + vSigned * pxPerCm)) : 580;
  const imgH = Number.isFinite(magnification) ? Math.max(-105, Math.min(105, magnification * objH)) : 0;

  return (
    <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-4 sm:p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-base sm:text-lg font-black text-neutral-900 dark:text-white">
            {t('ইন্টারেক্টিভ ফিজিক্স সিমুলেশন ল্যাব', 'Interactive Physics Concept Visualizer')}
          </h3>
          <p className="text-xs text-neutral-500 dark:text-neutral-400">
            {t(
              'নির্ভরযোগ্য গাণিতিক মডেলের ওপর ভিত্তি করে রিয়েল-টাইম ভিজ্যুয়ালাইজেশন',
              'Mathematically exact browser simulations with explicit physical model assumptions'
            )}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSimMode('projectile')}
            className={`min-h-[40px] px-3.5 rounded-xl text-xs font-bold flex items-center gap-1.5 border ${
              simMode === 'projectile'
                ? 'bg-[#111111] dark:bg-[#FF9933] text-white dark:text-black border-transparent'
                : 'border-neutral-300 dark:border-neutral-700 text-neutral-700 dark:text-neutral-200'
            }`}
          >
            <Compass className="w-4 h-4" />
            <span>{t('প্রাসের গতি', 'Projectile Motion')}</span>
          </button>
          <button
            type="button"
            onClick={() => setSimMode('lens')}
            className={`min-h-[40px] px-3.5 rounded-xl text-xs font-bold flex items-center gap-1.5 border ${
              simMode === 'lens'
                ? 'bg-[#111111] dark:bg-[#FF9933] text-white dark:text-black border-transparent'
                : 'border-neutral-300 dark:border-neutral-700 text-neutral-700 dark:text-neutral-200'
            }`}
          >
            <Eye className="w-4 h-4" />
            <span>{t('উত্তল লেন্স রশ্মিচিত্র', 'Convex Lens Rays')}</span>
          </button>
        </div>
      </div>

      {simMode === 'projectile' ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2 space-y-3">
            <div className="rounded-2xl bg-slate-950 border border-neutral-800 p-2">
              <svg viewBox="0 0 580 265" className="w-full h-auto" role="img" aria-label="Projectile trajectory simulation">
                <line x1="35" y1={svgOriginY} x2="555" y2={svgOriginY} stroke="#94a3b8" strokeWidth="1.5" />
                <line x1={svgOriginX} y1="20" x2={svgOriginX} y2={svgOriginY + 10} stroke="#94a3b8" strokeWidth="1.5" />
                <polyline points={pathPoints} fill="none" stroke="#FF9933" strokeWidth="2.2" strokeDasharray="5 4" />
                <circle cx={toSvgX(curX)} cy={toSvgY(curY)} r="7" fill="#38bdf8" stroke="#ffffff" strokeWidth="2" />
                {/* Velocity vector */}
                <line
                  x1={toSvgX(curX)}
                  y1={toSvgY(curY)}
                  x2={toSvgX(curX) + curVx * 1.1}
                  y2={toSvgY(curY) - curVy * 1.1}
                  stroke="#34d399"
                  strokeWidth="2.5"
                />
                <text x="50" y="254" fill="#cbd5e1" fontSize="11">
                  t = {clampedT.toFixed(2)} s · x = {curX.toFixed(1)} m · y = {curY.toFixed(1)} m
                </text>
              </svg>
            </div>
            <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
              {t(
                'অনুমান: বায়ু প্রতিরোধ শূন্য, সমতল ভূমি এবং g = 9.81 m/s² ধ্রুবক।',
                'Assumptions: Zero air drag, flat horizontal ground, constant gravity g = 9.81 m/s².'
              )}
            </p>
          </div>

          <div className="space-y-4">
            <div className="space-y-2">
              <div className="flex justify-between text-xs font-bold">
                <span>{t('প্রাথমিক বেগ (v₀)', 'Launch Speed (v₀)')}</span>
                <span className="font-mono tabular-nums text-[#FF9933]">{speed} m/s</span>
              </div>
              <input
                type="range"
                min={5}
                max={60}
                value={speed}
                onChange={e => {
                  setSpeed(Number(e.target.value));
                  resetProjectile();
                }}
                className="w-full accent-[#FF9933]"
              />
            </div>

            <div className="space-y-2">
              <div className="flex justify-between text-xs font-bold">
                <span>{t('নিক্ষেপণ কোণ (θ)', 'Launch Angle (θ)')}</span>
                <span className="font-mono tabular-nums text-[#FF9933]">{angleDeg}°</span>
              </div>
              <input
                type="range"
                min={5}
                max={85}
                value={angleDeg}
                onChange={e => {
                  setAngleDeg(Number(e.target.value));
                  resetProjectile();
                }}
                className="w-full accent-[#FF9933]"
              />
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  if (simTime >= totalFlightTime) setSimTime(0);
                  setRunning(r => !r);
                }}
                className="flex-1 min-h-[42px] rounded-xl bg-[#FF9933] text-black text-xs font-black flex items-center justify-center gap-1.5"
              >
                {running ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                <span>{running ? t('বিরতি', 'Pause') : t('চালান', 'Launch')}</span>
              </button>
              <button
                type="button"
                onClick={resetProjectile}
                className="min-h-[42px] px-3.5 rounded-xl border border-neutral-300 dark:border-neutral-700 text-xs font-bold flex items-center gap-1"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{t('রিসেট', 'Reset')}</span>
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="p-2.5 rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700">
                <p className="text-[10px] font-bold text-neutral-500 uppercase">{t('পাল্লা R', 'Range R')}</p>
                <p className="text-xs font-black font-mono tabular-nums text-neutral-900 dark:text-white mt-0.5">
                  {maxRange.toFixed(1)} m
                </p>
              </div>
              <div className="p-2.5 rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700">
                <p className="text-[10px] font-bold text-neutral-500 uppercase">{t('সর্বোচ্চ উচ্চতা', 'Max H')}</p>
                <p className="text-xs font-black font-mono tabular-nums text-neutral-900 dark:text-white mt-0.5">
                  {maxHeight.toFixed(1)} m
                </p>
              </div>
              <div className="p-2.5 rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700">
                <p className="text-[10px] font-bold text-neutral-500 uppercase">{t('উড্ডয়নকাল', 'Flight T')}</p>
                <p className="text-xs font-black font-mono tabular-nums text-neutral-900 dark:text-white mt-0.5">
                  {totalFlightTime.toFixed(2)} s
                </p>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2 space-y-3">
            <div className="rounded-2xl bg-slate-950 border border-neutral-800 p-2">
              <svg viewBox="0 0 600 280" className="w-full h-auto" role="img" aria-label="Thin convex lens interactive ray diagram">
                <line x1="20" y1={axisY} x2="580" y2={axisY} stroke="#94a3b8" strokeWidth="1.5" strokeDasharray="5 4" />
                <path
                  d={`M ${lensX} 35 Q ${lensX + 20} ${axisY} ${lensX} 245 Q ${lensX - 20} ${axisY} ${lensX} 35 Z`}
                  fill="#38bdf8"
                  fillOpacity="0.2"
                  stroke="#38bdf8"
                  strokeWidth="2"
                />
                {/* Foci */}
                <circle cx={lensX - focalCm * pxPerCm} cy={axisY} r="3.5" fill="#FF9933" />
                <text x={lensX - focalCm * pxPerCm - 6} y={axisY + 18} fill="#FF9933" fontSize="11">F₁</text>
                <circle cx={lensX + focalCm * pxPerCm} cy={axisY} r="3.5" fill="#FF9933" />
                <text x={lensX + focalCm * pxPerCm - 6} y={axisY + 18} fill="#FF9933" fontSize="11">F₂</text>
                {/* Object */}
                <line x1={objX} y1={axisY} x2={objX} y2={axisY - objH} stroke="#ffffff" strokeWidth="3" />
                <polygon points={`${objX},${axisY - objH - 6} ${objX - 5},${axisY - objH + 4} ${objX + 5},${axisY - objH + 4}`} fill="#ffffff" />
                {/* Rays */}
                {!isAtFocus && (
                  <>
                    <polyline
                      points={`${objX},${axisY - objH} ${lensX},${axisY - objH} ${imgX},${axisY - imgH}`}
                      fill="none"
                      stroke="#FF9933"
                      strokeWidth="2"
                    />
                    <line x1={objX} y1={axisY - objH} x2={imgX} y2={axisY - imgH} stroke="#38bdf8" strokeWidth="2" />
                    {/* Image */}
                    <line x1={imgX} y1={axisY} x2={imgX} y2={axisY - imgH} stroke="#34d399" strokeWidth="3" strokeDasharray={vSigned < 0 ? '4 3' : undefined} />
                  </>
                )}
              </svg>
            </div>
            <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
              {t(
                'অনুমান: বায়ু মাধ্যমে পাতলা লেন্স এবং পরাক্ষীয় রশ্মি (Gaussian Sign Convention: 1/v − 1/u = 1/f)।',
                'Assumptions: Thin lens in air, paraxial rays, New Cartesian sign convention (1/v − 1/u = 1/f).'
              )}
            </p>
          </div>

          <div className="space-y-4">
            <div className="space-y-2">
              <div className="flex justify-between text-xs font-bold">
                <span>{t('ফোকাস দৈর্ঘ্য (f)', 'Focal Length (f)')}</span>
                <span className="font-mono tabular-nums text-[#FF9933]">+{focalCm} cm</span>
              </div>
              <input type="range" min={8} max={40} value={focalCm} onChange={e => setFocalCm(Number(e.target.value))} className="w-full accent-[#FF9933]" />
            </div>

            <div className="space-y-2">
              <div className="flex justify-between text-xs font-bold">
                <span>{t('বস্তু দূরত্ব (|u|)', 'Object Distance (|u|)')}</span>
                <span className="font-mono tabular-nums text-[#FF9933]">u = -{objDistCm} cm</span>
              </div>
              <input type="range" min={8} max={85} value={objDistCm} onChange={e => setObjDistCm(Number(e.target.value))} className="w-full accent-[#FF9933]" />
            </div>

            <div className="p-3.5 rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 space-y-1.5 text-xs">
              <div className="flex justify-between">
                <span className="text-neutral-500">{t('প্রতিবিম্ব দূরত্ব (v)', 'Image Distance (v)')}</span>
                <span className="font-mono font-bold tabular-nums text-neutral-900 dark:text-white">
                  {isAtFocus ? '∞ (At Focus)' : `${vSigned.toFixed(2)} cm`}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-500">{t('বিবর্ধন (m = v/u)', 'Magnification (m)')}</span>
                <span className="font-mono font-bold tabular-nums text-neutral-900 dark:text-white">
                  {isAtFocus ? '∞' : magnification.toFixed(2)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-500">{t('লেন্সের ক্ষমতা (P)', 'Optical Power (P)')}</span>
                <span className="font-mono font-bold tabular-nums text-[#FF9933]">+{powerDioptre.toFixed(2)} D</span>
              </div>
              <div className="pt-1 border-t border-neutral-200 dark:border-neutral-700 font-bold text-emerald-600 dark:text-emerald-400">
                {isAtFocus
                  ? t('প্রতিবিম্ব অসীমে গঠিত হয়', 'Image formed at infinity (parallel emerging rays)')
                  : vSigned > 0
                  ? t('সদ্‌ ও অবশীর্ষ প্রতিবিম্ব', 'Real & Inverted Image')
                  : t('অসদ্‌ ও সমশীর্ষ বিবর্ধিত প্রতিবিম্ব', 'Virtual & Erect Magnified Image')}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
