// Four measured corners per sash, in source pixels (origin at top left).
// Sample directly from the originals so no resampled texture is needed.
import * as T from 'three'

type Quad = [number, number, number, number, number, number, number, number]
const machangPanes: Quad[] = [
  [2481, 906, 2724, 834, 2481, 1264, 2724, 1212],
  [2043, 1056, 2213, 1004, 2043, 1368, 2213, 1334],
  [2489, 1752, 2723, 1720, 2489, 2184, 2723, 2173],
]
const binhaiPanes: Quad[] = [
  [376, 617, 416, 605, 382, 675, 419, 662],
  [455, 594, 489, 583, 458, 652, 492, 641],
  [370, 540, 409, 528, 375, 574, 413, 564],
]
function corners([ax, ay, bx, by, cx, cy, dx, dy]: Quad) {
  return `mix(mix(vec2(${cx},${cy}), vec2(${dx},${dy}), panel.x),
               mix(vec2(${ax},${ay}), vec2(${bx},${by}), panel.x), panel.y)`
}

export function glazing(machang: boolean) {
  const [a, b, c] = (machang ? machangPanes : binhaiPanes).map(corners)
  return `
    vec2 source = seed < .43 ? ${a} : seed < .74 ? ${b} : ${c};
    ${machang ? '' : `if(cap>.1) source=${corners([570, 441, 616, 427, 576, 547, 618, 535])};`}
    vec2 photoUV = source / vec2(${machang ? '3292.,2592.' : '1280.,720.'});
    // Clamp the mip footprint within the selected pane as the camera recedes.
    vec2 pixelWidth = fwidth(source);
    float lod = clamp(log2(max(pixelWidth.x,pixelWidth.y))-.65,0.,3.);
    vec3 sash = textureLod(campusPhoto, vec2(photoUV.x,1.-photoUV.y),lod).rgb;
    ${
      machang
        ? ''
        : `
    // A18. Sample the south-facing windows separately from the north library.
    if(mainBlock>.5 && cap<.1 && style<1.5){
      vec2 px = size.x>2.9 ? ${corners([691, 278, 718, 278, 689, 295, 717, 295])}
        : seed<.33 ? ${corners([584, 241, 600, 241, 586, 257, 601, 257])}
        : seed<.67 ? ${corners([526, 241, 543, 241, 529, 258, 544, 258])}
        : ${corners([557, 268, 571, 268, 558, 283, 573, 283])};
      sash=mix(sash,textureLod(mainPhoto,vec2(px.x/1280.,1.-px.y/720.),min(lod*.65,1.45)).rgb,.82);
    }`
    }
    vec3 clouds = outside;
    vec3 glass = mix(sash*(.32+.54*seed),clouds, .045+.46*grazing);
    glass *= (.62+.38*sky)*(.58+.42*smoothstep(.0,.14,edge));
    float bars = metal*(1.-smoothstep(.025,.22,max(aa.x,aa.y)));
    ${machang ? `
    // Tall transoms in M06–07. The fixed vertical sash continues up
    // into the arch. Use the door head as the horizontal division.
    if(style<.5 && size.y>2.3) {
      float transom=abs(q.y-(cap>.0?size.y-cap:size.y*.693));
      float jamb=1.-smoothstep(.024,.045+aa.x,bar);
      float rail=1.-smoothstep(.025,.046+aa.y,transom);
      float outer=1.-smoothstep(.023,.054+aa.x,edge);
      bars=max(outer,max(rail,jamb))*(1.-smoothstep(.061,.29,max(aa.x,aa.y)));
      // The deep arch and the upper reveal screen the sky in M05.
      // Attenuate the reflection without darkening the stone sash.
      glass*=vec3(.59,.561,.508);
    }
    ` : ''}

    glass = mix(glass, ${machang ? 'vec3(.607,.548,.434)' : 'vec3(.49,.51,.49)'}*sky, bars*.72);
    if(style<1.5) {
      // A distant sash can be only 15 source pixels wide in the drone image.
      // Resolve the near view from the room, seals and sky instead.
      vec3 fresh=mix(inside*vec3(.36,.425,.45),clouds, .10+.56*grazing);
      ${machang ? 'if(style<.5 && size.y>2.3)fresh*=vec3(.59,.561,.508);' : ''}
      fresh*=mix(.5,1.,sky)*(.47+.53*smoothstep(0.,.145,edge));
      fresh=mix(fresh,${machang ? 'vec3(.607,.548,.434)' : 'vec3(.56,.564,.53)'}*sky,bars*.93);
      color=mix(fresh,mix(glass,inside,.028+.06*light),smoothstep(12.,39.,reach));
    }
    else color=mix(color,clouds,entry?.12:.35);
  `
}

export const skyReflection = `
  vec3 reflectedView(sampler2D panorama,vec2 slope,float bearing) {
    vec2 reflected = vec2(.75-(bearing+atan(slope.x,1.))*.159155,
                          .5+atan(slope.y,length(vec2(1.,slope.x)))*.31831);
    vec3 sky = texture2D(panorama,reflected).rgb;
    return sky/(sky+.65);
  }
`

// The air conditioners sit behind the modelled grille. The circular
// fanlights on the library are inset in the projecting stone surrounds.
export function closeups(photo: T.Texture) {
  const material = new T.MeshBasicMaterial({ map: photo })
  return (scene: T.Scene, key: 'round' | 'ac', x: number, y: number, z: number, yaw: number) => {
    const round = key === 'round'
    const g = round ? new T.CircleGeometry(0.86, 32) : new T.PlaneGeometry(1.08, 0.59)
    const uv = g.attributes.uv
    const { width, height } = photo.userData.originalSize ?? photo.image
    for (let i = 0; i < uv.count; i++) {
      const u = uv.getX(i),
        v = uv.getY(i)
      const px = round ? 212 + 41 * u - 3 * v : 2488 + 216 * u - 4 * v
      const py = round ? 536 - 10 * u - 36 * v : 1387 - 43 * u - 130 * v
      uv.setXY(i, px / width, 1 - py / height)
    }
    const mesh = new T.Mesh(g, material)
    mesh.position.set(x, y, z)
    mesh.rotation.y = yaw
    scene.add(mesh)
  }
}
