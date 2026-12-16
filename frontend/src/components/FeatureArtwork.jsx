import { useId } from 'react';
import { RackUnit } from './NetworkLabIllustration';

function Laptop() {
  return <g strokeLinejoin="round">
    <path d="M25 214 121 166 221 216 125 264Z" fill="#030f1b" opacity=".3" />
    <path d="M27 200 122 153 212 198V210L117 258 27 213Z" fill="#316475" stroke="#9cd1da" strokeWidth="1.5" />
    <path d="M27 200 122 153 212 198 117 246Z" fill="#96c7ce" stroke="#d4f5f4" strokeWidth="1.5" />
    <path d="M27 200 16 101 111 53 119 57 130 155 122 159Z" fill="#386176" stroke="#9cc5d1" strokeWidth="1.5" />
    <g transform="matrix(1 -.5 .107 1 16 101)">
      <rect width="96" height="100" rx="4" fill="#568598" stroke="#c7ebed" strokeWidth="1.4" />
      <rect x="6" y="6" width="84" height="87" rx="3" fill="#102336" stroke="#082634" strokeWidth="2" />
      <path d="M6 57 62 6H89V26L19 93H6Z" fill="#28505a" opacity=".36" />
      <path d="M17 25 25 33 17 41M32 41H47" stroke="#89ffda" strokeWidth="3.6" />
      <path d="M17 59H38M44 59H68M17 67H29M35 67H60M17 75H56" stroke="#57acb1" strokeWidth="2.4" />
    </g>
    <g transform="matrix(1 -.5 1 .5 43 202)">
      <rect width="84" height="45" rx="3" fill="#214557" stroke="#4e7e8d" />
      {[6, 14, 22, 30].map(y => <path key={y} d={`M5 ${y}h75`} stroke="#75a0a9" strokeWidth="5" strokeDasharray="5 2" />)}
      <path d="M22 38H62" stroke="#75a0a9" strokeWidth="4" />
      <rect x="27" y="49" width="31" height="16" rx="2" fill="#83b5bc" stroke="#64929e" />
    </g>
    <path d="M49 218 70 229" stroke="#0f2c3b" strokeWidth="4" />
    <path d="M91 240l6 3" stroke="#74ffe1" strokeWidth="3" />
  </g>;
}

function Router({ gradient }) {
  return <g strokeWidth="1.6" strokeLinejoin="round">
    <ellipse cx="320" cy="145" rx="83" ry="42" fill="#001924" opacity=".4" />
    <path d="M245 100V137a75 37 0 0 0 150 0V100Z" stroke="#7abdaf" fill={`url(#${gradient})`} />
    <ellipse cx="320" cy="100" rx="75" ry="37" fill="#2a716f" stroke="#a1e6d9" />
    <ellipse cx="320" cy="100" rx="65" ry="31" stroke="#70b8aa" strokeDasharray="2 4" />
    <g transform="matrix(1 .5 -1 .5 320 100)" stroke="#b3ffea" strokeWidth="3.6" strokeLinecap="round">
      <path d="M-32 0H-7l-6-6m6 6-6 6M32 0H7l6 6M7 0l6-6M0-7V-31l-6 6m6-6 6 6M0 7V31l-6-6m6 6 6-6" />
    </g>
    <path d="M259 133v8m7-5v8m7-5v8m7-5v8" stroke="#66ecc6" strokeWidth="3" />
    <path d="M330 151q28-2 51-16" stroke="#052531" strokeWidth="7" strokeDasharray="6 3" />
  </g>;
}

const route = 'M153 194 320 111 491 196';

export function PacketRoute({ ping, server, router }) {
  const gradient = useId().replace(/:/g, '');
  return <svg className="fd-map" viewBox="0 0 640 346" fill="none" role="img"
    aria-label={`PC 192.168.10.10 connects through router ${router} to server ${server}`}>
    <defs>
      <linearGradient id={gradient}>
        <stop stopColor="#518387" /><stop offset=".35" stopColor="#164849" /><stop offset="1" stopColor="#062b32" />
      </linearGradient>
    </defs>
    <g data-enter="1" className="fd-underlay">
      <path d="M0 167 291 312 467 224 567 274 649 233M40 118 206 35 360 112 535 25M128 21 312 113 530 222 662 156M20 287 320 137 607 280" strokeDasharray="5 7" />
      <path d="M197 42h14m-7-7v14M415 61h14m-7-7v14M246 265h14m-7-7v14M465 46h14m-7-7v14" />
    </g>
    <g data-enter="2" className="fd-wire">
      <path d={route} stroke="currentColor" opacity=".18" strokeWidth="12" />
      <path d={route} stroke="currentColor" strokeWidth="3" pathLength="1" />
    </g>
    <g data-enter="1"><Laptop /></g>
    <g data-enter="2.5"><Router gradient={gradient} /></g>
    <g transform="translate(523 182) scale(1.37)">
      <path d="M-72 23 0 59 72 23 0-13Z" fill="#031e25" opacity=".42" />
      {Array.from({ length: 5 }, (_, i) => <g data-enter={2.5 + .52 * i} key={i} className="fd-rack">
        <RackUnit x={0} y={-20 * i} wide />
      </g>)}
    </g>
    <g data-enter="4.5">
      {[[117, 294, 'PC', '192.168.10.10'], [320, 214, 'Router', router], [523, 294, 'Server', server]].map(([x, y, name, ip]) =>
        <g key={name} textAnchor="middle"><text x={x} y={y}>{name}</text><text x={x} y={y + 24}>{ip}</text></g>)}
    </g>
    {ping?.pending && <path className={`fd-echo${ping.ok ? '' : ' is-lost'}`} style={{ animationDuration: `${ping.duration}ms` }} d={route} pathLength="1" />}
    {ping && !ping.pending && <circle key={String(ping.ok)} className={`fd-arrival${ping.ok ? '' : ' is-lost'}`} cx={ping.ok ? 119 : 223} cy={ping.ok ? 170 : 158} r="18" />}
  </svg>;
}

