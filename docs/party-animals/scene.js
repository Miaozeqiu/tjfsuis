// Readouts are transcribed from reference/scene/画面读数.csv, not computed from the JPEG previews.
const gallery = 'images/scenes/'
const studies = {
  engine: [
    ['体块', 'engine-blocks', '车头朝向哪里？', '用锅炉长轴说明方向，驾驶室和大小车轮定比例。把图缩小，车顶弧线和轮间空隙要留得住。'],
    ['功能', 'engine-function', '轮子怎样联动？', '排障器伸向前方，连杆接住三个偏心销。截面可以加粗，细管也能合并，但眼睛要能沿着杆找到两端。'],
    ['连接', 'engine-joints', '管线靠什么固定？', '找到穿孔的箍圈、灯架根部和踏板托架。回看上一步，哪根管线会失去支撑？先恢复那些能解释连接的零件。'],
    ['分色', 'engine-paint', '亮边应该落在哪里？', '驾驶室和水箱用蓝色连成一组。把铜色留给小灯和汽笛。锅炉只在束箍和接口处分段，最长的弧面留给光。'],
  ],
  samples: [
    ['漆、木、钢', 'sample-paint', '蓝漆 · 枫木 · 镀层', '左边的漆保留宽亮带，中间看木纹沿底座延伸，右边找钢管映出的环境。若金属只剩白线，先移亮反射卡，另一侧留一块暗面。'],
    ['雪与织物', 'sample-fabric', '积雪 · 针织 · 原木', '雪的柔软靠体积和缓慢的受光过渡，针织在掠射角起绒，原木沿轴延展。围巾看起来像橡胶时，先检查翻边和叠压。'],
    ['糖与橡胶', 'sample-rubber', '糖粒 · 橡胶 · 黄漆', '左边让糖霜打散小高光，中心仍保留一块亮面。皮带的反光最宽最暗。给机壳接上圆角后，亮带能沿边连续地走。'],
    ['石与叶', 'sample-stone', '石板 · 青玉 · 叶片', '左边的石面被苔斑打断，中间的玉石留有一片柔亮的反射，右边的叶片材质更暗哑。回到遗迹，先看哪一簇叶子遮住了台阶。'],
  ],
  post: [
    ['灰模', 'post-gray', '先找到投口', '靠左后的小屋、右前的邮筒和中间的空地组成一条路线。只看轮廓，投口上方的雨眉和柜台下方的托架能否说明用途？'],
    ['分色', 'post-color', '红色只出现两次', '第一眼落在邮筒，第二眼沿信封标记回到柜台。试着把屋顶也换成红色，如果屋顶抢先吸引注意，就把蓝色还给屋瓦。'],
  ],
}

