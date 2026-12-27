// Exercise aliases with both representations of each campus. Verify exact
// matches before substring results and never route a partial URL match.
;async (page) =>
  page.evaluate(async () => {
    const { buildCampus } = await import('/src/campus/maps.ts')
    const { campusPhoto } = await import('/src/campus/photographs.ts')
    const { findPlaces, resolvePlace } = await import('/src/campus/views.ts')
    const binhai = (await import('/src/binhai3d/routes.ts')).places
    const machangdao = (await import('/src/machang3d/layout.ts')).places
    const check = {
      binhai: [
        ['门厅', '主楼大厅'],
        ['滨海主楼大厅', '主楼大厅'],
        ['荷花', '映清湖荷塘'],
        ['湖心亭', '映清湖'],
        ['教工食堂', '教工餐厅'],
        ['14宿内院', '十四宿内院'],
        ['14号宿舍内院', '十四宿内院'],
        ['国关', '一号教学楼'],
        ['国商', '二号教学楼'],
        ['ＢＭ４０３', '滨海主楼', '主楼'],
        ['BF 201', '一号教学楼'],
        ['bs108', '二号教学楼'],
        ['BT-301室', '三号教学楼'],
        ['南门', '学府路门', '学府路南门'],
        ['北门', '新北门'],
        ['三宿', '第3学生公寓', '3 号宿舍'],
        ['１１号楼', '第11学生公寓', '11 号宿舍'],
        ['一教', '一号教学楼'],
        ['3教', '三号教学楼'],
        ['映青湖', '映清湖'],
        ['博宇广场', '博语广场'],
        ['驿站', '快递站'],
        ['操场', '体育场'],
        ['热水房', '开水房'],
      ],
      machangdao: [
        ['北疆博物院南楼', '博物院南楼'],
        ['北疆博物院旧址', '北疆博物院'],
        ['预科大楼', '行政楼'],
        ['I ♥ TFSU', '钟楼南花园'],
        ['E101', '逸夫楼东配楼'],
        ['ｗ １０１', '逸夫楼西配楼'],
        ['西配', '逸夫楼西配楼'],
        ['南门', '绍兴道门'],
        ['东南1门', '绍兴道门'],
        ['北门', '马场道门'],
        ['三宿', '第3学生公寓'],
        ['大活', '大学生活动中心'],
        ['逸夫楼', '逸夫教学楼'],
        ['图b', '图书馆 B 区'],
        ['天外时光餐厅', '学生食堂'],
        ['体育馆南门', '体育馆'],
        ['19号楼', '19 号楼'],
        ['喷泉门', '钟楼前喷泉门'],
      ],
    }
    let tested = 0,
      photos = 0
    for (const [map, views] of Object.entries({ binhai, machangdao })) {
      const pixel = buildCampus(map).spots
      for (const { name } of pixel) {
        const other = resolvePlace(views, name, map)
        const href = campusPhoto(map, name)
        if (!other || href !== campusPhoto(map, other.name)) throw Error('Photo mismatch ' + name)
        if (href) {
          const url = new URL(href)
          if (url.protocol !== 'https:' || !url.hostname.endsWith('.tjfsu.edu.cn'))
            throw Error('Unexpected photo host')
          photos++
        }
      }
      for (const places of [pixel, views]) {
        const expect = (s, n) => {
          const found = resolvePlace(places, s, map)?.name
          if (found !== n || findPlaces(places, s, map)[0]?.name !== n)
            throw Error(map + ' ' + s + ' → ' + found + ', expected ' + n)
          tested++
        }
        for (const { name } of [...places]) expect(name, name)
        for (const [query, p, v] of check[map]) expect(query, places === pixel ? p : (v ?? p))
        for (const query of [map === 'binhai' ? 'E101' : 'BM403', 'BM未定', 'BF201校车站', 'W-', 'BM12'])
          if (resolvePlace(places, query, map)) throw Error('ambiguous classroom ' + query)
        if (findPlaces(places, '1宿', map).length !== 1 || resolvePlace(places, '门', map))
          throw Error('ambiguous match')
      }
    }
    if (photos < 32) throw Error('Lost campus photo links')
    return { tested, photos }
  })
