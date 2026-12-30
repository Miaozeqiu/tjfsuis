# 动漫 3D 验收清单

[设计规范](README.md) / 验收 · [场景美术](scene.md) · [校园实作](scene-campus.md) · [界面与交互](ui.md) · [离线工具](reference/README.md)

## 先确定要验收哪一步

按[制作阶段](scene.md#review)选择画面。灰模交两张远近图和一张 320 px 宽的缩图，分色交纯色与灰度，材质交同光试片和单项开关对照，照明依次打开主光、环境、局部和合成。定稿要补同一路线的往返录像。每次只改能验证一个判断的内容。

## 固定起点

当前开放滨海校区。[校区入口](../../src/campus/access.ts)关闭了马场道与跨校区乘车。旧版钟楼、校车提示和无伙伴菜单只用于复核历史设计。

从前端 [README](../../README.md) 启动本地开发服务，在实际服务地址后拼接下列路径。所有机位使用默认日景。需要检查秋景时，在同一路径末尾补 `&scene=autumn`。

| 路径 | 同一地点看两遍 |
| --- | --- |
| `/game/3d?map=binhai&at=学府路南门&mode=walk` | [看门岗与路面](images/avenue.jpg)，再往前走，看路缘、灯具和地面接缝 |
| `/game/3d?map=binhai&at=主楼&mode=walk` | [看白毛、喷泉和接地阴影](images/gate.jpg)，再按 Esc 看伙伴菜单 |
| `/game/3d?map=binhai&at=三号教学楼&mode=walk` | [看花箱、拱门与内院](images/court.jpg)，再从侧面看路牌和支撑 |
| `/game/3d?map=binhai&at=映清湖&mode=walk` | [看树梢和水面](images/lake.jpg)，再平移、拉远和返回，看反射是否跳变 |
| `/game/3d?map=binhai&at=三教内院&mode=walk` | [看方窗与首层拱窗](scene-campus.md#building)，遮住招牌，检查能否找到入口 |
| `/game/3d?map=binhai&at=看台商铺&mode=walk` | [看咖啡铺和柜台](scene-campus.md#finish)，确认店名比篷面条纹更容易辨认 |
| `/game/3d?map=binhai&at=校车站&mode=walk` | [只看车身、踏板和轮拱](images/bus.jpg)，确认没有跨校区乘车动作 |

同一地址只保证起点。对比前后版本还要固定视角、视口、设备像素比、输入方式和角色，等字体、材质与镜头稳定。动态的喷泉、云影和伙伴姿势可能不同。视觉取样优先使用无损 PNG，仓库里的场景缩略图用于核对构图。

## 提交前逐项检查

只勾选实际验证的项目。没有涉及的部分在记录中注明。

### 场景

- [ ] 暂时遮住文字，仍能从轮廓和入口判断目的地，路面方向明确。
- [ ] 同时看远景、常用距离和贴近视角。墙角仍有平面，窄边能接光。柱脚、灯座、踏板、车篮支架没有悬空或穿插。
- [ ] 切到灰度，角色、地面和建筑依然分得开。树下有大块阴影，角色脚底有窄接触影，白毛暗部没有重叠黑边。
- [ ] 来回穿过道路接缝和绿篱，检查路面滑动、树叶漏底、花簇突变和反射切换。远景保持清晰。
- [ ] 涉及性能时，在同一设备上沿同一路线复测，记录停留与移动的帧时间。说明视口、画质、预热和是否走缓存。

### 界面

- [ ] 进入滨海主楼，按 Esc、B、Esc，回到菜单。打开键位说明，再返回。继续漫游后没有角色惯性输入或意外抓取。
- [ ] 从暂停菜单打开地图，Esc 返回菜单。从漫游直接打开地图，Esc 回到漫游。搜索框输入字母不触发其他功能。
- [ ] 开始带路，暂停并切换伙伴，前后路线进度保持。使用旧版马场道书签时应回到滨海，菜单保持伙伴操作。
- [ ] 导航、数值、状态、空结果和设置项均检查过。图标含义明确，纯图形按钮有名称，未给通用描边图标添加浅色底板。
- [ ] 键盘能看见焦点，触屏没有无用键帽。选中、按下、禁用和错误状态能分辨。系统开启减少动态效果后，仍能识别反馈。
- [ ] 复查 1280 × 800 键鼠、390 × 844 触屏、320 × 568 小屏和 844 × 390 横屏。检查长地名、空搜索、带路附加行、地图标签与多点触控。
- [ ] 切到像素 2D 和天外实景再回来。菜单样式没有串用，场景切换卡片只标一个当前项。

## 按改动选择已有检查

| 涉及内容 | 对应的 Playwright 脚本 |
| --- | --- |
| 入口、装配与地面 | [campus-entry](../../scripts/campus-entry.playwright.js) · [campus-fittings](../../scripts/campus-fittings.playwright.js) · [campus-ground](../../scripts/campus-ground.playwright.js) |
| 建筑、贴图与接缝 | [binhai-facades](../../scripts/binhai-facades.playwright.js) · [binhai-materials](../../scripts/binhai-materials.playwright.js) |
| 灯具与花木 | [binhai-streetlights](../../scripts/binhai-streetlights.playwright.js) · [binhai-flowers](../../scripts/binhai-flowers.playwright.js) · [binhai-vegetation](../../scripts/binhai-vegetation.playwright.js) |
| 毛发、光照与取样 | [binhai-fur](../../scripts/binhai-fur.playwright.js) · [binhai-fur-light](../../scripts/binhai-fur-light.playwright.js) · [binhai-fur-samples](../../scripts/binhai-fur-samples.playwright.js) |
| 菜单、地图与门厅 | [binhai-menu](../../scripts/binhai-menu.playwright.js) · [binhai-map](../../scripts/binhai-map.playwright.js) · [campus-lobby](../../scripts/campus-lobby.playwright.js) |

在仓库根目录运行 `npm run test:campus` 可检查入口和漫游流程。材质、花木和毛发需要单独选择上表的专项脚本。旧脚本中若仍然要求进入马场道，不能用它判断当前开放的滨海路线。

<details>
<summary>在前端仓库运行装配和菜单检查</summary>

在仓库根目录使用已安装的项目依赖和 Playwright Chromium。首次缺少浏览器时运行 `npx playwright install chromium`。下面的 macOS / Linux 示例启动独立 Vite 服务，结束时关闭。把 `checks` 改成表中需要运行的脚本名即可。

```bash
node --input-type=module <<'NODE'
import { readFile } from 'node:fs/promises'
import { runInThisContext } from 'node:vm'
import { chromium } from 'playwright'
import { createServer } from 'vite'

const checks = ['campus-fittings', 'binhai-menu']
const vite = await createServer({
  server: { host: '127.0.0.1', port: 0, strictPort: false, hmr: false, watch: null },
})
let browser
try {
  await vite.listen()
  browser = await chromium.launch({
    args: process.platform === 'darwin' ? ['--enable-gpu', '--use-angle=metal'] : [],
  })
  for (const name of checks) {
    const file = './scripts/' + name + '.playwright.js'
    const check = runInThisContext(await readFile(file, 'utf8'), { filename: file })
    const page = await browser.newPage({ locale: 'zh-CN', serviceWorkers: 'block' })
    try {
      const url = new URL('/game', vite.resolvedUrls.local[0]).href
      await page.route(url, route => route.fulfill({
        contentType: 'text/html', body: '<!doctype html><title>Campus</title>',
      }), { times: 1 })
      await page.goto(url)
      await check(page)
      console.log('通过', name)
    } finally {
      await page.context().close()
    }
  }
} finally {
  await browser?.close()
  await vite.close()
}
NODE
```

部分脚本会加载游戏源码模块，需要 Vite 开发服务。自制地图需要另行准备对应服务和贴图。

做绿篱的像素级对照时，先用同一背景重复渲染，排除渲染器自身的变化。macOS 的 Metal 在关闭多重采样时，重复帧也可能出现少量像素差。可在受信任的本地测试页把上例的 Chromium 启动参数换成 `args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']`，按原阈值进行软件渲染复测。分别记录结果。性能和实际显示效果仍以目标设备为准。

</details>

<a id="example"></a>
## 填写示例 · 秋谷列车的轮下暗带

本例记录的是静帧对照，便于看到哪些结论可以写进验收单，哪些还要另测。

| 记录项 | 本轮内容 |
| --- | --- |
| 目标和阶段 | 分色与布光。先认出机车，再沿连杆看清三只轮子，最后注意到铜铃 |
| 参照与差异 | S11 的货台较浅，N50 的车体分段清楚。练习保留了较深的桥下水面和支架 |
| 固定条件 | 全景 45 mm，传感器宽 36 mm，1920 × 1200，同机位初版和精修 PNG |
| 先定位问题 | 初版的轮组与桥面挤成一条暗带。对照 A、B、C，先换材质组对减少高饱和区域更有效，见[七组对照](scene.md#test) |
| 回到全景复查 | 烟箱上部 Y′ 中位数 64 → 209，车轮传动 46 → 106。两处中位数差从 18 拉开到 103。轮组仍有深色支撑，浅车身没有吞掉轮廓 |
| 暂时结论 | 全景静帧可读。两个选区含有混合像素，不能倒推车漆反照率。未验收低机位、背面、连杆运动间隙或移动端帧时间 |

<a id="record"></a>
## 可复制的评审记录

[下载纯文本空表](reference/scene/审片记录.txt)。每个机位填一份，保留上一次通过的图。选区坐标以左上为原点，向右、向下为正。移动镜头后重新找同一材质和位置，注明差异。

```text
场景 / 版本 / 日期 / 阶段
玩家动作与视线顺序（先看见、再看见、最后发现）
图号、用途与主动保留的差异
尺度锚点 / 相机位置、方向、视野 / 时段
设备、浏览器、输入、视口、像素比和渲染方式
主体轮廓、功能件、连接件和可删项
最大色块、辅助色、点色及相邻材料的区别
主光方向、环境补光、接触影和后期
这轮只改了什么，什么结果就可以停
同机位原图 A / B 和往返录像

区域      版本    x y 宽 高    Y′ P10  P50  P90    S 中位数    观察
主体      A
          B
背光      A
          B
地面或远景 A
          B

复查路线与自动检查
通过 / 退回到哪一步 / 未覆盖的情况
审核人和日期
```
