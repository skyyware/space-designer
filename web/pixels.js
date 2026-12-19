function pixel(points){
  return points.map(([d,color])=>`<path d="${d}" fill="${color}"/>`).join('')
}
const silhouettes={
  workshop:[
    ['M12 2h8v4h-8ZM6 6h20v3h4v11h-4v3h4v7H2v-7h4v-3H2V9h4Z','#171831'],
    ['M14 3h4v5h-4Z','#ffb956'],
    ['M7 8h18v13H7Z','#54e2b9'],
    ['M9 10h14v8H9Z','#26517a'],
    ['M11 12h3v3h-3Zm7 0h3v3h-3Z','#fff2ab'],
    ['M4 13h3v5H4Zm21 0h3v5h-3ZM8 23h16v3H8Z','#ff9d59'],
    ['M5 26h3v2H5Zm7 0h3v2h-3Zm7 0h3v2h-3Zm6 0h3v2h-3Z','#7e8ead']
  ],
  orchard:[
    ['M13 1h5v6h-5ZM8 3h5v2H8ZM3 12h3V8h7V6h6v2h7v4h3v12h-3v4h-5v2H10v-2H6v-4H3Z','#532e36'],
    ['M6 13h3v-3h14v3h3v10h-3v3h-6v-2h-3v2H9v-3H6Z','#e84232'],
    ['M7 13h3v-2h5v3h-3v3h-2v3H7Z','#ffaf59'],
    ['M9 13h4v2h-2v2H9Z','#fff2c6'],
    ['M18 5h4V2h8v4h-5v2h-7Z','#57c45f'],
    ['M22 18h4v5h-3v3h-5v-2h3Z','#be2f34']
  ],
  league:[
    ['M3 14h3v-4h5V7h11v3h3v4h4v11H3Z','#12243d'],
    ['M5 15h3v-3h4V9h8v3h3v3h4v5H5Z','#39e0bf'],
    ['M12 12h8v3h-8Z','#296e9d'],
    ['M6 16h6v2H6Zm15 0h5v2h-5Z','#fff1ad'],
    ['M6 20h5v3H6Zm15 0h5v3h-5Z','#647c92'],
    ['M12 18h8v2h-8Z','#12243d'],
    ['M25 1h4v2h2v5h-2v2h-5V8h-2V3h3Z','#ffffff'],
    ['M25 4h3v3h-3Z','#16223a']
  ],
  exit:[['M3 2h20v28H3Z','#101b35'],['M5 4h16v24H5Z','#72e9d1'],['M8 7h11v20H8Z','#286695'],['M25 10h3v3h3v5h-3v3h-3v-3H14v-5h11Z','#ffd676']],
  pause:[['M6 4h7v24H6Zm13 0h7v24h-7Z','currentColor']],
  play:[['M6 3v26L29 16Z','currentColor']],
  sound:[['M2 11h6l9-8v26l-9-8H2Zm19-2h3v14h-3Zm6-4h3v22h-3Z','currentColor']],
  silent:[['M2 11h6l9-8v26l-9-8H2Zm18 0h3v3h-3Zm6 0h3v3h-3Zm-3 3h3v4h-3Zm-3 4h3v3h-3Zm6 0h3v3h-3Z','currentColor']],
  close:[['M4 4h5v5H4Zm19 0h5v5h-5ZM9 9h5v5H9Zm9 0h5v5h-5Zm-5 4h6v6h-6Zm-4 5h5v5H9Zm9 0h5v5h-5Zm-14 5h5v5H4Zm19 0h5v5h-5Z','currentColor']],
  boost:[['M14 1h12l-8 12h8L9 31l4-13H5Z','currentColor']]
}
export const sprite=name=>`<svg viewBox="0 0 32 32" width="32" height="32" shape-rendering="crispEdges" aria-hidden="true">${pixel(silhouettes[name])}</svg>`

export function wallpaper(target){
  const c=target.getContext('2d',{alpha:false})
  const width=400,height=280
  target.width=width;target.height=height
  const block=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(Math.floor(x),Math.floor(y),w,h)}
  const sky=['#254177','#344d91','#5e68b1','#927dc7','#d88bb5','#ef977d','#ffb46f','#ffca87']
  sky.forEach((v,i)=>block(0,i*20,width,21,v))
  for(let i=0;i<107;i++){
    const x=i*397%width,y=(i+13)*79%85
    block(x,y,1,1,'#ffecdb99')
    if(i%11===5){block(x-1,y,3,1,'#fce9d5');block(x,y-1,1,3,'#fce9d5')}
  }
  for(let y=-39;y<=39;y++){
    const span=Math.floor(Math.sqrt(39*39-y*y))
    if(y>3&&y%5===1)continue
    block(273-span,112+y,span*2,1,y<6?'#fff5b4':'#ffd379')
  }
  for(let n=0;n<11;n++){
    const x=n*147%393-15,y=49+n*37%50
    const gray=n%3?'#f7b39d':'#efd0ba'
    block(x,y,17+n*2,2,gray)
    block(x+4,y-2,10,2,gray)
    block(x+7,y-3,6,2,gray)
  }
  const ridge=(mean,size,shift,color)=>{
    for(let i=0;i<width;i++){
      const level=mean+size*(Math.sin(i*.031+shift)+.34*Math.sin(i*.069+shift)+.24*Math.sin(i*.19))
      block(i,level,1,130,color)
    }
  }
  ridge(137,19,4.7,'#996698')
  ridge(149,24,5.6,'#604779')
  ridge(160,21,6.1,'#383d70')
  block(0,169,400,111,'#315197')
  for(let i=0;i<135;i++){
    const y=170+i*43%87
    block(i*59%400,y,3+i%21,1,i%4?'#4971ac':'#8e86bd')
  }
  for(let i=0;i<52;i++){
    const y=170+i,span=32-i*.51+Math.sin(i*37)*7
    block(273-span+Math.sin(i*3)*6,y,Math.round(2*span),1,i%3?'#fda784':'#9475af')
  }
  ridge(240,36,3.8,'#1c3559')
  ridge(265,24,1.3,'#102742')
  for(let i=0;i<35;i++){
    const x=i*13-24
    const y=255+Math.sin(i*.55+3)*11
    const h=14+(i*19)%39
    for(let j=0;j<h;j++){
      const span=Math.floor(j*.23*(.6+(j%8)/19))
      block(x-span,y-h+j,1+2*span,1,'#0e2039')
    }
    block(x-1,y,3,29,'#0e2039')
  }
}
