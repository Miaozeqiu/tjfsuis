import * as T from 'three'

// The halo, the key on the characters and the cast shadows all face
// the same way, including when the camera moves its local shadow map.
export const sunOffset = new T.Vector3(304, 358, 168)

// The clock tower front faces north. Light across its columns from the
// open side of the forecourt, leaving the east reveal in cool light.
export const clockSun = new T.Vector3(-286, 363, -205)

// Interpolate between shadow texels so tree cover and wheel stops don't
// project a square sampling pattern onto the paving at walking height.
export const shadowFilter = T.PCFSoftShadowMap

export function lightCampus(
  day: boolean,
  sun: T.DirectionalLight,
  sky: T.HemisphereLight,
  rim: T.DirectionalLight,
) {
  sun.color.set(day ? '#ffeed5' : '#ffdaa7')
  sun.intensity = day ? 3.62 : 3.43
  sun.shadow.radius = 2.65
  sky.color.set(day ? '#c0d6fc' : '#d1d9ff')
  sky.groundColor.set(day ? '#e9d6be' : '#efd1b8')
  sky.intensity = day ? 1.61 : 1.58
  rim.color.set(day ? '#dce8ff' : '#ffe0ba')
  rim.intensity = day ? 0.68 : 0.76
  rim.position.set(-Math.sign(sun.position.x) * 64, 52, -Math.sign(sun.position.z) * 105)
}

// Two rings of cumulus. Place and shade each bank in angular coordinates
// so the clouds hold still through camera moves and join at the meridian.
export const campusSky = `
  varying vec3 pos;
  uniform bool daytime;
  uniform vec3 solar;
  float hash(float i) {
    return fract(sin(i*37.283+2.7)*2341.362);
  }
  float joinPuffs(float a,float b){
    float h=clamp(.5+.5*(b-a)/.048,0.,1.);
    return mix(b,a,h)-.048*h*(1.-h);
  }
  vec3 bank(vec3 sky,vec2 uv,float count,float base,float opacity){
    float id=floor(uv.x*count);
    float a=hash(id+count),b=hash(id+5.7*count);
    vec2 p=vec2(fract(uv.x*count)-.5,(uv.y-base)*count/6.2831853);
    float c=hash(2.13*id+count+9.);
    p.y-=.31*a-.064+.042*sin(id*2.3);
    p.x+=(b-.5)*.141;
    p/=vec2(.52+.53*c,.53+.67*b);
    p.x*=a>.5?-1.:1.;
    p.y+=.019*sin(12.*p.x+5.*c);
    float d=length(p*vec2(.92,1.13)-vec2(.113*a-.11,.05+.12*b))-.173;
    d=joinPuffs(d,length(p-vec2(-.196,.08*a))-(.09+.056*c));
    d=joinPuffs(d,length(p-vec2(.131,.065+.092*c))-.133);
    d=joinPuffs(d,length(p-vec2(.24,.032))-(.075+.044*a));
    d=joinPuffs(d,length(p-vec2(-.301,.019))-.065);
    float light=smoothstep(-.041,.201,p.y-.148*p.x+.019*sin(24.*p.x));
    d=max(d,-.043-p.y+.013*sin(p.x*26.+a));
    d+=.008*cos(p.x*59.+2.*a)*sin(p.y*48.+b);
    vec3 lower=daytime?vec3(.668,.672,.94):vec3(.94,.52,.52);
    vec3 upper=daytime?vec3(1.27,1.162,1.08):vec3(1.57,1.078,.715);
    vec3 cloud=mix(lower,upper,light);
    cloud+=vec3(.12,.12,.096)*smoothstep(-.051,.012,d)*light;
    return mix(sky,cloud,(1.-smoothstep(-.022,.02,d))*opacity*(.82+.18*c));
  }
  void main(){
    vec3 ray=normalize(pos);
    float h=max(0.,ray.y);
    vec3 horizon=daytime?vec3(.71,.818,1.01):vec3(1.18,.688,.503);
    vec3 top=daytime?vec3(.07,.347,.964):vec3(.225,.367,.781);
    vec3 sky=mix(horizon,top,1.-exp(-4.3*h));
    vec2 uv=vec2(atan(ray.x,-ray.z)/6.2831853+.5,asin(min(h,1.)));
    sky=bank(sky,uv,15.,.027,.78);
    sky=bank(sky,uv,8.,.209,.95);
    float s=max(0.,dot(ray,normalize(solar)));
    sky+=vec3(1.,.788,.546)*(.27*pow(s,5.)+.37*pow(s,63.)+2.6*pow(s,590.));
    gl_FragColor=vec4(sky,1.);
  }
`
