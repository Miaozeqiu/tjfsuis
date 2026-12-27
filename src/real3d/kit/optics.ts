import * as T from 'three'
import { extrude, Parts } from '../kitGeometry'

const sand = 0x837052,
  bronze = 0x63553f,
  worn = 0xa28d67
const anodized = 0x393e41,
  iron = 0x26292c,
  inset = 0x16181a,
  silver = 0x797871
export const sightLine = { HK416: 9.04, MP9: 6.584 }

function pane(w: number, h: number, top: number, foot = top * 0.47) {
  const shape = new T.Shape()
  shape.moveTo(-w + foot, -h).lineTo(w - foot, -h)
  shape.quadraticCurveTo(w, -h, w, -h + foot)
  shape.lineTo(w, h - top).quadraticCurveTo(w, h, w - top, h)
  shape.lineTo(-w + top, h).quadraticCurveTo(-w, h, -w, h - top)
  shape.lineTo(-w, -h + foot).quadraticCurveTo(-w, -h, -w + foot, -h)
  return shape
}

function sideScrew(m: Parts, s: number, x: number, y: number, d: number, r: number) {
  m.pin(inset, s * x, y, d, r, 0.048, 24)
  m.pin(anodized, s * (x + 0.032), y, d, r * 0.864, 0.042, 24)
  m.pin(0x55575a, s * (x + 0.06), y, d, r * 0.731, 0.021, 16)
  m.pin(inset, s * (x + 0.081), y, d, r * 0.46, 0.021, 6)
}

