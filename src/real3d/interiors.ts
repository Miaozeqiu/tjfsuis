import * as T from 'three'

export type RoomUse = 'classroom' | 'library' | 'residence'

type Opening = { vertex: number; x: number; width: number; sill: number; seed: number }

// Pair neighbouring openings on one elevation and store the room origin on
// all four vertices. Moving from one window to its neighbour keeps the same
// desks, board, projector and illumination behind both sets of mullions.
export function furnishPanes(geometry: T.BufferGeometry, use: RoomUse) {
  const { position, normal, room } = geometry.attributes
  const layout = new Float32Array(position.count * 4)
  const rows = new Map<string, Opening[]>()
  const dorm = use === 'residence'
  for (let i = 0; i < position.count; i += 4) {
    const width = room.getX(i),
      h = room.getY(i)
    // Clear entries, stair slots and narrow service lights retain their own glazing.
    if (room.getW(i) < 0 || width < 1.24 || h < 1.64) continue
    const x = 0.5 * (position.getX(i) + position.getX(i + 2))
    const z = 0.5 * (position.getZ(i) + position.getZ(i + 2))
    const y = position.getY(i)
    const nx = normal.getX(i),
      nz = normal.getZ(i)
    const key = [nx, nz, x * nx + z * nz, y, h].map((v) => Math.round(v * 100)).join('/')
    let row = rows.get(key)
    if (!row) {
      row = []
      rows.set(key, row)
    }
    // Dormitory lights share a lintel. On an upper floor y is a world
    // elevation, so use the local sill of the corresponding window type.
    const sill = dorm ? 2.735 - h : y < 1.5 ? y : h > 2.7 ? 0.72 : 0.94
    row.push({ vertex: i, x: x * nz - z * nx, width, sill, seed: room.getZ(i) })
  }
  for (const row of rows.values()) {
    row.sort((a, b) => a.x - b.x)
    for (let j = 0; j < row.length; j++) {
      const a = row[j],
        b = row[j + 1],
        next = row[j + 2]
      // In the teaching wings, openings are closer across a shared room
      // than across the intervening pier. Leave isolated lights independent.
      const paired =
        !dorm &&
        b &&
        Math.max(a.width, b.width) < 3.6 &&
        b.x - a.x < 4.95 &&
        (!next || b.x - a.x <= next.x - b.x + 0.04)
      const mid = paired ? (a.x + b.x) / 2 : a.x
      const span = dorm ? 3.84 : paired ? Math.max(6.4, b.x - a.x + (b.width + a.width) * 0.5 + 1.26) : 7.68
      const type = dorm ? 3 : use === 'library' ? 2 : a.seed > 0.54 ? 1 : 0
      // The integer selects the bake. The fraction is common to the room,
      // while room.z remains independent for glass and curtains.
      const key = type + 0.05 + 0.9 * ((a.seed * 3.73) % 1)
      const put = (opening: Opening) => {
        const binding = [opening.x - mid, opening.sill, span, key]
        for (let k = 0; k < 4; k++) layout.set(binding, (opening.vertex + k) * 4)
      }
      put(a)
      if (paired) {
        put(b)
        j++
      }
    }
  }
  geometry.setAttribute('paneRoom', new T.BufferAttribute(layout, 4))
}

