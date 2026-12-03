import React, { useState, useId } from 'react';

const COLOR_PALETTES = [
  ['#ef4444', '#dc2626'], // Red
  ['#22c55e', '#16a34a'], // Green
  ['#3b82f6', '#2563eb'], // Blue
  ['#eab308', '#ca8a04'], // Yellow
  ['#a855f7', '#9333ea'], // Purple
  ['#f97316', '#ea580c'], // Orange
  ['#ec4899', '#db2777'], // Pink
  ['#14b8a6', '#0d9488']  // Teal
];

const COMPLEMENT_END = {
  '#ef4444': '#dc2626',
  '#22c55e': '#16a34a',
  '#3b82f6': '#2563eb',
  '#eab308': '#ca8a04',
  '#a855f7': '#9333ea',
  '#f97316': '#ea580c',
  '#ec4899': '#db2777',
  '#14b8a6': '#0d9488',
  '#f43f5e': '#e11d48',
  '#10b981': '#059669',
  '#f59e0b': '#d97706',
  '#6366f1': '#4f46e5',
  '#00ced1': '#0891b2'
};

function getGradientPair(color, idx) {
  if (color) {
    const lower = color.toLowerCase();
    return [color, COMPLEMENT_END[lower] || COLOR_PALETTES[idx % COLOR_PALETTES.length][1]];
  }
  return COLOR_PALETTES[idx % COLOR_PALETTES.length];
}

/**
 * Interactive SVG Donut / Pie Chart with vibrant multi-color gradients,
 * ambient glow, center readout, and colorful interactive legend.
 */
