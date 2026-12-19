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
  for(const [radius,y] of [[.35,1.42],[.408,1.55],[.402,2.035],[.255,2.15]]){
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
  const head=new T.Group()
  bottle.add(head)
  head.add(cylinder(.217,.28,2.29),cylinder(.278,.09,2.46))
  const rim=mesh(new T.TorusGeometry(.268,.018,10,80),collar,2.483)
  rim.rotation.x=Math.PI/2
  head.add(rim)
  const spout=new T.CatmullRomCurve3([[0,2.46],[-.34,2.49],[-.7,2.48],[-1.06,2.41],[-1.16,2.36],[-1.18,2.28]].map(([x,y])=>new T.Vector3(x,y,0)))
  const arm=mesh(new T.TubeGeometry(spout,48,.073,32),collar)
  arm.scale.z=1.6
  const lip=mesh(new T.TorusGeometry(.056,.018,12,48),collar,2.28)
  lip.position.x=-1.18
  lip.rotation.x=Math.PI/2
  lip.scale.y=1.6
  head.add(arm,lip)

  const gel=new T.MeshPhysicalMaterial({color:0xf49812,roughness:.08,clearcoat:1,
    clearcoatRoughness:.035,ior:1.42,transparent:true,opacity:.66,envMapIntensity:1.65})
  // One continuous surface avoids a visible seam between the thread and the bulb.
  const shape=new T.SphereGeometry(1,48,80)
  const drop=mesh(shape,gel)
  drop.frustumCulled=false
  const coords=shape.attributes.position
  const original=coords.array.slice()
  const smooth=T.MathUtils.smoothstep
  const stroke=p=>.19*(smooth(p,.54,.67)-smooth(p,.78,.92))
  function dispense(p){
    head.position.y=-stroke(p)
    const grow=smooth(p,.59,.79)
    drop.visible=grow>0&&p<1
    if(!drop.visible)return
    const stretch=smooth(p,.68,.83)
    const release=smooth(p,.83,.865)
    const fall=Math.max(0,(p-.83)/.17)
    const radius=.133*Math.cbrt(grow)
    const length=radius*(1+.58*stretch-.69*smooth(p,.83,.9)+.11*smooth(p,.9,.97))
    const distance=radius*.82+.39*stretch+3.1*fall*fall
    drop.position.set(-1.18,2.28-stroke(Math.min(p,.83))-distance,0)
    const thread=Math.max(0,distance-length)*(1-release)
    for(let i=0;i<coords.count;i++){
      const v=original[3*i+1]
      const u=Math.max(0,v)
      const taper=1-.5*stretch*(1-release)*u*u
      const spread=radius*taper
      const y=length*v+thread*u**5
      const top=smooth(u,.93,1)*(1-release)*Math.min(1,grow*10)
      const base=Math.sqrt(Math.max(0,1-v*v))
      const r=spread*base*(1-.83*stretch*(1-release)*u**8)+top*(.047*u**30+.013*(1-stretch))
      const angle=(i%49)*Math.PI/24
      coords.setXYZ(i,-Math.cos(angle)*r,y,Math.sin(angle)*r)
    }
    coords.needsUpdate=true
    shape.computeVertexNormals()
  }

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
  let frame,progress,last,lychee=false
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
    const turn=smooth(p,.01,.29)
    // Swap the front label while the back faces the camera.
    if(lychee!==(turn>=.5)){
      lychee=turn>=.5
      selectAroma(Number(lychee))
    }
    const t=smooth(p,.4,.62)
    const close=smooth(p,.44,.62)
    const fade=smooth(p,.38,.48)
    stage.style.setProperty("--shadow",1-fade)
    const scale=T.MathUtils.lerp(mobile ? .51 : .94, mobile ? Math.min(2.12,3.3*width/height) : 3.25,close)
    bottle.scale.setScalar(scale)
    bottle.position.set((mobile?0:1.13*width/height)*(1-t)+close*scale*(mobile ? .62 : .67),(mobile ? 1.24*(1-t) : 0)-close*scale*1.82,0)
    bottle.rotation.set(.055*(1-t),.18*(1-t)+Math.PI*2*turn,-.04*(1-t)+.09*Math.sin(turn*Math.PI))
    dispense(.54+.46*Math.max(0,p-.62)/.38)
    track.style.setProperty('--visible',1-fade)
    for(const element of controls)if(element.inert!==(fade===1))element.inert=fade===1
    track.style.setProperty('--shift',-fade*65+'px')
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
