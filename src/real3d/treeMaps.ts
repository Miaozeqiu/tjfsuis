import * as T from 'three'

export const barkDetail = {
  barkArm: 'bark_platanus_arm',
  barkHeight: 'bark_platanus_disp',
}

export const libraryDetail = {
  jacaranda: 'jacaranda_tree_trunk_diff',
  jacarandaNormal: 'jacaranda_tree_trunk_nor_gl',
  jacarandaArm: 'jacaranda_tree_trunk_arm',
  limbs: 'jacaranda_tree_branches_diff',
  limbsNormal: 'jacaranda_tree_branches_nor_gl',
  limbsArm: 'jacaranda_tree_branches_arm',
  leavesNormal: 'jacaranda_tree_leaves_nor_gl',
  leavesArm: 'jacaranda_tree_leaves_arm',
}

// Wood and leaves are dielectric. Only the R (occlusion) and G (roughness)
// channels of their ARM scans are sampled. Keep every mip, including the
// single-channel height scan, without allocating an unused metal or alpha plane.
export function treeStorage(key: string, map: T.Texture) {
  if (key === 'barkHeight') map.format = T.RedFormat
  else if (key.endsWith('Arm') && (key in barkDetail || key in libraryDetail)) map.format = T.RGFormat
}