export function shroud(m: Parts, rubber: Parts) {
  const y = sightLine.HK416
  function frame(
    w: number,
    h: number,
    k: number,
    thick: number,
    d: number,
    len: number,
    tint: number,
    bevel: number,
  ) {
    const shape = pane(w, h, k)
    shape.holes.push(pane(w - thick, h - thick, k - thick * 0.5))
    m.add(extrude(shape, len, bevel), tint, 0, y, d)
  }
  // Floated hood, bevels, inner gasket and a second lip around the glass.
  frame(3.01, 2.64, 1.12, 0.195, 1.39, 4.4, sand, 0.053)
  frame(2.775, 2.398, 0.95, 0.161, 1.79, 3.28, iron, 0.047)
  frame(2.59, 2.224, 0.81, 0.11, 1.99, 2.81, inset, 0.025)
  frame(2.5, 2.124, 0.785, 0.056, 1.99, 0.46, 0x5c5e58, 0.018)
  frame(2.45, 2.075, 0.704, 0.074, 2.18, 0.51, 0x242121, 0.012)
  // Shoulders and dovetail are separate from the outer trim.
  m.box(iron, 0, 3.79, 1.65, 4.44, 0.68, 9.08, 0.125)
  m.box(0x494942, 0, 4.28, 1.87, 5.25, 0.51, 8.78, 0.098)
  rubber.box(inset, 0, 4.55, 1.97, 5.13, 0.12, 8.4, 0.048)
  m.box(bronze, 0, 5.47, 1.9, 5.66, 1.77, 8.02, 0.245)
  rubber.box(0x292a26, 0, 6.325, 1.64, 5.58, 0.28, 6.92, 0.115)
  m.box(anodized, 0, 6.69, 1.72, 5.28, 0.72, 4.06, 0.21)
  // Recessed rear controls. The small metal lips catch light on bank.
  rubber.box(iron, 0, 5.46, -2.108, 4.41, 1.54, 0.314, 0.156)
  for (const s of [-1, 1]) {
    m.side(
      sand,
      s * 2.851,
      0.333,
      [
        [-0.825, 5.21],
        [-0.825, 8.68],
        [3.56, 8.68],
        [3.56, 5.68],
        [3.15, 5.17],
        [0.33, 4.89],
      ],
      0.051,
    )
    m.side(
      iron,
      s * 1.66,
      1.04,
      [
        [-2.68, 3.79],
        [5.98, 3.79],
        [5.78, 3.29],
        [-2.4, 3.29],
      ],
      0.078,
    )
    m.box(0x181919, s * 2.77, 5.28, 4.94, 0.2, 0.765, 1.64, 0.074)
    for (let j = 0; j < 6; j++) m.box(0x52504b, s * 2.872, 5.29, 4.28 + j * 0.245, 0.045, 0.68, 0.116, 0.018)
    for (const d of [0.136, 2.57]) sideScrew(m, s, 3.07, 6.05, d, 0.292)
    sideScrew(m, s, 2.817, 5.48, -1.49, 0.293)
    m.barrel(iron, s * 2.27, 5.44, -2.1, 0.299, 0.152)
    m.barrel(silver, s * 2.27, 5.44, -2.19, 0.195, 0.08)
    m.barrel(inset, s * 2.27, 5.44, -2.24, 0.099, 0.04, 0.099, 6)
    rubber.box(0x090b0b, s * 1.198, 5.46, -2.282, 1.42, 1.167, 0.21, 0.157)
    rubber.box(0x3b3b35, s * 1.198, 5.46, -2.423, 1.267, 1.018, 0.216, 0.15)
    rubber.box(0xb9b6a3, s * 1.198, 5.46, -2.539, 0.498, 0.081, 0.022, 0.007)
    if (s > 0) rubber.box(0xb9b6a3, s * 1.198, 5.46, -2.539, 0.081, 0.503, 0.022, 0.007)
    m.box(iron, s * 2.01, 4.1, -2.548, 0.66, 0.566, 0.245, 0.071)
    m.barrel(inset, s * 2.01, 4.11, -2.683, 0.176, 0.091)
    m.barrel(0x6a695f, s * 2.01, 4.11, -2.742, 0.098, 0.042, 0.098, 6)
    m.box(0x71644a, s * 2.74, 7.27, -0.34, 0.186, 1.41, 0.62, 0.075)
  }
  m.barrel(inset, 0, 5.41, -2.286, 0.41, 0.18)
  rubber.barrel(0x363b3a, 0, 5.41, -2.405, 0.331, 0.095)

  // Battery casing, latch and knurling. Kept off the optical centreline.
  m.barrel(bronze, 0, 5.43, 6.4, 1.21, 3.22, 1.17, 32)
  m.barrel(iron, 0, 5.43, 7.55, 1.28, 0.698, 1.28, 32)
  m.barrel(inset, 0, 5.43, 7.984, 1.17, 0.4, 1.114, 32)
  for (let j = 0; j < 24; j++) {
    const a = (j * Math.PI) / 12
    m.box(anodized, 1.3 * Math.sin(a), 5.43 + 1.3 * Math.cos(a), 7.55, 0.174, 0.131, 0.62, 0.022, [0, 0, -a])
  }
  m.box(anodized, -2.91, 4.014, 1.07, 0.46, 0.68, 6.25, 0.149)
  m.box(iron, -3.25, 4.01, -0.69, 0.47, 0.733, 3.46, 0.153)
  sideScrew(m, -1, 3.48, 4.012, 0.419, 0.341)
  m.pin(worn, -2.91, 4.02, 3.49, 0.45, 0.51)
  m.pin(inset, -3.192, 4.02, 3.49, 0.29, 0.093, 6)
  // Lowered auxiliary sight, bringing detail into the near foreground.
  m.box(iron, 0, 3.83, -5.75, 3.18, 0.52, 3.38, 0.123)
  m.pin(anodized, 0, 4.24, -4.95, 0.402, 3.86, 24)
  for (const s of [-1, 1]) {
    m.box(0x333938, s * 1.04, 4.35, -6.01, 0.51, 0.583, 2.67, 0.128)
    sideScrew(m, s, 1.94, 4.24, -4.95, 0.29)
    m.barrel(anodized, s * 1.12, 4.37, -7.27, 0.247, 0.23)
    m.barrel(inset, s * 1.12, 4.37, -7.404, 0.117, 0.054, 0.117, 6)
  }
  m.box(iron, 0, 4.355, -6.71, 2.26, 0.416, 0.68, 0.15)
  m.add(new T.TorusGeometry(0.47, 0.115, 8, 24).rotateX(Math.PI / 2), 0x494c4b, 0, 4.398, -6.048)
}

