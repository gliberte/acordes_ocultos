import React from 'react';
import {
  AbsoluteFill,
  Audio,
  Easing,
  Img,
  Sequence,
  Video,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig
} from 'remotion';
import {HeaderTheme, StoryData, StorySchema} from './types';

// Interruptor estacional global del encabezado:
// - 'default'          -> Encabezado regular
// - 'christmas-lights' -> Alternativa 1: Escarcha & Micro-Luces Cálidas
// - 'christmas-holly'  -> Alternativa 2: Guirnalda de Pino & Muérdago
// - 'christmas-sleigh' -> Alternativa 3: Nochebuena en Movimiento (Trineo & Estela)
// - 'christmas-hybrid' -> Alternativa 4: Híbrida Editorial (Luces + Pino + Muérdago + Nieve)
export const ACTIVE_HEADER_THEME: HeaderTheme = 'christmas-sleigh';

const assetSrc = (src?: string) => {
  if (!src) {
    return undefined;
  }

  if (src.startsWith('http') || src.startsWith('data:')) {
    return src;
  }

  return staticFile(src);
};

const fitText = (text: string, max = 92) => {
  if (text.length <= max) {
    return text;
  }

  return `${text.slice(0, max - 1).trim()}...`;
};

const legacySegments = (story: StoryData) => {
  if (story.segments?.length) {
    return story.segments;
  }

  if (story.scenes?.length) {
    return story.scenes.map((s, index) => ({
      start: s.start,
      end: s.end,
      text: s.text,
      assetIndex: s.assetIndex ?? index
    }));
  }

  const lines = [story.hook, ...story.beats, story.outro];
  const segmentDuration = story.durationSeconds / lines.length;
  return lines.map((text, index) => ({
    start: index * segmentDuration,
    end:
      index === lines.length - 1
        ? story.durationSeconds
        : (index + 1) * segmentDuration,
    text,
    assetIndex: index % story.assets.length
  }));
};

const timelineVisuals = (story: StoryData) => {
  if (story.visuals?.length) {
    return story.visuals;
  }

  if (story.clip?.src) {
    const clipStart = story.clip.startSecond;
    const clipEnd = story.clip.startSecond + story.clip.durationSeconds;
    const fromIndex = story.clip.transitionFromAssetIndex ?? Math.floor(story.assets.length / 2) - 1;
    const toIndex = story.clip.transitionToAssetIndex ?? fromIndex + 1;
    const beforeAssets = story.assets.slice(0, Math.max(fromIndex + 1, 1));
    const afterAssets = story.assets.slice(Math.min(toIndex, story.assets.length - 1));
    const beforeDuration = clipStart / beforeAssets.length;
    const afterDuration = (story.durationSeconds - clipEnd) / Math.max(afterAssets.length, 1);
    const beforeVisuals = beforeAssets.map((asset, index) => ({
      start: index * beforeDuration,
      end: index === beforeAssets.length - 1 ? clipStart : (index + 1) * beforeDuration,
      src: asset.src,
      type: 'image' as const,
      role: 'scene' as const
    }));
    const afterVisuals = afterAssets.map((asset, index) => ({
      start: clipEnd + index * afterDuration,
      end:
        index === afterAssets.length - 1
          ? story.durationSeconds
          : clipEnd + (index + 1) * afterDuration,
      src: asset.src,
      type: 'image' as const,
      role: 'scene' as const
    }));

    return [
      ...beforeVisuals,
      {
        start: clipStart,
        end: clipEnd,
        src: story.clip.src,
        type: 'video' as const,
        role: 'transition' as const
      },
      ...afterVisuals
    ];
  }

  if (story.scenes?.length && story.scenes.every((s) => s.asset)) {
    return story.scenes.map((s) => ({
      start: s.start,
      end: s.end,
      src: s.asset!,
      type: 'image' as const,
      role: 'scene' as const
    }));
  }

  return legacySegments(story).map((segment, index) => ({
    start: segment.start,
    end: segment.end,
    src: story.assets[(segment.assetIndex ?? index) % story.assets.length].src,
    type: 'image' as const
  }));
};

const sameSecond = (left: number, right: number) => Math.abs(left - right) < 0.001;

const hasSubtitleStartAt = (segments: ReturnType<typeof legacySegments>, second: number) =>
  segments.some((segment) => sameSecond(segment.start, second));

const hasSubtitleEndAt = (segments: ReturnType<typeof legacySegments>, second: number) =>
  segments.some((segment) => sameSecond(segment.end, second));

const visualOpacity = (
  frame: number,
  durationInFrames: number,
  fadeIn: boolean,
  fadeOut: boolean
) => {
  const inOpacity = fadeIn
    ? interpolate(frame, [0, 12], [0, 1], {
        extrapolateLeft: 'clamp',
        extrapolateRight: 'clamp'
      })
    : 1;
  const outOpacity = fadeOut
    ? interpolate(
        frame,
        [Math.max(durationInFrames - 12, 13), durationInFrames],
        [1, 0],
        {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}
      )
    : 1;

  return Math.min(inOpacity, outOpacity);
};

const MiniEqualizer: React.FC<{color: string; glow: string}> = ({color, glow}) => {
  const frame = useCurrentFrame();
  const bars = [0, 1, 2, 3];
  return (
    <div style={{display: 'flex', alignItems: 'flex-end', gap: 4, height: 22}}>
      {bars.map((i) => {
        const height = 7 + Math.abs(Math.sin(frame * 0.24 + i * 1.45)) * 14;
        return (
          <span
            key={i}
            style={{
              width: 4,
              height,
              borderRadius: 3,
              background: color,
              boxShadow: `0 0 10px ${glow}`
            }}
          />
        );
      })}
    </div>
  );
};

