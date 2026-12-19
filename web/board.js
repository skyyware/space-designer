export function brushes(c){
  const round=Math.round
  const rect=(x,y,w,h,tone)=>{
    c.fillStyle=tone
    c.fillRect(round(x),round(y),round(w),round(h))
  }
  const oval=(x,y,w,h,tone)=>{
    c.fillStyle=tone
    for(let i=-Math.floor(h);i<=h;i++){
      const a=round(w*Math.sqrt(Math.max(0,1-(i/(h+.3))**2)))
      c.fillRect(round(x)-a,round(y)+i,a*2+1,1)
    }
  }
  const path=(points,color,line=0)=>{
    c.beginPath()
    for(let j=0;j<points.length;j+=2)c.lineTo(round(points[j]),round(points[j+1]))
    if(line){
      c.strokeStyle=color
      c.lineWidth=line
      c.stroke()
    }else{
      c.closePath()
      c.fillStyle=color
      c.fill()
    }
  }
  const progress=(x,y,w,fraction,color,back='#151a2e')=>{
    rect(x-w*.5,y,w,5,back)
    rect(x-w*.5+1,y+1,(w-2)*Math.min(1,Math.max(0,fraction)),3,color)
  }
  return {rect,oval,path,progress}
}

export function paintboard(canvas,prepare,state){
  const base=document.createElement('canvas')
  const src=base.getContext('2d',{alpha:false})
  const out=canvas.getContext('2d',{alpha:false})
  const motion=matchMedia('(prefers-reduced-motion: reduce)')
  let render
  const draw=()=>{
    if(!render)return
    out.drawImage(base,0,0)
    render(state,motion.matches)
  }
  const fit=()=>{
    const bounds=canvas.getBoundingClientRect()
    if(!bounds.width||!bounds.height)return
    const ratio=bounds.width/bounds.height
    const w=Math.min(620,Math.max(264,Math.round(ratio*286)))
    const h=Math.min(435,Math.max(169,Math.round(w/ratio)))
    if(render&&w===canvas.width&&h===canvas.height)return
    canvas.width=base.width=w
    canvas.height=base.height=h
    src.imageSmoothingEnabled=out.imageSmoothingEnabled=false
    render=prepare(brushes(src),brushes(out),w,h)
    draw()
  }
  const observer=new ResizeObserver(fit)
  observer.observe(canvas)
  fit()
  return {draw,dispose:()=>observer.disconnect()}
}
