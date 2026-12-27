<script setup lang="ts">
import { poolRow } from '../campus/clockGarden'
import { neighbours } from '../campus/cityContext'
import type { Campus } from '../campus/maps'
import type { Footprint, XZ } from '../binhai3d/model'
import { boundary, cityGates, outerStreets } from '../campus/cityBoundary'
import { adminCars, gymCars } from '../campus/cityParking'
import { cityOval } from '../campus/cityTrack'
import { parterres } from '../campus/cityGarden'
import { X, Z, unit, coords } from './projection'
const props = defineProps<{ campus: Campus; blocks: Footprint[]; trees: XZ[]; scale: number }>()
const points = (path: XZ[]) => path.map((v) => coords(...v).join(',')).join(' ')
const footprint = points(boundary)
const streets = points([[-450, -0.61], ...outerStreets, [-450, -245]])
const roadData = props.campus.roads.map(({ surface, points: p, radius }) => ({
  pts: points(p),
  width: unit * (2 * radius + 1),
  street: surface === 'paving' && radius > 0,
}))
const courts = props.campus.courts.map((c) => ({
  x: X(c.x - 0.5),
  y: Z(c.y - 0.5),
  width: unit * c.w,
  height: unit * c.h,
  count: c.y === 58 ? 3 : 2,
}))
const plazas = [
  [80, 84, 19, 6],
  [84, 79, 11, 7],
  [103, 84, 13, 4],
  [85, 90, 8, 9],
  [101, 80, 4, 6],
  [71, 75, 4, 3],
  [39, 9, 13, 7],
  [42, 16, 7, 4],
  [64, 54, 8, 4],
  [59, 45, 9, 3],
  [22, 33, 3, 3],
  [22, 38, 3, 3],
  [23, 15, 5, 3],
  [29, 73, 5, 5],
  [31, 68, 5, 4],
  [22, 25, 5, 2],
  [31, 49, 5, 4],
  [49, 49, 5, 4],
]
const trees = props.trees.map(([x, y], i) => ({ x, y, r: 1.9 + (i % 3) * 0.33 }))
// Short labels for long uninterrupted street sections; the official
// plan follows the campus axes rather than a compass-accurate survey.
const names: [string, number, number, number][] = [
  ['牛津路', 26, 9, 0],
  ['樱花路', 33, 18, -90],
  ['汉江路', 39, 26, 0],
  ['长城路', 56, 37, -90],
  ['爱丽舍路', 66, 48, 0],
  ['长江道', 45, 80, -90],
  ['伏尔加路', 22, 58, -90],
  ['奥林匹亚路', 87, 66, 0],
]
const { x, y, rx, rz, lane, count, straight, pitchX, pitchY } = cityOval
function oval(inset: number) {
  const a = rx - inset,
    b = rz - inset
  return (
    'M' +
    -a +
    ' ' +
    -straight +
    'a' +
    a +
    ' ' +
    b +
    ' 0 0 1 ' +
    a * 2 +
    ' 0v' +
    straight * 2 +
    'a' +
    a +
    ' ' +
    b +
    ' 0 0 1 ' +
    -a * 2 +
    ' 0Z'
  )
}
const roofs = props.blocks.slice().sort((a, b) => a.h - b.h)
const parked = [...adminCars, ...gymCars].map(([i, j]) => ({ x: X(i), z: Z(j), turn: j !== 14 }))
</script>

