import { useId } from 'react';

// Draw one side of the wreath and the cup handles, then mirror them.
function Laurel() {
  return <g>
    <path d="M143 177Q61 153 77 69" fill="none" stroke="currentColor" strokeWidth="1.7" />
    {[[79, 67, 15], [76, 91, -5], [80, 113, -22], [89, 134, -38], [104, 151, -53], [123, 165, -67]].map(([x,y,a], i) =>
      <g key={x} transform={`translate(${x} ${y}) rotate(${a})`}>
        <path d="M0 4Q-4-10 -20-20Q-19-3 0 4" />
        <path d="M0 6Q0-8 13-16Q14-1 0 6" opacity=".8" />
      </g>
    )}
  </g>;
}

export default function AcadnetTrophy() {
  const id = useId();
  const metal = `url(#${id}-metal)`;
  const rim = `url(#${id}-rim)`;
  const enamel = `url(#${id}-enamel)`;
  return <svg className="acad-trophy" viewBox="0 0 380 202" aria-hidden="true">
    <defs>
      <linearGradient id={id + '-metal'}>
        <stop stopColor="#ce6623" /><stop offset=".09" stopColor="#ffba35" />
        <stop offset=".23" stopColor="#fff5a8" /><stop offset=".42" stopColor="#ffd958" />
        <stop offset=".75" stopColor="#f39818" /><stop offset=".93" stopColor="#ac4617" />
        <stop offset="1" stopColor="#ffe578" />
      </linearGradient>
      <linearGradient id={id + '-rim'} x2="0" y2="1">
        <stop stopColor="#fffee0" /><stop offset=".48" stopColor="#ffe27a" />
        <stop offset="1" stopColor="#e68019" />
      </linearGradient>
      <linearGradient id={id + '-enamel'}>
        <stop stopColor="#493485" /><stop offset=".24" stopColor="#9584ee" />
        <stop offset=".3" stopColor="#53439d" /><stop offset=".65" stopColor="#342358" />
        <stop offset=".9" stopColor="#241733" /><stop offset="1" stopColor="#6d57ad" />
      </linearGradient>
      <path id={id + '-star'} d="M0-19 6-7 20-5 10 5 12 19 0 12-12 19-10 5-20-5-6-7Z" />
    </defs>

    {[-1, 1].map(side => <g key={side} transform={side === 1 ? undefined : 'translate(380 0) scale(-1 1)'}>
      <g fill={rim} color="#eeb657"><Laurel /></g>
      <g fill="none" strokeLinecap="round">
        <path d="M142 62H112Q116 108 164 112" stroke="#ae4914" strokeWidth="12" />
        <path d="M142 60H111Q115 105 164 110" stroke={metal} strokeWidth="9" />
        <path d="M137 56H107Q109 76 117 86" stroke="#fff4b7" strokeWidth="2" />
      </g>
    </g>)}

    <path d="M174 122H206Q194 146 222 157H158Q186 146 174 122" fill={metal} />
    <rect x="171" y="125" width="38" height="9" rx="4" fill={rim} />
    <path d="M129 43H251Q247 117 199 128H181Q133 117 129 43" fill={metal} stroke="#ffc454" strokeWidth="1.8" />
    <path d="M131 52H249L248 58Q191 66 132 54" fill="#ad4e0b" opacity=".45" />
    <path d="M133 53Q144 117 190 126Q145 106 133 53M221 58Q220 104 197 124Q234 110 241 58Z" fill="#fff5aa" opacity=".45" />
    <path d="M142 61Q145 82 154 92" fill="none" stroke="#fffbe3" strokeWidth="4" strokeLinecap="round" />
    <rect x="124" y="39" width="132" height="14" rx="7" fill={rim} />
    <path d="M131 41H249" stroke="white" strokeWidth="2" strokeLinecap="round" />
    <use href={'#' + id + '-star'} x="190" y="85" fill="#fff6a4" stroke="#fff6a4" strokeWidth="3" strokeLinejoin="round" />
    <use href={'#' + id + '-star'} x="190" y="83" fill={enamel} />
    <path d="M149 159H231L236 183H144Z" fill={enamel} stroke="#9e8cee" strokeWidth="1.5" />
    <rect x="153" y="154" width="74" height="7" rx="3" fill={rim} />
    <rect x="140" y="181" width="100" height="7" rx="3" fill={metal} />
    <rect x="169" y="166" width="42" height="10" rx="2" fill={metal} />
    <path d="M177 171H203" stroke="#82351b" strokeWidth="1.5" />

    {[[190,14,1.1],[128,44,.95],[258,111,.5],[322,37,.9],[48,127,.7],[343,102,.46],[84,25,.5],[297,157,.6]].map(([x,y,s]) =>
      <g key={x} transform={`translate(${x} ${y}) scale(${s})`}>
        <path className="acad-glint" fill={rim} d="M0-14Q1 0 11 0Q1 1 0 14Q-1 1-11 0Q-1 0 0-14" />
      </g>
    )}
  </svg>;
}
