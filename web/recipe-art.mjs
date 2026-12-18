import {glassById,glassRadius,liquidLevel} from './lab/glass-shapes.mjs';
import {servingGlassOptions} from './lab/serving-glass.mjs';
import {blendOptics,liquidAppearance,opticalSample} from './lab/optics.mjs';
import {referenceMeasure} from './core/units.mjs';

let serial=0;
const round=v=>Number(v.toFixed(1));
const ink='#5d4540';
function palette(recipe){
  let optics,total=0;
  for(const i of recipe.ingredients){
    if(i.optional||i.id==='ice')continue;
    const ref=referenceMeasure(i.amount);
    const w=ref?.kind==='ml'?ref.low:ref?.kind==='dash'?ref.low*.8:/补满|top up/i.test(i.amount)?65:5;
    const next=liquidAppearance(i.id).optics;
    optics=optics?blendOptics(optics,next,w/(total+w)):next;
    total+=w;
  }
  const rgb=opticalSample(optics??liquidAppearance('water').optics,1.18).rgb;
  if(Math.min(...rgb)>224)return ['#f9f3d8','#bfd3c8'];
  return [rgb.map(v=>Math.min(255,Math.round(v*.82+48))),rgb.map(v=>Math.round(v*.8))]
    .map(c=>'rgb('+c.join(',')+')');
}
function garnish(recipe,x,y){
  const text=[...(recipe.garnishes??[]).map(g=>g.id),recipe.garnishText??''].join(' ');
  let shape='';
  if(/mint|basil|薄荷|罗勒/.test(text)){
    shape='<path d="M0 3Q-15-3-13-19Q2-17 0 3" fill="#497851"/><path d="M0 3Q-3-14 10-17Q14-5 0 3" fill="#619365"/><path d="M0 3l-9-16M0 3l7-14" stroke="#bfd591" fill="none"/>';
  }else if(/cherry|樱桃/.test(text)){
    shape='<path d="M-5 3Q-6-11 7-15" fill="none" stroke="#594936" stroke-width="1.8"/><circle cx="-5" cy="3" r="7" fill="#a22438"/><circle cx="-7" cy="0" r="2" fill="#ffaca3"/>';
  }else if(/olive|橄榄/.test(text)){
    shape='<path d="M-24 15L9-13" stroke="#93633a" stroke-width="1.8"/><ellipse cx="-5" cy="0" rx="9" ry="7" fill="#73823e"/><circle r="3" fill="#ca4922"/>';
  }else if(/coffee|咖啡豆/.test(text)){
    shape='<g fill="#432c27"><ellipse rx="4" ry="2.5"/><ellipse cx="-10" cy="1" rx="4" ry="2.5"/><ellipse cx="-19" rx="4" ry="2.5"/></g>';
  }else if(/nutmeg|肉豆蔻/.test(text)){
    shape=Array.from({length:18},(_,i)=>`<circle cx="${3-(i*31)%37}" cy="${(i*5)%7-2}" r=".9" fill="#8b502c"/>`).join('');
  }else if(/peel|twist|柠檬皮|橙皮/.test(text)&&!/slice|橙片/.test(text)){
    shape='<path d="M-20 3C7-15 14-5 4 6S-1 16 9 12" stroke="#ed9b23" stroke-width="5" stroke-linecap="round" fill="none"/>';
  }else if(/lime|lemon|orange|青柠|橙片|柠檬|西柚|grapefruit/.test(text)){
    const [edge,flesh]=/lime|青柠/.test(text)?['#65864e','#c9dd83']:/lemon|柠檬/.test(text)?['#ca9321','#ffd966']:['#cf611d','#ffac48'];
    shape=`<circle r="13" fill="#fff2c7" stroke="${edge}" stroke-width="2"/><circle r="10" fill="${flesh}"/>
      <path d="M-10 0H10M0-10V10M-7-7L7 7M-7 7L7-7" stroke="#fff7d9" stroke-width="1.3"/>`;
  }
  return shape?`<g transform="translate(${round(x)} ${round(y)}) rotate(14)">${shape}</g>`:'';
}