// Atlas convention in scripts/campus-interiors. Geometry is measured in metres,
// tiles from the upper left, UVs from the lower left. The eight-texel gutters
// and bounded mip footprint stop adjacent shelves bleeding into the ceiling.
export const interiorShader = /* glsl */ `
  uniform sampler2D roomAtlas;
  vec4 roomTile(vec2 cell, vec2 offset, vec2 size, vec2 uv, float lod) {
    vec2 p = cell + offset + 8. + clamp(uv,0.,1.) * (size - 16.);
    return textureLod(roomAtlas, vec2(p.x,2048.-p.y) / 2048., lod);
  }

  // Use the derivatives at the glass: neighbouring rays can hit unrelated
  // tiles, so implicit derivatives of the final UVs blur the silhouettes.
  float roomLod(vec2 texels, float distanceInRoom, float limit) {
    return clamp(log2(max(1.,texels.x + texels.y*distanceInRoom)),0.,limit);
  }

  // Surface captures and upright cutouts meet at right angles. Insert a
  // tabletop just once, between its frame and the chair in front of it.
  void overlayRow(inout vec3 base, inout vec4 top, float topDistance, vec2 cell,
                  float index, vec2 q, float z, float lod) {
    if(q.y < 0. || q.y >= 1.) return;
    if(topDistance > z && top.a > 0.) {
      base = mix(base,top.rgb,top.a);
      top.a = 0.;
    }
    vec2 pos = vec2(index < 2. ? 0. : 512.,768.+mod(index,2.)*128.);
    vec4 prop = roomTile(cell,pos,vec2(512.,128.),vec2(q.x,1.-q.y),lod);
    base = mix(base,prop.rgb,prop.a);
  }

  vec3 roomView(vec4 layoutData, vec2 paneMetres, vec2 slope, float openingHeight, vec2 footprint) {
    float kind = floor(layoutData.w);
    bool study = kind < 2.;
    bool dorm = kind == 3.;
    vec2 cell = 1024. * vec2(mod(kind,2.),floor(kind*.5));
    vec2 extent = vec2(layoutData.z, max(dorm ? 3.2 : 3.84, openingHeight + layoutData.y + .31));
    // paneMetres is centred on the glazing. The room starts at floor level.
    vec2 origin = (paneMetres + layoutData.xy + .5*vec2(extent.x,openingHeight)) / extent;
    vec2 dir = slope / extent;
    vec2 travel = mix(origin,1.-origin,step(vec2(0.),dir)) / max(abs(dir),vec2(1e-6));
    const float depth = 6.4;
    // The cabinet fronts are a metre closer to the aisle than the masonry.
    if (dorm) {
      float face = (.245 - sign(dir.x)*(origin.x-.5))/max(abs(dir.x),1e-6);
      if (face > .88 && face < 5.74 && origin.y+dir.y*face < .70) travel.x = face;
    }
    float end = min(depth,min(travel.x,travel.y));
    vec2 hit = origin + dir * end;
    float t = end/depth;
    vec2 tile = vec2(0.);
    vec2 tileSize = vec2(512.,256.);
    vec2 uv = vec2(hit.x,1.-hit.y);
    if (end < depth) {
      if (travel.x < travel.y) {
        tile.y = dir.x < 0. ? 256. : 512.;
        uv.x = dir.x < 0. ? t : 1.-t;
      } else {
        tile = vec2(512.,dir.y < 0. ? 0. : 256.);
        uv.y = dir.y < 0. ? 1.-t : t;
      }
    }
    // The lectern stands proud of the board wall. Intersect its front, side
    // and top in model coordinates, so the base stays on its baked shadow.
    if (study && end > 4.055) {
      const vec2 corner = vec2(.647/7.68,1.069/3.84);
      vec2 enter = (origin-corner) / max(-dir,vec2(1e-6));
      float z = max(4.055,max(enter.x,enter.y));
      vec2 face = (origin + z*dir) / corner;
      if (z < min(end,5.155) && all(lessThanEqual(face,vec2(1.00001)))) {
        end = z;
        hit = origin + dir*z;
        float along = (z-4.055)/1.10;
        bool top = z == enter.y, front = z == enter.x;
        tileSize = vec2(128.);
        tile = vec2(top ? 896. : front ? 640. : 768.,896.);
        uv = top ? vec2(face.x,1.-along) : vec2(front ? along : face.x,1.-face.y);
      }
    }
    float resolution = float(textureSize(roomAtlas,0).x)/2048.;
    float limit = log2(8.*resolution)-.42;
    vec2 texels = footprint * (resolution*(dorm ? 97. : 57.));
    float lod = roomLod(tileSize.x == 128. ? 2.*texels : texels,end,limit);
    vec3 radiance = roomTile(cell,tile,tileSize,uv,lod).rgb;

    // A separate horizontal capture closes the tabletops and the upper bunks.
    float surface = (dorm ? 1.917/3.2 : .782/3.84);
    float desk = (origin.y-surface)/max(1e-6,-dir.y);
    vec4 slab = vec4(0.);
    if (dir.y < 0. && desk > 0. && desk < end) {
      vec2 plan = vec2(origin.x+dir.x*desk,1.-desk/depth);
      float blur = roomLod(texels,desk,limit);
      slab = roomTile(cell,vec2(512.,512.),vec2(512.,256.),plan,blur);
    }
    // Orthographic cutouts retain the baked bounce and cast shadows on the
    // empty shell. Each silhouette moves at its own depth behind the glass.
    if (study) {
      // Looking through the long side of the room: left = board, far =
      // corridor. Class rows run across the view. Above the desks there
      // is only the overhead projector, halfway between glass and corridor.
      if (end > 3.2) {
        vec2 p = origin + 3.2*dir;
        vec2 local = vec2(.5+((p.x-.5)*7.68+.935)/1.28,3.*(1.-p.y));
        if (all(lessThan(abs(local-.5),vec2(.5)))) {
          vec4 projector = roomTile(cell,vec2(512.,896.),vec2(128.),local,roomLod(1.5*texels,3.2,limit));
          radiance = mix(radiance,projector.rgb,projector.a);
        }
      }
      // No desk or seat reaches one metre above the floor.
      if (min(origin.y,hit.y) < 1./3.84) {
        // Merge two sorted lists of intersections far-to-near: the seven
        // seat profiles along Y, and the six pairs of rails/backs along X.
        // The proportions are those of Model.class_furniture, even where
        // a particular facade bay is a little wider than the bake.
        const float banks[7] = float[7](.70,1.30,2.6,3.2,3.8,5.1,5.7);
        int bank = 6;
        int face = dir.x < 0. ? 0 : 11;
        float start = (origin.x-.5)*7.68 + 2.14;
        for (int i=0; i<19; i++) {
          float side = bank >= 0 ? banks[bank] : -1.;
          float across = -1.;
          if (face >= 0 && face < 12 && abs(dir.x) > 1e-6)
            across = (float(face/2)*.98+float(face%2)*.58-start) / (dir.x*7.68);
          float z = max(side,across);
          if (z <= 0.) break;
          bool profile = side >= across;
          float layer = profile ? 0. : 2.-float(face%2);
          if (profile) bank--;
          else face += dir.x < 0. ? 1 : -1;
          if (z >= end) continue;
          vec2 point = origin + z*dir;
          vec2 uvProp = vec2(profile ? point.x : z/depth,point.y*3.);
          overlayRow(radiance,slab,desk,cell,layer,uvProp,z,roomLod(texels,z,limit));
        }
      }
    } else {
      for(int i=3;i>=0;i--) {
        float z = dorm ? vec4(.88,3.12,3.50,5.74)[i] : vec4(.73,1.87,3.24,4.38)[i];
        if (z >= end) continue;
        vec2 q = (origin+dir*z)*vec2(1.,dorm ? 1.25 : 1.5);
        overlayRow(radiance,slab,desk,cell,float(i),q,z,roomLod(texels,z,limit));
      }
    }
    radiance = mix(radiance,slab.rgb,slab.a);
    float light = fract(layoutData.w);
    return radiance * mix(vec3(.243,.273,.302),vec3(.488,.438,.37),light);
  }
`