<template>
  <g stroke-linejoin="round" stroke-linecap="round">
    <defs>
      <pattern
        id="quarter"
        width="74"
        height="51"
        patternUnits="userSpaceOnUse"
        patternTransform="rotate(-14)"
      >
        <path fill="#ece7d9" d="M0 0h74v51H0z" />
        <rect x="2" y="2" width="70" height="47" rx="3" fill="#dedacb" />
        <path fill="#eae6da" d="M9 9h21v9h-8v16H9zM42 18h22v20H52V26H42z" />
      </pattern>
      <pattern id="grass" width="30" height="24" patternUnits="userSpaceOnUse">
        <rect width="30" height="24" fill="#cee3ad" />
        <path d="M3 6l1 .9 1-1.6m13 11l1.5 1.4 1-2" stroke-width=".58" stroke="#accd8a" fill="none" />
      </pattern>
    </defs>
    <rect x="-1350" y="-1200" width="2700" height="2100" fill="#f5f1e7" />
    <rect x="-1350" y="-1200" width="2700" height="2100" fill="url(#quarter)" opacity=".52" />
    <g fill="none">
      <polyline :points="streets" stroke="#fbfaf1" stroke-width="19" />
      <polyline :points="streets" stroke="#bdbaac" stroke-width="14" />
      <polyline :points="streets" stroke="#fff3d6" stroke-width=".75" stroke-dasharray="3 4" />
    </g>
    <g
      v-if="scale > 1"
      text-anchor="middle"
      dominant-baseline="middle"
      font-size="6.3"
      font-weight="650"
      letter-spacing="1.3"
      fill="#675d4f"
      stroke="#f8f2e5"
      stroke-width="1.6"
      paint-order="stroke"
    >
      <text :x="X(16)" :y="Z(-0.61)">马场道</text>
      <text :x="X(48)" :y="Z(103)">绍兴道</text>
      <text :transform="'translate(' + X(119.2) + ' ' + Z(41) + ') rotate(67.8)'">九龙路</text>
      <text :transform="'translate(' + X(99.4) + ' ' + Z(12.6) + ') rotate(6.8)'">浦口道</text>
      <text :transform="'translate(' + X(16) + ' ' + Z(92.5) + ') rotate(24.6)'">桃园村大街</text>
    </g>
    <polygon :points="footprint" fill="url(#grass)" stroke="#90af80" stroke-width="1.35" />
    <g
      v-for="([i, j, w, h], index) in neighbours"
      :key="'near' + index"
      :transform="'translate(' + X(i - w / 2) + ' ' + Z(j - h / 2) + ')'"
    >
      <rect x="-1.44" y="-1.44" :width="unit * w + 2.88" :height="unit * h + 2.88" rx="1.3" fill="#e9e1ca" />
      <rect
        :width="unit * w"
        :height="unit * h"
        fill="#bcafa2"
        stroke="#a5988e"
        stroke-width=".58"
        rx=".55"
      />
      <rect x=".84" y=".84" :width="unit * w - 1.68" :height="unit * h - 1.68" fill="#cec5b7" rx=".28" />
    </g>
    <g fill="#f8e9c7">
      <rect
        v-for="([i, j, w, h], k) in plazas"
        :key="k"
        :x="X(i - 0.5)"
        :y="Z(j - 0.5)"
        :width="w * unit"
        :height="h * unit"
        rx="1.4"
      />
    </g>
    <g fill="none">
      <polyline
        v-for="(r, k) in roadData"
        :key="'b' + k"
        :points="r.pts"
        stroke="#b5b89b"
        :stroke-width="r.width + 0.95"
      />
      <polyline
        v-for="(r, k) in roadData"
        :key="k"
        :points="r.pts"
        :stroke="r.street ? '#fff8e6' : '#f5e1ba'"
        :stroke-width="r.width"
      />
      <template v-for="(r, k) in roadData" :key="'d' + k">
        <polyline
          v-if="r.street"
          :points="r.pts"
          stroke="#d5cab1"
          stroke-width=".59"
          stroke-dasharray="1.8 2.5"
        />
      </template>
    </g>
    <g fill="#aebdba" stroke="#fdfae5" stroke-width=".85">
      <rect :x="X(73.5)" :y="Z(13.5)" :width="unit * 11" :height="unit * 7" rx="1.5" />
      <rect :x="X(117.5)" :y="Z(69.5)" :width="unit * 4" :height="unit * 16" rx="1.5" />
      <rect
        v-for="(p, k) in parked"
        :key="k"
        :x="p.x - 1"
        :y="p.z - 1.95"
        width="2"
        height="3.9"
        rx=".54"
        fill="#eef0e4"
        stroke-width=".4"
        stroke="#637c77"
        :transform="p.turn ? 'rotate(90 ' + p.x + ' ' + p.z + ')' : undefined"
      />
    </g>
    <g :transform="'translate(' + X(x) + ' ' + Z(y) + ') scale(' + unit / 16 + ')'">
      <rect x="-182" y="-255" width="364" height="510" fill="#88b577" rx="9" />
      <path :d="oval(0)" fill="#ce765c" />
      <path :d="oval(lane * count)" fill="#80b976" />
      <g fill="none" stroke="#fff9df">
        <path v-for="k in count + 1" :key="k" :d="oval(lane * (k - 1))" stroke-width="1.2" />
        <g stroke-width="2.7">
          <rect :x="-pitchX" :y="-pitchY" :width="pitchX * 2" :height="pitchY * 2" />
          <path :d="'M-' + pitchX + ' 0H' + pitchX" />
          <circle r="27" />
          <rect v-for="j in [-pitchY, pitchY - 47]" :key="j" x="-60" :y="j" width="120" height="47" />
        </g>
      </g>
    </g>
    <g v-for="(c, i) in courts" :key="'c' + i" :transform="'translate(' + c.x + ' ' + c.y + ')'">
      <rect :width="c.width" :height="c.height" rx="1" fill="#51958b" />
      <g v-for="n in c.count" :key="n" stroke="#f5fff2" stroke-width=".55">
        <rect
          :x="(c.width / c.count) * (n - 1) + 0.86"
          y="1.24"
          :width="c.width / c.count - 1.72"
          :height="c.height - 2.48"
          fill="#71b5bc"
        />
        <path :d="'M' + (c.width / c.count) * (n - 1) + ' ' + c.height / 2 + 'h' + c.width / c.count" />
      </g>
    </g>
    <g fill="#89ba71" stroke="#689b63" stroke-width=".45">
      <circle
        v-for="(t, i) in trees"
        :key="i"
        :cx="t.x"
        :cy="t.y"
        :r="t.r"
        :fill="['#87ba67', '#a4cb72', '#79b071'][i % 3]"
      />
    </g>
    <ellipse :cx="X(45)" :cy="Z(poolRow)" rx="8.66" ry="3.14" fill="#63bfcc" stroke="#fffde0" />
    <g fill="#f3e0c2" stroke="#c48b6a" stroke-width=".52">
      <rect
        v-for="([i, j, w, h, c], k) in parterres"
        :key="k"
        :x="X(i - w / 2)"
        :y="Z(j - h / 2)"
        :width="w * unit"
        :height="h * unit"
        :fill="c"
        rx="1.25"
        opacity=".72"
      />
    </g>
    <g
      v-for="(p, i) in roofs"
      :key="'roof' + i"
      :transform="'translate(' + (p.x - p.w / 2) + ' ' + (p.z - p.d / 2) + ')'"
    >
      <rect x=".71" y="1.48" :width="p.w" :height="p.d" fill="#997767" opacity=".62" rx="1.05" />
      <rect
        :width="p.w"
        :height="p.d"
        rx="1.05"
        stroke="#9e6151"
        stroke-width=".68"
        :fill="p.roof ?? (p.h > 30 ? '#d18770' : p.h > 14 ? '#e69c77' : '#eabb90')"
      />
      <rect
        v-if="p.w > 4 && p.d > 4"
        x="1.1"
        y="1.1"
        :width="p.w - 2.2"
        :height="p.d - 2.2"
        rx=".68"
        stroke="#ffe2b8"
        stroke-width=".66"
        fill="none"
      />
    </g>
    <g v-for="g in cityGates" :key="g.name">
      <rect :x="X(g.x) - g.width / 2" :y="Z(g.y) - 2" :width="g.width" height="4" fill="#f7e6b9" />
      <rect
        v-for="s in [-1, 1]"
        :key="s"
        :x="X(g.x) + (s * g.width) / 2 - 1.6"
        :y="Z(g.y) - 1.6"
        width="3.2"
        height="3.2"
        fill="#235e50"
      />
    </g>
    <rect
      :x="X(100) - 5.9"
      :y="Z(92) - 1.67"
      width="11.8"
      height="3.34"
      rx="1"
      stroke="#fff9df"
      fill="#377974"
    />
    <g
      v-if="scale >= 1.95"
      text-anchor="middle"
      dominant-baseline="middle"
      font-size="4.35"
      font-weight="600"
      fill="#7c6855"
      stroke="#fff8e6"
      stroke-width=".91"
      paint-order="stroke"
    >
      <text
        v-for="[name, i, j, angle] in names"
        :key="name"
        :transform="'translate(' + X(i) + ' ' + Z(j) + ') rotate(' + angle + ')'"
        >{{ name }}</text
      >
    </g>
  </g>
</template>