// Each pair is independent. Selectors never substitute a different camera for a material change.
const comparisons = {
  color: [
    {
      tab: '秋谷列车', pair: ['train-first', 'train-final'], title: '把车轮从桥面里找回来',
      gray: ['train-gray', '45 mm', '沿锅炉找长轴，桥下留出一道空隙。'],
      detail: ['train-detail', '41.5 mm', '看看漆面磨损落在烟箱哪侧，梯脚由谁支撑。'],
      evidence: ['N50 23% · S11 22%', '两张参考里，车体都比轮下亮。练习把车底的支架和水面留深，亮部 P90 比两张参考分别低 14 和 19 级。'],
      body: '先挡住树林，看前三只大轮能不能分开。木桥提亮，车底保留暗部。再放开背景，灰蓝车身从暖色秋林里显出来。',
      metrics: [['明度中位数', '79', '157'], ['饱和度中位数', '58%', '24%'], ['高饱和面积', '46%', '5%']],
      colors: [['锅炉','A7ADBE'], ['束箍','707A94'], ['驾驶室','428FE3'], ['枫木','F7D297'], ['灯','EEAC52']],
    },
    {
      tab: '雪松驿站', pair: ['lodge-first', 'lodge-final'], title: '让暖光停在门前',
      gray: ['lodge-gray', '40 mm', '看屋顶三角、篝火圆圈和中间的空地。'],
      detail: ['lodge-detail', '42 mm', '比较围石迎火面和雪人下缘的暖色范围。'],
      evidence: ['N48 32% · S02 30%', '练习的饱和度落在两张参考之间，暗部 P10 却低了 36 和 31 级。若要扩成开阔的雪场，先扩大亮雪的面积，再复查树下。'],
      body: '比较火边的石头、雪人的下沿和远处栅栏。离火堆越远，暖色越少。门窗和篝火之间留一段冷雪，两个光源才各有位置。',
      metrics: [['明度中位数', '92', '139'], ['饱和度中位数', '39%', '31%'], ['高饱和面积', '35%', '7%']],
      colors: [['雪面','FBF7FF'], ['针叶','536780'], ['原木','D6825A'], ['门板','448789'], ['围巾','F6373B']],
    },
    {
      tab: '糖果分拣厂', pair: ['factory-first', 'factory-final'], title: '颜色跟着糖粒走',
      gray: ['factory-gray', '45 mm', '遮去标字，还能从球罩找到扫描闸吗？'],
      detail: ['factory-detail', '38 mm', '沿皮带看糖霜颗粒和黄漆转角的亮带。'],
      evidence: ['P31 62% · M24 10%', '投料口近景里橙色地坪占大面，另一个视角里灰台面更显眼。用前者校准地面，用后者看槽口，别拿两数平均作目标。'],
      body: '从球罐出发，沿着皮带找到扫描闸。青绿机壳退成中性灰，亮黄框出出口，最鲜艳的一串颜色留给在移动的糖粒。',
      metrics: [['明度中位数', '126', '151'], ['饱和度中位数', '60%', '24%'], ['高饱和面积', '49%', '12%']],
      colors: [['机壳','717F90'], ['皮带','777678'], ['地坪','EF8939'], ['黄漆','FFBC0D'], ['糖粒','EA375E']],
    },
    {
      tab: '丛林遗迹', pair: ['ruins-first', 'ruins-final'], title: '提亮树荫，压住石面',
      gray: ['ruins-gray', '38 mm', '看石台中央留白和远端雕像的轮廓。'],
      detail: ['ruins-detail', '49 mm', '比较玉石和叶片的高光，找出冠饰的落点。'],
      evidence: ['M49 28% · S01 21%', '练习的明度中位数比 M49 高 24 级，明亮石台也更宽。需要浓密林荫时先扩树影，留住能看清落脚点的活动区。'],
      body: '暗部 P10 从 32 升到 50，全图中位数却降了 4 级。看蛙像背后的叶片和脚下的台面。两处要分开调，整幅提亮会先丢掉石面的层次。',
      metrics: [['明度中位数', '141', '137'], ['饱和度中位数', '42%', '30%'], ['高饱和面积', '32%', '10%']],
      colors: [['石板','C4C8D0'], ['暗叶','2F442E'], ['亮叶','B6CA56'], ['玉石','B8CCAD'], ['饰金','F3CF7D']],
    },
  ],
  exposure: [
    {
      tab: '影边', pair: ['dock-hard', 'dock-soft'], labels: ['0.5°', '17°'], title: '先看影子有多硬',
      body: '沿着吊臂的长影，从底座看到远端。只改变太阳角直径，离地远的地方先变松。若箱脚下面出现亮缝，先查底面和落点。',
      note: '两张太阳强度都为 4.5 W/m²。角直径的两个极值用来识别症状。',
    },
    {
      tab: '暗面', pair: ['dock-dark', 'dock-fill'], labels: ['0.07', '2.1'], title: '再看影子有多黑',
      body: '固定太阳角直径为 4°，只增加环境光。右图的箱侧重新有了颜色，立柱的体积也弱了。实际布光可以停在两个极端之间。',
      note: '先保留脚底窄暗边，再让箱侧和支架读出两层明暗。',
    },
    {
      tab: '换材质', pair: ['test-a', 'test-b'], labels: ['A 基准','B 新材质'], title: '原来的灯下换一套漆',
      body: '固定照明和后期。林冠退成黄褐，车轮和桥身分开。这里更换了整组材质，包括分配、纹理、河流和蒸汽。',
      metrics: [['明度中位数','79','124'], ['高饱和面积','46%','13%']],
    },
    {
      tab: '换整组光', pair: ['test-a','test-c'], labels: ['A 基准','C 新光与后期'], title: '保留红车，换光和后期',
      body: '红车背面提亮了，车身依旧很抢眼。和上一组比较，先换材质让高饱和面积缩得更多。别把这一整组的收益归给一盏灯。',
      metrics: [['明度中位数','79','114'], ['高饱和面积','46%','22%']],
    },
    {
      tab: '只加灯光', pair: ['test-b','test-e'], labels: ['B 新材质','E 加灯光'], title: '先让桥下看得见',
      body: '在新材质上加入灯光和环境，保留原曝光。沿着车底走一遍，注意三只轮子的暗部和木板间隙还剩几层。',
      metrics: [['暗部 P10','58','73'], ['明度中位数','124','142'], ['亮部 P90','185','192']],
    },
    {
      tab: '曝光', pair: ['test-e','test-f'], labels: ['E 灯光','F 加曝光'], title: '中间调抬起 15 级',
      body: '把曝光调至 +0.357 EV，保留原有的显示变换。看浅色锅炉和蒸汽，亮起来后还能读出圆筒的转折吗？',
      metrics: [['暗部 P10','73','86'], ['明度中位数','142','157'], ['亮部 P90','192','202']],
    },
    {
      tab: '薄雾', pair: ['test-f','test-g'], labels: ['F 曝光','G 加雾'], title: '雾先改变最暗的部分',
      body: '亮部 P90 没变，暗部 P10 却上升了 13。观察轮轴、桥下和远林。雾若抬得太近，前景和远景会一起泛白。',
      metrics: [['暗部 P10','86','99'], ['明度中位数','157','160'], ['亮部 P90','202','202']],
    },
    {
      tab: '饱和度', pair: ['test-g','test-d'], labels: ['G 薄雾','D 完整调色'], title: '最后加回一点颜色',
      body: '饱和度系数调到 1.077，让蓝车与黄叶拉开一点距离。最后这一步加了色，整张图依然比初版克制。',
      metrics: [['明度中位数','160','157'], ['饱和度中位数','21%','24%'], ['高饱和面积','1%','5%']],
    },
    {
      tab: '泛白反例', pair: ['train-mist','train-final'], labels: ['早期试稿','精修全景'], title: '只差三级，也可能泛白',
      body: '中位数很接近，亮暗两端却挤到了一起。回头找车窗和轮辐。试稿的分辨率和设置也有变化，要单独判断雾的作用，请看“薄雾”。',
      metrics: [['明度中位数','160','157'], ['P90 − P10','58','104']],
    },
  ],
  campus: [
    {
      tab: '三教内院', pair: ['court-before','court-after'], title: '让入口拥有那道弧线',
      body: '普通开间改用薄檐和方窗，首层拱窗、入口雨棚保留弧线。先遮住校名，看能否找到门。再看楼体转角有没有留下完整的直面。',
      note: '这里同时调整了窗型、立面分层和植物，适合评判整体取舍。',
    },
    {
      tab: '一号楼', pair: ['door-before','door-after'], title: '牌匾要厚，字底要平',
      body: '视线从门牌移到两侧柱脚。棱角收窄之后，金边只负责接光，拱顶不再由每一个零件重复。近看柱脚要压在地面上。',
      note: '回到常用机位再判断倒角宽度。只有转角出现折线时才加段数。',
    },
    {
      tab: '喷泉铺地', pair: ['ground-before','ground-after'], title: '保留喷口，拿掉菱形',
      body: '看脚下的深色砖缝和远处横向饰带。压低它们的反差后，喷口和花钵留下了，白色水柱也更容易被看到。',
      metrics: [['整帧强边界', '11.29%','5.16%'], ['下部强边界','8.01%','1.28%']],
    },
    {
      tab: '咖啡铺', pair: ['cafe-before','cafe-after'], title: '数据近乎没变，篷面却安静了',
      body: '门头从橙白相间收为同色，柜台、招牌与书架仍在。整帧里货架和文字也会产生边界，别为了压低数字把这些有用的细节删掉。',
      metrics: [['整帧强边界','12.94%','12.88%']],
    },
    {
      tab: '树冠与绿篱', pair: ['trees-before','trees-after'], title: '只减轻叶片之间的暗缝',
      body: '地面树影不动，把叶片的接触遮蔽减到原来的 24%。对照树梢和低矮绿篱。画面是其中一个机位，下方统计的是多处选区的变化中位数。',
      note: '相邻明度差在 16 处树冠下降 38.8%，在 9 处绿篱下降 40.3%。',
    },
  ],
}

