import { useId } from 'react';

// Each block is centered on its bottom face in the same 2:1 projection as the course headers.
function Block({ x, y, width, height, bright }) {
  const d = width / 2;
  return (
    <g transform={`translate(${x} ${y - height})`} strokeLinejoin="round" strokeWidth="1.25"
      stroke={bright ? 'var(--block-edge)' : 'var(--block-line)'}>
      <path d={`M${-width} 0 0 ${d}v${height}l${-width} ${-d}Z`} fill={bright ? 'var(--block-front)' : 'var(--block-dark)'} />
      <path d={`M0 ${d} ${width} 0v${height}L0 ${d + height}Z`} fill="var(--block-side)" />
      <path d={`M0 ${-d} ${width} 0 0 ${d} ${-width} 0Z`} fill={bright ? 'var(--block-edge)' : 'var(--block-lid)'} />
      <path d={`M${-width} 6 0 ${d + 6} ${width} 6`} opacity=".55" fill="none" />
    </g>
  );
}

function Trophy() {
  return (
    <g transform="translate(259 0)">
      <Block x={-116} y={179} width={61} height={42} />
      <Block x={116} y={179} width={61} height={32} />
      <Block x={0} y={206} width={78} height={58} bright />
      <g fill="none" stroke="#fff1bc" strokeWidth="3" strokeLinejoin="round">
        <path transform="translate(-146 175) skewY(26.565)" d="M-6-4C-6-12 6-12 6-5Q6-2 2 1L-6 8H7" />
        <path transform="translate(146 181) skewY(-26.565)" d="M-6-8H6L-1-1C10-2 7 12-6 7" />
        <path transform="translate(-39 199) skewY(26.565)" d="M-6-6 0-11V10" strokeWidth="4" />
      </g>
      <g strokeLinejoin="round" stroke="#ffdb8d">
        <path d="M-32 145 0 130 32 145V154L0 170-32 154Z" fill="#855121" />
        <path d="M-32 145 0 130 32 145 0 161Z" fill="#ffd47d" />
        <path d="M-23 142Q-4 133-9 99H9Q4 133 23 142L0 153Z" fill="#dc8d34" />
        <path d="M-4 112Q-4 136-16 142L0 150V110Z" fill="#fff1b1" stroke="none" />
        {[-1, 1].map(side => <g key={side} transform={`scale(${side} 1)`} fill="none" strokeLinecap="round">
          <path d="M42 57 74 50Q74 91 29 96" stroke="#efaf50" strokeWidth="9" />
          <path d="M42 54 74 47Q73 87 29 93" stroke="#ffe8a6" strokeWidth="3" />
        </g>)}
        <path d="M-51 38 -34 91 -10 114H10L34 91 51 38Z" fill="#ffc85f" />
        <path d="M51 38 34 91 10 114 20 94 32 51Z" fill="#b8712e" />
        <path d="M-51 38 -34 91 -10 114 -20 94 -33 46Z" fill="#ffefb5" />
        <path d="M-32 48 -20 94 -10 114H10L20 94 32 48Z" fill="#ef9e3f" />
        <path d="M-51 38 -29 27H29L51 38 29 51H-29Z" fill="#fff0b0" />
        <path d="M-39 38 -23 31H24L39 38 24 46H-24Z" fill="#ae6427" />
        <path d="M0 58 5 69 17 71 8 79 10 91 0 85-10 91-8 79-17 71-5 69Z" fill="#fff3ba" />
      </g>
    </g>
  );
}

function Climb() {
  return (
    <>
      {[3, 2, 1, 0].map(i => <Block key={i} x={157 + 62 * i} y={223 - 19 * i}
        width={49} height={22 + 22 * i} bright={i === 3} />)}
      <g stroke="#c7ffeb" strokeLinejoin="round" transform="translate(343 38)">
        <path d="M0-29 24-3 0 24-24-3Z" fill="#37c7ab" />
        <path d="M0-29V7L-24-3Z" fill="#b3ffe2" />
        <path d="M0 7 24-3 0 24Z" fill="#138576" />
      </g>
      <path d="M80 166 248 55 279 68 309 47m-17-1 17 1-4 16" stroke="#a2ffe1" strokeWidth="3" strokeLinejoin="round" />
      <path d="M80 173v29m168-133v38" stroke="currentColor" strokeDasharray="3 5" />
    </>
  );
}

export default function MilestoneArtwork({ season = false }) {
  const id = useId().replace(/:/g, '');
  return (
    <svg className="milestone-art" viewBox={season ? '0 0 490 256' : '0 -13 490 282'} fill="none" aria-hidden="true">
      <defs>
        <pattern id={id} width="64" height="32" patternUnits="userSpaceOnUse">
          <path d="M0 0 64 32M0 32 64 0" stroke="currentColor" opacity=".17" strokeWidth=".8" />
        </pattern>
      </defs>
      <rect x="-110" y="-70" width="710" height="396" fill={`url(#${id})`} />
      <g stroke="currentColor">
        <path d="M8 172 171 90 253 131 474 20M14 234 95 194 147 220 301 143 452 218 510 189" strokeDasharray="3 5" opacity=".7" />
        <path d="M93 89h12m-6-6v12M381 213h12m-6-6v12M431 97h12m-6-6v12" />
      </g>
      <path d="M143 42l4 10 10 4-10 4-4 10-4-10-10-4 10-4ZM393 65l3 8 8 3-8 3-3 8-3-8-8-3 8-3Z" fill="var(--block-edge)" />
      {season ? <Trophy /> : <Climb />}
    </svg>
  );
}