const HeaderSnowfall: React.FC<{
  count?: number;
  frame: number;
  blizzard?: boolean;
}> = ({count = 14, frame, blizzard = false}) => {
  const total = blizzard ? 28 : count;
  return (
    <div
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        height: 275,
        overflow: 'hidden',
        pointerEvents: 'none',
        zIndex: 42,
        WebkitMaskImage:
          'linear-gradient(180deg, rgba(0,0,0,1) 0%, rgba(0,0,0,0.82) 64%, rgba(0,0,0,0) 100%)',
        maskImage:
          'linear-gradient(180deg, rgba(0,0,0,1) 0%, rgba(0,0,0,0.82) 64%, rgba(0,0,0,0) 100%)'
      }}
    >
      {/* Brisa helada ultra sutil en diagonal cuando la ventisca está activa */}
      {blizzard ? (
        <svg
          width="1080"
          height="260"
          viewBox="0 0 1080 260"
          style={{
            position: 'absolute',
            inset: 0,
            opacity: 0.22,
            pointerEvents: 'none'
          }}
        >
          <defs>
            <linearGradient id="wind-wisp-a" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="rgba(224,242,254,0)" />
              <stop offset="50%" stopColor="rgba(240,249,255,0.22)" />
              <stop offset="100%" stopColor="rgba(224,242,254,0)" />
            </linearGradient>
          </defs>
          {[0, 1, 2].map((w) => {
            const shift = ((frame * (1.8 + w * 0.5) + w * 380) % 1480) - 400;
            const wy = 46 + w * 58;
            return (
              <path
                key={`wisp-${w}`}
                d={`M ${shift} ${wy} Q ${shift + 170} ${wy - 14} ${shift + 340} ${wy + 8}`}
                fill="none"
                stroke="url(#wind-wisp-a)"
                strokeWidth={14 + w * 4}
                strokeLinecap="round"
                style={{filter: 'blur(9px)'}}
              />
            );
          })}
        </svg>
      ) : null}

      {Array.from({length: total}).map((_, i) => {
        const isFineFlake = blizzard && i >= 12;
        const speedY = isFineFlake ? 0.65 + (i % 4) * 0.2 : 0.55 + (i % 4) * 0.22;
        const windSpeedX = blizzard ? (isFineFlake ? 1.55 : 1.15) + (i % 3) * 0.35 : 0;
        const rawX = blizzard
          ? ((i * 89 + frame * windSpeedX) % 1140) - 30
          : undefined;
        const baseX = ((i * 73 + 19) % 94) + 3;
        const sway = Math.sin(frame / 26 + i * 1.7) * (blizzard ? 6 : 10);
        const y = ((frame * speedY + i * 43) % 280) - 10;
        const r = isFineFlake ? 1.1 + (i % 3) * 0.55 : 1.9 + (i % 3) * 0.95;
        const alpha = isFineFlake
          ? 0.14 + (i % 4) * 0.055
          : (blizzard ? 0.24 : 0.32) + (i % 4) * 0.09;

        return (
          <span
            key={`snow-${i}`}
            style={{
              position: 'absolute',
              left: blizzard ? (rawX ?? 0) + sway : `calc(${baseX}% + ${sway}px)`,
              top: y,
              width: blizzard && isFineFlake ? r * 2.4 : r * 2,
              height: r * 2,
              borderRadius: 999,
              background: '#ffffff',
              opacity: alpha,
              transform: blizzard && isFineFlake ? 'rotate(18deg)' : undefined,
              filter: isFineFlake ? 'blur(0.6px)' : undefined,
              boxShadow: isFineFlake
                ? '0 0 4px rgba(224,242,254,0.45)'
                : '0 0 6px rgba(224,242,254,0.8)'
            }}
          />
        );
      })}
    </div>
  );
};