function element(tag, cls, text) {
  const el = document.createElement(tag)
  if (cls) el.className = cls
  if (text) el.textContent = text
  return el
}

function control(text, action) {
  const button = element('button', '', text)
  button.type = 'button'
  button.addEventListener('click', action)
  return button
}

function group(name) {
  const bar = element('div', 'choices')
  bar.setAttribute('role', 'group')
  bar.setAttribute('aria-label', name)
  return bar
}

function pressed(button, value) {
  button.setAttribute('aria-pressed', String(value))
}

function grayControl(container) {
  const toggle = control('灰度预览', () => pressed(toggle, container.classList.toggle('gray')))
  toggle.className = 'gray-control'
  pressed(toggle, false)
  return toggle
}

function picture(name, text) {
  const img = new Image()
  img.loading = 'lazy'
  img.src = gallery + name + '.jpg'
  img.alt = text
  img.draggable = false
  return img
}

function explain(side, title, body) {
  const heading = element('h3', '', title)
  const copy = element('p', 'copy', body)
  side.replaceChildren(heading, copy)
}

function tabRow(parent, label, items, render) {
  const row = group(label)
  const buttons = items.map((text, i) => control(text, () => choose(i)))
  function choose(index) {
    buttons.forEach((b, i) => pressed(b, i === index))
    render(index)
  }
  row.append(...buttons)
  parent.append(row)
  choose(0)
}