// The mark is projected inside the physical opening. The eye can move off
// axis during raise/lower without dragging the mark along with the glass.
export function glass(rifle: boolean, sky: T.Texture, eyeToWorld: T.Matrix3) {
  const h = rifle ? sightLine.HK416 : sightLine.MP9
  const shape = rifle ? new T.ShapeGeometry(pane(2.43, 2.051, 0.741)) : new T.CircleGeometry(1.244, 48)
  const lens = new T.Mesh(
    shape,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      forceSinglePass: true,
      uniforms: { alignment: { value: 0 }, panorama: { value: sky }, eyeToWorld: { value: eyeToWorld } },
      vertexShader: `
      varying vec2 panel;
      varying vec3 grazing;
      varying vec3 N;
      void main(){
        panel=position.xy;
        vec4 v=modelViewMatrix*vec4(position,1.);
        N=normalMatrix*normal;
        grazing=-v.xyz;
        gl_Position=projectionMatrix*v;
      }`,
      fragmentShader: `
      varying vec2 panel;
      varying vec3 grazing;
      varying vec3 N;
      uniform float alignment;
      uniform sampler2D panorama;
      uniform mat3 eyeToWorld;
      void main(){
        vec2 p=panel/${rifle ? 'vec2(2.41,2.031)' : 'vec2(1.226,1.10)'};
        vec3 eye=normalize(grazing),n=normalize(N);
        float incidence=abs(dot(eye,n));
        float rim=smoothstep(.68,1.04,length(p*${rifle ? 'vec2(.81,.91)' : 'vec2(1.,.91)'}));
        // The coating catches the same sky as the receiver. Keep the
        // centre clear when aligned, with a curved reflection at the rim.
        vec3 ray=eyeToWorld*reflect(-eye,normalize(n-vec3(p*.089,0.)));
        vec2 uv=vec2(atan(ray.z,ray.x)*.159155,asin(clamp(ray.y,-1.,1.))*.31831)+.5;
        vec3 light=texture2D(panorama,uv).rgb;
        light=light/(.54+light);
        float reflection=smoothstep(.094,.69,dot(light,vec3(.21,.72,.07)));
        reflection*=mix(.85,.24,alignment)+.37*rim;
        float face=smoothstep(.71,.985,incidence);
        vec3 dye=mix(vec3(.59,.13,.018),vec3(.018,.090,.102),face);
        dye=mix(dye,light*vec3(.79,.935,1.),reflection*(.22+.57*face));
        float alpha=clamp(.073+.24*rim+.13*reflection+.31*(1.-face),.0,.76);
        vec2 q=panel+vec2(n.x,n.y)*5.+grazing.xy*.22;
        float dist=length(q);
        float aa=max(fwidth(dist)*.69,.005);
        float dotRadius=${rifle ? '.042' : '.039'};
        float shine=1.-smoothstep(dotRadius-aa,dotRadius+aa,dist);
        shine+=.44*exp(-dist*22.);
        ${
          rifle
            ? `
          float crossbar=min(abs(q.x),abs(q.y));
          float line=1.-smoothstep(.014-aa,.014+aa,abs(dist-.401));
          float notch=1.-smoothstep(.01-aa,.01+aa,crossbar);
          shine+=line*.86+.16*exp(-abs(dist-.401)*38.);
          shine+=notch*smoothstep(.32,.36,dist)*(1.-smoothstep(.52,.55,dist));
        `
            : ''
        }
        float lit=clamp(shine,0.,1.)*alignment;
        vec3 glow=vec3(1.,.021+.057*smoothstep(.62,1.2,shine),.004);
        gl_FragColor=vec4(mix(dye,glow,lit),max(alpha,lit));
      }`,
    }),
  )
  lens.position.set(0, h, rifle ? -2.18 : 1.027)
  lens.renderOrder = 5
  return lens
}