function Headers({ y }) {
  return <g transform={`translate(22 ${y})`}>
    {[0, 115].map(x => <g key={x} transform={`translate(${x} 0)`}>
      <path d="M0 0H107V12L117 22H10L0 12Z" fill="#15252d" stroke="#092331" />
      <path d="M0 0H107V12H0Z" fill="#35414b" stroke="#8895a4" />
      {Array.from({ length: 11 }, (_, i) => <rect key={i} x={4 + i * 9.5} y="3" width="5" height="6" rx=".8" fill="#07101b" stroke="#f4c078" strokeWidth="1.2" />)}
    </g>)}
  </g>;
}

function Microcontroller() {
  return <g transform="translate(82 99)">
    <path d="M0 0 157 0 165 8V48H8L0 40Z" fill="#042536" stroke="#112930" />
    {Array.from({ length: 14 }, (_, i) => <path key={i} d={`M${6 + i * 11} -6v10m0 32v10`} stroke="#e1dcc5" strokeWidth="6" />)}
    <rect width="157" height="40" rx="4" fill="#192433" stroke="#737e87" strokeWidth="1.5" />
    <circle cx="10" cy="10" r="3" fill="#8f9da8" />
    <path d="M19 11h114M19 16h48" stroke="#58626a" strokeWidth="2" />
    <text x="135" y="31" fill="#98a5ac" textAnchor="end" fontSize="10">ATmega328P</text>
  </g>;
}

function Board() {
  return <g strokeLinejoin="round">
    <path d="M11 174 197 81 464 215 277 308Z" fill="#030f22" opacity=".29" />
    <path d="M20 141 280 271 458 182V196L280 285 20 155Z" fill="#064551" stroke="#63aeac" strokeWidth="1.4" />
    <path d="M280 271 458 182V196L280 285Z" fill="#13374a" stroke="#409ca1" />
    <g transform="matrix(1 .5 -1 .5 198 52)" fontFamily="monospace">
      <rect width="260" height="178" rx="5" fill="#107883" stroke="#94e0d6" strokeWidth="2" />
      <path d="M9 115H49L73 91H166L183 74H221L242 53V26M6 97H48L63 82H126L139 69V21M60 167V118L81 98H115M10 52H66L92 78H108M80 9V41L93 54V79M155 168V100L209 46V19M226 169V142L242 126H254" stroke="#53b8af" strokeWidth="1.5" opacity=".75" />
      {[[11, 12], [11, 166], [249, 12], [249, 166]].map(([x,y]) =>
        <circle key={x + '-' + y} cx={x} cy={y} r="5" stroke="#cae6cb" strokeWidth="3" fill="#033449" />)}
      <g data-enter="2" className="fd-part"><Headers y={1} /><Headers y={151} /></g>
      <g data-enter="3" className="fd-part"><Microcontroller /></g>
      <g fill="#e1fcf5" fontSize="11">
        <text x="96" y="40">DIGITAL</text><text x="189" y="39">13</text><text x="217" y="39">GND</text>
        <text x="119" y="79" fontSize="35" fontWeight="bold" letterSpacing="2">UNO</text>
      </g>
      <g fill="#11242b" stroke="#d3ddc9" strokeWidth="3">
        {Array.from({ length: 4 }, (_, i) => <rect key={i} x={58 + i * 12} y="29" width="6" height="14" />)}
        <rect x="57" y="56" width="34" height="29" rx="4" />
      </g>
      <path d="M61 60h25v21H61Z" fill="#b14839" />
      <path d="M225 55h17M225 64h17M225 73h17M225 82h17" stroke="#bdd3ba" strokeWidth="5" />
      <path d="M201 62h11" stroke="#83ff9a" strokeWidth="6" />
      <path className="fd-board-light" d="M201 74h11" strokeWidth="6" />
      <path d="M5 130H35V150H5Z" fill="#10212a" stroke="#7ab7b2" />
    </g>
    <g data-enter="2.5" className="fd-part">
      <path d="M85 91 124 72 165 92 126 112Z" fill="#dbe1ea" stroke="#eff5ff" />
      <path d="M126 112 165 92V125L126 145Z" fill="#869eb2" stroke="#dbe1ea" />
      <path d="M85 91 126 112V145L85 124Z" fill="#566479" stroke="#dbe1ea" />
      <path d="M91 100 120 115V136L91 121Z" fill="#202c39" stroke="#acbac9" strokeWidth="2" />
      <path d="M96 109l19 10" stroke="#c3cfda" strokeWidth="5" />
      <path d="M19 128 59 108 88 122V149L48 169 19 155Z" fill="#142735" stroke="#719aab" />
      <path d="M19 128 59 108 88 122 48 142Z" fill="#34485b" />
      <ellipse cx="34" cy="148" rx="11" ry="12" fill="#0b1019" stroke="#587083" strokeWidth="2" />
      <circle cx="34" cy="148" r="3.5" fill="#bdcbd3" />
    </g>
    {[0, 1].map(i => <g key={i} transform={`translate(${107+i*29} ${151+i*14})`}>
      <path d="M-12 0V22Q0 34 12 22V0Z" fill="#142439" stroke="#697f93" />
      <ellipse rx="12" ry="6" fill="#c6d6dc" stroke="#fcfcf6" />
      <path d="M-5-3 5 3M5-3-5 3" stroke="#738697" />
    </g>)}
  </g>;
}