const ChristmasLightStrand: React.FC<{
  side: 'left' | 'right';
  expand: number;
  frame: number;
}> = ({side, expand, frame}) => {
  const bulbs = [
    {x: 34, y: 17, color: '#ffd166', glow: '#f59e0b'},
    {x: 82, y: 24, color: '#fff3d6', glow: '#fef08a'},
    {x: 132, y: 27, color: '#f43f5e', glow: '#fb7185'},
    {x: 184, y: 25, color: '#ffd166', glow: '#f59e0b'},
    {x: 236, y: 20, color: '#34d399', glow: '#6ee7b7'},
    {x: 286, y: 16, color: '#fff3d6', glow: '#fde68a'},
    {x: 330, y: 13, color: '#ffd166', glow: '#f59e0b'}
  ];

  return (
    <div
      style={{
        width: `${34 * expand}%`,
        height: 44,
        overflow: 'visible',
        transform: side === 'right' ? 'scaleX(-1)' : undefined,
        opacity: expand
      }}
    >
      <svg
        width="100%"
        height="44"
        viewBox="0 0 360 44"
        preserveAspectRatio="none"
        style={{overflow: 'visible'}}
      >
        <defs>
          <linearGradient id={`wire-${side}`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="rgba(255,215,128,0.12)" />
            <stop offset="35%" stopColor="rgba(255,224,150,0.55)" />
            <stop offset="100%" stopColor="rgba(255,224,150,0.85)" />
          </linearGradient>
        </defs>
        {/* Cable catenario fino con sutil toque de escarcha */}
        <path
          d="M 4 12 Q 150 32 356 12"
          fill="none"
          stroke={`url(#wire-${side})`}
          strokeWidth="1.8"
          strokeLinecap="round"
        />
        <path
          d="M 110 22 Q 160 27 210 22"
          fill="none"
          stroke="rgba(255,255,255,0.45)"
          strokeWidth="1.2"
          strokeLinecap="round"
        />
        {bulbs.map((b, idx) => {
          const twinkle =
            0.58 + 0.42 * Math.sin(frame / 11 + idx * 1.45 + (side === 'right' ? 2.1 : 0));
          return (
            <g key={`bulb-${side}-${idx}`}>
              <circle
                cx={b.x}
                cy={b.y + 4}
                r={9.5}
                fill={b.glow}
                opacity={twinkle * 0.34}
              />
              <rect
                x={b.x - 1.6}
                y={b.y - 1.5}
                width={3.2}
                height={3.2}
                rx={0.8}
                fill="#4b5563"
              />
              <ellipse
                cx={b.x}
                cy={b.y + 4.5}
                rx={2.7}
                ry={3.8}
                fill={b.color}
                opacity={0.75 + twinkle * 0.25}
              />
              <circle
                cx={b.x - 0.7}
                cy={b.y + 3.2}
                r={0.9}
                fill="#ffffff"
                opacity={0.85}
              />
            </g>
          );
        })}
      </svg>
    </div>
  );
};

const PineGarlandBranch: React.FC<{
  side: 'left' | 'right';
  expand: number;
  frame: number;
}> = ({side, expand, frame}) => {
  const needles = [
    28, 46, 66, 86, 108, 130, 152, 174, 196, 218, 240, 262, 284, 306, 326
  ];
  const lights = [
    {x: 74, y: 20},
    {x: 146, y: 23},
    {x: 222, y: 20},
    {x: 294, y: 17}
  ];
  const berries = [
    {x: 112, y: 22},
    {x: 188, y: 21},
    {x: 264, y: 18}
  ];

  return (
    <div
      style={{
        width: `${34 * expand}%`,
        height: 44,
        overflow: 'visible',
        transform: side === 'right' ? 'scaleX(-1)' : undefined,
        opacity: expand
      }}
    >
      <svg
        width="100%"
        height="44"
        viewBox="0 0 360 44"
        preserveAspectRatio="none"
        style={{overflow: 'visible'}}
      >
        <defs>
          <linearGradient id={`pine-stem-${side}`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="rgba(22,101,52,0.1)" />
            <stop offset="28%" stopColor="#166534" />
            <stop offset="100%" stopColor="#14532d" />
          </linearGradient>
        </defs>
        {/* Tallo principal de pino */}
        <path
          d="M 8 19 Q 175 26 354 16"
          fill="none"
          stroke={`url(#pine-stem-${side})`}
          strokeWidth="3.2"
          strokeLinecap="round"
        />
        {/* Agujas estilizadas de pino más frondosas y naturales */}
        {needles.map((nx, idx) => {
          const baseY = 19 + Math.sin((nx / 360) * Math.PI) * 3.5;
          const op = nx < 55 ? 0.42 : 0.92;
          return (
            <g key={`n-${side}-${idx}`} opacity={op}>
              <line
                x1={nx}
                y1={baseY}
                x2={nx - 12}
                y2={baseY - 9}
                stroke={idx % 2 === 0 ? '#15803d' : '#166534'}
                strokeWidth="2.2"
                strokeLinecap="round"
              />
              <line
                x1={nx - 5}
                y1={baseY}
                x2={nx - 16}
                y2={baseY - 6}
                stroke="#14532d"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
              <line
                x1={nx}
                y1={baseY}
                x2={nx - 10}
                y2={baseY + 9}
                stroke={idx % 2 === 0 ? '#14532d' : '#15803d'}
                strokeWidth="2.2"
                strokeLinecap="round"
              />
              <line
                x1={nx - 5}
                y1={baseY}
                x2={nx - 15}
                y2={baseY + 6}
                stroke="#166534"
                strokeWidth="1.7"
                strokeLinecap="round"
              />
              {idx % 2 === 0 ? (
                <line
                  x1={nx - 3}
                  y1={baseY - 4}
                  x2={nx - 10}
                  y2={baseY - 8}
                  stroke="rgba(240,249,255,0.58)"
                  strokeWidth="1.2"
                  strokeLinecap="round"
                />
              ) : null}
            </g>
          );
        })}
        {/* Pequeñas bayas rojas de acebo */}
        {berries.map((b, idx) => (
          <g key={`berry-${side}-${idx}`}>
            <circle cx={b.x} cy={b.y} r="3.2" fill="#dc2626" />
            <circle cx={b.x + 4.4} cy={b.y + 1.8} r="2.6" fill="#b91c1c" />
            <circle cx={b.x - 0.8} cy={b.y - 1} r="0.9" fill="#fecaca" />
          </g>
        ))}
        {/* Micro-luces doradas entrelazadas */}
        {lights.map((l, idx) => {
          const glow = 0.55 + 0.45 * Math.sin(frame / 13 + idx * 1.9);
          return (
            <g key={`plight-${side}-${idx}`}>
              <circle cx={l.x} cy={l.y} r="8" fill="#f59e0b" opacity={glow * 0.35} />
              <circle cx={l.x} cy={l.y} r="2.6" fill="#fef3c7" opacity={0.85 + glow * 0.15} />
            </g>
          );
        })}
      </svg>
    </div>
  );
};

const SleighSilhouettePass: React.FC<{frame: number}> = ({frame}) => {
  // Cruce lento y elegante cada 22 segundos (660 frames), visible en el tramo [20..420]
  const cycle = frame % 660;
  const progress = interpolate(cycle, [20, 420], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp'
  });
  const fade =
    interpolate(cycle, [20, 65], [0, 1], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp'
    }) *
    interpolate(cycle, [365, 420], [1, 0], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp'
    });

  if (fade <= 0.01) return null;

  const x = interpolate(progress, [0, 1], [-180, 1140]);
  const y = 78 - Math.sin(progress * Math.PI) * 28 + Math.sin(frame / 14) * 2.5;
  const tilt = interpolate(progress, [0, 0.5, 1], [-6, -2, 4]);

  const sparkles = [
    {dx: -18, dy: 14, r: 2.2, phase: 0},
    {dx: -36, dy: 19, r: 1.7, phase: 1.2},
    {dx: -58, dy: 15, r: 2.0, phase: 2.4},
    {dx: -82, dy: 21, r: 1.4, phase: 0.7},
    {dx: -106, dy: 18, r: 1.1, phase: 1.9}
  ];

  return (
    <div
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        height: 155,
        overflow: 'hidden',
        pointerEvents: 'none',
        zIndex: 43
      }}
    >
      <div
        style={{
          position: 'absolute',
          left: x,
          top: y,
          transform: `rotate(${tilt}deg)`,
          opacity: fade * 0.82,
          filter: 'drop-shadow(0 0 8px rgba(253, 224, 71, 0.55))'
        }}
      >
        <svg width="160" height="44" viewBox="-120 0 280 44" style={{overflow: 'visible'}}>
          {/* Estela sutil de polvo estelar dorado */}
          {sparkles.map((sp, i) => {
            const tw = 0.45 + 0.55 * Math.sin(frame / 7 + sp.phase);
            return (
              <circle
                key={`spark-${i}`}
                cx={sp.dx}
                cy={sp.dy}
                r={sp.r}
                fill="#fef3c7"
                opacity={tw * 0.75}
              />
            );
          })}
          {/* Trineo estilizado en dorado champán */}
          <path
            d="M 2 28 C 12 32, 34 32, 44 26 L 48 16 C 40 18, 30 19, 24 14 C 19 10, 12 10, 6 14 L 10 24 Z"
            fill="#fde68a"
          />
          {/* Patín curvo del trineo */}
          <path
            d="M -2 31 C 12 35, 38 35, 52 28 C 56 26, 58 23, 55 21"
            fill="none"
            stroke="#fef3c7"
            strokeWidth="2"
            strokeLinecap="round"
          />
          {/* Riendas sutiles */}
          <path
            d="M 46 18 Q 72 22 104 16 M 46 20 Q 84 23 136 15"
            fill="none"
            stroke="rgba(254, 243, 199, 0.65)"
            strokeWidth="1"
          />
          {/* Reno trasero */}
          <g transform="translate(88, 12) scale(0.95)">
            <ellipse cx="12" cy="10" rx="10" ry="4.5" fill="#fde68a" />
            <path
              d="M 19 8 L 24 2 L 29 3 L 26 6 L 22 10 Z"
              fill="#fde68a"
            />
            <path
              d="M 24 2 L 23 -3 M 24 0 L 27 -3"
              stroke="#fef3c7"
              strokeWidth="1.2"
              strokeLinecap="round"
            />
            <path
              d="M 6 13 L 2 20 M 10 13 L 12 20 M 17 13 L 21 19 M 19 12 L 25 17"
              stroke="#fde68a"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
          </g>
          {/* Reno guía delantero */}
          <g transform="translate(124, 9)">
            <ellipse cx="12" cy="10" rx="10" ry="4.5" fill="#fef3c7" />
            <path
              d="M 19 8 L 24 2 L 29 3 L 26 6 L 22 10 Z"
              fill="#fef3c7"
            />
            <path
              d="M 24 2 L 23 -3 M 24 0 L 27 -3"
              stroke="#ffffff"
              strokeWidth="1.2"
              strokeLinecap="round"
            />
            <path
              d="M 6 13 L 2 20 M 10 13 L 12 20 M 17 13 L 21 19 M 19 12 L 25 17"
              stroke="#fef3c7"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
            {/* Nariz roja diminuta de Rodolfo */}
            <circle cx="29.5" cy="3.5" r="1.4" fill="#fb7185" />
          </g>
        </svg>
      </div>
    </div>
  );
};

