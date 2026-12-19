import * as T from './three.module.min.js'

const track=document.querySelector('#track'), stage=document.querySelector('#stage')
const photo=document.querySelector('#photo')
const still=matchMedia('(prefers-reduced-motion: reduce), (max-height: 640px)')
if(!still.matches) start().catch(()=>track.classList.remove('movie'))

async function start(){
  const images=[...document.querySelectorAll('article img')]
  await Promise.all(images.map(img=>img.decode()))
  const renderer=new T.WebGLRenderer({alpha:true,antialias:true})
  const scene=new T.Scene(), camera=new T.PerspectiveCamera(32,1,.1,50)
  camera.position.z=10
  const bottle=new T.Group()
  scene.add(bottle)
  // Large studio panels give the curved amber walls elongated reflections.
  const pixels=new Uint16Array(512*256*4)
  for(let y=0;y<256;y++)for(let x=0;x<512;x++){
    let light=.065+.16*y/256
    if(y>66 && y<210 && (x>30&&x<46 || x>335&&x<342))light=5
    if(y>186 && y<206 && x>80 && x<220)light=2.8
    if(y>60 && y<178 && x>145 && x<182)light=3
    const k=(y*512+x)*4
    for(let c=0;c<4;c++)pixels[k+c]=T.DataUtils.toHalfFloat(c===3?1:light)
  }
  const studio=new T.DataTexture(pixels,512,256,T.RGBAFormat,T.HalfFloatType)
  studio.mapping=T.EquirectangularReflectionMapping
  studio.needsUpdate=true
  scene.environment=studio
  const glass=new T.MeshPhysicalMaterial({color:0x391000,roughness:.19,clearcoat:1,clearcoatRoughness:.09,ior:1.52})
  const pump=new T.MeshStandardMaterial({color:0x121113,roughness:.31})
  const collar=new T.MeshStandardMaterial({color:0x100f10,roughness:.16})
  function mesh(shape,material,y=0){
    const part=new T.Mesh(shape,material)
    part.position.y=y
    bottle.add(part)
    return part
  }
  function cylinder(radius,height,y){
    return mesh(new T.CylinderGeometry(radius,radius,height,80),pump,y)
  }
  mesh(new T.LatheGeometry([[0,-2.5],[.82,-2.5],[.93,-2.46],[.985,-2.35],[1,-2.18],[1,.49],[.99,.64],[.94,.83],[.84,1],[.68,1.15],[.4,1.31],[.34,1.37],[.34,1.56],[0,1.56]].map(v=>new T.Vector2(...v)),96),glass)
  cylinder(.36,.14,1.48)
  for(const [radius,y] of [[.35,1.42],[.408,1.55],[.402,2.035],[.255,2.15],[.268,2.483]]){
    mesh(new T.TorusGeometry(radius,.018,10,80),collar,y).rotation.x=Math.PI/2
  }
  mesh(new T.TorusGeometry(.92,.048,12,96),glass,-2.39).rotation.x=Math.PI/2
  cylinder(.413,.51,1.8)
  const ridge=new T.InstancedMesh(new T.CylinderGeometry(.009,.009,.475,6),pump,88)
  bottle.add(ridge)
  for(let i=0;i<88;i++){
    const a=i*Math.PI/44
    ridge.setMatrixAt(i,new T.Matrix4().makeTranslation(.414*Math.sin(a),1.8,.414*Math.cos(a)))
  }
  cylinder(.257,.16,2.1)
  cylinder(.217,.28,2.29)
  cylinder(.278,.09,2.46)
  const spout=new T.CatmullRomCurve3([[0,2.46],[-.34,2.49],[-.62,2.48],[-.86,2.43],[-.91,2.395]].map(([x,y])=>new T.Vector3(x,y,0)))
  mesh(new T.TubeGeometry(spout,25,.073,20),collar).scale.z=1.85
  const tip=mesh(new T.RingGeometry(.045,.074,32),collar,2.395)
  tip.position.x=-.91
  tip.rotation.y=-Math.PI/2
  tip.rotation.x=-.6
  tip.scale.x=1.85

  // Reverse the cylindrical perspective in each product photograph.
  const labels=images.map((img,i)=>{
    const canvas=document.createElement('canvas')
    canvas.width=768;canvas.height=512
    const ctx=canvas.getContext('2d')
    const [x,y,w,h]=i?[166,324,224,288]:[668,411,348,438]
    for(let j=0;j<768;j++){
      const u=.5-.48*Math.cos(Math.PI*j/768)
      ctx.drawImage(img,x+w*u,y,1,h,j,0,1,512)
    }
    const map=new T.CanvasTexture(canvas)
    map.colorSpace=T.SRGBColorSpace
    return map
  })
  const paper=new T.MeshStandardMaterial({map:labels[0],roughness:.53})
  const back=document.createElement('canvas')
  back.width=768;back.height=512
  const ctx=back.getContext('2d')
  ctx.fillStyle='#21140e'
  ctx.fillRect(0,0,768,512)
  ctx.fillStyle='#d9a667'
  ctx.textAlign='center'
  ctx.font='bold 49px Georgia'
  ctx.fillText('Amanzi echibi',384,210)
  ctx.font='24px Arial'
  ctx.fillText('Гель для мытья посуды',384,270)
  ctx.fillText('500 мл',384,410)
  for(const y of [10,500])ctx.fillRect(0,y,768,2)
  const reverse=new T.CanvasTexture(back)
  reverse.colorSpace=T.SRGBColorSpace
  mesh(new T.CylinderGeometry(1.004,1.004,2.53,80,1,true,-Math.PI/2,Math.PI),paper,-.81)
  mesh(new T.CylinderGeometry(1.004,1.004,2.53,80,1,true,Math.PI/2,Math.PI),new T.MeshStandardMaterial({map:reverse,roughness:.53}),-.81)
  scene.add(new T.HemisphereLight(0xfff6eb,0xe7be96,.95))
  const key=new T.DirectionalLight(0xfff3e5,1.05)
  key.position.set(-4,6,6)
  scene.add(key)
  stage.append(renderer.domElement)
  let frame,progress,last
  const controls=track.querySelectorAll('.controls,.copy')
  function draw(now){
    frame=0
    const width=stage.clientWidth,height=stage.clientHeight
    if(!height)return
    const mobile=width<=740
    const target=T.MathUtils.clamp((track.offsetTop-track.getBoundingClientRect().top)/(track.offsetHeight-innerHeight),0,1)
    const dt=T.MathUtils.clamp((now-last)/1000,0,.032)
    last=now
    progress=progress===undefined?target:T.MathUtils.damp(progress,target,12,dt)
    if(Math.abs(target-progress)<.00025)progress=target
    else frame=requestAnimationFrame(draw)
    const p=progress
    const t=p*p*(3-2*p)
    stage.style.setProperty("--shadow",Math.max(0,1-p*5))
    const scale=(mobile ? .51 : .94)*(1+t*(mobile ? 2.15 : .85))
    bottle.scale.setScalar(scale)
    bottle.position.set((mobile?0:1.13*width/height)*(1-t),mobile ? 1.24*(1-t) : 0,0)
    bottle.rotation.set(.055+.13*t,.18+Math.PI*2*t,-.04+.17*Math.sin(t*Math.PI))
    track.style.setProperty('--visible',Math.max(0,1-p*3))
    for(const element of controls)if(element.inert!==(p>=1/3))element.inert=p>=1/3
    track.style.setProperty('--shift',-p*140+'px')
    paper.map=labels[Number(photo.classList.contains('fruit'))]
    renderer.render(scene,camera)
  }
  function schedule(){
    if(frame)return
    last=performance.now()
    frame=requestAnimationFrame(draw)
  }
  function resize(){
    track.classList.toggle('movie',!still.matches)
    if(!stage.clientHeight)return
    renderer.setPixelRatio(Math.min(Math.max(1,devicePixelRatio),1.6))
    renderer.setSize(stage.clientWidth,stage.clientHeight,false)
    camera.aspect=stage.clientWidth/stage.clientHeight
    camera.updateProjectionMatrix()
    cancelAnimationFrame(frame)
    draw(performance.now())
  }
  resize()
  addEventListener('resize',resize)
  still.addEventListener('change',resize)
  photo.addEventListener('aroma',schedule)
  addEventListener('scroll',()=>{if(scrollY<track.offsetHeight || progress!==1)schedule()},{passive:true})
  renderer.domElement.addEventListener('webglcontextlost',()=>track.classList.remove('movie'))
}