function mountStudy(box) {
  const type = box.dataset.study
  const options = studies[type]
  const media = element('div', 'photo')
  const side = element('div','notes')
  const copy = element('div')
  copy.setAttribute('aria-live', 'polite')
  const bar = element('div','toolbar')
  tabRow(bar, '选择试片', options.map(entry => entry[0]), i => {
    const [name, file, title, body] = options[i]
    const img = picture(file, name + ' · ' + title)
    media.replaceChildren(img)
    explain(copy, title, body)
  })
  bar.append(grayControl(media))
  side.append(bar, copy)
  box.append(media, side)
}

// Both camera examples use a 36 mm sensor. The gray image has neutral lighting.
function showStudies(holder, entry) {
  const source = element('div', 'source')
  source.append(element('p','kicker','原作参考 · 饱和度中位数'),
    element('h3','',entry.evidence[0]), element('p','copy',entry.evidence[1]))
  const link = element('a','','下载 8 张参考图的来源表')
  link.href = 'reference/scene/引用图索引.csv'
  link.download = ''
  source.append(link)
  holder.replaceChildren(source)
  for (const [key, mode] of [['gray','中性光灰模'], ['detail','精修近景']]) {
    const [file, lens, text] = entry[key]
    const fig = element('figure')
    const full = element('a')
    const image = picture(file, entry.tab + ' · ' + mode + '，点击看大图')
    full.href = image.src
    full.append(image)
    const caption = element('figcaption')
    caption.append(element('b','',mode + ' · ' + lens), text)
    fig.append(full, caption)
    holder.append(fig)
  }
}

function showValues(side, entry, labels) {
  if (entry.metrics) {
    const table = element('table','metrics')
    const header = table.createTHead().insertRow()
    for (const title of ['画面读数', ...labels]) {
      const th = element('th','',title)
      th.scope = 'col'
      header.append(th)
    }
    const body = table.createTBody()
    for (const [name, a, b] of entry.metrics) {
      const tr = body.insertRow()
      const row = element('th','',name)
      row.scope = 'row'
      tr.append(row, element('td','',a), element('td','',b))
    }
    side.append(table)
  }
  if (entry.colors) {
    const palette = element('div','palette')
    for (const [name, code] of entry.colors) {
      const swatch = element('span')
      const sample = element('i')
      sample.style.backgroundColor = '#' + code
      swatch.append(sample, element('b','',name),element('code','','#' + code))
      palette.append(swatch)
    }
    side.append(palette)
  }
  if (entry.note) side.append(element('p','note',entry.note))
}

