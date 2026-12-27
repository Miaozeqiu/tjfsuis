import { horizonColour } from './skylight'

// Reconstruct the whole air column once, including custom materials (glass,
// water, foliage). Heights and optical lengths are in campus metres.
export const aerialPerspective = `
  ${horizonColour}
  uniform vec3 upView;
  uniform float eyeHeight;
  vec3 atmosphere(vec3 surface, float z, float sky) {
    vec3 ray=vec3((st-.5)*size/focal,-1.);
    float distanceM=z*length(ray);
    vec3 direction=normalize(ray);
    float elevation=dot(upView,direction);
    float cosine=dot(direction,lightView);
    // Integral of exp(-height/H) over the segment. Use the midpoint
    // limit near horizontal to avoid cancellation at grazing angles.
    float a=max(0.,eyeHeight)/105.;
    float b=max(0.,eyeHeight+distanceM*elevation)/105.;
    float span=abs(a-b);
    float density=span<.01?exp(-.5*(a+b)):(exp(-min(a,b))-exp(-max(a,b)))/span;
    // Clear foreground, denser haze over the outer residential belt.
    float depthM=distanceM*(.16+.84*density);
    float optical=depthM*(.000012+.000092*smoothstep(70.,315.,depthM)+.00056*smoothstep(285.,1780.,depthM));
    // Lower extinction above the basin reveals thin levees and the
    // separated courts from orbit. Keep the final fade at the far plane.
    optical*=1.-.32*smoothstep(22.,64.,eyeHeight)*smoothstep(570.,1410.,depthM)*(1.-smoothstep(2050.,3030.,depthM));
    // Across a sloping view the low, humid layer separates distant roofs
    // from the subject. Keep the overhead plan and the forecourt clear.
    optical+=.067*smoothstep(195.,640.,distanceM)*smoothstep(10.,50.,eyeHeight)*
      (1.-smoothstep(.25,.76,abs(elevation)))*(1.-smoothstep(120.,265.,eyeHeight));
    vec3 through=exp(-optical*vec3(.88,1.,1.13));
    // Suppress the moving draw boundary for the shorter walking/driving frusta.
    through*=1.-smoothstep(.72,.994,z/clipping.y);
    float west=max(0.,cosine);
    float forward=.011/pow(max(.025,1.62-1.6*cosine),1.28);
    float low=1.-smoothstep(.012,.32,elevation);
    vec3 horizon=horizonColour(west);
    vec3 light=mix(vec3(.46,.62,.76),horizon,low)+vec3(1.,.69,.37)*forward;
    vec3 ground=mix(light,surface,through);
    // Panorama supplies the cloud detail. Match its low boundary to
    // the scattering colour even above the ground-level shadow camera.
    vec3 skyLight=mix(horizon,surface,smoothstep(-.012,.061,elevation));
    skyLight+=vec3(1.,.69,.37)*forward;
    return mix(ground,skyLight,sky);
  }
`
