import { useId } from 'react';
import { RackUnit } from './NetworkLabIllustration';

// Front, side and top faces use a common 2:1 projection.
function Workstation({ screen }) {
  return <g strokeLinejoin="round" strokeWidth="1.25" stroke="var(--case-edge)">
    <path d="M-91 166 119 271 276 192 63 86Z" fill="#060418" stroke="none" opacity=".22" />
    <path d="M-7 118 84 73 148 105 170 94 204 111 152 139 152 199 141 205-7 135Z" fill="var(--case-side)" />
    <path d="M-7 112 83 67 232 141 142 186Z" fill="var(--case-lid)" />
    <path d="M142 186 232 141V171L142 216Z" fill="var(--case-side)" />
    <g transform="skewY(26.565)">
      <rect x="-7" y="115" width="149" height="30" rx="2" fill="var(--case-face)" />
      <path d="M3 121h24v16H3z" fill="var(--case-side)" />
      <path d="M8 125h14m-14 3h14m-14 3h14m-14 3h14" opacity=".55" />
      <rect x="76" y="121" width="57" height="17" rx="2" fill="var(--case-side)" />
      <path d="M83 127h43" stroke="#131528" strokeWidth="3" />
      <path d="M115 134h10" strokeWidth="2" />
      <circle cx="37" cy="130" r="2" fill="var(--phosphor)" stroke="none" />
    </g>
    <path d="M0 0 22-11 138 47 138 69Z" fill="var(--case-lid)" />
    <path d="M0 0 22-11 35-10 77-31 209 35 159 60 138 69Z" fill="var(--case-lid)" />
    <path d="M138 69 159 59 209 35 209 137 159 162 150 175 138 181Z" fill="var(--case-side)" />
    <path d="M150 63V175M159 59V162" opacity=".65" />
    <g transform="matrix(1 -.5 0 1 168 67)" stroke="#120f24" strokeWidth="2.5">
      {Array.from({ length: 10 }, (_, n) => <path key={n} d={`M0 ${n * 4}h32`} />)}
      <path d="M1 71h20" stroke="var(--case-edge)" />
    </g>
    <g transform="skewY(26.565)">
      <rect width="138" height="112" rx="6" fill="var(--case-face)" />
      <rect x="9" y="9" width="120" height="86" rx="8" fill="var(--case-side)" />
      <rect x="14" y="14" width="110" height="76" rx="6" fill={`url(#${screen})`} stroke="#101822" strokeWidth="2" />
      <g stroke="var(--phosphor)" strokeLinecap="round">
        <path d="M29 32 40 40 29 48" strokeWidth="4" />
        <path className="study-cursor" d="M47 48h14" strokeWidth="4" />
        <path d="M29 64h25m5 0h32m-62 7h8m6 0h25" strokeWidth="2.4" opacity=".55" />
      </g>
      <path d="M22 18h95" stroke="white" opacity=".18" />
      <path d="M12 102h25" strokeWidth="3" />
      <circle cx="119" cy="103" r="2.5" stroke="none" fill="var(--phosphor)" />
    </g>
    <path d="M-19 142-72 168 62 235 115 209V202L-18 136Z" fill="var(--case-side)" />
    <path d="M-72 161 62 228V235L-72 168Z" fill="var(--case-face)" />
    <g transform="matrix(1 .5 -1 .5 -19 135)">
      <rect width="134" height="53" rx="3" fill="var(--case-lid)" />
      <rect x="5" y="5" width="124" height="43" rx="2" fill="var(--case-side)" stroke="none" />
      {[10, 19, 28, 37].map((y, index) => <path key={y} d={`M${9 + index % 2 * 3} ${y}h118`} strokeDasharray="7 2" strokeWidth="6" stroke="var(--case-face)" />)}
      <path d="M40 43h46" strokeWidth="5" />
    </g>
    <path d="M174 192q33 0 3 19l-26 13" stroke="var(--case-edge)" strokeWidth="2" />
    <path d="M142 221q9-4 17 2l4 4q4 5-6 10l-17 8q-8 3-16-3l-3-3q-3-6 6-10Z" fill="var(--case-face)" />
    <path d="M134 226l19 11m-9-5 12-6" stroke="var(--case-side)" />
  </g>;
}