const ChannelLogo: React.FC<{
  brand?: string;
  size?: number;
  headerTheme?: HeaderTheme;
}> = ({brand, size = 228, headerTheme = ACTIVE_HEADER_THEME}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();

  const drop = spring({
    frame,
    fps,
    config: {damping: 15, stiffness: 100}
  });

  const lineExpand = interpolate(frame, [6, 26], [0, 1], {
    easing: Easing.out(Easing.cubic),
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp'
  });

  const orbitA = (frame * 1.4) % 360;
  const orbitB = (-frame * 0.9) % 360;
  const floatY = Math.sin(frame / 20) * 3;
  const microPulse = 1 + Math.sin(frame / 14) * 0.018;
  const entryOpacity = interpolate(frame, [0, 10], [0, 1], {extrapolateRight: 'clamp'});

  const logoFile =
    brand === 'secret-chords'
      ? 'brand/secret-chords-logo.png'
      : 'brand/acordes-ocultos-logo-transparente.png';

  const isLights = headerTheme === 'christmas-lights';
  const isHolly = headerTheme === 'christmas-holly';
  const isSleigh = headerTheme === 'christmas-sleigh';
  const isHybrid = headerTheme === 'christmas-hybrid';
  const isChristmas = isLights || isHolly || isSleigh || isHybrid;
  const showHollySprig = isHolly || isHybrid || isSleigh;

  const orbitAColor = isChristmas
    ? 'rgba(255, 215, 128, 0.78)'
    : 'rgba(0, 229, 255, 0.58)';

  const orbitBColor =
    isHolly
      ? 'rgba(220, 38, 38, 0.52)'
      : isChristmas
        ? 'rgba(224, 242, 254, 0.65)'
        : 'rgba(255, 46, 159, 0.5)';

  return (
    <>
      <div
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          height: 290,
          background:
            'linear-gradient(180deg, rgba(5,6,10,0.86) 0%, rgba(5,6,10,0.42) 64%, rgba(5,6,10,0) 100%)',
          pointerEvents: 'none',
          zIndex: 40
        }}
      />

      {isChristmas ? (
        <HeaderSnowfall
          count={isLights ? 15 : 11}
          frame={frame}
          blizzard={isSleigh}
        />
      ) : null}

      {isSleigh ? <SleighSilhouettePass frame={frame} /> : null}

      {/* Líneas simétricas laterales alineadas con la zona media del logo */}
      <div
        style={{
          position: 'absolute',
          top: isChristmas ? 132 : 148,
          left: 52,
          right: 52,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          pointerEvents: 'none',
          zIndex: 45
        }}
      >
        {isLights || isHybrid || isSleigh ? (
          <>
            <ChristmasLightStrand side="left" expand={lineExpand} frame={frame} />
            <ChristmasLightStrand side="right" expand={lineExpand} frame={frame} />
          </>
        ) : isHolly ? (
          <>
            <PineGarlandBranch side="left" expand={lineExpand} frame={frame} />
            <PineGarlandBranch side="right" expand={lineExpand} frame={frame} />
          </>
        ) : (
          <>
            <div
              style={{
                width: `${34 * lineExpand}%`,
                height: 2,
                background:
                  'linear-gradient(90deg, rgba(0,229,255,0) 0%, rgba(0,229,255,0.65) 100%)'
              }}
            />
            <div
              style={{
                width: `${34 * lineExpand}%`,
                height: 2,
                background:
                  'linear-gradient(270deg, rgba(255,46,159,0) 0%, rgba(255,46,159,0.65) 100%)'
              }}
            />
          </>
        )}
      </div>

      {/* Contenedor central del logo transparente con órbita */}
      <div
        style={{
          position: 'absolute',
          top: 18,
          left: '50%',
          width: size,
          height: size,
          transform: `translateX(-50%) translateY(${
            interpolate(drop, [0, 1], [-36, 0]) + floatY
          }px) scale(${microPulse})`,
          opacity: entryOpacity,
          pointerEvents: 'none',
          zIndex: 50
        }}
      >
        <svg
          width={size}
          height={size}
          viewBox="0 0 228 228"
          style={{
            position: 'absolute',
            inset: 0,
            overflow: 'visible'
          }}
        >
          <g transform={`rotate(${orbitA} 114 134)`}>
            <circle
              cx="114"
              cy="134"
              r="76"
              fill="none"
              stroke={orbitAColor}
              strokeWidth="2.2"
              strokeDasharray="65 180 35 180"
              strokeLinecap="round"
            />
            {isChristmas ? (
              <path
                d="M114 53 L116 57 L120 58 L116 59 L114 63 L112 59 L108 58 L112 57 Z"
                fill="#fffbeb"
                opacity="0.9"
              />
            ) : null}
          </g>
          <g transform={`rotate(${orbitB} 114 134)`}>
            <circle
              cx="114"
              cy="134"
              r="84"
              fill="none"
              stroke={orbitBColor}
              strokeWidth="1.8"
              strokeDasharray="45 220"
              strokeLinecap="round"
            />
          </g>
        </svg>

        <Img
          src={staticFile(logoFile)}
          style={{
            position: 'relative',
            width: '100%',
            height: '100%',
            objectFit: 'contain',
            filter: 'drop-shadow(0 10px 22px rgba(0,0,0,0.9))'
          }}
        />

        {/* Capa navideña sutil sobre el logo: nieve leve y/o ramillete de muérdago */}
        {isChristmas ? (
          <svg
            width={size}
            height={size}
            viewBox="0 0 228 228"
            style={{
              position: 'absolute',
              inset: 0,
              overflow: 'visible',
              pointerEvents: 'none'
            }}
          >
            {/* Nieve levemente acumulada posada directamente sobre el borde superior de ACORDES */}
            <defs>
              <linearGradient id="logo-snow-grad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="100%" stopColor="#dbeafe" />
              </linearGradient>
            </defs>
            <g filter="drop-shadow(0 2px 3px rgba(15,23,42,0.8))">
              <path
                d="M 46 39 C 53 33, 66 33, 74 37 C 81 34, 92 34, 99 38 C 103 37, 108 38, 109 41 C 96 42, 60 42, 46 39 Z"
                fill="url(#logo-snow-grad)"
                opacity="0.94"
              />
              <path
                d="M 122 39 C 131 33, 146 33, 155 37 C 164 34, 175 35, 182 40 C 170 42, 136 42, 122 39 Z"
                fill="url(#logo-snow-grad)"
                opacity="0.92"
              />
            </g>

            {/* Ramillete discreto de muérdago/acebo para Alternativas 2 y 4 */}
            {showHollySprig ? (
              <g
                transform="translate(154, 72) rotate(14)"
                filter="drop-shadow(0 3px 6px rgba(0,0,0,0.85))"
              >
                {/* Hoja izquierda */}
                <path
                  d="M 0 12 C -14 2, -24 6, -32 16 C -22 18, -16 24, -10 26 C -4 23, 0 18, 0 12 Z"
                  fill="#15803d"
                  stroke="#052e16"
                  strokeWidth="1"
                />
                <path
                  d="M -2 13 L -24 16"
                  stroke="#86efac"
                  strokeWidth="0.9"
                  opacity="0.55"
                />
                {/* Hoja derecha */}
                <path
                  d="M 4 11 C 16 -2, 28 -2, 36 8 C 28 14, 24 22, 16 24 C 10 21, 6 16, 4 11 Z"
                  fill="#166534"
                  stroke="#052e16"
                  strokeWidth="1"
                />
                <path
                  d="M 6 12 L 28 10"
                  stroke="#86efac"
                  strokeWidth="0.9"
                  opacity="0.5"
                />
                {/* Tres bayas rojas con brillo */}
                <circle cx="2" cy="14" r="5.2" fill="#dc2626" />
                <circle cx="-4" cy="19" r="4.6" fill="#b91c1c" />
                <circle cx="8" cy="19" r="4.6" fill="#ef4444" />
                <circle cx="0.5" cy="12.4" r="1.4" fill="#fecaca" />
                <circle cx="6.6" cy="17.5" r="1.2" fill="#fecaca" />
                {/* Toque mínimo de nieve sobre las hojas */}
                <path
                  d="M 10 5 C 16 2, 23 2, 28 6 C 22 7, 15 7, 10 5 Z"
                  fill="rgba(255,255,255,0.86)"
                />
              </g>
            ) : null}
          </svg>
        ) : null}
      </div>
    </>
  );
};

