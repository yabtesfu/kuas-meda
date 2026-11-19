// The "Built on trust" handshake, drawn by the user's kuas-meda-built-on-trust
// template: two arms, a green kit and a black one with a white sweatband,
// dap with a fist bump, then lock into a handshake and pump twice, a 6.4s
// loop in CSS on these groups. The paths are copied from the template as
// they are; the contact distances in the keyframes are tuned to them. The
// pitch, its markings and the outlined word take their colours from the
// module per theme (CSS outranks the presentation attributes kept here).

import type { CSSProperties } from "react";
import s from "./trust-handshake.module.css";

const ACCENT: CSSProperties = { fill: "var(--km-trust-accent)" };
const ANTON: CSSProperties = { fontFamily: "var(--font-anton), Impact, sans-serif" };

/**
 * `live` plays the loop; otherwise it holds where it paused. It starts on
 * the handshake, the pose the arms rest in, so nothing jumps when it
 * starts or stops; under reduced motion the hands only hold the handshake.
 */
export function TrustHandshake({ label, live }: { label: string; live: boolean }) {
  return (
    <svg
      viewBox="0 0 1200 460"
      width="100%"
      height="100%"
      preserveAspectRatio="xMidYMid slice"
      role="img"
      aria-label={label}
      className={live ? `${s.svg} ${s.live}` : s.svg}
    >
      <rect x="0" y="0" width="1200" height="460" fill="#1F9A47" className={s.pitch}>
      </rect>
      <rect x="0" y="0" width="75" height="460" fill="#FFFFFF" opacity="0.045" className={s.stripe}>
      </rect>
      <rect x="150" y="0" width="75" height="460" fill="#FFFFFF" opacity="0.045" className={s.stripe}>
      </rect>
      <rect x="300" y="0" width="75" height="460" fill="#FFFFFF" opacity="0.045" className={s.stripe}>
      </rect>
      <rect x="450" y="0" width="75" height="460" fill="#FFFFFF" opacity="0.045" className={s.stripe}>
      </rect>
      <rect x="600" y="0" width="75" height="460" fill="#FFFFFF" opacity="0.045" className={s.stripe}>
      </rect>
      <rect x="750" y="0" width="75" height="460" fill="#FFFFFF" opacity="0.045" className={s.stripe}>
      </rect>
      <rect x="900" y="0" width="75" height="460" fill="#FFFFFF" opacity="0.045" className={s.stripe}>
      </rect>
      <rect x="1050" y="0" width="75" height="460" fill="#FFFFFF" opacity="0.045" className={s.stripe}>
      </rect>
      <line x1="600" y1="0" x2="600" y2="460" stroke="#FFFFFF" strokeOpacity="0.3" strokeWidth="4" className={s.marking}>
      </line>
      <circle cx="600" cy="236" r="150" fill="none" stroke="#FFFFFF" strokeOpacity="0.3" strokeWidth="4" className={s.marking}>
      </circle>
      <circle cx="600" cy="236" r="7" fill="#FFFFFF" fillOpacity="0.45" className={s.spot}>
      </circle>
      <text x="600" y="352" textAnchor="middle" style={ANTON} fontSize="330" letterSpacing="8" fill="none" stroke="#FFFFFF" strokeOpacity="0.14" strokeWidth="2.5" className={s.word}>TRUST</text>
      <g transform="translate(0,14)">
      <g className={s.pump}>
      <g transform="translate(414,200) rotate(10)">
      <g className={s.arm}>
      <path d="M-1000,-86 L-236,-70 L-226,74 L-1000,92 Z" style={ACCENT} stroke="#0A0C0B" strokeWidth="2.8" strokeLinejoin="round">
      </path>
      <path d="M-1000,58 C-700,52 -420,50 -230,52 L-226,74 L-1000,92 Z" fill="#3F9C50">
      </path>
      <path d="M-990,-70 L-260,-58" stroke="#FFFFFF" strokeOpacity="0.35" strokeWidth="5" strokeLinecap="round">
      </path>
      <path d="M-560,-62 C-540,-30 -536,10 -548,52" fill="none" stroke="#0A0C0B" strokeOpacity="0.35" strokeWidth="2.5" strokeLinecap="round">
      </path>
      <path d="M-262,-72 L-226,-70 L-216,74 L-252,76 Z" fill="#FFFFFF" stroke="#0A0C0B" strokeWidth="2.8" strokeLinejoin="round">
      </path>
      <path d="M-252,-71 L-240,-70 L-230,75 L-242,75.5 Z" fill="#0A0C0B">
      </path>
      <g className={s.wrist}>
      <g className={s.open}>
      <path d="M-230,-52 C-150,-54 -60,-56 0,-58 C36,-60 66,-64 92,-68 C120,-74 148,-92 174,-100 C198,-107 220,-100 222,-86 C224,-72 208,-66 190,-66 C166,-66 146,-58 130,-42 C160,-28 210,-8 256,8 C280,16 302,22 312,28 C324,34 324,52 312,55 C326,62 326,80 312,82 C322,90 318,106 302,107 C304,118 292,126 276,124 C240,120 196,114 156,104 C110,92 60,74 0,62 C-70,60 -150,58 -230,58 Z" fill="#0A0C0B" transform="translate(2,9)">
      </path>
      <path d="M-230,-52 C-150,-54 -60,-56 0,-58 C36,-60 66,-64 92,-68 C120,-74 148,-92 174,-100 C198,-107 220,-100 222,-86 C224,-72 208,-66 190,-66 C166,-66 146,-58 130,-42 C160,-28 210,-8 256,8 C280,16 302,22 312,28 C324,34 324,52 312,55 C326,62 326,80 312,82 C322,90 318,106 302,107 C304,118 292,126 276,124 C240,120 196,114 156,104 C110,92 60,74 0,62 C-70,60 -150,58 -230,58 Z" fill="#B06A3A" stroke="#0A0C0B" strokeWidth="2.6" strokeLinejoin="round">
      </path>
      <path d="M-230,40 C-120,42 -20,44 40,52 C80,58 110,70 140,86 C100,82 50,72 0,62 C-70,60 -150,58 -230,58 Z" fill="#7A4321" opacity="0.5">
      </path>
      <path d="M313.9,52.2 Q270.2,38.5 226.0,26.0 Q268.8,42.5 312.1,57.8 A3.0,3.0 0 0 1 313.9,52.2 Z" fill="#0A0C0B">
      </path>
      <path d="M313.8,79.4 Q267.1,65.7 220.0,53.0 Q265.9,69.3 312.2,84.6 A2.8,2.8 0 0 1 313.8,79.4 Z" fill="#0A0C0B">
      </path>
      <path d="M303.7,104.6 Q257.0,91.3 210.0,79.0 Q256.0,94.7 302.3,109.4 A2.5,2.5 0 0 1 303.7,104.6 Z" fill="#0A0C0B">
      </path>
      <g transform="rotate(20 254 22)">
      <path d="M254.0,16.0 q3,6.0 0,12" fill="none" stroke="#0A0C0B" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      </path>
      <path d="M258.5,16.0 q3,6.0 0,12" fill="none" stroke="#0A0C0B" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      </path>
      <path d="M263.0,16.0 q3,6.0 0,12" fill="none" stroke="#0A0C0B" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      </path>
      </g>
      <g transform="rotate(20 287 34)">
      <path d="M287.0,28.0 q3,6.0 0,12" fill="none" stroke="#0A0C0B" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      </path>
      <path d="M291.5,28.0 q3,6.0 0,12" fill="none" stroke="#0A0C0B" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      </path>
      <path d="M296.0,28.0 q3,6.0 0,12" fill="none" stroke="#0A0C0B" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      </path>
      </g>
      <g transform="rotate(18 250 50)">
      <path d="M250.0,44.0 q3,6.0 0,12" fill="none" stroke="#0A0C0B" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      </path>
      <path d="M254.5,44.0 q3,6.0 0,12" fill="none" stroke="#0A0C0B" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      </path>
      <path d="M259.0,44.0 q3,6.0 0,12" fill="none" stroke="#0A0C0B" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      </path>
      </g>
      <g transform="rotate(17 284 63)">
      <path d="M284.0,57.0 q3,6.0 0,12" fill="none" stroke="#0A0C0B" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      </path>
      <path d="M288.5,57.0 q3,6.0 0,12" fill="none" stroke="#0A0C0B" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      </path>
      <path d="M293.0,57.0 q3,6.0 0,12" fill="none" stroke="#0A0C0B" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      </path>
      </g>
      <g transform="rotate(15 244 76)">
      <path d="M244.0,70.0 q3,6.0 0,12" fill="none" stroke="#0A0C0B" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      </path>
      <path d="M248.5,70.0 q3,6.0 0,12" fill="none" stroke="#0A0C0B" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      </path>
      <path d="M253.0,70.0 q3,6.0 0,12" fill="none" stroke="#0A0C0B" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      </path>
      </g>
      <g transform="rotate(14 278 89)">
      <path d="M278.0,83.0 q3,6.0 0,12" fill="none" stroke="#0A0C0B" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      </path>
      <path d="M282.5,83.0 q3,6.0 0,12" fill="none" stroke="#0A0C0B" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      </path>
      <path d="M287.0,83.0 q3,6.0 0,12" fill="none" stroke="#0A0C0B" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      </path>
      </g>
      <g transform="rotate(12 236 100)">
      <path d="M236.0,94.0 q3,6.0 0,12" fill="none" stroke="#0A0C0B" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      </path>
      <path d="M240.5,94.0 q3,6.0 0,12" fill="none" stroke="#0A0C0B" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      </path>
      <path d="M245.0,94.0 q3,6.0 0,12" fill="none" stroke="#0A0C0B" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      </path>
      </g>
      <g transform="rotate(10 266 110)">
      <path d="M266.0,104.0 q3,6.0 0,12" fill="none" stroke="#0A0C0B" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      </path>
      <path d="M270.5,104.0 q3,6.0 0,12" fill="none" stroke="#0A0C0B" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      </path>
      <path d="M275.0,104.0 q3,6.0 0,12" fill="none" stroke="#0A0C0B" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      </path>
      </g>
      <path d="M196,10 q5,6 3,13" fill="none" stroke="#0A0C0B" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      </path>
      <path d="M188,36 q5,6 3,13" fill="none" stroke="#0A0C0B" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      </path>
      <path d="M176,62 q5,6 3,13" fill="none" stroke="#0A0C0B" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      </path>
      <path d="M118,-20 C138,-6 150,10 156,28" fill="none" stroke="#0A0C0B" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      </path>
      <path d="M-220,-44 C-120,-47 -20,-50 88,-60" fill="none" stroke="#F2C595" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round">
      </path>
      <path d="M128,-82 C152,-94 178,-100 204,-98" fill="none" stroke="#F2C595" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round">
      </path>
      <path d="M156,-28 C196,-12 240,4 296,22" fill="none" stroke="#F2C595" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round">
      </path>
      <path d="M198,-96 C212,-98 220,-92 219,-82 C210,-79 200,-82 194,-88 Z" fill="#F2C595" stroke="#0A0C0B" strokeWidth="2" strokeLinejoin="round">
      </path>
      <path d="M160,-82 q-5,7 -2,14" fill="none" stroke="#0A0C0B" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      </path>
      </g>
      <g className={s.fist}>
      <path d="M-230,-52 C-150,-54 -70,-55 -14,-56 C-6,-60 2,-64 12,-66 C48,-73 90,-75 118,-71 C133,-69 143,-62 149,-52 C157,-46 159,-30 155,-22 C162,-16 162,2 157,8 C163,14 163,32 157,38 C161,46 159,62 149,66 C137,74 118,78 98,78 C70,78 40,74 16,68 C4,64 -4,60 -14,58 C-80,58 -160,58 -230,58 Z" fill="#0A0C0B" transform="translate(2,8)">
      </path>
      <path d="M-230,-52 C-150,-54 -70,-55 -14,-56 C-6,-60 2,-64 12,-66 C48,-73 90,-75 118,-71 C133,-69 143,-62 149,-52 C157,-46 159,-30 155,-22 C162,-16 162,2 157,8 C163,14 163,32 157,38 C161,46 159,62 149,66 C137,74 118,78 98,78 C70,78 40,74 16,68 C4,64 -4,60 -14,58 C-80,58 -160,58 -230,58 Z" fill="#B06A3A" stroke="#0A0C0B" strokeWidth="2.6" strokeLinejoin="round">
      </path>
      <path d="M-230,42 C-130,44 -40,46 4,54 C40,64 90,70 150,64 C138,74 118,78 98,78 C70,78 40,74 16,68 C4,64 -4,60 -14,58 C-80,58 -160,58 -230,58 Z" fill="#7A4321" opacity="0.5">
      </path>
      <path d="M155.9,-25.0 Q131.9,-23.1 108.0,-20.0 Q132.1,-18.9 156.1,-19.0 A3.0,3.0 0 0 1 155.9,-25.0 Z" fill="#0A0C0B">
      </path>
      <path d="M157.9,5.0 Q130.9,6.9 104.0,10.0 Q131.1,11.1 158.1,11.0 A3.0,3.0 0 0 1 157.9,5.0 Z" fill="#0A0C0B">
      </path>
      <path d="M157.9,35.3 Q129.9,37.1 102.0,40.0 Q130.1,40.9 158.1,40.7 A2.8,2.8 0 0 1 157.9,35.3 Z" fill="#0A0C0B">
      </path>
      <path d="M132,-44 q4,8 0,16" fill="none" stroke="#0A0C0B" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      </path>
      <path d="M134,-14 q4,8 0,16" fill="none" stroke="#0A0C0B" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      </path>
      <path d="M132,16 q4,8 0,16" fill="none" stroke="#0A0C0B" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      </path>
      <path d="M126,46 q4,8 0,16" fill="none" stroke="#0A0C0B" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      </path>
      <path d="M152,-46 C156,-39.0 156,-35.0 152,-28" fill="none" stroke="#F2C595" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
      </path>
      <path d="M152,-14 C156,-8.0 156,-4.0 152,2" fill="none" stroke="#F2C595" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
      </path>
      <path d="M152,16 C156,22.0 156,26.0 152,32" fill="none" stroke="#F2C595" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
      </path>
      <path d="M152,46 C156,51.0 156,55.0 152,60" fill="none" stroke="#F2C595" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
      </path>
      <path d="M60,-70 q10,-5 20,0" fill="none" stroke="#0A0C0B" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      </path>
      <path d="M92,-72 q10,-5 20,0" fill="none" stroke="#0A0C0B" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      </path>
      <path d="M-220,-44 C-120,-47 -30,-50 10,-58" fill="none" stroke="#F2C595" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round">
      </path>
      <path d="M24,-62 C60,-68 100,-70 136,-62" fill="none" stroke="#F2C595" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
      </path>
      <path d="M-10,-46 q7,10 3,24" fill="none" stroke="#0A0C0B" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      </path>
      <path d="M84,19 C100,22 114,24 126,21 C134,18 139,11 137,1" fill="none" stroke="#0A0C0B" strokeWidth="7" strokeLinecap="round" transform="translate(1,4)">
      </path>
      <path d="M-6,-44 C30,-52 70,-44 100,-30 C118,-22 132,-12 137,1 C141,15 129,24 112,22 C94,20 74,16 58,12 C40,8 22,4 0,0 Z" fill="#B06A3A">
      </path>
      <path d="M6,-47 C40,-52 74,-42 100,-30 C118,-22 132,-12 137,1 C141,15 129,24 112,22 C94,20 74,16 58,12 C46,9 36,6 26,4" fill="none" stroke="#0A0C0B" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
      </path>
      <path d="M26,4 q-8,-10 -4,-22" fill="none" stroke="#0A0C0B" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      </path>
      <path d="M16,-44 C46,-46 74,-36 98,-24" fill="none" stroke="#F2C595" strokeWidth="3.8" strokeLinecap="round" strokeLinejoin="round">
      </path>
      <path d="M119,-3 C130,-5 136,2 134,10 C132,16 123,17 117,13 C114,8 114,0 119,-3 Z" fill="#F2C595" stroke="#0A0C0B" strokeWidth="2" strokeLinejoin="round">
      </path>
      <path d="M72,-34 q5,8 2,16" fill="none" stroke="#0A0C0B" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      </path>
      </g>
      </g>
      </g>
      </g>
      <g transform="translate(1200,0) scale(-1,1)">
      <g transform="translate(414,200) rotate(10)">
      <g className={s.arm}>
      <path d="M-1000,-86 L-236,-70 L-226,74 L-1000,92 Z" fill="#15191A" stroke="#0A0C0B" strokeWidth="2.8" strokeLinejoin="round">
      </path>
      <path d="M-1000,58 C-700,52 -420,50 -230,52 L-226,74 L-1000,92 Z" fill="#0A0C0B">
      </path>
      <path d="M-990,-70 L-260,-58" stroke="#FFFFFF" strokeOpacity="0.35" strokeWidth="5" strokeLinecap="round">
      </path>
      <path d="M-560,-62 C-540,-30 -536,10 -548,52" fill="none" stroke="#0A0C0B" strokeOpacity="0.35" strokeWidth="2.5" strokeLinecap="round">
      </path>
      <path d="M-262,-72 L-226,-70 L-216,74 L-252,76 Z" style={ACCENT} stroke="#0A0C0B" strokeWidth="2.8" strokeLinejoin="round">
      </path>
      <path d="M-252,-71 L-240,-70 L-230,75 L-242,75.5 Z" fill="#FFFFFF">
      </path>
      <g className={s.wrist}>
      <g className={s.open}>
      <path d="M116.9,43.6 Q174.5,67.4 227.6,100.3 A13.0,13.0 0 0 1 216.4,123.7 Q161.9,93.6 103.1,72.4 Z" fill="#0A0C0B" transform="translate(2,7)">
      </path>
      <path d="M138.5,17.8 Q205.2,39.6 267.4,72.5 A14.5,14.5 0 0 1 256.6,99.5 Q193.3,69.3 125.5,50.2 Z" fill="#0A0C0B" transform="translate(2,7)">
      </path>
      <path d="M151.2,-9.2 Q221.6,7.5 288.4,35.6 A15.0,15.0 0 0 1 279.6,64.4 Q211.9,39.0 140.8,25.2 Z" fill="#0A0C0B" transform="translate(2,7)">
      </path>
      <path d="M152.0,-37.6 Q218.8,-26.0 283.3,-4.6 A15.0,15.0 0 0 1 276.7,24.6 Q211.5,6.2 144.0,-2.4 Z" fill="#0A0C0B" transform="translate(2,7)">
      </path>
      <path d="M-230,-52 C-150,-54 -60,-56 0,-58 C30,-60 60,-66 84,-72 C110,-80 140,-96 168,-100 C192,-104 212,-98 212,-86 C212,-73 198,-69 180,-69 C162,-69 148,-62 138,-50 C150,-38 160,-28 166,-16 C172,4 168,24 158,44 C146,64 126,78 102,84 C68,86 30,70 0,62 C-70,60 -150,58 -230,58 Z" fill="#0A0C0B" transform="translate(2,9)">
      </path>
      <path d="M-230,-52 C-150,-54 -60,-56 0,-58 C30,-60 60,-66 84,-72 C110,-80 140,-96 168,-100 C192,-104 212,-98 212,-86 C212,-73 198,-69 180,-69 C162,-69 148,-62 138,-50 C150,-38 160,-28 166,-16 C172,4 168,24 158,44 C146,64 126,78 102,84 C68,86 30,70 0,62 C-70,60 -150,58 -230,58 Z" fill="#7A4527" stroke="#0A0C0B" strokeWidth="2.6" strokeLinejoin="round">
      </path>
      <path d="M-230,40 C-120,42 -20,44 40,54 C70,62 90,72 104,84 C68,86 30,70 0,62 C-70,60 -150,58 -230,58 Z" fill="#4A2512" opacity="0.5">
      </path>
      <path d="M84,-52 C110,-50 132,-42 146,-30 C130,-28 116,-20 108,-8 C102,2 96,8 88,10 C94,-2 98,-14 96,-26 C94,-38 90,-46 84,-52 Z" fill="#0A0C0B">
      </path>
      <path d="M10,30 C40,22 66,22 88,32" fill="none" stroke="#0A0C0B" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      </path>
      <path d="M30,-4 C44,2 54,10 60,22" fill="none" stroke="#0A0C0B" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      </path>
      <path d="M116.9,43.6 Q174.5,67.4 227.6,100.3 A13.0,13.0 0 0 1 216.4,123.7 Q161.9,93.6 103.1,72.4 Z" fill="#7A4527">
      </path>
      <path d="M116.9,43.6 Q174.5,67.4 227.6,100.3 A13.0,13.0 0 0 1 216.4,123.7 Q161.9,93.6 103.1,72.4" fill="none" stroke="#0A0C0B" strokeWidth="2.6" strokeLinejoin="round">
      </path>
      <path d="M120.7,78.8 Q161.9,93.6 208.2,119.2 Q166.6,83.7 120.7,78.8 Z" fill="#0A0C0B">
      </path>
      <path d="M149.5,61.9 Q172.5,71.5 215.1,97.8" fill="none" stroke="#D8A178" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round">
      </path>
      <path d="M160.9,72.7 Q160.5,80.4 154.7,85.5" fill="none" stroke="#0A0C0B" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      </path>
      <path d="M194.2,89.4 Q194.1,96.7 188.5,101.4" fill="none" stroke="#0A0C0B" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      </path>
      <path d="M138.5,17.8 Q205.2,39.6 267.4,72.5 A14.5,14.5 0 0 1 256.6,99.5 Q193.3,69.3 125.5,50.2 Z" fill="#7A4527">
      </path>
      <path d="M138.5,17.8 Q205.2,39.6 267.4,72.5 A14.5,14.5 0 0 1 256.6,99.5 Q193.3,69.3 125.5,50.2" fill="none" stroke="#0A0C0B" strokeWidth="2.6" strokeLinejoin="round">
      </path>
      <path d="M145.8,56.0 Q193.3,69.3 247.1,94.9 Q197.8,58.0 145.8,56.0 Z" fill="#0A0C0B">
      </path>
      <path d="M176.8,35.0 Q203.5,43.8 253.3,70.1" fill="none" stroke="#D8A178" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round">
      </path>
      <path d="M190.2,46.8 Q190.1,55.1 184.4,61.3" fill="none" stroke="#0A0C0B" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      </path>
      <path d="M229.0,62.9 Q229.1,70.8 223.5,76.6" fill="none" stroke="#0A0C0B" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      </path>
      <path d="M151.2,-9.2 Q221.6,7.5 288.4,35.6 A15.0,15.0 0 0 1 279.6,64.4 Q211.9,39.0 140.8,25.2 Z" fill="#7A4527">
      </path>
      <path d="M151.2,-9.2 Q221.6,7.5 288.4,35.6 A15.0,15.0 0 0 1 279.6,64.4 Q211.9,39.0 140.8,25.2" fill="none" stroke="#0A0C0B" strokeWidth="2.6" strokeLinejoin="round">
      </path>
      <path d="M162.1,29.4 Q211.9,39.0 269.5,60.6 Q215.6,27.0 162.1,29.4 Z" fill="#0A0C0B">
      </path>
      <path d="M192.1,5.1 Q220.2,11.8 273.7,34.3" fill="none" stroke="#D8A178" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round">
      </path>
      <path d="M206.9,16.0 Q207.4,24.6 202.2,31.4" fill="none" stroke="#0A0C0B" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      </path>
      <path d="M248.1,29.1 Q248.8,37.3 243.7,43.7" fill="none" stroke="#0A0C0B" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      </path>
      <path d="M152.0,-37.6 Q218.8,-26.0 283.3,-4.6 A15.0,15.0 0 0 1 276.7,24.6 Q211.5,6.2 144.0,-2.4 Z" fill="#7A4527">
      </path>
      <path d="M152.0,-37.6 Q218.8,-26.0 283.3,-4.6 A15.0,15.0 0 0 1 276.7,24.6 Q211.5,6.2 144.0,-2.4" fill="none" stroke="#0A0C0B" strokeWidth="2.6" strokeLinejoin="round">
      </path>
      <path d="M164.2,0.2 Q211.5,6.2 266.9,21.9 Q214.2,-6.1 164.2,0.2 Z" fill="#0A0C0B">
      </path>
      <path d="M191.1,-26.2 Q217.8,-21.6 269.4,-4.5" fill="none" stroke="#D8A178" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round">
      </path>
      <path d="M205.7,-17.2 Q206.8,-8.7 202.1,-1.5" fill="none" stroke="#0A0C0B" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      </path>
      <path d="M245.1,-7.7 Q246.4,0.4 241.8,7.2" fill="none" stroke="#0A0C0B" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      </path>
      <path d="M-220,-44 C-120,-47 -20,-50 80,-62" fill="none" stroke="#D8A178" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round">
      </path>
      <path d="M118,-84 C144,-96 172,-102 196,-100" fill="none" stroke="#D8A178" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round">
      </path>
      <path d="M188,-98 C202,-100 210,-94 209,-85 C200,-82 191,-85 186,-91 Z" fill="#D8A178" stroke="#0A0C0B" strokeWidth="2" strokeLinejoin="round">
      </path>
      <path d="M150,-84 q-5,7 -2,14" fill="none" stroke="#0A0C0B" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      </path>
      <path d="M-64,-64 L-20,-64 L-20,66 L-64,66 Z" fill="#FFFFFF" stroke="#0A0C0B" strokeWidth="2.6" strokeLinejoin="round">
      </path>
      <path d="M-64,-6 L-20,-6 L-20,6 L-64,6 Z" style={ACCENT}>
      </path>
      <path d="M-58,-56 L-26,-56" stroke="#FFFFFF" strokeOpacity="0.6" strokeWidth="3" strokeLinecap="round">
      </path>
      </g>
      <g className={s.fist}>
      <path d="M-230,-52 C-150,-54 -70,-55 -14,-56 C-6,-60 2,-64 12,-66 C48,-73 90,-75 118,-71 C133,-69 143,-62 149,-52 C157,-46 159,-30 155,-22 C162,-16 162,2 157,8 C163,14 163,32 157,38 C161,46 159,62 149,66 C137,74 118,78 98,78 C70,78 40,74 16,68 C4,64 -4,60 -14,58 C-80,58 -160,58 -230,58 Z" fill="#0A0C0B" transform="translate(2,8)">
      </path>
      <path d="M-230,-52 C-150,-54 -70,-55 -14,-56 C-6,-60 2,-64 12,-66 C48,-73 90,-75 118,-71 C133,-69 143,-62 149,-52 C157,-46 159,-30 155,-22 C162,-16 162,2 157,8 C163,14 163,32 157,38 C161,46 159,62 149,66 C137,74 118,78 98,78 C70,78 40,74 16,68 C4,64 -4,60 -14,58 C-80,58 -160,58 -230,58 Z" fill="#7A4527" stroke="#0A0C0B" strokeWidth="2.6" strokeLinejoin="round">
      </path>
      <path d="M-230,42 C-130,44 -40,46 4,54 C40,64 90,70 150,64 C138,74 118,78 98,78 C70,78 40,74 16,68 C4,64 -4,60 -14,58 C-80,58 -160,58 -230,58 Z" fill="#4A2512" opacity="0.5">
      </path>
      <path d="M155.9,-25.0 Q131.9,-23.1 108.0,-20.0 Q132.1,-18.9 156.1,-19.0 A3.0,3.0 0 0 1 155.9,-25.0 Z" fill="#0A0C0B">
      </path>
      <path d="M157.9,5.0 Q130.9,6.9 104.0,10.0 Q131.1,11.1 158.1,11.0 A3.0,3.0 0 0 1 157.9,5.0 Z" fill="#0A0C0B">
      </path>
      <path d="M157.9,35.3 Q129.9,37.1 102.0,40.0 Q130.1,40.9 158.1,40.7 A2.8,2.8 0 0 1 157.9,35.3 Z" fill="#0A0C0B">
      </path>
      <path d="M132,-44 q4,8 0,16" fill="none" stroke="#0A0C0B" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      </path>
      <path d="M134,-14 q4,8 0,16" fill="none" stroke="#0A0C0B" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      </path>
      <path d="M132,16 q4,8 0,16" fill="none" stroke="#0A0C0B" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      </path>
      <path d="M126,46 q4,8 0,16" fill="none" stroke="#0A0C0B" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      </path>
      <path d="M152,-46 C156,-39.0 156,-35.0 152,-28" fill="none" stroke="#D8A178" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
      </path>
      <path d="M152,-14 C156,-8.0 156,-4.0 152,2" fill="none" stroke="#D8A178" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
      </path>
      <path d="M152,16 C156,22.0 156,26.0 152,32" fill="none" stroke="#D8A178" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
      </path>
      <path d="M152,46 C156,51.0 156,55.0 152,60" fill="none" stroke="#D8A178" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
      </path>
      <path d="M60,-70 q10,-5 20,0" fill="none" stroke="#0A0C0B" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      </path>
      <path d="M92,-72 q10,-5 20,0" fill="none" stroke="#0A0C0B" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      </path>
      <path d="M-220,-44 C-120,-47 -30,-50 10,-58" fill="none" stroke="#D8A178" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round">
      </path>
      <path d="M24,-62 C60,-68 100,-70 136,-62" fill="none" stroke="#D8A178" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
      </path>
      <path d="M-10,-46 q7,10 3,24" fill="none" stroke="#0A0C0B" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      </path>
      <path d="M84,19 C100,22 114,24 126,21 C134,18 139,11 137,1" fill="none" stroke="#0A0C0B" strokeWidth="7" strokeLinecap="round" transform="translate(1,4)">
      </path>
      <path d="M-6,-44 C30,-52 70,-44 100,-30 C118,-22 132,-12 137,1 C141,15 129,24 112,22 C94,20 74,16 58,12 C40,8 22,4 0,0 Z" fill="#7A4527">
      </path>
      <path d="M6,-47 C40,-52 74,-42 100,-30 C118,-22 132,-12 137,1 C141,15 129,24 112,22 C94,20 74,16 58,12 C46,9 36,6 26,4" fill="none" stroke="#0A0C0B" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
      </path>
      <path d="M26,4 q-8,-10 -4,-22" fill="none" stroke="#0A0C0B" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      </path>
      <path d="M16,-44 C46,-46 74,-36 98,-24" fill="none" stroke="#D8A178" strokeWidth="3.8" strokeLinecap="round" strokeLinejoin="round">
      </path>
      <path d="M119,-3 C130,-5 136,2 134,10 C132,16 123,17 117,13 C114,8 114,0 119,-3 Z" fill="#D8A178" stroke="#0A0C0B" strokeWidth="2" strokeLinejoin="round">
      </path>
      <path d="M72,-34 q5,8 2,16" fill="none" stroke="#0A0C0B" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      </path>
      <path d="M-64,-64 L-20,-64 L-20,66 L-64,66 Z" fill="#FFFFFF" stroke="#0A0C0B" strokeWidth="2.6" strokeLinejoin="round">
      </path>
      <path d="M-64,-6 L-20,-6 L-20,6 L-64,6 Z" style={ACCENT}>
      </path>
      <path d="M-58,-56 L-26,-56" stroke="#FFFFFF" strokeOpacity="0.6" strokeWidth="3" strokeLinecap="round">
      </path>
      </g>
      </g>
      </g>
      </g>
      </g>
      <g className={s.clasp}>
      <g transform="translate(1200,0) scale(-1,1)">
      <g transform="translate(414,200) rotate(10)">
      <path d="M130.5,29.3 Q169.6,83.3 222.7,123.1 A12.5,12.5 0 0 1 205.3,140.9 Q150.4,103.0 109.5,50.7 Z" fill="#0A0C0B" transform="translate(2,7)">
      </path>
      <path d="M130.5,29.3 Q169.6,83.3 222.7,123.1 A12.5,12.5 0 0 1 205.3,140.9 Q150.4,103.0 109.5,50.7 Z" fill="#7A4527" stroke="#0A0C0B" strokeWidth="2.6" strokeLinejoin="round">
      </path>
      <path d="M121.8,66.4 Q150.4,103.0 197.0,135.2 Q157.7,95.5 121.8,66.4 Z" fill="#0A0C0B">
      </path>
      <path d="M150.8,64.9 Q166.5,86.5 209.0,118.3" fill="none" stroke="#D8A178" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round">
      </path>
      <path d="M191.4,98.7 Q189.1,105.4 182.5,107.8" fill="none" stroke="#0A0C0B" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      </path>
      <path d="M157.1,10.5 Q201.3,68.6 259.4,112.3 A13.5,13.5 0 0 1 240.6,131.7 Q180.8,89.8 134.9,33.5 Z" fill="#0A0C0B" transform="translate(2,7)">
      </path>
      <path d="M157.1,10.5 Q201.3,68.6 259.4,112.3 A13.5,13.5 0 0 1 240.6,131.7 Q180.8,89.8 134.9,33.5 Z" fill="#7A4527" stroke="#0A0C0B" strokeWidth="2.6" strokeLinejoin="round">
      </path>
      <path d="M148.7,50.4 Q180.8,89.8 231.7,125.4 Q188.7,81.7 148.7,50.4 Z" fill="#0A0C0B">
      </path>
      <path d="M180.5,48.6 Q198.2,71.8 244.6,106.8" fill="none" stroke="#D8A178" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round">
      </path>
      <path d="M224.7,85.8 Q222.1,92.8 215.2,95.7" fill="none" stroke="#0A0C0B" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      </path>
      <path d="M170.6,-14.0 Q221.1,45.4 284.9,89.9 A13.5,13.5 0 0 1 267.1,110.1 Q201.7,67.6 149.4,10.0 Z" fill="#0A0C0B" transform="translate(2,7)">
      </path>
      <path d="M170.6,-14.0 Q221.1,45.4 284.9,89.9 A13.5,13.5 0 0 1 267.1,110.1 Q201.7,67.6 149.4,10.0 Z" fill="#7A4527" stroke="#0A0C0B" strokeWidth="2.6" strokeLinejoin="round">
      </path>
      <path d="M165.1,27.3 Q201.7,67.6 257.3,103.8 Q209.1,59.1 165.1,27.3 Z" fill="#0A0C0B">
      </path>
      <path d="M197.9,25.0 Q218.2,48.8 269.2,84.4" fill="none" stroke="#D8A178" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round">
      </path>
      <path d="M246.8,63.0 Q244.6,70.1 237.8,73.3" fill="none" stroke="#0A0C0B" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      </path>
      <path d="M169.4,-37.0 Q227.8,19.2 297.9,59.1 A13.5,13.5 0 0 1 282.1,80.9 Q210.5,43.1 150.6,-11.0 Z" fill="#0A0C0B" transform="translate(2,7)">
      </path>
      <path d="M169.4,-37.0 Q227.8,19.2 297.9,59.1 A13.5,13.5 0 0 1 282.1,80.9 Q210.5,43.1 150.6,-11.0 Z" fill="#7A4527" stroke="#0A0C0B" strokeWidth="2.6" strokeLinejoin="round">
      </path>
      <path d="M168.6,5.2 Q210.5,43.1 271.4,75.3 Q217.1,33.9 168.6,5.2 Z" fill="#0A0C0B">
      </path>
      <path d="M201.8,0.4 Q225.1,22.8 281.2,54.7" fill="none" stroke="#D8A178" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round">
      </path>
      <path d="M256.0,34.9 Q254.4,42.2 248.0,46.0" fill="none" stroke="#0A0C0B" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      </path>
      <path d="M-230,-52 C-150,-54 -60,-56 0,-58 C40,-60 90,-64 122,-56 C150,-44 164,-30 166,-16 C172,4 168,24 158,44 C146,64 126,78 102,84 C68,86 30,70 0,62 C-70,60 -150,58 -230,58 Z" fill="#0A0C0B" transform="translate(2,9)">
      </path>
      <path d="M-230,-52 C-150,-54 -60,-56 0,-58 C40,-60 90,-64 122,-56 C150,-44 164,-30 166,-16 C172,4 168,24 158,44 C146,64 126,78 102,84 C68,86 30,70 0,62 C-70,60 -150,58 -230,58 Z" fill="#7A4527" stroke="#0A0C0B" strokeWidth="2.6" strokeLinejoin="round">
      </path>
      <path d="M-230,40 C-120,42 -20,44 40,54 C70,62 90,72 104,84 C68,86 30,70 0,62 C-70,60 -150,58 -230,58 Z" fill="#4A2512" opacity="0.5">
      </path>
      <path d="M-220,-44 C-120,-47 -20,-50 100,-58" fill="none" stroke="#D8A178" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round">
      </path>
      <path d="M-64,-64 L-20,-64 L-20,66 L-64,66 Z" fill="#FFFFFF" stroke="#0A0C0B" strokeWidth="2.6" strokeLinejoin="round">
      </path>
      <path d="M-64,-6 L-20,-6 L-20,6 L-64,6 Z" style={ACCENT}>
      </path>
      <path d="M-58,-56 L-26,-56" stroke="#FFFFFF" strokeOpacity="0.6" strokeWidth="3" strokeLinecap="round">
      </path>
      </g>
      </g>
      <g transform="translate(414,200) rotate(10)">
      <path d="M-230,-52 C-150,-54 -60,-56 0,-58 C36,-60 66,-64 92,-68 C120,-74 148,-92 174,-100 C198,-107 220,-100 222,-86 C224,-72 208,-66 190,-66 C166,-66 146,-58 130,-42 C160,-28 210,-8 256,8 C280,16 302,22 312,28 C324,34 324,52 312,55 C326,62 326,80 312,82 C322,90 318,106 302,107 C304,118 292,126 276,124 C240,120 196,114 156,104 C110,92 60,74 0,62 C-70,60 -150,58 -230,58 Z" fill="#0A0C0B" transform="translate(2,9)">
      </path>
      <path d="M-230,-52 C-150,-54 -60,-56 0,-58 C36,-60 66,-64 92,-68 C120,-74 148,-92 174,-100 C198,-107 220,-100 222,-86 C224,-72 208,-66 190,-66 C166,-66 146,-58 130,-42 C160,-28 210,-8 256,8 C280,16 302,22 312,28 C324,34 324,52 312,55 C326,62 326,80 312,82 C322,90 318,106 302,107 C304,118 292,126 276,124 C240,120 196,114 156,104 C110,92 60,74 0,62 C-70,60 -150,58 -230,58 Z" fill="#B06A3A" stroke="#0A0C0B" strokeWidth="2.6" strokeLinejoin="round">
      </path>
      <path d="M-230,40 C-120,42 -20,44 40,52 C80,58 110,70 140,86 C100,82 50,72 0,62 C-70,60 -150,58 -230,58 Z" fill="#7A4321" opacity="0.5">
      </path>
      <path d="M313.9,52.2 Q270.2,38.5 226.0,26.0 Q268.8,42.5 312.1,57.8 A3.0,3.0 0 0 1 313.9,52.2 Z" fill="#0A0C0B">
      </path>
      <path d="M313.8,79.4 Q267.1,65.7 220.0,53.0 Q265.9,69.3 312.2,84.6 A2.8,2.8 0 0 1 313.8,79.4 Z" fill="#0A0C0B">
      </path>
      <path d="M303.7,104.6 Q257.0,91.3 210.0,79.0 Q256.0,94.7 302.3,109.4 A2.5,2.5 0 0 1 303.7,104.6 Z" fill="#0A0C0B">
      </path>
      <g transform="rotate(20 254 22)">
      <path d="M254.0,16.0 q3,6.0 0,12" fill="none" stroke="#0A0C0B" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      </path>
      <path d="M258.5,16.0 q3,6.0 0,12" fill="none" stroke="#0A0C0B" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      </path>
      <path d="M263.0,16.0 q3,6.0 0,12" fill="none" stroke="#0A0C0B" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      </path>
      </g>
      <g transform="rotate(20 287 34)">
      <path d="M287.0,28.0 q3,6.0 0,12" fill="none" stroke="#0A0C0B" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      </path>
      <path d="M291.5,28.0 q3,6.0 0,12" fill="none" stroke="#0A0C0B" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      </path>
      <path d="M296.0,28.0 q3,6.0 0,12" fill="none" stroke="#0A0C0B" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      </path>
      </g>
      <g transform="rotate(18 250 50)">
      <path d="M250.0,44.0 q3,6.0 0,12" fill="none" stroke="#0A0C0B" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      </path>
      <path d="M254.5,44.0 q3,6.0 0,12" fill="none" stroke="#0A0C0B" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      </path>
      <path d="M259.0,44.0 q3,6.0 0,12" fill="none" stroke="#0A0C0B" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      </path>
      </g>
      <g transform="rotate(17 284 63)">
      <path d="M284.0,57.0 q3,6.0 0,12" fill="none" stroke="#0A0C0B" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      </path>
      <path d="M288.5,57.0 q3,6.0 0,12" fill="none" stroke="#0A0C0B" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      </path>
      <path d="M293.0,57.0 q3,6.0 0,12" fill="none" stroke="#0A0C0B" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      </path>
      </g>
      <g transform="rotate(15 244 76)">
      <path d="M244.0,70.0 q3,6.0 0,12" fill="none" stroke="#0A0C0B" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      </path>
      <path d="M248.5,70.0 q3,6.0 0,12" fill="none" stroke="#0A0C0B" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      </path>
      <path d="M253.0,70.0 q3,6.0 0,12" fill="none" stroke="#0A0C0B" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      </path>
      </g>
      <g transform="rotate(14 278 89)">
      <path d="M278.0,83.0 q3,6.0 0,12" fill="none" stroke="#0A0C0B" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      </path>
      <path d="M282.5,83.0 q3,6.0 0,12" fill="none" stroke="#0A0C0B" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      </path>
      <path d="M287.0,83.0 q3,6.0 0,12" fill="none" stroke="#0A0C0B" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      </path>
      </g>
      <g transform="rotate(12 236 100)">
      <path d="M236.0,94.0 q3,6.0 0,12" fill="none" stroke="#0A0C0B" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      </path>
      <path d="M240.5,94.0 q3,6.0 0,12" fill="none" stroke="#0A0C0B" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      </path>
      <path d="M245.0,94.0 q3,6.0 0,12" fill="none" stroke="#0A0C0B" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      </path>
      </g>
      <g transform="rotate(10 266 110)">
      <path d="M266.0,104.0 q3,6.0 0,12" fill="none" stroke="#0A0C0B" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      </path>
      <path d="M270.5,104.0 q3,6.0 0,12" fill="none" stroke="#0A0C0B" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      </path>
      <path d="M275.0,104.0 q3,6.0 0,12" fill="none" stroke="#0A0C0B" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      </path>
      </g>
      <path d="M196,10 q5,6 3,13" fill="none" stroke="#0A0C0B" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      </path>
      <path d="M188,36 q5,6 3,13" fill="none" stroke="#0A0C0B" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      </path>
      <path d="M176,62 q5,6 3,13" fill="none" stroke="#0A0C0B" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      </path>
      <path d="M118,-20 C138,-6 150,10 156,28" fill="none" stroke="#0A0C0B" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      </path>
      <path d="M-220,-44 C-120,-47 -20,-50 88,-60" fill="none" stroke="#F2C595" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round">
      </path>
      <path d="M128,-82 C152,-94 178,-100 204,-98" fill="none" stroke="#F2C595" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round">
      </path>
      <path d="M156,-28 C196,-12 240,4 296,22" fill="none" stroke="#F2C595" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round">
      </path>
      <path d="M198,-96 C212,-98 220,-92 219,-82 C210,-79 200,-82 194,-88 Z" fill="#F2C595" stroke="#0A0C0B" strokeWidth="2" strokeLinejoin="round">
      </path>
      <path d="M160,-82 q-5,7 -2,14" fill="none" stroke="#0A0C0B" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      </path>
      </g>
      <g transform="translate(1200,0) scale(-1,1)">
      <g transform="translate(414,200) rotate(10)">
      <path d="M152.6,-13.7 Q181.6,-14.1 251.9,0.9" fill="none" stroke="#0A0C0B" strokeWidth="10" strokeLinecap="round" transform="translate(1,5)">
      </path>
      <path d="M114.9,-54.8 Q186.6,-49.7 256.1,-28.9 A15.0,15.0 0 0 1 251.9,0.9 Q181.6,-14.1 109.1,-13.2 Z" fill="#7A4527">
      </path>
      <path d="M114.9,-54.8 Q186.6,-49.7 256.1,-28.9 A15,15 0 0 1 251.9,0.9 Q181.6,-14.1 149.0,-13.7" fill="none" stroke="#0A0C0B" strokeWidth="2.6" strokeLinejoin="round" strokeLinecap="round">
      </path>
      <path d="M149.5,-43.4 L244.1,-26.0" fill="none" stroke="#D8A178" strokeWidth="4.2" strokeLinecap="round" strokeLinejoin="round">
      </path>
      <ellipse cx="240.5" cy="-21.0" rx="11" ry="7.5" transform="rotate(10 240.5 -21.0)" fill="#D8A178" stroke="#0A0C0B" strokeWidth="2">
      </ellipse>
      <path d="M200.0,-29.6 q4,6 1,13" fill="none" stroke="#0A0C0B" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      </path>
      </g>
      </g>
      </g>
      </g>
      </g>
    </svg>
  );
}
