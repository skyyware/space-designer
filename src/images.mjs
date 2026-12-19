import jpeg from 'jpeg-js'
import {requireThat} from './request.mjs'

const jfif=Buffer.from('ffd8ffe000104a46494600010100000100010000','hex')
function baseline(text,max){
  requireThat(typeof text==='string'&&text.length<=Math.ceil(max/3)*4&&text.length>=128)
  const raw=Buffer.from(text,'base64')
  requireThat(raw.length<=max&&raw.toString('base64')===text&&raw.readUInt16BE()===0xffd8)
  const parts=[jfif]
  let i=2,width,height
  while(i+4<raw.length){
    const type=raw.readUInt16BE(i),size=raw.readUInt16BE(i+2)
    requireThat(size>=2&&i+2+size<raw.length)
    const end=i+size+2
    if(type===0xffc0){
      requireThat(!width&&size===17&&raw[i+4]===8&&raw[i+9]===3)
      height=raw.readUInt16BE(i+5)
      width=raw.readUInt16BE(i+7)
      requireThat(width>=16&&height>=16&&width<=2304&&height<=2304&&width*height<=4000000)
      for(const index of [11,14,17])requireThat([0x11,0x21,0x12,0x22].includes(raw[i+index]))
    }else if(type===0xffda){
      requireThat(width&&size===12&&raw[i+4]===3)
      let n=end
      while(n<raw.length-1){
        if(raw[n++]!==0xff)continue
        const tag=raw[n++]
        if(tag===0xd9){
          requireThat(n===raw.length)
          parts.push(raw.subarray(i))
          return {width,height,bytes:Buffer.concat(parts)}
        }
        requireThat(tag===0||tag>=0xd0&&tag<=0xd7)
      }
      requireThat(false)
    }else if(type>=0xffe0&&type<=0xffef||type===0xfffe){
      i=end
      continue
    }else requireThat([0xffdb,0xffc4,0xffdd].includes(type))
    requireThat(parts.length<48)
    parts.push(raw.subarray(i,end))
    i=end
  }
  requireThat(false)
}
export function galleryImage(data,limit){
  return baseline(data,limit).bytes
}
export function picture(data,camera=null){
  const {bytes,width,height}=baseline(data,camera?1200000:2500000)
  if(camera)requireThat(camera.width===width&&camera.height===height&&Math.max(width,height)<=1600)
  let pixels
  try{
    pixels=jpeg.decode(bytes,{maxMemoryUsageInMB:112,maxResolutionInMP:4,tolerantDecoding:false,useTArray:true})
  }catch{requireThat(false)}
  requireThat(pixels.width===width&&pixels.height===height)
  const image=jpeg.encode({width,height,data:pixels.data},94).data
  requireThat(image.length<=4000000)
  const scale=Math.min(1,420/Math.max(width,height))
  const w=Math.round(width*scale),h=Math.round(height*scale)
  const reduced=Buffer.alloc(w*h*4)
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const start=(Math.floor(y/scale)*width+Math.floor(x/scale))*4
    reduced.set(pixels.data.subarray(start,start+4),(y*w+x)*4)
  }
  return {image,thumb:jpeg.encode({width:w,height:h,data:reduced},82).data}
}
