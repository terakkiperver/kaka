import React from 'react';
import { SvgXml } from 'react-native-svg';

/** `assets/tilsim.svg` — Tılsım pack */
const TILSIM_XML = `<svg width="128" height="128" viewBox="0 0 128 128" xmlns="http://www.w3.org/2000/svg" fill="none">
<polygon points="64,8 98,48 64,118 30,48" fill="#FCCDDC" stroke="#03594D" stroke-width="2" stroke-linejoin="round"/>
<polygon points="64,8 98,48 64,56 30,48" fill="rgba(3,89,77,0.09)" stroke="none"/>
<polygon points="30,48 64,56 64,118" fill="rgba(3,89,77,0.06)" stroke="none"/>
<line x1="30" y1="48" x2="98" y2="48" stroke="#03594D" stroke-width="1" stroke-opacity="0.22"/>
<line x1="64" y1="8" x2="64" y2="56" stroke="#03594D" stroke-width="1" stroke-opacity="0.18"/>
<line x1="30" y1="48" x2="64" y2="56" stroke="#03594D" stroke-width="1" stroke-opacity="0.18"/>
<line x1="98" y1="48" x2="64" y2="56" stroke="#03594D" stroke-width="1" stroke-opacity="0.18"/>
<line x1="106" y1="18" x2="106" y2="30" stroke="#FEC067" stroke-width="2" stroke-linecap="round"/>
<line x1="100" y1="24" x2="112" y2="24" stroke="#FEC067" stroke-width="2" stroke-linecap="round"/>
<circle cx="18" cy="36" r="4" fill="#FEC067"/>
<circle cx="108" cy="72" r="2.5" fill="#83EEA6"/>
</svg>`;

/** `assets/efsun.svg` — Efsun pack */
const EFSUN_XML = `<svg width="128" height="128" viewBox="0 0 128 128" xmlns="http://www.w3.org/2000/svg" fill="none">
<line x1="22" y1="112" x2="82" y2="38" stroke="#03594D" stroke-width="3.5" stroke-linecap="round"/>
<line x1="32" y1="100" x2="44" y2="86" stroke="#FEC067" stroke-width="4.5" stroke-linecap="round"/>
<polygon points="82,12 87,27 103,27 90,37 95,52 82,43 69,52 74,37 61,27 77,27" fill="#83EEA6" stroke="#03594D" stroke-width="2" stroke-linejoin="round"/>
<line x1="112" y1="18" x2="112" y2="28" stroke="#FEC067" stroke-width="2" stroke-linecap="round"/>
<line x1="107" y1="23" x2="117" y2="23" stroke="#FEC067" stroke-width="2" stroke-linecap="round"/>
<circle cx="114" cy="52" r="5" fill="#FCCDDC" stroke="#03594D" stroke-width="1.5"/>
<circle cx="100" cy="78" r="3.5" fill="#FEC067"/>
<circle cx="14" cy="68" r="2.5" fill="#83EEA6"/>
</svg>`;

/** `assets/destan.svg` — Destan pack */
const DESTAN_XML = `<svg width="128" height="128" viewBox="0 0 128 128" xmlns="http://www.w3.org/2000/svg" fill="none">
<path d="M64,110 L64,26 C64,26 18,16 10,28 L10,110 Z" fill="#FAFBF7" stroke="#03594D" stroke-width="2" stroke-linejoin="round"/>
<path d="M64,110 L64,26 C64,26 110,16 118,28 L118,110 Z" fill="#FAFBF7" stroke="#03594D" stroke-width="2" stroke-linejoin="round"/>
<line x1="64" y1="26" x2="64" y2="110" stroke="#03594D" stroke-width="2"/>
<line x1="22" y1="50" x2="56" y2="48" stroke="#83EEA6" stroke-width="2.5" stroke-linecap="round"/>
<line x1="22" y1="63" x2="56" y2="61" stroke="#83EEA6" stroke-width="2.5" stroke-linecap="round"/>
<line x1="22" y1="76" x2="56" y2="74" stroke="rgba(3,89,77,0.2)" stroke-width="2" stroke-linecap="round"/>
<line x1="22" y1="89" x2="42" y2="87" stroke="rgba(3,89,77,0.2)" stroke-width="2" stroke-linecap="round"/>
<line x1="72" y1="48" x2="106" y2="50" stroke="#83EEA6" stroke-width="2.5" stroke-linecap="round"/>
<line x1="72" y1="61" x2="106" y2="63" stroke="#83EEA6" stroke-width="2.5" stroke-linecap="round"/>
<line x1="72" y1="74" x2="106" y2="76" stroke="rgba(3,89,77,0.2)" stroke-width="2" stroke-linecap="round"/>
<line x1="72" y1="87" x2="94" y2="89" stroke="rgba(3,89,77,0.2)" stroke-width="2" stroke-linecap="round"/>
<polygon points="64,6 68,17 80,17 71,24 74,35 64,28 54,35 57,24 48,17 60,17" fill="#FEC067" stroke="#03594D" stroke-width="1.5" stroke-linejoin="round"/>
</svg>`;

const XML_BY_PACK_ID: Record<number, string> = {
  1: TILSIM_XML,
  2: EFSUN_XML,
  3: DESTAN_XML,
};

type Props = {
  packId: number;
  size?: number;
};

/** Pack card icon — mirrors `assets/tilsim.svg` | `efsun.svg` | `destan.svg` */
export default function PackIconSvg({ packId, size = 40 }: Props) {
  const xml = XML_BY_PACK_ID[packId];
  if (!xml) return null;
  return <SvgXml xml={xml} width={size} height={size} />;
}
