import React from 'react';
import { CoreExerciseId, FitnessMode } from '../types';

interface Props {
  exerciseId: CoreExerciseId;
  mode: FitnessMode;
}

export const ExerciseSvg: React.FC<Props> = ({ exerciseId, mode }) => {
  const accent = mode === 'bulk' ? '#10b981' : '#f43f5e';
  const accentSoft = mode === 'bulk' ? '#38bdf8' : '#a855f7';
  const warn = '#f59e0b';

  return (
    <div className="w-full rounded-2xl bg-zinc-950/90 border border-zinc-800/80 p-3 overflow-hidden">
      {exerciseId === 'squat' && (
        <svg viewBox="0 0 320 190" className="w-full h-44" role="img" aria-label="스쿼트 자세 가이드">
          {/* Floor */}
          <line x1="20" y1="168" x2="300" y2="168" stroke="#3f3f46" strokeWidth="2" />
          {/* Spine alignment guide */}
          <line x1="110" y1="32" x2="178" y2="112" stroke={accent} strokeWidth="1.5" strokeDasharray="4 4" />
          <text x="64" y="34" fill={accent} fontSize="10" fontWeight="600">척추 중립 유지</text>
          {/* Parallel thigh guide */}
          <line x1="125" y1="112" x2="220" y2="112" stroke={accentSoft} strokeWidth="1.5" strokeDasharray="3 3" />
          <text x="206" y="106" fill={accentSoft} fontSize="10" fontWeight="600">허벅지 평행 (90°)</text>
          {/* Knee vertical line */}
          <line x1="196" y1="112" x2="196" y2="168" stroke={warn} strokeWidth="1.2" strokeDasharray="3 3" />
          <text x="204" y="156" fill={warn} fontSize="9.5">무릎 = 발끝 방향</text>

          {/* Body: Head */}
          <circle cx="130" cy="46" r="13" fill="#27272a" stroke="#e4e4e7" strokeWidth="2.5" />
          {/* Torso */}
          <line x1="134" y1="59" x2="152" y2="112" stroke="#e4e4e7" strokeWidth="7" strokeLinecap="round" />
          {/* Extended arms for balance */}
          <line x1="138" y1="68" x2="194" y2="66" stroke="#a1a1aa" strokeWidth="4.5" strokeLinecap="round" />
          {/* Thigh (parallel) */}
          <line x1="152" y1="112" x2="196" y2="112" stroke={accent} strokeWidth="7" strokeLinecap="round" />
          {/* Shin */}
          <line x1="196" y1="112" x2="184" y2="164" stroke="#e4e4e7" strokeWidth="6" strokeLinecap="round" />
          {/* Foot */}
          <line x1="180" y1="165" x2="205" y2="165" stroke="#e4e4e7" strokeWidth="5" strokeLinecap="round" />
          {/* Joints */}
          <circle cx="152" cy="112" r="4" fill={accent} />
          <circle cx="196" cy="112" r="4" fill={warn} />
        </svg>
      )}

      {exerciseId === 'pushup' && (
        <svg viewBox="0 0 320 190" className="w-full h-44" role="img" aria-label="푸쉬업 자세 가이드">
          {/* Left: Side Alignment */}
          <text x="16" y="18" fill="#a1a1aa" fontSize="10" fontWeight="600">측면 일직선 정렬</text>
          <line x1="12" y1="152" x2="198" y2="152" stroke="#3f3f46" strokeWidth="2" />
          {/* Straight alignment dashed line */}
          <line x1="34" y1="142" x2="178" y2="78" stroke={accent} strokeWidth="1.5" strokeDasharray="4 4" />
          <text x="58" y="88" fill={accent} fontSize="9.5" fontWeight="600">머리-골반-발목 일직선</text>
          {/* Body */}
          <circle cx="174" cy="76" r="10" fill="#27272a" stroke="#e4e4e7" strokeWidth="2.5" />
          <line x1="164" y1="84" x2="96" y2="114" stroke="#e4e4e7" strokeWidth="6.5" strokeLinecap="round" />
          <line x1="96" y1="114" x2="36" y2="144" stroke="#e4e4e7" strokeWidth="5.5" strokeLinecap="round" />
          {/* Arm */}
          <line x1="154" y1="90" x2="146" y2="122" stroke={accentSoft} strokeWidth="5" strokeLinecap="round" />
          <line x1="146" y1="122" x2="154" y2="150" stroke={accentSoft} strokeWidth="5" strokeLinecap="round" />
          <circle cx="96" cy="114" r="3.5" fill={accent} />

          {/* Divider */}
          <line x1="208" y1="14" x2="208" y2="176" stroke="#27272a" strokeWidth="1.5" />

          {/* Right: Top-down 45 degree elbow angle */}
          <text x="220" y="18" fill="#a1a1aa" fontSize="10" fontWeight="600">상단 시점 (팔꿈치 45°)</text>
          {/* Head */}
          <circle cx="264" cy="48" r="10" fill="#27272a" stroke="#e4e4e7" strokeWidth="2.2" />
          {/* Torso oval */}
          <rect x="252" y="62" width="24" height="58" rx="10" fill="#27272a" stroke="#e4e4e7" strokeWidth="2.2" />
          {/* Left & right arms at 45 deg */}
          <line x1="252" y1="74" x2="226" y2="96" stroke={accent} strokeWidth="5" strokeLinecap="round" />
          <line x1="276" y1="74" x2="302" y2="96" stroke={accent} strokeWidth="5" strokeLinecap="round" />
          {/* Angle arc */}
          <path d="M 276 92 A 18 18 0 0 0 289 85" fill="none" stroke={warn} strokeWidth="2" />
          <text x="276" y="114" fill={warn} fontSize="10" fontWeight="700">45° 화살표</text>
          {/* Legs */}
          <line x1="258" y1="120" x2="256" y2="164" stroke="#a1a1aa" strokeWidth="4.5" strokeLinecap="round" />
          <line x1="270" y1="120" x2="272" y2="164" stroke="#a1a1aa" strokeWidth="4.5" strokeLinecap="round" />
        </svg>
      )}

      {exerciseId === 'superman_pull' && (
        <svg viewBox="0 0 320 190" className="w-full h-44" role="img" aria-label="슈퍼맨 풀 자세 가이드">
          <line x1="20" y1="158" x2="300" y2="158" stroke="#3f3f46" strokeWidth="2" />
          {/* Pull arrows */}
          <path d="M 248 64 L 194 84" stroke={accent} strokeWidth="2" strokeDasharray="4 3" markerEnd="url(#arrow)" />
          <defs>
            <marker id="arrow" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M 0 1 L 10 5 L 0 9 z" fill={accent} />
            </marker>
          </defs>
          <text x="190" y="48" fill={accent} fontSize="10" fontWeight="600">팔꿈치를 옆구리로 당겨 W자</text>
          <text x="44" y="102" fill={accentSoft} fontSize="10" fontWeight="600">가슴 · 허벅지 살짝 띄움</text>
          {/* Head looking down */}
          <circle cx="222" cy="108" r="11" fill="#27272a" stroke="#e4e4e7" strokeWidth="2.5" />
          <text x="238" y="128" fill={warn} fontSize="9.5">시선 바닥 (목 중립)</text>
          {/* Arched prone torso */}
          <path d="M 212 114 Q 158 152 106 144" fill="none" stroke="#e4e4e7" strokeWidth="7" strokeLinecap="round" />
          {/* Lifted legs */}
          <path d="M 106 144 Q 68 136 38 122" fill="none" stroke="#e4e4e7" strokeWidth="6" strokeLinecap="round" />
          {/* Pulled back arm */}
          <line x1="200" y1="118" x2="176" y2="94" stroke={accent} strokeWidth="5.5" strokeLinecap="round" />
          <line x1="176" y1="94" x2="196" y2="82" stroke={accent} strokeWidth="5.5" strokeLinecap="round" />
          {/* Scapula highlight */}
          <circle cx="182" cy="126" r="8" fill={accent} fillOpacity="0.25" stroke={accent} strokeWidth="1.5" />
          <text x="132" y="176" fill="#a1a1aa" fontSize="9.5">등 중앙(견갑골) 1~2초 수축 집중</text>
        </svg>
      )}

      {exerciseId === 'leg_raise' && (
        <svg viewBox="0 0 320 190" className="w-full h-44" role="img" aria-label="레그레이즈 자세 가이드">
          <line x1="20" y1="158" x2="300" y2="158" stroke="#3f3f46" strokeWidth="2" />
          {/* Lower back contact highlight */}
          <rect x="112" y="148" width="46" height="10" rx="4" fill={accent} fillOpacity="0.35" stroke={accent} strokeWidth="1.5" />
          <text x="90" y="176" fill={accent} fontSize="10" fontWeight="700">★ 허리 바닥 완전 밀착</text>

          {/* Range arc from 20 deg to 90 deg */}
          <path d="M 248 130 A 84 84 0 0 0 166 64" fill="none" stroke={accentSoft} strokeWidth="2" strokeDasharray="4 3" />
          <text x="218" y="64" fill={accentSoft} fontSize="10" fontWeight="600">90° → 15~20° 제어</text>

          {/* Head */}
          <circle cx="64" cy="144" r="11" fill="#27272a" stroke="#e4e4e7" strokeWidth="2.5" />
          {/* Flat torso */}
          <line x1="76" y1="148" x2="162" y2="148" stroke="#e4e4e7" strokeWidth="7" strokeLinecap="round" />
          {/* Hands under hips */}
          <line x1="94" y1="152" x2="154" y2="154" stroke="#a1a1aa" strokeWidth="4" strokeLinecap="round" />
          {/* Ghost lowered leg (20 deg) */}
          <line x1="162" y1="148" x2="258" y2="124" stroke="#52525b" strokeWidth="5.5" strokeDasharray="4 4" strokeLinecap="round" />
          {/* Active raised leg */}
          <line x1="162" y1="148" x2="176" y2="54" stroke={accent} strokeWidth="6.5" strokeLinecap="round" />
          <circle cx="162" cy="148" r="4" fill={warn} />
        </svg>
      )}

      {exerciseId === 'mountain_climber' && (
        <svg viewBox="0 0 320 190" className="w-full h-44" role="img" aria-label="슬로우 마운틴 클라이머 자세 가이드">
          <line x1="20" y1="162" x2="300" y2="162" stroke="#3f3f46" strokeWidth="2" />
          {/* Shoulder over wrist guide */}
          <line x1="226" y1="68" x2="226" y2="162" stroke={accentSoft} strokeWidth="1.5" strokeDasharray="3 3" />
          <text x="234" y="102" fill={accentSoft} fontSize="9.5" fontWeight="600">어깨-손목 수직</text>
          {/* Back alignment */}
          <line x1="68" y1="146" x2="240" y2="62" stroke={accent} strokeWidth="1.4" strokeDasharray="4 4" />
          <text x="72" y="54" fill={accent} fontSize="10" fontWeight="600">엉덩이 들리지 않게 코어 고정</text>

          {/* Head */}
          <circle cx="246" cy="68" r="10.5" fill="#27272a" stroke="#e4e4e7" strokeWidth="2.5" />
          {/* Torso */}
          <line x1="234" y1="74" x2="140" y2="108" stroke="#e4e4e7" strokeWidth="7" strokeLinecap="round" />
          {/* Supporting arm */}
          <line x1="226" y1="78" x2="226" y2="158" stroke="#e4e4e7" strokeWidth="5.5" strokeLinecap="round" />
          {/* Extended back leg */}
          <line x1="140" y1="108" x2="54" y2="158" stroke="#a1a1aa" strokeWidth="5.5" strokeLinecap="round" />
          {/* Driven knee to chest */}
          <line x1="140" y1="108" x2="188" y2="122" stroke={accent} strokeWidth="6.5" strokeLinecap="round" />
          <line x1="188" y1="122" x2="168" y2="150" stroke={accent} strokeWidth="5.5" strokeLinecap="round" />
          {/* Drive arrow */}
          <path d="M 164 134 Q 186 136 202 114" fill="none" stroke={warn} strokeWidth="2" strokeDasharray="3 2" />
          <text x="122" y="178" fill={warn} fontSize="9.5" fontWeight="600">반동 없이 무릎을 가슴으로 천천히 당김</text>
        </svg>
      )}

      {exerciseId === 'plank' && (
        <svg viewBox="0 0 320 190" className="w-full h-44" role="img" aria-label="플랭크 자세 가이드">
          <line x1="20" y1="158" x2="300" y2="158" stroke="#3f3f46" strokeWidth="2" />
          {/* Full body straight alignment */}
          <line x1="46" y1="144" x2="258" y2="90" stroke={accent} strokeWidth="1.8" strokeDasharray="5 4" />
          <text x="86" y="70" fill={accent} fontSize="10.5" fontWeight="700">귀 — 어깨 — 골반 — 발목 완벽 일직선</text>

          {/* Elbow vertical line */}
          <line x1="224" y1="98" x2="224" y2="158" stroke={accentSoft} strokeWidth="1.4" strokeDasharray="3 3" />
          <text x="234" y="138" fill={accentSoft} fontSize="9.5" fontWeight="600">팔꿈치 90°</text>

          {/* Head */}
          <circle cx="252" cy="96" r="10.5" fill="#27272a" stroke="#e4e4e7" strokeWidth="2.5" />
          {/* Torso */}
          <line x1="240" y1="100" x2="146" y2="120" stroke="#e4e4e7" strokeWidth="7.5" strokeLinecap="round" />
          {/* Legs */}
          <line x1="146" y1="120" x2="52" y2="152" stroke="#e4e4e7" strokeWidth="6" strokeLinecap="round" />
          {/* Forearm support */}
          <line x1="224" y1="104" x2="224" y2="154" stroke={accentSoft} strokeWidth="5.5" strokeLinecap="round" />
          <line x1="224" y1="154" x2="258" y2="154" stroke={accentSoft} strokeWidth="5.5" strokeLinecap="round" />
          {/* Core brace highlight */}
          <ellipse cx="164" cy="116" rx="18" ry="8" fill={warn} fillOpacity="0.28" stroke={warn} strokeWidth="1.5" />
          <text x="116" y="176" fill={warn} fontSize="9.5" fontWeight="600">복부 · 둔근 힘 유지 (허리 꺾임 금지)</text>
        </svg>
      )}
    </div>
  );
};
