import { useId } from 'react';

// Axonometric rack units share the same face and port spacing.
export function RackUnit({ x, y, wide = false }) {
  return <g transform={`translate(${x} ${y}) scale(${wide ? 1 : .68})`} strokeLinejoin="round">
    <path d="M-65 0 0 33 65 0V14L0 47-65 14Z" fill="#113d3e" stroke="#7abdaf" />
    <path d="M0 33 65 0V14L0 47Z" fill="#09272d" stroke="#62988f" />
    <path d="M-65 0 0-33 65 0 0 33Z" fill="#235454" stroke="#9cd8c7" />
    <path d="M-46 0 0-23 46 0 0 23Z" stroke="#70b8aa" strokeDasharray="2 3" />
    <g transform="matrix(1 .5 0 1 -60 7)">
      {Array.from({ length: 8 }, (_, i) => <rect key={i} x={i * 6} y="0" width="4" height="6" rx=".7" fill={i === 0 || i === 4 ? '#76ffd1' : '#061d25'} />)}
      <path d="M51 2h3m-3 3h3" stroke="#ffc46f" strokeWidth="1.6" />
    </g>
    <g transform="matrix(1 -.5 0 1 7 34)" stroke="#497b74">
      {Array.from({ length: 12 }, (_, i) => <path key={i} d={`M${i * 3.8} 0v9`} />)}
    </g>
  </g>;
}

export default function NetworkLabIllustration({ className = 'npc-illustration' }) {
  const pattern = useId().replace(/:/g, '');
  return <svg className={className} aria-hidden="true" viewBox="0 0 400 220" fill="none">
    <defs>
      <pattern id={pattern} patternUnits="userSpaceOnUse" width="56" height="28">
        <path d="M0 0 56 28M0 28 56 0" stroke="#658e89" strokeWidth=".7" opacity=".35" />
      </pattern>
    </defs>
    <path fill={`url(#${pattern})`} d="M0 0h400v220H0z" />
    <g stroke="#86cdbe" strokeWidth="1" opacity=".7">
      <path d="M-12 134 77 89 109 105M85 220 166 179 226 209 412 116M48 9 180 75 330 0M370 225 295 187" strokeDasharray="3 4" />
      <path d="M75 41h8m-4-4v8m271 116h8m-4-4v8M201 14h8m-4-4v8M32 177h8m-4-4v8" />
    </g>
    <g stroke="#59e5b3" strokeWidth="2" strokeLinejoin="round">
      <path d="M106 164 161 136 208 160 343 92 412 127M110 57 215 110 321 57 407 100M204 132 173 148 282 203 329 179" />
      <path d="M98 160 153 132M102 62 171 97M213 115 320 61" opacity=".6" strokeWidth="1" />
    </g>
    <g fill="#b9ffe3" stroke="#12564c" strokeWidth="1.6">
      <circle cx="161" cy="136" r="3.5" /><circle cx="208" cy="160" r="3.5" /><circle cx="282" cy="203" r="3.5" /><circle cx="343" cy="92" r="3.5" />
    </g>
    <RackUnit x={111} y={45} />
    <RackUnit x={316} y={63} /><RackUnit x={316} y={50} /><RackUnit x={316} y={37} />
    <RackUnit x={211} y={103} wide /><RackUnit x={211} y={82} wide />
    <path d="M193 79h18l-5-5m5 5-5 5m23 1h-18l5-5m-5 5 5 5" stroke="#8ffcd3" strokeWidth="2" />
    <g stroke="#8ed8c5" strokeLinejoin="round">
      <path d="M58 167 105 143 149 165 102 189Z" fill="#123a3b" />
      <path d="M58 167v4l44 22 47-24v-4l-47 24Z" fill="#061f28" />
      <path d="M58 167 52 122 99 98 105 143Z" fill="#245657" />
      <path d="M62 160 57 125 95 106 100 141Z" fill="#06242d" />
      <path d="M63 131l5 3-4 7m8-3 10-5" stroke="#67ffd1" strokeWidth="2" />
      <path d="M71 166 105 149 126 159 92 176Z" fill="#08252b" stroke="#508e84" />
      <path d="M77 169 111 152M84 172 118 155" stroke="#508e84" />
    </g>
    <RackUnit x={324} y={159} />
  </svg>;
}
