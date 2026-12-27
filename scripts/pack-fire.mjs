import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'

// Only retain the fields used by the first-person preview. Do not ship
// the weapon database or the source animation documents to the browser.
export async function fireData(source, item) {
  const root = new URL('Kit/Effects/', source)
  const [id, model] = item.path.split('/')
  const text = await readFile(new URL('weapons.vdata', root), 'utf8')
  const block = text.match(new RegExp('^\\tweapon_' + id + '\\s*=\\s*\\n\\t\\{(.*?)\\n\\t\\}', 'ms'))?.[1]
  assert(block, 'Missing profile ' + id)
  const capacity = Number(block.match(/\bm_iMaxClip1 = (\d+)/)?.[1])
  const interval = Number(block.match(/\bm_flCycleTime = ([.\d]+)/)?.[1])
  const automatic = block.match(/\bm_bIsFullAuto = (true|false)/)?.[1]
  const single = block.match(/\bWEAPON_SOUND_SINGLE = soundevent:"([^"]+)"/)?.[1]
  assert(capacity > 0 && interval >= 0.1 && automatic && single, 'Bad profile ' + id)

  function number(id) {
    // A pair gives the primary and alternate fire settings. Neither of
    // these two models has a selectable secondary fire mode.
    const value = Number(block.match(new RegExp('\\b' + id + ' = (?:\\[ )?([-+.\\d]+)'))?.[1])
    assert(Number.isFinite(value), 'Missing ' + id)
    return value
  }
  const recoil = {
    seed: number('m_nRecoilSeed'),
    angle: number('m_flRecoilAngle'),
    angleVariance: number('m_flRecoilAngleVariance'),
    magnitude: number('m_flRecoilMagnitude'),
    magnitudeVariance: number('m_flRecoilMagnitudeVariance'),
    standing: [number('m_flRecoveryTimeStand'), number('m_flRecoveryTimeStandFinal')],
    crouching: [number('m_flRecoveryTimeCrouch'), number('m_flRecoveryTimeCrouchFinal')],
    transition: [number('m_nRecoveryTransitionStartBullet'), number('m_nRecoveryTransitionEndBullet')],
  }

  const reloadAt = []
  for (const name of item.files.filter(name => name.startsWith('reload'))) {
    const path = 'Source/animation/anims/viewmodel/' + item.clips + '/' + name + '.vnmclip'
    const clip = await readFile(new URL(path, source), 'utf8')
    const frame = clip.match(
      /_class = "CNmClipDocEvent_ID"\s+m_flStartTime = (\S+)[^}]*?m_ID = "WPN_RELOAD_ADD_AMMO"/s,
    )
    assert(frame, 'Missing reload event ' + name)
    reloadAt.push(Number(frame[1]) / 30)
  }

  const doc = await readFile(new URL(model + '.vmdl', root), 'utf8')
  const socket = doc.match(
    /name = "shell_eject"[^}]*?parent_bone = "(.*?)"\s+relative_origin = (\[.*?\])\s+relative_angles = (\[.*?\])/s,
  )
  assert(socket, 'Missing shell socket ' + id)
  // Local Source attachment axes are retained beneath the glTF root.
  const translation = JSON.parse(socket[2]).map(n => n * 0.0254)
  const [pitch, yaw] = JSON.parse(socket[3]).map(n => (n * Math.PI) / 180)
  const direction = [Math.cos(yaw) * Math.cos(pitch), Math.sin(yaw) * Math.cos(pitch), -Math.sin(pitch)]
  return {
    profile: { capacity, interval, automatic: automatic === 'true', reloadAt, recoil },
    single,
    socket: { parent: socket[1], translation, direction },
  }
}
