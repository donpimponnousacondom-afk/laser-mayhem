import * as T from 'three'

// One cached, vertex-coloured mesh. The beak points along local +Z, the
// belly sits 4 m below the pivot and the last feather reaches 4 m above it.
let shape, finish
export function makeDuck() {
  if (!shape) {
    const cube = new T.BoxGeometry().toNonIndexed()
    const {position, normal} = cube.attributes
    const points = [], normals = [], colors = [], tint = new T.Color()
    const sun = 0xffd51c, lemon = 0xffdf21, warm = 0xffbc0d, gold = 0xffa90d
    const shine = 0xffef76, white = 0xfff7be, ink = 0x111425
    // Coordinates in eighths of a metre, measured from the flat base.
    function piece(x0,y0,z0,x1,y1,z1,color) {
      tint.setHex(color)
      for(let i=0;i<position.count;i++) {
        points.push(
          (position.getX(i)<0?x0:x1)/8,
          (position.getY(i)<0?y0:y1)/8-4,
          (position.getZ(i)<0?z0:z1)/8
        )
        normals.push(normal.getX(i),normal.getY(i),normal.getZ(i))
        colors.push(tint.r,tint.g,tint.b)
      }
    }
    function course(y0,y1,w,back,front,corner,color) {
      piece(-w,y0,back+corner,w,y1,front-corner,color)
      const mid = Math.floor(corner/2)
      for(const s of [-1,1]) {
        const rim = s>0 ? front : back
        const part = (a,b,r) => piece(-r,y0,rim-s*(s>0?b:a),r,y1,rim-s*(s>0?a:b),color)
        if(mid) part(mid,corner,w-mid)
        part(0,mid||corner,w-corner)
      }
    }

    // Round belly, upturned tail and the two moulded wings.
    course(.42,3,17,-24,14,5,gold)
    // An enormous target printed on the bottom for anyone looking straight up.
    course(.28,.42,12,-17,7,6,0xff4029)
    course(.14,.28,8,-13,3,4,0xfff6df)
    course(0,.14,4,-9,-1,2,0xff4029)
    course(3,7,21,-27,17,7,warm)
    course(7,12,23,-29,19,7,sun)
    course(12,21,24,-29,20,7,sun)
    course(21,25,22,-26,18,6,lemon)
    course(25,28,18,-22,14,6,lemon)
    piece(-11,14,-32,11,22,-28,warm)
    piece(-10,19,-35,10,26,-26,sun)
    piece(-8,24,-37,8,29,-25,lemon)
    piece(-6,29,-37,6,32,-31,lemon)
    piece(-4,32,-37,4,34,-34,shine)
    for (const sign of [-1,1]) {
      const side = (a,b,y0,y1,z0,z1,c) =>
        piece(sign>0?a:-b,y0,z0,sign>0?b:-a,y1,z1,c)
      side(21,26,10,21,-22,9,warm)
      side(20,25,21,24,-22,6,sun)
      side(18,23,24,27,-26,-10,lemon)
      side(25,28,13,21,-16,7,lemon)
      side(24,27,21,24,-19,4,lemon)
      side(23,26,15,19,-26,-21,lemon)
      side(27,28.2,17,21,-16,-7,shine)
      side(27,28.2,17,19,-6,-3,shine)
    }

    // Cheeks, crown and curl.
    course(26,30,14,-5,20,5,warm)
    course(30,34,17,-8,23,6,sun)
    course(34,40,19,-10,25,6,sun)
    course(40,51,19,-10,25,6,lemon)
    course(51,55,17,-8,23,6,lemon)
    course(55,58,14,-5,20,5,lemon)
    course(58,60,10,-1,16,4,lemon)
    piece(-5,60,6,5,62,14,sun)
    piece(-4,62,4,2,64,11,lemon)
    piece(-9,60,0,-5,63,6,lemon)
    piece(-9,55,19.96,-4,57,20.15,white)
    piece(-4,57,19.96,-2,58,20.15,shine)

    // Two glossy black eyes and an arched, mildly suspicious eyebrow.
    for(const s of [-1,1]) {
      const x=9*s
      piece(x-4,40,24,x+4,49,26,ink)
      piece(x-3,39,24,x+3,40,26,ink)
      piece(x-3,49,24,x+3,50,26,ink)
      piece(x-3,46,26,x,49,26.26,0xffffff)
      piece(x+.5,41,26,x+2,42.5,26.25,0x83ccff)
      piece(x-4,36,23.5,x+4,38,25.25,0xffaa23)
      const side=s*19
      piece(side-.3,36,11,side+.3,39,18,0xff9a27)
      piece(side-.21,38,9,side+.21,40,12,0xffb323)
      piece(side-.2,46,-2,side+.2,49,5,shine)
      piece(side-.2,49,5,side+.2,51,8,white)
      piece(s*13-1,41,20,s*13+1,48,25.1,ink)
    }
    piece(-12,51,22,-5,52.7,23.63,0x7d400c)
    piece(-6,50,24,-4,51,25.5,0x7d400c)
    piece(5,53,22,10,54.7,23.4,0x7d400c)
    piece(10,52,22,11.3,53.7,23.4,0x7d400c)

    // Wide two-piece orange bill with a dark smile.
    course(29,31,9,21,34,3,0xff630d)
    course(31,32,11,22,36,3,0xf34a09)
    course(32,33,10,23,35,3,0x78250f)
    course(33,36,12,22,37,3,0xff7c12)
    course(36,38,8,23,32,2,0xff9814)
    for (const s of [-1,1]) piece(s*4-1,38,28,s*4+1,38.3,30,0xc44909)
    piece(-8,35,37,-3,36,37.13,0xffcc66)
    cube.dispose()
    shape = new T.BufferGeometry()
    shape.setAttribute('position',new T.Float32BufferAttribute(points,3))
    shape.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
    shape.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    shape.computeBoundingSphere()
    finish = new T.MeshPhongMaterial({vertexColors:true,shininess:27,specular:0x333333})
  }
  const toy = new T.Mesh(shape,finish)
  toy.name='Quack'
  toy.castShadow=toy.receiveShadow=true
  return toy
}
