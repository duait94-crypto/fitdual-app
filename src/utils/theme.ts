import { FitnessMode } from '../types';

export interface ModeTheme {
  label: string;
  shortLabel: string;
  accentText: string;
  accentBg: string;
  accentBgHover: string;
  accentSoftBg: string;
  accentBorder: string;
  accentRing: string;
  gradient: string;
  barColor: string;
  chartPrimary: string;
  chartSecondary: string;
  badgeClass: string;
}

export function getModeTheme(mode: FitnessMode): ModeTheme {
  if (mode === 'bulk') {
    return {
      label: '벌크업 모드',
      shortLabel: '벌크업',
      accentText: 'text-emerald-400',
      accentBg: 'bg-emerald-500',
      accentBgHover: 'hover:bg-emerald-400',
      accentSoftBg: 'bg-emerald-500/15',
      accentBorder: 'border-emerald-500/35',
      accentRing: 'ring-emerald-500/40',
      gradient: 'from-emerald-500 to-sky-500',
      barColor: 'bg-gradient-to-r from-emerald-500 to-sky-400',
      chartPrimary: '#10b981',
      chartSecondary: '#38bdf8',
      badgeClass: 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30',
    };
  }
  return {
    label: '다이어트 모드',
    shortLabel: '다이어트',
    accentText: 'text-rose-400',
    accentBg: 'bg-rose-500',
    accentBgHover: 'hover:bg-rose-400',
    accentSoftBg: 'bg-rose-500/15',
    accentBorder: 'border-rose-500/35',
    accentRing: 'ring-rose-500/40',
    gradient: 'from-rose-500 to-purple-500',
    barColor: 'bg-gradient-to-r from-rose-500 to-purple-500',
    chartPrimary: '#f43f5e',
    chartSecondary: '#a855f7',
    badgeClass: 'bg-rose-500/15 text-rose-300 border border-rose-500/30',
  };
}