// Draw from the calibrated inner profile. Level is illustrative here, never a
// serving recommendation. Unknown vessels use a neutral swatch instead.
export function recipeArt(recipe){
  const type=servingGlassOptions(recipe)[0];
  const [light,dark]=palette(recipe);
  const id='sip'+(++serial);
  const paint=`<defs><linearGradient id="${id}" x2="0.25" y2="1"><stop stop-color="${light}"/><stop offset="1" stop-color="${dark}"/></linearGradient></defs>`;
  const open=`<svg class="glass-portrait" data-shape="${type??'unknown'}" viewBox="0 0 112 126" aria-hidden="true">${paint}`;
  if(!type)return open+`<path d="M56 18 C49 38 26 59 26 76a30 30 0 0 0 60 0C86 59 63 38 56 18Z" fill="url(#${id})" stroke="#987a61" stroke-width="1.5"/><path d="M35 80q2 10 12 14" stroke="white" fill="none" stroke-width="4" stroke-linecap="round"/>${garnish(recipe,77,56)}</svg>`;
  const glass=glassById(type);
  const scale=Math.min(42/glass.maxHalf,88/(224-glass.rim));
  const y=v=>round(110-(224-v)*scale),x=(v,side)=>round(56+v*scale*side);
  const path=points=>[...points.map(([a,b])=>[x(b,-1),y(a)]),...points.slice().reverse().map(([a,b])=>[x(b,1),y(a)])].join(' ');
  const rim=y(glass.rim),foot=y(glass.floor),r=round(glass.topHalf*scale);
  const level=liquidLevel(glass,glass.capacity*(type==='rocks'?.61:.76));
  const width=glassRadius(glass,level);
  const drink=path([[level,width],...glass.profile.filter(([a])=>a>level)]);
  const ids=recipe.ingredients.map(i=>i.id).join(' ');
  const stem=glass.stand?`<path d="M56 ${foot}V109m-16 1q16-5 32 0Z" stroke="${ink}" stroke-width="2" fill="#ffffff"/>`:'';
  const handle=type==='mule-mug'?'<path d="M84 46 Q119 41 103 76 Q98 87 84 85" fill="none" stroke="#b96e40" stroke-width="6"/>':'';
  const body=type==='mule-mug'?'#d68d56':type==='tiki'?'#b47848':'#fffaf0';
  const ice=!glass.stand&&type!=='shot'&&/\bice\b/.test(ids)?
    '<g fill="#fff" fill-opacity=".38" stroke="#fff" stroke-opacity=".7"><rect x="41" y="70" width="26" height="25" rx="5" transform="rotate(14 54 82)"/><rect x="53" y="50" width="24" height="22" rx="4" transform="rotate(-18 65 61)"/></g>':'';
  return open+`<defs><clipPath id="${id}c"><polygon points="${drink}"/></clipPath></defs>
    <ellipse cx="56" cy="112" rx="${glass.stand?24:round(glass.bottomHalf*scale+6)}" ry="4" fill="#55291e" opacity=".12"/>
    ${stem}${handle}<polygon points="${path(glass.shellProfile)}" fill="${body}" stroke="${ink}" stroke-width="1.6" stroke-linejoin="round"/>
    <g clip-path="url(#${id}c)"><rect width="112" height="118" fill="url(#${id})"/>${ice}
      <path d="M${x(width*.77,-1)} ${y(level)+3} L${x(glass.bottomHalf*.72,-1)} ${foot-4}" stroke="#fff" stroke-width="3" stroke-opacity=".52" stroke-linecap="round"/></g>
    <ellipse cx="56" cy="${y(level)}" rx="${round(width*scale)}" ry="2.4" fill="${/egg-white|espresso/.test(ids)?'#faeaca':light}"/>
    <ellipse cx="56" cy="${rim}" rx="${r}" ry="2.5" fill="#fff" fill-opacity=".3" stroke="${ink}" stroke-width="1.35"/>
    ${garnish(recipe,56+r*.68,Math.max(19,rim-2))}</svg>`;
}
