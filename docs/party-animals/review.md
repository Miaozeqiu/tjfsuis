# 动漫 3D 验收清单

[设计规范](README.md) / 验收 · [场景美术](scene.md) · [界面与交互](ui.md) · [离线工具](reference/README.md)

## 固定起点

从前端 [README](../../README.md) 启动本地开发服务，在实际服务地址后拼接下列路径。所有机位使用默认日景。需要检查秋景时，在同一路径末尾补 `&scene=autumn`。

| 路径 | 同一地点看两遍 |
| --- | --- |
| `/game/3d?map=binhai&at=学府路南门&mode=walk` | [看门岗与路面](images/avenue.jpg)，再往前走，看路缘、灯具和地面接缝 |
| `/game/3d?map=binhai&at=主楼&mode=walk` | [看白毛、喷泉和接地阴影](images/gate.jpg)，再按 Esc 看伙伴菜单 |
| `/game/3d?map=binhai&at=三号教学楼&mode=walk` | [看花箱、拱门与内院](images/court.jpg)，再从侧面看路牌和支撑 |
| `/game/3d?map=binhai&at=映清湖&mode=walk` | [看树梢和水面](images/lake.jpg)，再平移、拉远和返回，看反射是否跳变 |
| `/game/3d?map=binhai&at=校车站&mode=walk` | [看校车踏板与轮拱](images/bus.jpg)，再查乘车提示与小地图是否互挡 |
| `/game/3d?map=machangdao&at=钟楼&mode=walk` | [看柱廊、挑台和投影](images/tower.jpg)，再检查步行、驾驶、俯瞰与全景入口 |
| `/game/3d?map=machangdao&at=第6学生公寓&mode=walk` | 查入口立柱是否落在台阶或基座上，再从街角靠近看辨识度 |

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
- [ ] 开始带路，暂停并切换伙伴，前后路线进度保持。马场道检查漫游模式和地图，两个校区的菜单内容分别对应当前能力。
- [ ] 导航、数值、状态、空结果和设置项均检查过。图标含义明确，纯图形按钮有名称，未给通用描边图标添加浅色底板。
- [ ] 键盘能看见焦点，触屏没有无用键帽。选中、按下、禁用和错误状态能分辨。系统开启减少动态效果后，仍能识别反馈。
- [ ] 复查 1280 × 800 键鼠、390 × 844 触屏、320 × 568 小屏和 844 × 390 横屏。检查长地名、空搜索、带路附加行、地图标签与多点触控。
- [ ] 切到像素 2D 和天外实景再回来。菜单样式没有串用，场景切换卡片只标一个当前项。

## 按改动选择已有检查

| 涉及内容 | 对应的 Playwright 脚本 |
| --- | --- |
| 两校区场景、装配与地面 | [campus-art](../../scripts/campus-art.playwright.js) · [campus-fittings](../../scripts/campus-fittings.playwright.js) · [campus-ground](../../scripts/campus-ground.playwright.js) |
| 清晰度、灯具与花木 | [binhai-clarity](../../scripts/binhai-clarity.playwright.js) · [binhai-streetlights](../../scripts/binhai-streetlights.playwright.js) · [binhai-flowers](../../scripts/binhai-flowers.playwright.js) · [binhai-vegetation](../../scripts/binhai-vegetation.playwright.js) · [wind-study](../../scripts/wind-study.playwright.js) |
| 毛发、光照与取样 | [binhai-fur](../../scripts/binhai-fur.playwright.js) · [binhai-fur-light](../../scripts/binhai-fur-light.playwright.js) · [binhai-fur-samples](../../scripts/binhai-fur-samples.playwright.js) |
| 菜单、触屏与文字 | [binhai-menu](../../scripts/binhai-menu.playwright.js) · [binhai-hud](../../scripts/binhai-hud.playwright.js) · [campus-lettering](../../scripts/campus-lettering.playwright.js) |
| 地图与门厅往返 | [binhai-map](../../scripts/binhai-map.playwright.js) · [machang-map](../../scripts/machang-map.playwright.js) · [campus-lobby](../../scripts/campus-lobby.playwright.js) |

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

部分脚本会加载游戏源码模块，需要 Vite 开发服务。公开版默认使用两张内置校园地图，自制地图列表另需相应服务和贴图包。

</details>

## 可复制的评审记录

```text
版本与日期
校区、地点、视角与输入方式
设备、浏览器、视口与设备像素比
原本要看见什么，实际看见什么
本次改动的单个因素
同机位前后图或录像
取样区域与变化（如适用）
手动路径和自动检查结果
保留意见、未覆盖情况与结论
```
