<script setup lang="ts">
import { computed, onBeforeUnmount, ref, useTemplateRef } from 'vue'
import ClipTimeline from './ClipTimeline.vue'
import { motions, motionIds, type Item, type Motion } from './strafe'
import { readMotion, type LocalProp } from './kit/localProp'

const props = defineProps<{ model: LocalProp; item: Item }>()
const emit = defineEmits<{ save: []; sample: [kind?: Motion, seconds?: number] }>()
const input = useTemplateRef('input')
const library = props.model.library
const version = ref(0)
const options = computed(() => {
  void version.value
  return library.options(props.item)
})
const added = computed(() => {
  void version.value
  return library.files.filter(f => f.slot === props.item)
})
const kind = ref<Motion>(motionIds.find(k => library.selected(props.item, k)) ?? 'inspect')
const bound = computed(() => {
  void version.value
  return library.selected(props.item, kind.value)
})
const duration = computed(() => options.value.find(o => o.id === bound.value)?.clip.duration ?? 0)
const timeline = useTemplateRef('timeline')
const busy = ref(false),
  error = ref('')
let closed = false
function rest() {
  timeline.value?.reset()
  emit('sample')
}
function refresh() {
  version.value++
  emit('save')
  rest()
}
function filesChanged() {
  const files = Array.from(input.value?.files ?? [])
  input.value!.value = ''
  void importFiles(files)
}
function drop(event: DragEvent) {
  void importFiles(Array.from(event.dataTransfer?.files ?? []))
}
async function importFiles(files: File[]) {
  if (busy.value || !files.length) return
  rest()
  busy.value = true
  error.value = ''
  const failed: string[] = []
  function fail(e: unknown) {
    failed.push(e instanceof Error && /[\u4e00-\u9fff]/.test(e.message) ? e.message : '无法读取动画文件。')
  }
  // Do not partially change the active library if the user closes the
  // dialog or chooses a different model while reading multiple files.
  const parsed: { file: File; clips: Awaited<ReturnType<typeof readMotion>> }[] = []
  for (const file of files) {
    if (closed) return
    try {
      parsed.push({ file, clips: await readMotion(file) })
    } catch (e) {
      fail(e)
    }
  }
  if (closed) return
  let selection: Motion | undefined
  for (const { file, clips } of parsed) {
    try {
      const added = library.add(clips, { name: file.name, file, slot: props.item })
      library.resolve(props.item)
      selection ??= motionIds.find(k => added.some(c => c.id === library.selected(props.item, k)))
    } catch (e) {
      fail(e)
    }
  }
  if (selection) kind.value = selection
  if (failed.length) error.value = (files.length > 1 ? failed.length + ' 个文件未载入。' : '') + failed[0]
  busy.value = false
  if (files.length !== failed.length) refresh()
}
function bind(e: Event) {
  library.bind(props.item, kind.value, (e.currentTarget as HTMLSelectElement).value)
  refresh()
}
function remove(index: number) {
  library.remove(added.value[index]!)
  refresh()
}
onBeforeUnmount(() => {
  closed = true
})
</script>
<template>
  <section class="clips" aria-label="文件动作" @dragover.stop.prevent @drop.stop.prevent="drop">
    <div class="row">
      <select v-model="kind" aria-label="动作类型" @change="rest">
        <option v-for="id of motionIds" :key="id" :value="id">
          {{ motions[id] }}{{ library.selected(item, id) ? ' · 已绑定' : '' }}
        </option>
      </select>
      <input
        ref="input"
        hidden
        type="file"
        multiple
        accept=".glb,model/gltf-binary"
        aria-label="选择动作文件"
        @change="filesChanged"
      />
      <button @click="input?.click()" :disabled="busy">{{ busy ? '正在读取…' : '添加动作' }}</button>
    </div>
    <select v-if="options.length" :value="bound" aria-label="动画片段" @change="bind">
      <option value="">不播放</option>
      <option v-for="o in options" :key="o.id" :value="o.id">{{ o.label }}</option>
    </select>
    <p v-if="error" role="alert">{{ error }}</p>
    <p v-else-if="!options.length">没有内嵌动作，可将骨骼匹配的 GLB 动画拖到这里。</p>
    <p v-else-if="!bound">选择对应片段后，才会播放{{ motions[kind] }}动作。</p>
    <ClipTimeline
      v-if="duration"
      :key="bound"
      ref="timeline"
      :duration="duration"
      @sample="emit('sample', kind, $event)"
    />
    <details v-if="added.length">
      <summary>外部动作（{{ added.length }}）</summary>
      <div v-for="(file, i) in added" :key="file.name" class="extra">
        <span :title="file.name">{{ file.name }}</span>
        <button @click="remove(i)" :disabled="busy" :aria-label="'移除 ' + file.name">移除</button>
      </div>
    </details>
  </section>
</template>
<style scoped>
.clips {
  display: grid;
  min-width: 0;
  gap: 8px;
  border-top: 1px solid #3f565d;
  padding-top: 12px;
}
.row,
.extra {
  display: grid;
  align-items: center;
  gap: 8px;
  grid-template-columns: minmax(0, 1fr) auto;
}
.row button {
  min-width: 92px;
}
select,
button,
summary {
  color: inherit;
  font: inherit;
  cursor: pointer;
}
button,
select {
  border: 0;
  min-height: 36px;
  border-radius: 5px;
  background: #233e47;
  padding: 5px 9px;
}
select {
  max-width: 100%;
  width: 100%;
  min-width: 0;
  font-size: 13px;
  text-overflow: ellipsis;
  color-scheme: dark;
}
button {
  color: #a2f8de;
}
button:hover {
  background: #34535c;
}
button:disabled {
  opacity: 0.67;
}
p,
summary {
  font-size: 12px;
  color: #bbd1d6;
  margin: 0;
  font-weight: 500;
}
p[role] {
  color: #ffc197;
}
.extra {
  margin-top: 7px;
  font-size: 12px;
}
.extra span {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
summary {
  line-height: 1.9;
}
</style>