const MusicBadge: React.FC<{story: StoryData; headerTheme?: HeaderTheme}> = ({
  story,
  headerTheme = ACTIVE_HEADER_THEME
}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const currentSec = frame / fps;
  const activeTrack = story.music.tracks?.find(
    (t) => currentSec >= t.start && currentSec < t.end
  );
  const displayTitle = activeTrack ? activeTrack.title : story.music.title;
  const lineExpand = interpolate(frame, [6, 26], [0, 1], {
    easing: Easing.out(Easing.cubic),
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp'
  });

  const isChristmas = headerTheme !== 'default';
  const eqColor = isChristmas ? '#fbbf24' : '#00e5ff';
  const eqGlow = isChristmas ? '#f59e0b' : '#00e5ff';

  return (
    <div
      style={{
        position: 'absolute',
        top: 170,
        left: 56,
        right: 56,
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        color: story.palette.paper,
        fontFamily: 'Inter, Arial, sans-serif',
        fontSize: 25,
        fontWeight: 800,
        letterSpacing: 0,
        opacity: lineExpand,
        textShadow: '0 3px 16px rgba(0,0,0,0.95)',
        zIndex: 48
      }}
    >
      <div style={{position: 'relative', maxWidth: 330}}>
        {isChristmas ? (
          <svg
            width="86"
            height="9"
            viewBox="0 0 86 9"
            style={{
              position: 'absolute',
              top: -2,
              left: 1,
              pointerEvents: 'none',
              filter: 'drop-shadow(0 1px 2px rgba(0,0,0,0.8))'
            }}
          >
            <path
              d="M 1 6 C 10 1, 25 1, 35 5 C 45 2, 60 2, 70 5 C 76 3, 81 4, 84 6 C 65 8, 20 8, 1 6 Z"
              fill="rgba(241, 248, 255, 0.9)"
            />
          </svg>
        ) : null}
        <span>{story.artist}</span>
      </div>
      <div
        style={{
          position: 'relative',
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          maxWidth: 350,
          justifyContent: 'flex-end'
        }}
      >
        {isChristmas ? (
          <svg
            width="92"
            height="9"
            viewBox="0 0 92 9"
            style={{
              position: 'absolute',
              top: -2,
              right: 2,
              pointerEvents: 'none',
              filter: 'drop-shadow(0 1px 2px rgba(0,0,0,0.8))'
            }}
          >
            <path
              d="M 3 6 C 14 2, 32 2, 44 5 C 56 1, 74 1, 89 6 C 68 8, 22 8, 3 6 Z"
              fill="rgba(241, 248, 255, 0.9)"
            />
          </svg>
        ) : null}
        <MiniEqualizer color={eqColor} glow={eqGlow} />
        <span>{fitText(displayTitle, 24)}</span>
      </div>
    </div>
  );
};

