import React from 'react';
import { Check } from 'lucide-react';
import { ChartMeta, ChartType } from '../types';

interface ChartPreviewCardProps {
  meta: ChartMeta;
  selected: boolean;
  accentColor: string;
  onSelect: (type: ChartType) => void;
}

const MiniGraphic: React.FC<{ type: ChartType; accent: string }> = ({ type, accent }) => {
  switch (type) {
    case 'pie':
      return (
        <svg viewBox="0 0 64 44" className="w-16 h-11" aria-hidden="true">
          <circle cx="32" cy="22" r="17" fill="#CBD5E1" className="dark:fill-slate-700" />
          <path d="M32 22 L32 5 A17 17 0 0 1 48 27 Z" fill={accent} />
          <path d="M32 22 L48 27 A17 17 0 0 1 20 34 Z" fill="#0EA5E9" />
        </svg>
      );
    case 'doughnut':
      return (
        <svg viewBox="0 0 64 44" className="w-16 h-11" aria-hidden="true">
          <circle cx="32" cy="22" r="14" fill="none" stroke="#CBD5E1" className="dark:stroke-slate-700" strokeWidth="7" />
          <circle cx="32" cy="22" r="14" fill="none" stroke={accent} strokeWidth="7" strokeDasharray="44 88" transform="rotate(-90 32 22)" />
          <circle cx="32" cy="22" r="14" fill="none" stroke="#0EA5E9" strokeWidth="7" strokeDasharray="24 88" strokeDashoffset="-46" transform="rotate(-90 32 22)" />
        </svg>
      );
    case 'bar':
      return (
        <svg viewBox="0 0 64 44" className="w-16 h-11" aria-hidden="true">
          <rect x="8" y="20" width="9" height="19" rx="2" fill={accent} fillOpacity="0.55" />
          <rect x="21" y="10" width="9" height="29" rx="2" fill={accent} />
          <rect x="34" y="16" width="9" height="23" rx="2" fill="#0EA5E9" />
          <rect x="47" y="24" width="9" height="15" rx="2" fill={accent} fillOpacity="0.7" />
        </svg>
      );
    case 'horizontalBar':
      return (
        <svg viewBox="0 0 64 44" className="w-16 h-11" aria-hidden="true">
          <rect x="6" y="7" width="48" height="7" rx="2" fill={accent} />
          <rect x="6" y="18" width="34" height="7" rx="2" fill="#0EA5E9" />
          <rect x="6" y="29" width="22" height="7" rx="2" fill="#6366F1" />
        </svg>
      );
    case 'line':
      return (
        <svg viewBox="0 0 64 44" className="w-16 h-11" aria-hidden="true">
          <polyline points="6,32 19,20 32,26 45,10 58,16" fill="none" stroke={accent} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="19" cy="20" r="2.5" fill={accent} />
          <circle cx="45" cy="10" r="2.5" fill={accent} />
        </svg>
      );
    case 'area':
      return (
        <svg viewBox="0 0 64 44" className="w-16 h-11" aria-hidden="true">
          <path d="M6,34 L19,22 L32,27 L45,11 L58,17 L58,38 L6,38 Z" fill={accent} fillOpacity="0.22" />
          <polyline points="6,34 19,22 32,27 45,11 58,17" fill="none" stroke={accent} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'heatmap':
      return (
        <svg viewBox="0 0 64 44" className="w-16 h-11" aria-hidden="true">
          {[0, 1, 2, 3, 4].map((col) =>
            [0, 1, 2].map((row) => {
              const opacities = [0.2, 0.5, 0.9, 0.35, 0.75];
              const op = opacities[(col + row * 2) % opacities.length];
              return (
                <rect
                  key={`${col}-${row}`}
                  x={7 + col * 10}
                  y={7 + row * 10}
                  width="8"
                  height="8"
                  rx="2"
                  fill={accent}
                  fillOpacity={op}
                />
              );
            })
          )}
        </svg>
      );
  }
};

export const ChartPreviewCard: React.FC<ChartPreviewCardProps> = ({
  meta,
  selected,
  accentColor,
  onSelect,
}) => {
  return (
    <button
      type="button"
      onClick={() => onSelect(meta.type)}
      className={`text-left p-3.5 rounded-2xl border transition-all flex flex-col gap-2.5 ${
        selected
          ? 'border-[#10B981] bg-emerald-50/70 dark:bg-emerald-950/30'
          : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700'
      }`}
    >
      <div className="flex items-start justify-between gap-2 w-full">
        <div className="rounded-xl bg-slate-50 dark:bg-slate-800/80 p-1.5">
          <MiniGraphic type={meta.type} accent={accentColor} />
        </div>
        <div
          className={`h-6 w-6 rounded-full flex items-center justify-center border transition-colors shrink-0 ${
            selected
              ? 'bg-[#10B981] border-[#10B981] text-white'
              : 'border-slate-300 dark:border-slate-600'
          }`}
        >
          {selected && <Check size={13} />}
        </div>
      </div>
      <div>
        <div className="text-sm font-semibold text-[#1E293B] dark:text-white">
          {meta.label}
        </div>
        <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
          {meta.description}
        </div>
      </div>
    </button>
  );
};
