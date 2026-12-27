// Bind the same building across the pixel map and 3D tour. Unsupported
// locations retain normal map entry so a free coordinate is never trusted.
const aliases: Record<string, string> = {
  滨海主楼: '主楼',
  滨海图书馆: '图书馆',
  学府路门: '学府路南门',
}
export function tourName(name: string) {
  return aliases[name] ?? name.replace(/^第(\d+)学生公寓$/, '$1 号宿舍')
}
export function pixelName(name: string) {
  return (
    Object.keys(aliases).find((k) => aliases[k] === name) ?? name.replace(/^(\d+) 号宿舍$/, '第$1学生公寓')
  )
}

type MapKey = 'machangdao' | 'binhai'

const commonNames: Record<string, string> = {
  操场: '体育场',
  田径场: '体育场',
  足球场: '体育场',
  操场主席台: '体育场主席台',
  医务所: '医务室',
  校车: '校车站',
  班车: '校车站',
  班车站: '校车站',
}
const localNames: Record<MapKey, Record<string, string>> = {
  machangdao: {
    北门: '马场道门',
    南门: '绍兴道门',
    东南门: '绍兴道门',
    东南一门: '绍兴道门',
    东南1门: '绍兴道门',
    绍兴道南门: '绍兴道门',
    喷泉门: '钟楼前喷泉门',
    逸夫楼: '逸夫教学楼',
    逸夫中厅: '逸夫教学楼',
    中厅: '逸夫教学楼',
    逸夫楼中厅: '逸夫教学楼',
    逸夫楼报告厅: '逸夫楼北侧',
    报告厅: '逸夫楼北侧',
    东配: '逸夫楼东配楼',
    西配: '逸夫楼西配楼',
    大活: '大学生活动中心',
    礼堂: '大学生活动中心',
    'i❤tfsu': '钟楼南花园',
    'i❤️tfsu': '钟楼南花园',
    'i♥tfsu': '钟楼南花园',
    ilovetfsu: '钟楼南花园',
    字母装置: '钟楼南花园',
    预科大楼: '行政楼',
    北疆博物院旧址: '北疆博物院',
    北疆博物院北楼: '北疆博物院',
    北疆博物院南楼: '博物院南楼',
    博物院北楼: '北疆博物院',
    校训石: '校训园',
    校训石花园: '校训园',
    交流中心: '国际交流中心',
    食堂: '学生食堂',
    天外时光: '学生食堂',
    天外时光餐厅: '学生食堂',
    体育馆南门: '体育馆',
    图a: '图书馆a区',
    图b: '图书馆b区',
  },
  binhai: {
    滨海主楼大厅: '主楼大厅',
    大厅: '主楼大厅',
    主楼门厅: '主楼大厅',
    门厅: '主楼大厅',
    北门: '新北门',
    南门: '学府路南门',
    学府路门: '学府路南门',
    滨海主楼: '主楼',
    滨海图书馆: '图书馆',
    菜鸟驿站: '快递站',
    快递驿站: '快递站',
    菜鸟: '快递站',
    驿站: '快递站',
    取件: '快递站',
    寄件: '快递站',
    咖啡店: '看台商铺',
    咖啡: '看台商铺',
    店: '看台商铺',
    店面: '看台商铺',
    小店: '看台商铺',
    商店: '看台商铺',
    商铺: '看台商铺',
    店铺: '看台商铺',
    便利店: '看台商铺',
    书店: '看台商铺',
    面包店: '看台商铺',
    商业街: '看台商铺',
    西看台: '看台商铺',
    荷塘: '映清湖荷塘',
    荷花: '映清湖荷塘',
    荷花池: '映清湖荷塘',
    莲花: '映清湖荷塘',
    湖心亭: '映清湖',
    国关: '1教',
    国际关系学院: '1教',
    国际传媒学院: '1教',
    国传: '1教',
    国际商学院: '2教',
    国商: '2教',
    教工食堂: '教工餐厅',
    职工食堂: '教工餐厅',
    超市: '浴室楼超市',
    澡堂: '学生浴室',
    热水房: '开水房',
    升旗台: '体育场升旗台',
  },
}

// University room prefixes identify buildings only. Do not interpret the
// digits as floor plans or imply that a room is open.
const classroomBuildings: Record<MapKey, Record<string, string>> = {
  binhai: { bm: '主楼', bf: '1教', bs: '2教', bt: '3教' },
  machangdao: { e: '逸夫楼东配楼', w: '逸夫楼西配楼' },
}
const numberWords = [
  '',
  '一',
  '二',
  '三',
  '四',
  '五',
  '六',
  '七',
  '八',
  '九',
  '十',
  '十一',
  '十二',
  '十三',
  '十四',
]
const plain = (s: string) => s.normalize('NFKC').replace(/\s+/g, '').toLowerCase()
function canonical(value: string, map: MapKey) {
  const raw = plain(value)
  const room = /^(bm|bf|bs|bt|e|w)(?:-?\d{3,4}(?:室|教室)?)?$/.exec(raw)
  if (room) return classroomBuildings[map][room[1]] ?? raw
  const name = raw
    .replace('映青湖', '映清湖')
    .replace('博宇', '博语')
    .replace(/^第?([一二三四五六七八九十]+)(?=号?(?:宿|楼|学生公寓|公寓|教|食))/, (_, n: string) =>
      numberWords.includes(n) ? String(numberWords.indexOf(n)) : n,
    )
    .replace(/^第?(\d+)号?(?:宿舍楼?|宿|学生公寓|公寓)内院$/, '$1宿内院')
    .replace(/^第?(\d+)号?(?:宿舍楼?|宿|学生公寓|公寓|楼)$/, (original, id: string) =>
      Number(id) > 0 && Number(id) <= (map === 'binhai' ? 14 : 6) ? Number(id) + '宿' : original,
    )
    .replace(/^(\d+)号?教学楼/, '$1教')
    .replace(/^(\d+)食堂/, '$1食')
  return Object.hasOwn(localNames[map], name)
    ? localNames[map][name]
    : Object.hasOwn(commonNames, name)
      ? commonNames[name]
      : name
}

// Only unambiguous names may change the arrival point of a shared link.
export function resolvePlace<T extends { name: string }>(
  places: readonly T[],
  input: string | null,
  map: MapKey,
) {
  if (!input?.trim()) return
  const key = canonical(input, map)
  return places.find((p) => canonical(p.name, map) === key)
}

export function findPlaces<T extends { name: string }>(places: readonly T[], input: string, map: MapKey) {
  const key = canonical(input, map)
  const raw = plain(input)
  const exact = resolvePlace(places, input, map)
  const matches = places.filter(({ name }) => {
    const candidate = canonical(name, map)
    if (/^\d+宿$/.test(key)) return candidate === key
    return (
      plain(name).includes(raw) ||
      candidate.includes(key) ||
      (map === 'binhai' && plain(pixelName(name)).includes(raw))
    )
  })
  return exact ? [exact, ...matches.filter((p) => p !== exact)] : matches
}
