import { Bone, MathUtils, Vector3 } from 'three'
import type { RagBody } from './ragdoll'

const {sin,cos,exp} = Math
const {clamp, smoothstep}= MathUtils

// The ring is narrow enough to model as a pin. Project gravity and pin
// acceleration onto the chest and integrate both angular velocities. The
// breast stops the swing in one direction and the floor stops it in a fall.
export function pendant(tag:Bone) {
  const previous=new Vector3(),velocity=new Vector3(),force=new Vector3()
  const rest=tag.rotation.clone()
  const length=.089
  let swivel=0, swing=.09, sideSpeed=0, liftSpeed=0
  function advance(body:RagBody,turn:number,dt:number) {
    velocity.copy(body.arms[0]!.shoulder.v).add(body.arms[1]!.shoulder.v)
      .multiplyScalar(.41).addScaledVector(body.skull.v,.18)
    // Parallel transport the last velocity when the control frame turns.
    const c=cos(turn),s=sin(turn)
    previous.set(c*previous.x-s*previous.z,previous.y,s*previous.x+c*previous.z)
    force.subVectors(previous,velocity).multiplyScalar(1/dt).clampLength(0,76)
    previous.copy(velocity)
    force.y-=21.6
    const down=-force.dot(body.up)
    const sideways=force.dot(body.right), outward=force.dot(body.forward)
    const free=smoothstep(body.shoulders.y,.433,.686)
    const lateral=sideways*cos(swivel)-down*sin(swivel)
    const normal=outward*cos(swing)-down*sin(swing)
    sideSpeed+=(lateral/length-57*swivel)*dt
    liftSpeed+=(normal/length-38*(swing-.088))*dt
    sideSpeed*=exp(-dt*7)
    liftSpeed*=exp(-dt*6.2)
    const x=swivel+sideSpeed*dt, y=swing+liftSpeed*dt
    swivel=clamp(x,-.659,.659)
    swing=clamp(y,-.042,.017+.816*free)
    if(x!==swivel)sideSpeed*=-.192
    if(y!==swing)liftSpeed*=-.188
  }
  function pose(stretch:Vector3) {
    // Keep the disk round during a squash at take-off or touchdown.
    tag.scale.set(1/stretch.x,1/stretch.y,1/stretch.z)
    tag.rotation.set(rest.x-swing, .38*swivel,swivel,'ZXY')
  }
  function restore() {
    tag.rotation.copy(rest)
    tag.scale.setScalar(1)
  }
  return {advance,pose,restore}
}