// The native range remains keyboard-operable. Its transparent input covers the image,
// so dragging the photograph and using arrow keys update the same comparison.
function mountComparison(box) {
  const type = box.dataset.view
  const variants = comparisons[type]
  const stage = element('div', 'stage')
  const pane = element('div', 'split')
  const before = element('div', 'before')
  const after = element('div', 'after')
  const left = element('span', 'caption left')
  const right = element('span', 'caption right')
  const line = element('span', 'divider')
  line.setAttribute('aria-hidden', 'true')
  const slider = element('input', 'slider')
  slider.type = 'range'
  slider.min = '0'
  slider.max = '100'
  slider.value = type === 'color' ? '36' : '50'
  const home = element('div','toolbar')
  const gray = grayControl(pane)
  const modes = group('画面对照')
  modes.classList.add('modes')
  const side = element('div','notes')
  side.setAttribute('aria-live','polite')
  const bar = element('div','bar')
  let labels
  const stops = [100, 50, 0]
  const buttons = stops.map(pos => control('', () => {
    slider.value = pos
    position()
  }))
  function position() {
    const at = Number(slider.value)
    pane.style.setProperty('--at', at + '%')
    left.hidden = at < 26
    right.hidden = at > 74
    line.hidden = at === 0 || at === 100
    slider.setAttribute('aria-valuetext', labels[0] + ' ' + at + '%，' + labels[1] + ' ' + (100 - at) + '%')
    buttons.forEach((b, i) => pressed(b, i === 1 ? at > 0 && at < 100 : at === stops[i]))
  }
  slider.addEventListener('input', position)
  modes.append(...buttons)
  home.append(modes, gray)
  pane.append(after, before, line, left, right, slider)
  stage.append(pane, home)
  box.append(bar, stage, side)
  const study = element('div', 'closer')
  if (type === 'color') box.after(study)

  tabRow(bar, '选择对照组', variants.map(d => d.tab), i => {
    const entry = variants[i]
    labels = entry.labels || (type === 'campus' ? ['调整前', '调整后'] : ['初版','精修'])
    const pictures = entry.pair.map((file,n) => {
      const img = picture(file, entry.tab + ' · ' + labels[n])
      if (type === 'color') img.loading = 'eager'
      return img
    })
    before.replaceChildren(pictures[0])
    after.replaceChildren(pictures[1])
    pane.classList.toggle('foliage', entry.tab === '树冠与绿篱')
    left.textContent = labels[0]
    right.textContent = labels[1]
    slider.setAttribute('aria-label', entry.tab + '，拖动或按左右方向键调整分界')
    buttons[0].textContent = labels[0]
    buttons[1].textContent = '拖动对比'
    buttons[2].textContent = labels[1]
    explain(side, entry.title, entry.body)
    showValues(side, entry, labels)
    if (type === 'color') showStudies(study, entry)
    position()
  })
}

// M26, five 11 × 11 channel medians in reference/scene/局部取色.csv.
function showTiles() {
  const colors = ['92949B','9F9DA2','B0ADA4','BFB9AE','CEC2B7']
  const levels = [148, 158, 173, 185, 196]
  const warm = colors.at(-1).match(/../g).map(hex => parseInt(hex, 16))
  for (const [index, level] of levels.entries()) {
    const shade = warm.map(v => Math.round(v * level / levels.at(-1))
      .toString(16).padStart(2,'0')).join('').toUpperCase()
    for (const [target, color] of [['.measured',colors[index]], ['.scaled',shade]]) {
      const chip = element('span')
      const swatch = element('i')
      swatch.style.backgroundColor = '#' + color
      chip.append(swatch, element('code','','#' + color))
      document.querySelector(target).append(chip)
    }
  }
}

if (location.protocol === 'file:') {
  const prefix = 'https://github.com/Miaozeqiu/tjfsuis/blob/main/docs/party-animals/'
  for (const link of document.links) {
    if (link.href.startsWith(prefix)) link.href = link.href.slice(prefix.length)
    else if (link.href.endsWith('/tree/main/docs/party-animals/reference')) link.href = 'reference/README.md'
  }
}

showTiles()
document.querySelectorAll('[data-view]').forEach(mountComparison)
document.querySelectorAll('[data-study]').forEach(mountStudy)