function CircuitBoard() {
  return <g transform="matrix(1 .5 -1 .5 449 266)" stroke="#cea97c" strokeWidth="1.3">
    <rect x="4" y="10" width="124" height="94" rx="7" fill="#19182a" opacity=".6" stroke="none" />
    <rect width="124" height="94" rx="7" fill="#243044" />
    <path d="M8 10h108M8 84h108" stroke="#ffcf73" strokeDasharray="5 3" strokeWidth="6" />
    <path d="M20 24h18l12 12M20 32h12l24 24m29-18 12-12h14M80 49h32M75 56l10 10h26M20 67h15l14-14" stroke="#a39786" />
    <path d="M45 20h36m-36 54h36M36 29v36m54-36v36" strokeWidth="6" strokeDasharray="2 3" />
    <rect x="40" y="24" width="46" height="46" rx="2" fill="#121726" stroke="#828aa2" />
    <path d="M51 35h24v24H51Z" fill="#34405c" stroke="#697497" />
    <path d="M-6 37h28v21H-6Z" fill="#9ea8c0" stroke="#e9eaff" />
    <circle cx="103" cy="34" r="3" fill="#76ffd1" stroke="none" />
  </g>;
}

export default function StudyArtwork({ computerOnly = false }) {
  const id = useId().replace(/:/g, '');
  return <svg className="study-art" viewBox={computerOnly ? '-158 -60 486 340' : '0 0 580 420'} fill="none" aria-hidden="true">
    <defs>
      <linearGradient id={id + 'screen'} x1="0" x2="1" y1="1" y2="0">
        <stop stopColor="#0b101a" /><stop offset="1" stopColor="var(--glass)" />
      </linearGradient>
      <pattern id={id + 'grid'} width="64" height="32" patternUnits="userSpaceOnUse">
        <path d="M0 0 64 32M0 32 64 0" stroke="currentColor" opacity=".21" strokeWidth=".8" />
      </pattern>
    </defs>
    <rect x="-180" y="-80" width="800" height="520" fill={`url(#${id}grid)`} />
    {computerOnly ? <>
      <g stroke="currentColor">
        <path d="M-140 102 37 191 132 144 281 218M-105-11 214 149 310 101" strokeDasharray="4 5" />
        <path d="M-101 82h12m-6-6v12M242 5h12m-6-6v12M267 163h12m-6-6v12" />
      </g>
      <Workstation screen={id + 'screen'} />
    </> : <>
      <g stroke="currentColor">
        <path d="M12 277 197 370 550 193M20 109 121 58 207 101 349 30M250 395 537 251M468 337 590 276" strokeDasharray="3 5" opacity=".7" />
        <path d="M53 182h12m-6-6v12M321 50h12m-6-6v12M510 231h12m-6-6v12M151 375h12m-6-6v12" />
      </g>
      <g strokeWidth="2.6" strokeLinejoin="round">
        <path d="M254 173 347 126 391 148 440 123M295 225 357 256 376 246 440 278" stroke="#579d99" />
        <path className="study-packet" pathLength="100" d="M254 173 347 126 391 148 440 123M295 225 357 256 376 246 440 278" stroke="#99ffe6" />
        <path d="M410 184 386 196 386 220 475 265 475 301" stroke="#d3a366" />
      </g>
      <g transform="translate(446 142) scale(1.17)">
        <RackUnit x={0} y={0} wide /><RackUnit x={0} y={-21} wide /><RackUnit x={0} y={-42} wide />
        <path d="M-19-45H1l-5-5m5 5-5 5m23 1H0l5-5m-5 5 5 5" stroke="#98ffda" strokeWidth="2" />
      </g>
      <g transform="translate(126 92) scale(1.16)"><Workstation screen={id + 'screen'} /></g>
      <CircuitBoard />
    </>}
  </svg>;
}
