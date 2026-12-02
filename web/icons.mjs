const paths={
 glass:'<path d="M4 4h16l-8 9-8-9Zm8 9v7m-4 0h8M7 7h10"/>',
 bottle:'<path d="M10 2h4v5l3 3v10a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2V10l3-3V2Zm0 3h4M7 12h10M7 17h10"/>',
 wine:'<path d="M8 3h8l1 6a5 5 0 0 1-10 0l1-6Zm4 11v7m-4 0h8M7 8h10"/>',
 citrus:'<circle cx="12" cy="12" r="9"/><path d="m6 6 12 12M3 12h18M12 3v18M6 18 18 6"/>',
 leaf:'<path d="M20 3C8 2 3 7 5 15s14 6 15-12ZM4 21 15 9"/>',
 sparkles:'<path d="m12 3 2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5L12 3ZM20 2v4m-2-2h4"/>',
 shaker:'<path d="M9 3h6v4H9V3ZM7 7h10l2 13a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1L7 7ZM6 12h12M9 16h6"/>',
 book:'<path d="M12 5c-3-2-6-2-9-1v15c3-1 6-1 9 1m0-15c3-2 6-2 9-1v15c-3-1-6-1-9 1V5Z"/>',
 search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',
 check:'<path d="m5 12 4 4L19 6"/>',
 close:'<path d="m6 6 12 12M6 18 18 6"/>',
 arrow:'<path d="M5 12h14m-5-5 5 5-5 5"/>',
 back:'<path d="M19 12H5m5-5-5 5 5 5"/>',
 down:'<path d="m6 9 6 6 6-6"/>',
 info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10v.1"/>',
 reset:'<path d="M3 10a9 9 0 1 1 2 8M3 4v6h6"/>',
 offline:'<path d="M8 15a6 6 0 0 1-1-12 8 8 0 0 1 15 5 4 4 0 0 1-3 7M8 19l3 3 6-7"/>',
 clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
 person:'<circle cx="12" cy="8" r="3.3"/><path d="M5 20v-1.7a4 4 0 0 1 4-4h6a4 4 0 0 1 4 4V20Z"/>',
 external:'<path d="M14 3h7v7m0-7L10 14M10 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-5"/>',
 list:'<path d="M9 5h12M9 12h12M9 19h12M3 5h1M3 12h1M3 19h1"/>',
 heart:'<path d="M20 5a5 5 0 0 0-8 1 5 5 0 0 0-8-1c-4 4 2 10 8 15 6-5 12-11 8-15Z"/>',
 plus:'<path d="M12 5v14M5 12h14"/>'
};
export const icon=(name,cls='')=>`<svg class="icon ${cls}" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name]??paths.glass}</svg>`;
export function drinkArt(type='coupe',color='#e2ae59') {
 const coupe=`<path d="M31 28h78c-2 30-14 42-39 42S33 58 31 28Z" fill="#fff" fill-opacity=".5" stroke="#5a3a32" stroke-width="2"/><path d="M35 39h70c-5 21-15 27-35 27S40 60 35 39Z" fill="${color}" fill-opacity=".86"/><path d="M70 70v33m-23 3h46" stroke="#5a3a32" stroke-width="2.5" stroke-linecap="round"/><path d="m42 31 19 8" stroke="#fff" stroke-width="2" opacity=".8"/><circle cx="99" cy="30" r="14" fill="#dce9a9" stroke="#718d4e" stroke-width="1.4"/><circle cx="99" cy="30" r="10" fill="none" stroke="#fff"/><path d="M99 20v20M89 30h20m-17-7 14 14m-14 0 14-14" stroke="#fff" stroke-width="1"/>`;
 const tall=`<path d="M43 22h54l-5 83H48l-5-83Z" fill="#fff" fill-opacity=".5" stroke="#5a3a32" stroke-width="2"/><path d="m47 43 4 58h38l4-58Z" fill="${color}" fill-opacity=".8"/><path d="M55 53h13v14H55Zm17 21h13v14H72Z" fill="#fff" fill-opacity=".42" stroke="#fff" stroke-opacity=".7"/><path d="m78 87 5-75h22" fill="none" stroke="#5a3a32" stroke-width="2"/><path d="M42 35c-15-10-15-19-10-22 12-2 18 6 10 22Z" fill="#78925e"/><path d="M44 36c-2-15 9-23 16-17 1 9-7 18-16 17Z" fill="#a3bb7d"/>`;
 const rocks=`<path d="M35 47h70l-5 58H40l-5-58Z" fill="#fff" fill-opacity=".5" stroke="#5a3a32" stroke-width="2"/><path d="m39 65 4 36h54l4-36Z" fill="${color}" fill-opacity=".85"/><rect x="48" y="56" width="23" height="23" rx="3" transform="rotate(-13 48 56)" fill="#fff" fill-opacity=".4" stroke="#fff"/><rect x="72" y="68" width="20" height="20" rx="3" transform="rotate(12 72 68)" fill="#fff" fill-opacity=".3" stroke="#fff"/><path d="M82 44c-4-18 5-26 16-24" stroke="#eab06c" stroke-width="7" fill="none" stroke-linecap="round"/>`;
 return `<svg class="drink-art" viewBox="0 0 140 125" fill="none" aria-hidden="true"><ellipse cx="70" cy="113" rx="42" ry="5" fill="#3b2420" opacity=".1"/>${type==='tall'?tall:type==='rocks'?rocks:coupe}</svg>`;
}
