import React, { useState } from 'react';

const DEFAULT_COLORS = [
  '#00ced1', // Cyan
  '#6366f1', // Indigo
  '#10b981', // Emerald
  '#f59e0b', // Amber
  '#ec4899', // Pink
  '#8b5cf6', // Violet
  '#f43f5e', // Rose
  '#38bdf8'  // Sky
];

/**
 * Interactive SVG Donut / Pie Chart with hover highlights, center readout, and legend.
 */
export function DonutChart({
  title,
  subtitle,
  data = [],
  centerLabel = 'Total',
  valueFormatter = (v) => Number(v || 0).toLocaleString(),
  size = 180,
  strokeWidth = 26,
  emptyText = 'No data available'
}) {
  const [hoveredIdx, setHoveredIdx] = useState(null);

  const cleanData = data
    .filter((d) => Number(d.value) > 0)
    .map((d, idx) => ({
      ...d,
      value: Number(d.value),
      color: d.color || DEFAULT_COLORS[idx % DEFAULT_COLORS.length]
    }));

  const total = cleanData.reduce((sum, d) => sum + d.value, 0);
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const center = size / 2;

  let accumulatedOffset = 0;
  const activeItem = hoveredIdx !== null ? cleanData[hoveredIdx] : null;

  return (
    <div className="p-5 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/80 dark:border-slate-800/80 shadow-sm flex flex-col justify-between h-full">
      <div className="mb-4">
        {title && (
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">{title}</h3>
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
        <div className="flex flex-col sm:flex-row items-center gap-5 flex-1">
          {/* SVG Donut */}
          <div className="relative shrink-0 flex items-center justify-center" style={{ width: size, height: size }}>
            <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90 overflow-visible">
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
                const dashLength = Math.max(fraction * circumference - (cleanData.length > 1 ? 3 : 0), 2);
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
                    stroke={slice.color}
                    strokeWidth={isHovered ? strokeWidth + 5 : strokeWidth}
                    strokeDasharray={`${dashLength} ${circumference}`}
                    strokeDashoffset={dashOffset}
                    strokeLinecap="round"
                    onMouseEnter={() => setHoveredIdx(idx)}
                    onMouseLeave={() => setHoveredIdx(null)}
                    style={{
                      transition: 'stroke-width 180ms ease, opacity 180ms ease, filter 180ms ease',
                      opacity: hoveredIdx !== null && !isHovered ? 0.45 : 1,
                      filter: isHovered ? `drop-shadow(0 0 8px ${slice.color}88)` : 'none',
                      cursor: 'pointer'
                    }}
                  />
                );
              })}
            </svg>

            {/* Center Readout */}
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none px-4">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 truncate max-w-full">
                {activeItem ? activeItem.label : centerLabel}
              </span>
              <span className="text-lg font-black text-slate-900 dark:text-white font-mono leading-tight mt-0.5">
                {activeItem ? valueFormatter(activeItem.value) : valueFormatter(total)}
              </span>
              {activeItem && (
                <span className="text-[10px] font-bold text-[#00ced1] font-mono">
                  {Math.round((activeItem.value / total) * 100)}%
                </span>
              )}
            </div>
          </div>

          {/* Interactive Legend */}
          <div className="flex-1 w-full space-y-2 min-w-0">
            {cleanData.map((slice, idx) => {
              const pct = Math.round((slice.value / total) * 100);
              const isHovered = hoveredIdx === idx;
              return (
                <div
                  key={idx}
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                  className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl transition-colors cursor-pointer ${
                    isHovered
                      ? 'bg-slate-100 dark:bg-slate-800/80'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: slice.color, boxShadow: `0 0 6px ${slice.color}66` }}
                    />
                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-200 truncate">
                      {slice.label}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0 font-mono text-[11px]">
                    <span className="font-bold text-slate-900 dark:text-white">{valueFormatter(slice.value)}</span>
                    <span className="text-slate-400 w-8 text-right">{pct}%</span>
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
 * Interactive Gradient Bar Chart (Horizontal or Vertical).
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
    <div className="p-5 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/80 dark:border-slate-800/80 shadow-sm flex flex-col justify-between h-full">
      <div className="mb-4">
        {title && (
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">{title}</h3>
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
        <div className="space-y-3 flex-1 flex flex-col justify-center">
          {data.map((item, idx) => {
            const val = Number(item.value) || 0;
            const pct = maxVal > 0 ? Math.max((val / maxVal) * 100, 4) : 0;
            const color = item.color || DEFAULT_COLORS[idx % DEFAULT_COLORS.length];
            const isHovered = hoveredIdx === idx;
            return (
              <div
                key={idx}
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                className="space-y-1 cursor-pointer"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-700 dark:text-slate-200 truncate pr-2">
                    {item.label}
                  </span>
                  <span className="font-mono font-bold text-slate-900 dark:text-white shrink-0">
                    {valueFormatter(val)}
                  </span>
                </div>
                <div className="w-full h-2.5 rounded-full bg-slate-100 dark:bg-slate-800/80 overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{
                      width: `${pct}%`,
                      background: `linear-gradient(90deg, ${color}, ${color}cc)`,
                      boxShadow: isHovered ? `0 0 10px ${color}88` : 'none',
                      opacity: hoveredIdx !== null && !isHovered ? 0.6 : 1
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="flex-1 flex flex-col justify-end pt-4">
          <div className="grid gap-2 sm:gap-3 items-end h-44" style={{ gridTemplateColumns: `repeat(${data.length}, minmax(0, 1fr))` }}>
            {data.map((item, idx) => {
              const val = Number(item.value) || 0;
              const pct = maxVal > 0 ? Math.max((val / maxVal) * 100, 6) : 6;
              const color = item.color || DEFAULT_COLORS[idx % DEFAULT_COLORS.length];
              const isHovered = hoveredIdx === idx;

              return (
                <div
                  key={idx}
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                  className="h-full flex flex-col items-center justify-end gap-1.5 cursor-pointer group"
                >
                  <span
                    className={`text-[10px] font-mono font-bold transition-all ${
                      isHovered ? 'text-[#00ced1] scale-110' : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {valueFormatter(val)}
                  </span>
                  <div className="w-full max-w-[44px] flex-1 flex items-end justify-center bg-slate-100/70 dark:bg-slate-800/40 rounded-xl p-1">
                    <div
                      className="w-full rounded-lg transition-all duration-500"
                      style={{
                        height: `${pct}%`,
                        background: `linear-gradient(180deg, ${color}, ${color}88)`,
                        boxShadow: isHovered ? `0 0 14px ${color}66` : 'none',
                        opacity: hoveredIdx !== null && !isHovered ? 0.55 : 1
                      }}
                    />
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
 * Interactive SVG Area Trend Chart for activity / time-series or stage progression.
 */
export function AreaTrendChart({
  title,
  subtitle,
  data = [],
  accentColor = '#00ced1',
  valueFormatter = (v) => Number(v || 0).toLocaleString(),
  emptyText = 'No trend data available'
}) {
  const [hoveredIdx, setHoveredIdx] = useState(null);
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
    return { x, y, ...d, value: Number(d.value) || 0 };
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

  const gradId = `area-grad-${accentColor.replace('#', '')}`;

  return (
    <div className="p-5 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/80 dark:border-slate-800/80 shadow-sm flex flex-col justify-between h-full">
      <div className="flex items-start justify-between gap-2 mb-3">
        <div>
          {title && <h3 className="text-sm font-bold text-slate-900 dark:text-white">{title}</h3>}
          {subtitle && <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{subtitle}</p>}
        </div>
        {hoveredIdx !== null && points[hoveredIdx] && (
          <div className="px-2.5 py-1 rounded-lg bg-[#00ced1]/15 border border-[#00ced1]/30 text-[11px] font-mono font-bold text-[#00ced1]">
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
              <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={accentColor} stopOpacity="0.35" />
                <stop offset="100%" stopColor={accentColor} stopOpacity="0.02" />
              </linearGradient>
            </defs>

            {/* Horizontal subtle grid lines */}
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

            {/* Area Fill */}
            <path d={areaPath} fill={`url(#${gradId})`} />

            {/* Smooth Line */}
            <path
              d={linePath}
              fill="none"
              stroke={accentColor}
              strokeWidth="3"
              strokeLinecap="round"
              style={{ filter: `drop-shadow(0 4px 8px ${accentColor}44)` }}
            />

            {/* Interactive Nodes */}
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
                    r={isHovered ? 6 : 4}
                    fill="#0e1626"
                    stroke={accentColor}
                    strokeWidth={isHovered ? 3 : 2.5}
                    style={{ transition: 'r 150ms ease' }}
                  />
                </g>
              );
            })}
          </svg>

          {/* X-Axis Labels */}
          <div className="flex items-center justify-between px-2 mt-1 text-[10px] font-semibold text-slate-400">
            {points.map((pt, idx) => (
              <span
                key={idx}
                className={`truncate ${hoveredIdx === idx ? 'text-[#00ced1] font-bold' : ''}`}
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