export function DonutChart({
  title,
  subtitle,
  data = [],
  centerLabel = 'Total',
  valueFormatter = (v) => Number(v || 0).toLocaleString(),
  size = 188,
  strokeWidth = 28,
  emptyText = 'No data available'
}) {
  const [hoveredIdx, setHoveredIdx] = useState(null);
  const uid = useId().replace(/:/g, '');

  const cleanData = data
    .filter((d) => Number(d.value) > 0)
    .map((d, idx) => {
      const [startColor, endColor] = getGradientPair(d.color, idx);
      return {
        ...d,
        value: Number(d.value),
        color: startColor,
        endColor
      };
    });

  const total = cleanData.reduce((sum, d) => sum + d.value, 0);
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const center = size / 2;

  let accumulatedOffset = 0;
  const activeItem = hoveredIdx !== null ? cleanData[hoveredIdx] : null;

  return (
    <div className="relative overflow-hidden p-5 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/80 dark:border-slate-800/80 shadow-sm flex flex-col justify-between h-full">
      {/* Subtle decorative corner glow */}
      <div
        className="pointer-events-none absolute -top-12 -right-12 w-36 h-36 rounded-full blur-3xl opacity-15"
        style={{
          background: activeItem
            ? `linear-gradient(135deg, ${activeItem.color}, ${activeItem.endColor})`
            : 'linear-gradient(135deg, #06b6d4, #8b5cf6)'
        }}
      />

      <div className="mb-4 relative">
        {title && (
          <h3 className="text-sm font-extrabold text-slate-900 dark:text-white tracking-tight">{title}</h3>
        )}
        {subtitle && (
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{subtitle}</p>
        )}
      </div>

      {total === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center py-8 text-center">
          <div
            className="rounded-full border-4 border-dashed border-slate-200 dark:border-slate-800 flex items-center justify-center text-[11px] text-slate-400"
            style={{ width: size * 0.72, height: size * 0.72 }}
          >
            {emptyText}
          </div>
        </div>
      ) : (
        <div className="flex flex-col sm:flex-row items-center gap-5 flex-1 relative">
          {/* SVG Donut */}
          <div className="relative shrink-0 flex items-center justify-center" style={{ width: size, height: size }}>
            <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90 overflow-visible">
              <defs>
                {cleanData.map((slice, idx) => (
                  <linearGradient key={idx} id={`donut-grad-${uid}-${idx}`} x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor={slice.color} />
                    <stop offset="100%" stopColor={slice.endColor} />
                  </linearGradient>
                ))}
              </defs>

              <circle
                cx={center}
                cy={center}
                r={radius}
                fill="transparent"
                stroke="currentColor"
                strokeWidth={strokeWidth}
                className="text-slate-100 dark:text-slate-800/60"
              />
              {cleanData.map((slice, idx) => {
                const fraction = slice.value / total;
                const dashLength = Math.max(fraction * circumference - (cleanData.length > 1 ? 4 : 0), 3);
                const dashOffset = -accumulatedOffset;
                accumulatedOffset += fraction * circumference;
                const isHovered = hoveredIdx === idx;

                return (
                  <circle
                    key={idx}
                    cx={center}
                    cy={center}
                    r={radius}
                    fill="transparent"
                    stroke={`url(#donut-grad-${uid}-${idx})`}
                    strokeWidth={isHovered ? strokeWidth + 6 : strokeWidth}
                    strokeDasharray={`${dashLength} ${circumference}`}
                    strokeDashoffset={dashOffset}
                    strokeLinecap="round"
                    onMouseEnter={() => setHoveredIdx(idx)}
                    onMouseLeave={() => setHoveredIdx(null)}
                    style={{
                      transition: 'stroke-width 200ms ease, opacity 200ms ease, filter 200ms ease',
                      opacity: hoveredIdx !== null && !isHovered ? 0.4 : 1,
                      filter: isHovered
                        ? `drop-shadow(0 0 12px ${slice.color}99)`
                        : `drop-shadow(0 2px 4px ${slice.color}33)`,
                      cursor: 'pointer'
                    }}
                  />
                );
              })}
            </svg>

            {/* Center Readout */}
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none px-5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 truncate max-w-full">
                {activeItem ? activeItem.label : centerLabel}
              </span>
              <span
                className="text-lg font-black font-mono leading-tight mt-0.5"
                style={{
                  color: activeItem ? activeItem.color : undefined
                }}
              >
                <span className={activeItem ? '' : 'text-slate-900 dark:text-white'}>
                  {activeItem ? valueFormatter(activeItem.value) : valueFormatter(total)}
                </span>
              </span>
              {activeItem && (
                <span
                  className="text-[10px] font-extrabold font-mono px-2 py-0.5 rounded-full mt-0.5"
                  style={{
                    backgroundColor: `${activeItem.color}20`,
                    color: activeItem.color
                  }}
                >
                  {Math.round((activeItem.value / total) * 100)}%
                </span>
              )}
            </div>
          </div>

          {/* Interactive Colorful Legend */}
          <div className="flex-1 w-full space-y-1.5 min-w-0">
            {cleanData.map((slice, idx) => {
              const pct = Math.round((slice.value / total) * 100);
              const isHovered = hoveredIdx === idx;
              return (
                <div
                  key={idx}
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                  className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl transition-all cursor-pointer border ${
                    isHovered
                      ? 'bg-slate-50 dark:bg-slate-800/80 border-slate-200 dark:border-slate-700 shadow-xs'
                      : 'border-transparent hover:bg-slate-50/70 dark:hover:bg-slate-800/40'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-3 h-3 rounded-full shrink-0"
                      style={{
                        background: `linear-gradient(135deg, ${slice.color}, ${slice.endColor})`,
                        boxShadow: `0 0 8px ${slice.color}66`
                      }}
                    />
                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-200 truncate">
                      {slice.label}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0 font-mono text-[11px]">
                    <span className="font-bold text-slate-900 dark:text-white">{valueFormatter(slice.value)}</span>
                    <span
                      className="px-1.5 py-0.5 rounded-md text-[10px] font-bold min-w-[36px] text-center"
                      style={{
                        backgroundColor: `${slice.color}1a`,
                        color: slice.color
                      }}
                    >
                      {pct}%
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * Interactive Multi-Color Gradient Bar Chart (Horizontal or Vertical).
 */
export function GradientBarChart({
  title,
  subtitle,
  data = [],
  orientation = 'vertical',
  valueFormatter = (v) => Number(v || 0).toLocaleString(),
  emptyText = 'No data available'
}) {
  const [hoveredIdx, setHoveredIdx] = useState(null);
  const maxVal = Math.max(...data.map((d) => Number(d.value) || 0), 0);

  return (
    <div className="relative overflow-hidden p-5 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/80 dark:border-slate-800/80 shadow-sm flex flex-col justify-between h-full">
      <div
        className="pointer-events-none absolute -bottom-12 -left-12 w-36 h-36 rounded-full blur-3xl opacity-10"
        style={{ background: 'linear-gradient(135deg, #10b981, #f59e0b)' }}
      />

      <div className="mb-4 relative">
        {title && (
          <h3 className="text-sm font-extrabold text-slate-900 dark:text-white tracking-tight">{title}</h3>
        )}
        {subtitle && (
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{subtitle}</p>
        )}
      </div>

      {data.length === 0 || maxVal === 0 ? (
        <div className="flex-1 flex items-center justify-center py-10 text-xs text-slate-400 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
          {emptyText}
        </div>
      ) : orientation === 'horizontal' ? (
        <div className="space-y-3 flex-1 flex flex-col justify-center relative">
          {data.map((item, idx) => {
            const val = Number(item.value) || 0;
            const pct = maxVal > 0 ? Math.max((val / maxVal) * 100, 5) : 0;
            const [startColor, endColor] = getGradientPair(item.color, idx);
            const isHovered = hoveredIdx === idx;
            return (
              <div
                key={idx}
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                className="space-y-1.5 cursor-pointer"
              >
                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2 min-w-0 pr-2">
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ background: `linear-gradient(135deg, ${startColor}, ${endColor})` }}
                    />
                    <span className="font-semibold text-slate-700 dark:text-slate-200 truncate">
                      {item.label}
                    </span>
                  </div>
                  <span
                    className="font-mono font-bold shrink-0 px-2 py-0.5 rounded-md text-[11px]"
                    style={{
                      backgroundColor: isHovered ? `${startColor}22` : 'transparent',
                      color: isHovered ? startColor : undefined
                    }}
                  >
                    <span className={isHovered ? '' : 'text-slate-900 dark:text-white'}>
                      {valueFormatter(val)}
                    </span>
                  </span>
                </div>
                <div className="w-full h-3 rounded-full bg-slate-100 dark:bg-slate-800/80 overflow-hidden p-0.5">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{
                      width: `${pct}%`,
                      background: `linear-gradient(90deg, ${startColor}, ${endColor})`,
                      boxShadow: isHovered ? `0 0 12px ${startColor}88` : `0 1px 4px ${startColor}44`,
                      opacity: hoveredIdx !== null && !isHovered ? 0.55 : 1
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="flex-1 flex flex-col justify-end pt-4 relative">
          <div
            className="grid gap-2 sm:gap-3 items-end h-44"
            style={{ gridTemplateColumns: `repeat(${data.length}, minmax(0, 1fr))` }}
          >
            {data.map((item, idx) => {
              const val = Number(item.value) || 0;
              const pct = maxVal > 0 ? Math.max((val / maxVal) * 100, 8) : 8;
              const [startColor, endColor] = getGradientPair(item.color, idx);
              const isHovered = hoveredIdx === idx;

              return (
                <div
                  key={idx}
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                  className="h-full flex flex-col items-center justify-end gap-1.5 cursor-pointer"
                >
                  <span
                    className={`text-[10px] font-mono font-extrabold px-1.5 py-0.5 rounded-md transition-all ${
                      isHovered ? 'scale-110' : 'text-slate-600 dark:text-slate-300'
                    }`}
                    style={
                      isHovered
                        ? { backgroundColor: `${startColor}22`, color: startColor }
                        : undefined
                    }
                  >
                    {valueFormatter(val)}
                  </span>
                  <div className="w-full max-w-[46px] flex-1 flex items-end justify-center bg-slate-100/70 dark:bg-slate-800/40 rounded-xl p-1">
                    <div
                      className="w-full rounded-lg transition-all duration-500 relative overflow-hidden"
                      style={{
                        height: `${pct}%`,
                        background: `linear-gradient(180deg, ${startColor}, ${endColor})`,
                        boxShadow: isHovered ? `0 0 16px ${startColor}77` : `0 2px 6px ${startColor}33`,
                        opacity: hoveredIdx !== null && !isHovered ? 0.5 : 1
                      }}
                    >
                      <div className="absolute inset-x-0 top-0 h-1.5 bg-white/30 rounded-t-lg" />
                    </div>
                  </div>
                  <span className="text-[10px] font-semibold text-slate-600 dark:text-slate-300 text-center truncate w-full">
                    {item.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * Interactive Multi-Color Aurora SVG Area Trend Chart.
 */
export function AreaTrendChart({
  title,
  subtitle,
  data = [],
  valueFormatter = (v) => Number(v || 0).toLocaleString(),
  emptyText = 'No trend data available'
}) {
  const [hoveredIdx, setHoveredIdx] = useState(null);
  const uid = useId().replace(/:/g, '');
  const width = 440;
  const height = 160;
  const padX = 18;
  const padY = 20;

  const values = data.map((d) => Number(d.value) || 0);
  const maxVal = Math.max(...values, 1);

  const points = data.map((d, idx) => {
    const x =
      data.length === 1
        ? width / 2
        : padX + (idx / (data.length - 1)) * (width - padX * 2);
    const y = height - padY - ((Number(d.value) || 0) / maxVal) * (height - padY * 2);
    const [nodeColor] = COLOR_PALETTES[idx % COLOR_PALETTES.length];
    return { x, y, ...d, value: Number(d.value) || 0, nodeColor };
  });

  const linePath =
    points.length > 1
      ? points.reduce((acc, pt, idx) => {
          if (idx === 0) return `M ${pt.x} ${pt.y}`;
          const prev = points[idx - 1];
          const cx = (prev.x + pt.x) / 2;
          return `${acc} C ${cx} ${prev.y}, ${cx} ${pt.y}, ${pt.x} ${pt.y}`;
        }, '')
      : '';

  const areaPath =
    points.length > 1
      ? `${linePath} L ${points[points.length - 1].x} ${height - padY} L ${points[0].x} ${height - padY} Z`
      : '';

  return (
    <div className="relative overflow-hidden p-5 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/80 dark:border-slate-800/80 shadow-sm flex flex-col justify-between h-full">
      <div className="flex items-start justify-between gap-2 mb-3">
        <div>
          {title && <h3 className="text-sm font-extrabold text-slate-900 dark:text-white tracking-tight">{title}</h3>}
          {subtitle && <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{subtitle}</p>}
        </div>
        {hoveredIdx !== null && points[hoveredIdx] && (
          <div
            className="px-2.5 py-1 rounded-lg text-[11px] font-mono font-bold border"
            style={{
              backgroundColor: `${points[hoveredIdx].nodeColor}1f`,
              borderColor: `${points[hoveredIdx].nodeColor}55`,
              color: points[hoveredIdx].nodeColor
            }}
          >
            {points[hoveredIdx].label}: {valueFormatter(points[hoveredIdx].value)}
          </div>
        )}
      </div>

      {data.length < 2 ? (
        <div className="flex-1 flex items-center justify-center py-10 text-xs text-slate-400 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
          {emptyText}
        </div>
      ) : (
        <div className="w-full">
          <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-40 overflow-visible">
            <defs>
              <linearGradient id={`aurora-stroke-${uid}`} x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#ef4444" />
                <stop offset="33%" stopColor="#eab308" />
                <stop offset="66%" stopColor="#22c55e" />
                <stop offset="100%" stopColor="#3b82f6" />
              </linearGradient>
              <linearGradient id={`aurora-fill-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#ef4444" stopOpacity="0.22" />
                <stop offset="35%" stopColor="#eab308" stopOpacity="0.16" />
                <stop offset="70%" stopColor="#22c55e" stopOpacity="0.16" />
                <stop offset="100%" stopColor="#3b82f6" stopOpacity="0.14" />
              </linearGradient>
            </defs>

            {[0.25, 0.5, 0.75, 1].map((step) => {
              const y = height - padY - step * (height - padY * 2);
              return (
                <line
                  key={step}
                  x1={padX}
                  y1={y}
                  x2={width - padX}
                  y2={y}
                  stroke="currentColor"
                  strokeDasharray="3 4"
                  className="text-slate-200 dark:text-slate-800"
                />
              );
            })}

            <path d={areaPath} fill={`url(#aurora-fill-${uid})`} />

            <path
              d={linePath}
              fill="none"
              stroke={`url(#aurora-stroke-${uid})`}
              strokeWidth="3.5"
              strokeLinecap="round"
              style={{ filter: 'drop-shadow(0 4px 10px rgba(99, 102, 241, 0.35))' }}
            />

            {points.map((pt, idx) => {
              const isHovered = hoveredIdx === idx;
              return (
                <g
                  key={idx}
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                  className="cursor-pointer"
                >
                  <circle cx={pt.x} cy={pt.y} r={14} fill="transparent" />
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r={isHovered ? 6.5 : 4.5}
                    fill="#0e1626"
                    stroke={pt.nodeColor}
                    strokeWidth={isHovered ? 3 : 2.5}
                    style={{
                      transition: 'r 150ms ease',
                      filter: isHovered ? `drop-shadow(0 0 8px ${pt.nodeColor})` : 'none'
                    }}
                  />
                </g>
              );
            })}
          </svg>

          <div className="flex items-center justify-between px-2 mt-1 text-[10px] font-semibold text-slate-400">
            {points.map((pt, idx) => (
              <span
                key={idx}
                className="truncate font-bold"
                style={hoveredIdx === idx ? { color: pt.nodeColor } : undefined}
              >
                {pt.label}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
