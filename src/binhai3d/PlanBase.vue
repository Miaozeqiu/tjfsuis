<script setup lang="ts">
import { boundary, northern, railings } from '../campus/perimeter'
import { yardBoundary } from '../campus/northYard'
import { servicePaving } from '../campus/services'
import type { Footprint, XZ } from './model'
import { sports, hardcourt, bayX, bayZ, parked } from '../campus/sports'
import { diningBays } from '../campus/dining'
import { basin, shadeAt, squareGardens } from '../campus/boyu'
import { circles } from '../campus/entranceGarden'
import { gatewayBays } from '../campus/forecourts'
import { teachingLot, teachingBays } from '../campus/thirdCollege'
import { beds, forecourt, spaces, residentsCars } from '../campus/lakeParking'
import { roads } from './roads'
import {
  lake,
  island,
  islandWalk,
  jetsPlan,
  bridgeLanding,
  outer,
  seaHill,
  bridges,
  lakeDeck,
  jetty,
  lakeCourt,
  lakeApproach,
  track,
  grandstands,
  flagBase,
} from '../campus/binhaiPlan'

defineProps<{ blocks: Footprint[]; trees: XZ[] }>()
const points = (path: XZ[]) => path.map(([x, z]) => x + ',' + z).join(' ')
const pergola = Array.from({ length: 61 }, (_, i) => {
  const { x, z } = shadeAt(i)
  return [x, z] as XZ
})
const courts = Object.values(sports)
const { x, z, r, straight, lanes, laneWidth } = track
</script>

