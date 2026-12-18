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
  const glass=new T.MeshPhongMaterial({color:0x421604,specular:0x9b8068,shininess:125})
  const pump=new T.MeshPhongMaterial({color:0x171516,specular:0x444444,shininess:44})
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
  const spout=new T.CatmullRomCurve3([[0,2.46],[-.34,2.49],[-.62,2.48],[-.85,2.42]].map(([x,y])=>new T.Vector3(x,y,0)))
  mesh(new T.TubeGeometry(spout,25,.073,20),pump).scale.z=1.85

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
  const paper=new T.MeshPhongMaterial({map:labels[0],shininess:28,specular:0x15100b})
  for(const angle of [-Math.PI/2,Math.PI/2])
    mesh(new T.CylinderGeometry(1.004,1.004,2.53,80,1,true,angle,Math.PI),paper,-.81)
  scene.add(new T.HemisphereLight(0xfff6eb,0xe7be96,1.55))
  for(const [x,y,z,power] of [[-5,5,4,2],[4,2,-3,3],[3,1,4,1]]){
    const light=new T.DirectionalLight(0xfff1dc,power)
    light.position.set(x,y,z)
    scene.add(light)
  }
  stage.append(renderer.domElement)
  let frame
  function draw(){
    frame=0
    const width=stage.clientWidth,height=stage.clientHeight
    if(!height)return
    const mobile=width<=740
    const p=T.MathUtils.clamp((track.offsetTop-track.getBoundingClientRect().top)/(track.offsetHeight-innerHeight),0,1)
    const t=p*p*(3-2*p)
    const scale=(mobile ? .51 : .94)*(1+t*(mobile ? 2.15 : .85))
    bottle.scale.setScalar(scale)
    bottle.position.set((mobile?0:1.13*width/height)*(1-t),mobile ? 1.24*(1-t) : 0,0)
    bottle.rotation.set(.055+.13*t,.18+Math.PI*2*t,-.04+.17*Math.sin(t*Math.PI))
    track.style.setProperty('--visible',Math.max(0,1-p*3))
    for(const element of track.querySelectorAll('.controls,.copy'))element.inert=p>=1/3
    track.style.setProperty('--shift',-p*140+'px')
    paper.map=labels[Number(photo.classList.contains('fruit'))]
    renderer.render(scene,camera)
  }
  function schedule(){if(!frame)frame=requestAnimationFrame(draw)}
  function resize(){
    track.classList.toggle('movie',!still.matches)
    if(!stage.clientHeight)return
    renderer.setPixelRatio(Math.min(Math.max(1,devicePixelRatio),1.75))
    renderer.setSize(stage.clientWidth,stage.clientHeight,false)
    camera.aspect=stage.clientWidth/stage.clientHeight
    camera.updateProjectionMatrix()
    draw()
  }
  resize()
  addEventListener('resize',resize)
  still.addEventListener('change',resize)
  photo.addEventListener('aroma',schedule)
  addEventListener('scroll',()=>{if(scrollY<track.offsetHeight)schedule()},{passive:true})
  renderer.domElement.addEventListener('webglcontextlost',()=>track.classList.remove('movie'))
}