const Particles: React.FC<{palette: StoryData['palette']; seed: number}> = ({
  palette,
  seed
}) => {
  const frame = useCurrentFrame();

  return (
    <AbsoluteFill style={{pointerEvents: 'none'}}>
      {Array.from({length: 26}).map((_, index) => {
        const left = (index * 37 + seed * 13) % 100;
        const size = 3 + ((index + seed) % 5);
        const baseTop = (index * 71 + seed * 17) % 118;
        const drift = interpolate(frame % 180, [0, 180], [0, -170]);
        const opacity = 0.16 + ((index + seed) % 6) * 0.045;

        return (
          <span
            key={`${seed}-${index}`}
            style={{
              position: 'absolute',
              left: `${left}%`,
              top: baseTop * 16 + drift,
              width: size,
              height: size,
              borderRadius: 999,
              background: index % 3 === 0 ? palette.accent : palette.paper,
              opacity,
              filter: 'blur(.2px)',
              boxShadow: `0 0 ${size * 4}px ${
                index % 3 === 0 ? palette.accent : palette.glow
              }`
            }}
          />
        );
      })}
    </AbsoluteFill>
  );
};

const TransitionVignette: React.FC<{palette: StoryData['palette']}> = ({
  palette
}) => (
  <AbsoluteFill
    style={{
      background:
        'radial-gradient(circle at 50% 42%, rgba(0,0,0,0) 0%, rgba(0,0,0,.10) 50%, rgba(0,0,0,.45) 100%)',
      boxShadow: `inset 0 0 140px ${palette.ink}`,
      pointerEvents: 'none'
    }}
  />
);