<template>
  <g stroke-linejoin="round" stroke-linecap="round">
    <defs>
      <pattern id="lawn" width="26" height="27" patternUnits="userSpaceOnUse">
        <rect width="26" height="27" fill="#d6e9b4" />
        <path d="M4 8l1 2 2-3m11 14 1 2 1-2" stroke="#b7d598" fill="none" stroke-width=".9" />
      </pattern>
      <pattern id="ripples" width="25" height="17" patternUnits="userSpaceOnUse">
        <rect width="25" height="17" fill="#82ced9" />
        <path d="M2 5h6m6 6h8" stroke="#b8edec" stroke-width="1.4" />
      </pattern>
    </defs>
    <rect x="-800" y="-1300" width="1600" height="2200" fill="url(#lawn)" />
    <polygon
      :points="points(boundary)"
      fill="#c1dd9d"
      stroke="#94bf84"
      stroke-width="2"
      stroke-dasharray="4 5"
    />
    <path
      d="M-183 -486H-11V-195H-183Z M-86 -190H-10V-100H-86Z M11 -378H151V-217H11Z M-50 -82H50V92H-50Z M-156 56H-71V157H-156Z M72 56H156V157H72Z M73 -72H154V22H73Z"
      fill="#f5e5c6"
    />
    <g stroke="#fff2cb" stroke-width="5" fill="url(#ripples)" paint-order="stroke">
      <path :d="outer" /><path :d="seaHill" fill="#93b375" /><path :d="lake" /><path
        :d="island"
        fill="#add18d"
      />
    </g>
    <rect
      :x="-jetsPlan.half"
      :y="jetsPlan.z - jetsPlan.half"
      :width="2 * jetsPlan.half"
      :height="2 * jetsPlan.half"
      fill="#d4cbc0"
      stroke="#945f49"
      stroke-width="1.2"
    />
    <polyline :points="points(lakeApproach)" fill="none" stroke="#fff5d7" stroke-width="3.5" />
    <circle :cx="lakeCourt.x" :cy="lakeCourt.z" :r="lakeCourt.radius" fill="#f7e3bd" stroke="#c69771" />
    <path d="M-126 -142Q-116 -133 -126 -124" fill="none" stroke-width="3" stroke="#b86b4e" />
    <polyline :points="points(jetty)" fill="none" stroke="#b56b4e" stroke-width="4" />
    <rect
      :x="lakeDeck.x - lakeDeck.width / 2"
      :y="lakeDeck.z - lakeDeck.depth / 2"
      :width="lakeDeck.width"
      :height="lakeDeck.depth"
      fill="#c07d58"
      stroke="#8f553c"
    />
    <polyline
      :points="points([bridges[0][bridges[0].length - 1], bridgeLanding])"
      fill="none"
      stroke="#fff5d7"
      stroke-width="3"
    />
    <path :d="islandWalk" fill="none" stroke="#fff5d7" stroke-width="3" />
    <polyline
      v-for="(p, i) in bridges"
      :key="i"
      :points="points(p)"
      fill="none"
      stroke="#bd8156"
      stroke-width="4"
    />
    <rect
      v-for="([x, z, w, d], i) in servicePaving"
      :key="'service' + i"
      :x="x"
      :y="z"
      :width="w"
      :height="d"
      fill="#f5e5c6"
    />
    <g v-for="([x, z, w, d], i) in squareGardens" :key="'bed' + i">
      <rect :x="x" :y="z" :width="w" :height="d" rx="1" fill="#9bbe7c" />
    </g>
    <circle :cx="basin.x" :cy="basin.z" r="18.6" fill="#efd2a8" />
    <circle :cx="basin.x" :cy="basin.z" :r="basin.r" fill="url(#ripples)" stroke="#fff3cf" stroke-width="2" />
    <polyline :points="points(pergola)" fill="none" stroke="#9d6941" stroke-width="3.9" />
    <rect
      v-for="(b, i) of diningBays"
      :key="'meal' + i"
      :x="b.x - (b.across ? 2.57 : 1.48)"
      :y="b.z - (b.across ? 1.42 : 2.56)"
      :width="b.across ? 5.1 : 2.96"
      :height="b.across ? 2.85 : 5.09"
      :fill="b.color || '#b0aa9e'"
      stroke="#fff3ce"
      stroke-width=".3"
    />
    <polygon :points="points(yardBoundary)" fill="#e2d5b9" />
    <g v-for="outline in [true, false]" :key="Number(outline)" fill="none">
      <polyline
        v-for="(road, i) in roads"
        :key="i"
        :points="points(road.points)"
        :stroke-width="road.w + (outline ? 3 : 0)"
        :stroke="outline ? '#aeae8d' : road.drive ? '#fffdf0' : '#fff3cc'"
      />
    </g>
    <g fill="#6e9c59">
      <rect x="-256" y="228" width="504" height="19" rx="8" />
      <path d="M23 205V269" fill="none" stroke="#ffeed8" stroke-width="4" />
      <circle cx="23" cy="237.5" r="6" stroke="#ffeed8" stroke-width="3" />
    </g>
    <g>
      <g v-for="c in circles" :key="'ring' + c.x">
        <circle :cx="c.x" :cy="c.z" :r="c.radius" fill="#8ab366" stroke="#fff3cc" stroke-width="2.1" />
        <circle :cx="c.x" :cy="c.z" r="3.8" fill="#5f9356" />
      </g>
      <rect
        v-for="s in [-1, 1]"
        :key="'court' + s"
        :x="s * 77 - 9"
        y="57"
        width="18"
        height="61"
        fill="#dbac90"
      />
      <rect
        v-for="(b, i) in gatewayBays"
        :key="'arcade' + i"
        :x="b.x - 2.5"
        :y="b.z - 1.46"
        width="5"
        height="2.92"
        stroke="#fff4d7"
        stroke-width=".33"
        :fill="b.color || 'none'"
      />
      <rect
        :x="teachingLot.x"
        :y="teachingLot.z"
        :width="teachingLot.w"
        :height="teachingLot.d"
        fill="#b3aea0"
      />
      <rect
        v-for="(b, i) in teachingBays"
        :key="'t' + i"
        :x="b.x - 2.5"
        :y="b.z - 1.38"
        width="5"
        height="2.76"
        stroke="#fff5d9"
        stroke-width=".34"
        :fill="b.paint || 'none'"
      />
      <rect :x="forecourt.x" :y="forecourt.z" :width="forecourt.w" :height="forecourt.d" fill="#d8ab94" />
      <rect :x="beds.x" :y="beds.z" :width="beds.w" :height="beds.d" fill="#99bb6e" stroke="#a39a73" />
      <rect
        v-for="(bay, i) in spaces"
        :key="i"
        :x="bay.x - bay.w / 2"
        :y="bay.z - bay.d / 2"
        :width="bay.w"
        :height="bay.d"
        fill="none"
        stroke="#fff5d9"
        stroke-width=".36"
      />
      <rect
        v-for="[i, color] in residentsCars"
        :key="'car' + i"
        :x="spaces[i].x - 2.2"
        :y="spaces[i].z - 0.94"
        width="4.4"
        height="1.88"
        rx=".48"
        :fill="color"
      />
    </g>
    <g :transform="'translate(' + hardcourt.x + ' ' + hardcourt.z + ')'">
      <rect :width="hardcourt.w" :height="hardcourt.h" rx="1" fill="#aea89c" />
      <g v-for="(b, j) in hardcourt.stripes" :key="b" stroke="#f7f2df" stroke-width=".6">
        <path :d="'M3.5 ' + b + 'h' + hardcourt.bayWidth * hardcourt.slots" />
        <path
          v-for="n in hardcourt.slots + 1"
          :key="n"
          :d="'M' + (bayX(n - 1) - hardcourt.x) + ' ' + b + 'v' + (j % 2 ? -5 : 5)"
        />
      </g>
      <rect
        v-for="[j, i, paint] in parked"
        :key="j + '-' + i"
        :x="bayX(i + 0.5) - hardcourt.x - 0.98"
        :y="bayZ(j) - hardcourt.z - 2.24"
        width="1.96"
        height="4.48"
        rx=".6"
        :fill="paint"
      />
    </g>
    <g v-for="court in courts" :key="court.x" :transform="'translate(' + court.x + ' ' + court.z + ')'">
      <g
        v-for="n in court.cols * court.rows"
        :key="n"
        :transform="
          'translate(' +
          ((n - 1) % court.cols) * court.w +
          ' ' +
          Math.floor((n - 1) / court.cols) * court.h +
          ')'
        "
      >
        <rect x=".5" y=".5" :width="court.w - 1" :height="court.h - 1" rx="1" :fill="court.color" />
        <g stroke="#fff9e6" stroke-width=".72" fill="none">
          <rect x="2.5" y="3" :width="court.w - 5" :height="court.h - 6" />
          <path :d="'M2.5 ' + court.h / 2 + 'h' + (court.w - 5)" />
          <circle v-if="court === sports.basketball" :cx="court.w / 2" :cy="court.h / 2" r="2.3" />
        </g>
      </g>
    </g>
    <g :transform="'translate(' + x + ' ' + z + ')'">
      <rect :x="-r" :y="-r - straight" :width="2 * r" :height="2 * (r + straight)" :rx="r" fill="#d66950" />
      <rect
        v-for="i in lanes"
        :key="i"
        :x="-r + i * laneWidth"
        :y="-r - straight + i * laneWidth"
        :width="2 * (r - i * laneWidth)"
        :height="2 * (r + straight - i * laneWidth)"
        :rx="r - i * laneWidth"
        fill="none"
        stroke="#ffe2bd"
        stroke-width=".32"
      />
      <rect x="-32" y="-50" width="64" height="100" fill="#79b674" />
      <path
        d="M-30 -48H30V48H-30Z M-30 0H30M-17 -48V-35H17V-48M-17 48V35H17V48"
        fill="none"
        stroke="#fffbe0"
      />
      <circle r="9" stroke="#fffbe0" fill="none" />
    </g>
    <g
      v-for="(b, i) in blocks"
      :key="i"
      :transform="
        'translate(' +
        b.x +
        ' ' +
        b.z +
        ') rotate(' +
        (-(b.yaw || 0) * 180) / Math.PI +
        ') translate(' +
        -b.w / 2 +
        ' ' +
        -b.d / 2 +
        ')'
      "
    >
      <rect x="1.6" y="2" :width="b.w" :height="b.d" rx="1" fill="#8b725d77" />
      <rect
        :width="b.w"
        :height="b.d"
        rx="1"
        :fill="b.roof ?? (b.h > 13 ? '#e98c66' : '#f3af77')"
        stroke="#af6048"
        stroke-width="1.1"
      />
      <path
        :d="
          b.w > b.d
            ? 'M1 1H' + (b.w - 1) + 'L' + (b.w - b.d / 2) + ' ' + b.d / 2 + 'H' + b.d / 2 + 'Z'
            : 'M1 1V' + (b.d - 1) + 'L' + b.w / 2 + ' ' + (b.d - b.w / 2) + 'V' + b.w / 2 + 'Z'
        "
        fill="#ffe4b2"
        opacity=".56"
      />
    </g>
    <g v-for="s in grandstands" :key="s.x" :transform="'translate(' + (s.x - s.w / 2) + ' ' + s.z + ')'">
      <rect :y="-s.d / 2" :width="s.w" :height="s.d / 2 - s.mid" fill="#4aaca0" />
      <rect :y="-s.mid" :width="s.w" :height="2 * s.mid" fill="#d8748b" />
      <rect :y="s.mid" :width="s.w" :height="s.d / 2 - s.mid" fill="#648cc1" />
      <path
        v-for="i in 5"
        :key="i"
        :d="'M' + (s.w * i) / 6 + ' ' + -s.d / 2 + 'v' + s.d"
        stroke="#fff"
        stroke-opacity=".5"
        stroke-width=".6"
      />
      <rect v-if="s.face === 1" :x="s.w - 6" y="-11" width="9" height="22" fill="#fcdfbc" stroke="#ba7154" />
    </g>
    <rect
      :x="flagBase.x - 1.2"
      :y="flagBase.z - 3.2"
      :width="flagBase.w"
      :height="flagBase.d"
      fill="#ac483a"
    />
    <g v-for="([tx, tz], i) in trees" :key="i" :transform="'translate(' + tx + ' ' + tz + ')'">
      <circle cy="1" r="3.35" fill="#6d9c65" />
      <circle
        cx="-.3"
        cy="-.5"
        r="3"
        :fill="['#97c570', '#7db77b', '#ecc26e', '#99c96f', '#aed770'][i % 5]"
      />
    </g>
    <g fill="none" stroke="#74955d" stroke-width="1.56">
      <polyline v-for="(line, i) of railings" :key="i" :points="points(line)" />
    </g>
    <g fill="#73604a" text-anchor="middle" font-size="11.8" font-weight="700" letter-spacing="3">
      <text transform="translate(244 -175) rotate(81.6)" dy=".34em">津歧公路</text>
      <text transform="translate(167 -574) rotate(69)" dy=".34em">津歧公路</text>
      <text x="-101" y="217" dy=".34em">学府路</text>
    </g>
    <g transform="translate(41 174)">
      <rect x="-13" y="-5" width="23" height="14" rx="1" fill="#c7bfaa" />
      <rect x="-7" y="-2" width="14" height="4" fill="none" stroke="#fff6d5" stroke-width=".6" />
      <rect
        x="-5.92"
        y="-1.32"
        width="11.84"
        height="2.64"
        rx=".7"
        fill="#377974"
        stroke="#fff8df"
        stroke-width=".52"
      />
    </g>
    <path d="M-25 186H-5M5 186H25M186 -99V-81M175 -499V-481" stroke="#ae4f39" stroke-width="4" />
    <path
      :transform="'translate(' + northern.gate.join(' ') + ')'"
      d="M-3 -9L3 9"
      stroke="#ae4f39"
      stroke-width="4"
    />
    <path d="M0 110V154" stroke="#65934d" stroke-width="2.6" />
  </g>
</template>