const signal = 'M394 155 450 127 529 166.5V104';

export function PinCircuit() {
  const id = useId().replace(/:/g, '');
  return <svg className="fd-circuit" viewBox="0 0 640 346" fill="none" role="img" aria-label="Arduino Uno, resistor and LED connected to pin 13 and ground">
    <defs>
      <linearGradient id={id + 'lens'}>
        <stop stopColor="#fff5c3" stopOpacity=".62" />
        <stop offset=".22" stopColor="#ffba45" stopOpacity=".87" />
        <stop offset=".76" stopColor="#ef8026" stopOpacity=".91" />
        <stop offset="1" stopColor="#ffc874" stopOpacity=".65" />
      </linearGradient>
      <radialGradient id={id + 'light'}>
        <stop stopColor="#fffce1" /><stop offset=".22" stopColor="#fff8b6" />
        <stop offset=".5" stopColor="#ffb02c" stopOpacity=".63" /><stop offset="1" stopColor="#ff9900" stopOpacity="0" />
      </radialGradient>
    </defs>
    <g className="fd-underlay" data-enter="1">
      <path d="M-20 133 318 302 656 133M30 193 378 19 674 167M305 8 609 160 273 328" strokeDasharray="5 7" />
      <path d="M144 50h14m-7-7v14M398 281h14m-7-7v14M535 252h14m-7-7v14" />
    </g>
    <g data-enter="1"><Board /></g>
    <g data-enter="3">
      <path d="M424 170 480 198 573 151.5V104" stroke="#172436" strokeWidth="9" strokeLinejoin="round" />
      <path d="M424 170 480 198 573 151.5V104" stroke="#7191a9" strokeWidth="4" strokeLinejoin="round" />
      <path d={signal} stroke="#402514" strokeWidth="10" strokeLinejoin="round" />
      <path d={signal} className="fd-live" strokeWidth="5" strokeLinejoin="round" />
      <path d={signal} className="fd-current" pathLength="1" stroke="#ffffc3" strokeWidth="6" strokeLinecap="round" />
      <g transform="translate(472 138) rotate(26.565)">
        <rect width="38" height="15" y="-7.5" rx="5" fill="#e7cb96" stroke="#67472f" />
        <path d="M8-7v14M15-7v14" stroke="#cf4a38" strokeWidth="4" /><path d="M23-7v14" stroke="#673b26" strokeWidth="4" />
        <path d="M31-7v14" stroke="#c1912b" strokeWidth="3" />
      </g>
    </g>
    <g data-enter="4" className="fd-bulb">
      <ellipse cx="551" cy="119" rx="49" ry="17" fill="#121929" opacity=".6" />
      <path d="M529 116V88L543 82M573 116V82H555L563 92H573" stroke="#c5cee0" strokeWidth="5" />
      <path d="M510 111V71a41 41 0 0 1 82 0V111Q551 138 510 111Z" fill="#92a5bd" fillOpacity=".42" stroke="#cbd9ee" strokeWidth="2" />
      <path className="fd-lens" d="M510 111V71a41 41 0 0 1 82 0V111Q551 138 510 111Z" fill={`url(#${id}lens)`} />
      <ellipse cx="551" cy="110" rx="47" ry="13" stroke="#ffdda5" strokeWidth="4" />
      <circle className="fd-flare" cx="551" cy="76" r="98" fill={`url(#${id}light)`} />
      <path d="M522 72Q522 50 542 44" stroke="#fff" opacity=".8" strokeWidth="6" strokeLinecap="round" />
    </g>
  </svg>;
}