const CinematicImage: React.FC<{
  src: string;
  index: number;
  palette: StoryData['palette'];
}> = ({src, index, palette}) => {
  const frame = useCurrentFrame();
  const {durationInFrames} = useVideoConfig();
  const progress = durationInFrames <= 1 ? 0 : frame / durationInFrames;
  const cameraScale = interpolate(progress, [0, 1], [1.09, 1.25]);
  const parallaxScale = interpolate(progress, [0, 1], [1.22, 1.34]);
  const x = interpolate(progress, [0, 1], [index % 2 === 0 ? -46 : 42, index % 2 === 0 ? 24 : -28]);
  const y = interpolate(progress, [0, 1], [index % 3 === 0 ? -34 : 18, index % 3 === 0 ? 22 : -24]);
  const rotate = interpolate(progress, [0, 1], [index % 2 === 0 ? -0.8 : 0.8, 0]);

  return (
    <AbsoluteFill style={{background: palette.ink, overflow: 'hidden'}}>
      <Img
        src={assetSrc(src)!}
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          transform: `translate(${x * -0.32}px, ${y * -0.32}px) scale(${parallaxScale})`,
          filter: 'blur(18px) brightness(.48) saturate(1.35) contrast(1.1)'
        }}
      />
      <Img
        src={assetSrc(src)!}
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          transform: `translate(${x}px, ${y}px) scale(${cameraScale}) rotate(${rotate}deg)`,
          filter:
            'brightness(.78) contrast(1.22) saturate(1.18) hue-rotate(-4deg)'
        }}
      />
      <AbsoluteFill
        style={{
          background:
            'linear-gradient(180deg, rgba(6,7,11,.15) 0%, rgba(6,7,11,.02) 38%, rgba(6,7,11,.42) 100%)',
          mixBlendMode: 'multiply'
        }}
      />
      <AbsoluteFill
        style={{
          background:
            'linear-gradient(135deg, rgba(226,61,40,.24) 0%, rgba(0,0,0,0) 35%, rgba(0,220,255,.14) 100%)',
          mixBlendMode: 'screen'
        }}
      />
    </AbsoluteFill>
  );
};

const Subtitle: React.FC<{
  text: string;
  palette: StoryData['palette'];
  variant: 'hook' | 'beat' | 'outro';
  topic?: string;
  brand?: string;
}> = ({text, palette, variant, topic, brand}) => {
  const frame = useCurrentFrame();
  const y = interpolate(frame, [0, 16], [44, 0], {
    easing: Easing.out(Easing.cubic),
    extrapolateRight: 'clamp'
  });
  const opacity = interpolate(frame, [0, 12], [0, 1], {
    extrapolateRight: 'clamp'
  });

  const categoryLabel =
    brand === 'secret-chords'
      ? 'Secret Chords'
      : topic === 'historia-en-los-acordes'
      ? 'Historia en los Acordes'
      : topic === 'destellos-de-gloria'
      ? 'Destellos de Gloria'
      : topic === 'catedrales-de-leyenda'
      ? 'Catedrales de Leyenda'
      : topic === 'forjados-en-el-barro'
      ? 'Forjados en el Barro'
      : topic === 'acordes-fantasticos'
      ? 'Acordes Fantásticos'
      : 'Acordes Ocultos';

  return (
    <div
      style={{
        position: 'absolute',
        left: 62,
        right: 62,
        bottom: 390,
        transform: `translateY(${y}px)`,
        opacity
      }}
    >
      <div
        style={{
          marginBottom: 10,
          paddingLeft: 12,
          borderLeft: `5px solid ${palette.accent}`,
          color: palette.accent,
          fontFamily: 'Georgia, Times New Roman, serif',
          fontSize: 28,
          fontWeight: 700,
          letterSpacing: '0.12em',
          textTransform: 'uppercase',
          textShadow: '0 2px 12px rgba(0,0,0,.9), 0 0 30px rgba(0,0,0,.8)'
        }}
      >
        {categoryLabel}
      </div>
      <div
        style={{
          paddingLeft: 12,
          borderLeft: `8px solid ${palette.accent}`,
          color: palette.paper,
          fontFamily: 'Georgia, Times New Roman, serif',
          fontSize: variant === 'hook' ? 57 : 51,
          fontWeight: 800,
          lineHeight: 1.06,
          textShadow:
            '0 2px 6px rgba(0,0,0,1), 0 6px 24px rgba(0,0,0,.95), 0 12px 40px rgba(0,0,0,.85)'
        }}
      >
        {text}
      </div>
    </div>
  );
};

const VisualImage: React.FC<{
  story: StoryData;
  asset: string;
  index: number;
  fadeIn: boolean;
  fadeOut: boolean;
}> = ({story, asset, index, fadeIn, fadeOut}) => {
  const frame = useCurrentFrame();
  const {durationInFrames} = useVideoConfig();
  const opacity = visualOpacity(frame, durationInFrames, fadeIn, fadeOut);

  return (
    <AbsoluteFill style={{opacity}}>
      <CinematicImage src={asset} index={index} palette={story.palette} />
      <Particles palette={story.palette} seed={index + 1} />
      <TransitionVignette palette={story.palette} />
    </AbsoluteFill>
  );
};

const VisualClip: React.FC<{
  story: StoryData;
  src: string;
  fadeIn: boolean;
  fadeOut: boolean;
}> = ({story, src, fadeIn, fadeOut}) => {
  const frame = useCurrentFrame();
  const {durationInFrames} = useVideoConfig();
  const opacity = visualOpacity(frame, durationInFrames, fadeIn, fadeOut);

  return (
    <AbsoluteFill style={{opacity, background: story.palette.ink}}>
      <Video
        src={assetSrc(src)!}
        muted
        style={{
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          filter: 'brightness(.82) contrast(1.15) saturate(1.1)'
        }}
      />
      <AbsoluteFill
        style={{
          background:
            'linear-gradient(180deg, rgba(6,7,11,.12), rgba(6,7,11,.78))'
        }}
      />
      <Particles palette={story.palette} seed={11} />
      <TransitionVignette palette={story.palette} />
    </AbsoluteFill>
  );
};

