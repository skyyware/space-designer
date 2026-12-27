const glyphs={
  search:'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0ZM16 16l5 5',
  people:'M15 20v-1a5 5 0 0 0-5-5H7a5 5 0 0 0-5 5v1m10-13a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0m4-3a3.5 3.5 0 0 1 0 7m6 9v-1a5 5 0 0 0-4-4.9',
  camera:'M3 8a2 2 0 0 1 2-2h3l2-3h4l2 3h3a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2ZM16 13a4 4 0 1 1-8 0 4 4 0 0 1 8 0M18 9h.1',
  album:'M6 4h13a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2ZM4 15l4-4 3 3 4-5 6 6M10 8a1 1 0 1 1-2 0 1 1 0 1 1 2 0',
  download:'M4 16v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2M12 3v12m-5-5 5 5 5-5',
  chat:'M6 4h12a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3h-8l-6 3v-4a3 3 0 0 1-1-2V7a3 3 0 0 1 3-3ZM8 9h8m-8 4h5',
  send:'M12 19V5m-6 6 6-6 6 6',
  sun:'M12 2v2m0 16v2M2 12h2m16 0h2M4.93 4.93l1.41 1.41m11.32 11.32 1.41 1.41m0-14.14-1.41 1.41M6.34 17.66l-1.41 1.41M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0',
  help:'M9 9a3 3 0 1 1 4.5 2.6C12.6 12 12 12.5 12 14m0 3v.1M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0',
  furniture:'M5 10V7a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v3M5 17v3m14-3v3M7 14v-2a2.5 2.5 0 1 0-5 0v3a3 3 0 0 0 3 3h14a3 3 0 0 0 3-3v-3a2.5 2.5 0 1 0-5 0v2Z',
  pointer:'M12 22c5 0 7-3 7-8V9a7 7 0 1 0-14 0v5c0 5 2 8 7 8ZM12 6v4',
  adjust:'M3 6h6m4 0h8M3 18h10m4 0h4M3 12h2m4 0h12M9 4h4v4H9zM5 10h4v4H5zm8 6h4v4h-4z',
  plan:'M3 11V4h7m4 0h7v7m0 3v6h-7m-4 0H3v-6m4-2h10m-5-5v10',
  expand:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
  arrow:'M4 12h16m-6-6 6 6-6 6',back:'M20 12H4m6-6-6 6 6 6',down:'m6 9 6 6 6-6',
  check:'m4 12 5 5L20 6',close:'M5 5l14 14M5 19 19 5',plus:'M4 12h16M12 4v16',minus:'M4 12h16',
  reset:'M4 4v6h6M4 10a8 8 0 1 1 0 5',rotate:'M20 4v6h-6m6 0a8 8 0 1 0 0 5',
  inspire:'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
  room:'M3 7l9-5 9 5v10l-9 5-9-5zM3 7l9 5 9-5m-9 5v10',
  shop:'M4 7h16l1 14H3L4 7Zm5 2V6a3 3 0 0 1 6 0v3',map:'M3 3h18v18H3zM12 3v6m0 5v7m0-4h5M3 11h5',
  external:'M14 4h6v6m0-6L9 15M9 5H4v15h15v-5',
  zoom:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0zm-2 5 6 6M7 10h6m-3 3V7',
  user:'M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM4 21a8 8 0 0 1 16 0',
  eye:'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Zm13 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
  lock:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3m-4 4v3',
  info:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0Zm-10 5v-6m0-4v.5',
  vote:'M3 12v8h18v-8M7 13h10M6 7l4 4 8-8',
  move:'M12 3v18M3 12h18M9 6l3-3 3 3M6 9l-3 3 3 3m12-6 3 3-3 3m-9 3 3 3 3-3',
  north:'M12 21V3m-6 6 6-6 6 6',south:'M12 3v18m-6-6 6 6 6-6',
  heart:'M12 21 3.8 12.5C-1 6 7 1 12 7c5-6 13-1 8.2 5.5Z',
  copy:'M8 8h13v13H8zM15 5V3H3v12h2'
}
const icon=(name,size=19)=>`<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${glyphs[name]}"/></svg>`
const esc=value=>String(value??'').replace(/[<>"'&]/g,k=>({'<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;','&':'&amp;'})[k])
const button=(action,label,cls='secondary',extra='')=>`<button type="button" class="${cls}" data-action="${action}" ${extra}>${label}</button>`
const roundNames=['Stimmung','Material','Alltag']
const headlines=['Wo fühlst du dich wohl?','Welches Material passt?','Was steht im Mittelpunkt?']
const leads=['Wähle eine Stimmung.','Vergleiche Holz, Stoff und Farbe.','Wähle eine Aufteilung für deinen Alltag.']
const options=[
  [
    ['Warm & ruhig','Sand, Ton und weiches Licht',['#dfcdb2','#a96845','#9c492c']],
    ['Soft Industrial','Beton, dunkles Holz und Stahl',['#ada193','#755646','#302f2b']],
    ['Hell & natürlich','Helles Holz, Leinen und Salbei',['#eee7d7','#d6ae77','#93a68c']],
    ['Dunkel & markant','Petrol, Messing und Orange',['#274948','#ad7b44','#d8732d']]
  ],
  [
    ['Eiche & Leinen','Naturfarben und feine Struktur',['#d8b27f','#e5d6b7','#c67554']],
    ['Nussbaum & Oliv','Dunkle Maserung, matter Stoff',['#673d26','#777765','#b8704b']],
    ['Stein & Baumwolle','Ruhige Grau- und Grüntöne',['#c5c6ae','#ac9d89','#53705d']],
    ['Holz & Rostrot','Sattes Polster, warmer Akzent',['#ad5338','#633522','#dca769']]
  ],
  [
    ['Gaming zuerst','Mehr Platz am Schreibtisch',['#664f43','#37494e','#7c9caf']],
    ['Lounge zuerst','Das Sofa bildet die Mitte',['#c19c77','#ae593f','#e4d7bc']],
    ['Alles in Balance','Zwei Bereiche, klare Wege',['#c4c5ac','#af895b','#4a5042']],
    ['Platz für Gäste','Ein Tisch für gemeinsame Abende',['#ceb483','#945a36','#758061']]
  ]
]
const photo=(round,index)=>'./room-'+String(round*4+index).padStart(2,'0')+'.webp'
let format=new Intl.NumberFormat()
export function setMarket(building){
  const {locale,currency}=building??{}
  format=new Intl.NumberFormat(locale,{style:currency?'currency':'decimal',currency,minimumFractionDigits:2,maximumFractionDigits:2})
}
const money=amount=>amount===null?'Preis offen':format.format(amount/100)
const figure=(round,index)=>{
  const [name,description]=options[round][index]
  return `<img src="${photo(round,index)}" alt="${esc(name+' · '+description)}" width="1120" height="840" draggable="false">`
}
const logo='<span class="logo"><img src="./icon.svg" width="36" height="36" alt=""><span>Space Designer</span></span>'
export {icon,esc,button,roundNames,headlines,leads,options,photo,money,figure,logo}