export const StoryVideo: React.FC<StoryData> = (props) => {
  const story = StorySchema.parse(props);
  const {fps, durationInFrames} = useVideoConfig();
  const frame = useCurrentFrame();
  const segments = legacySegments(story);
  const visuals = timelineVisuals(story);

  // Cláusula de Control de Calidad Innegociable: mínimo 9 escenas completas (7 para producciones de 60s)
  const requiredScenes = (story.durationSeconds ?? 90) <= 60 ? 7 : 9;
  if (visuals.length < requiredScenes) {
    throw new Error(
      `[StoryVideo - Control de Calidad Innegociable] El video tiene únicamente ${visuals.length} escenas visuales. ` +
      `Todo video producido para Acordes Ocultos debe constar obligatoriamente de exactamente ${requiredScenes} escenas completas.`
    );
  }

  // Atenuación gradual del volumen en los últimos 2 segundos (60 frames)
  const musicVolume = interpolate(
    frame,
    [durationInFrames - 60, durationInFrames],
    [story.music.volume, 0],
    {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp'
    }
  );

  // Fundido a negro en el último segundo (30 frames)
  const fadeToBlackOpacity = interpolate(
    frame,
    [durationInFrames - 30, durationInFrames],
    [0, 1],
    {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp'
    }
  );

  const musicSource = story.music.src || story.music.file;

  return (
    <AbsoluteFill style={{background: story.palette.ink}}>
      {musicSource ? (
        <Audio
          src={assetSrc(musicSource)}
          startFrom={Math.round((story.music.startSecond ?? 0) * fps)}
          volume={musicVolume}
        />
      ) : null}

      {visuals.map((visual, index) => {
        const from = Math.round(visual.start * fps);
        const durationInFrames = Math.round((visual.end - visual.start) * fps);
        const isVideo =
          visual.type === 'video' || /\.(mp4|mov|webm|m4v)$/i.test(visual.src);

        const nextVisual = visuals[index + 1];
        const prevVisual = visuals[index - 1];
        const isNextVideo = nextVisual && (nextVisual.type === 'video' || /\.(mp4|mov|webm|m4v)$/i.test(nextVisual.src));
        const isPrevVideo = prevVisual && (prevVisual.type === 'video' || /\.(mp4|mov|webm|m4v)$/i.test(prevVisual.src));

        let fadeIn = visual.start === 0 || hasSubtitleStartAt(segments, visual.start);
        let fadeOut = hasSubtitleEndAt(segments, visual.end);

        // Desactivar fundido a negro (corte directo) si colinda con un video para dar efecto de "imagen cobra vida"
        if (isVideo) {
          fadeIn = false;
          fadeOut = false;
        } else {
          if (isNextVideo && visual.end === nextVisual.start) {
            fadeOut = false;
          }
          if (isPrevVideo && visual.start === prevVisual.end) {
            fadeIn = false;
          }
        }

        return (
          <Sequence
            key={`${visual.start}-${visual.end}-${visual.src}`}
            from={from}
            durationInFrames={durationInFrames}
          >
            {isVideo ? (
              <VisualClip
                story={story}
                src={visual.src}
                fadeIn={fadeIn}
                fadeOut={fadeOut}
              />
            ) : (
              <VisualImage
                story={story}
                asset={visual.src}
                index={index}
                fadeIn={fadeIn}
                fadeOut={fadeOut}
              />
            )}
          </Sequence>
        );
      })}

      <ChannelLogo
        brand={story.brand}
        size={story.logoSize}
        headerTheme={story.headerTheme ?? ACTIVE_HEADER_THEME}
      />
      <MusicBadge
        story={story}
        headerTheme={story.headerTheme ?? ACTIVE_HEADER_THEME}
      />
      {story.vipExclusive ? (
        <div
          style={{
            position: 'absolute',
            top: 256,
            left: 0,
            right: 0,
            display: 'flex',
            justifyContent: 'center',
            zIndex: 25,
            pointerEvents: 'none'
          }}
        >
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 10,
              padding: '8px 22px',
              borderRadius: 999,
              background: 'linear-gradient(135deg, rgba(28,22,12,0.88), rgba(14,11,8,0.92))',
              border: '1.5px solid rgba(251,191,36,0.85)',
              boxShadow: '0 4px 20px rgba(245,158,11,0.32), inset 0 1px 0 rgba(254,243,199,0.35)'
            }}
          >
            <span
              style={{
                fontSize: 20,
                color: '#FBBF24',
                textShadow: '0 0 10px rgba(251,191,36,0.75)'
              }}
            >
              ★
            </span>
            <span
              style={{
                fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, sans-serif',
                fontSize: 20,
                fontWeight: 800,
                letterSpacing: '0.16em',
                color: '#FEF3C7',
                textTransform: 'uppercase',
                textShadow: '0 1px 6px rgba(0,0,0,0.85)'
              }}
            >
              VIP EXCLUSIVO
            </span>
          </div>
        </div>
      ) : null}

      {segments.map((segment, index) => {
        const from = Math.round(segment.start * fps);
        const durationInFrames = Math.round((segment.end - segment.start) * fps);
        const variant = index === 0 ? 'hook' : index >= segments.length - 1 ? 'outro' : 'beat';

        return (
          <Sequence
            key={`subtitle-${segment.start}-${segment.end}`}
            from={from}
            durationInFrames={durationInFrames}
          >
            <Subtitle
              text={segment.text}
              palette={story.palette}
              variant={variant}
              topic={story.topic}
              brand={story.brand}
            />
          </Sequence>
        );
      })}

      {fadeToBlackOpacity > 0 ? (
        <AbsoluteFill
          style={{
            background: 'black',
            opacity: fadeToBlackOpacity,
            pointerEvents: 'none',
            zIndex: 100
          }}
        />
      ) : null}
    </AbsoluteFill>
  );
};
