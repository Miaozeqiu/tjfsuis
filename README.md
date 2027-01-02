# 天津外国语大学校园漫游

**[进入校园](https://tjfsu.is/game/3d?map=binhai&mode=walk)**　·　[场景预览与在线工具](https://miaozeqiu.github.io/tjfsuis/)　·　[《猛兽派对》风格设计规范](docs/party-animals/README.md)　·　[本地运行](#本地运行)　·　[地图开发](docs/map-development.md)　·　[素材与授权](THIRD_PARTY.md)

从滨海主楼前的喷泉出发，沿映清湖走到教学楼。在线漫游目前开放滨海校区，可随时切换像素、动漫和实景三种场景。

[![滨海主楼前的校园伙伴，点击进入动漫 3D](docs/preview/binhai.jpg)](https://tjfsu.is/game/3d?map=binhai&mode=walk)

## 在线预览

| 校区 | 像素 2D | 动漫 3D | 实景 3D |
| --- | --- | --- | --- |
| 滨海 | [主楼与映清湖](https://tjfsu.is/game?map=binhai&at=主楼) | [主楼前的校园伙伴](https://tjfsu.is/game/3d?map=binhai&mode=walk) | [阅新广场](https://tjfsu.is/game/3d?map=binhai&at=阅新广场&mode=walk&scene=real) |

用 **WASD** 移动，**M** 看地图，**Esc** 打开菜单。在滨海动漫场景按 **B** 切换伙伴，在像素地图按 **E** 查看地点或打卡。触屏设备可使用画面里的操作按钮。

## 本地运行

推荐 Node.js 24 和支持 WebGL 2 的浏览器。共享渲染模块已经在仓库中，滨海校区内置地图不依赖后端、账号或外部素材服务。

```bash
git clone https://github.com/Miaozeqiu/tjfsuis.git
cd tjfsuis
npm ci
npm run dev
```

打开 [本地像素地图](http://127.0.0.1:5174/game) 或 [滨海动漫 3D](http://127.0.0.1:5174/game/3d?map=binhai&mode=walk)。端口占用时可运行 `npm run dev -- --port 5190`。

默认进入单人模式，可以直接[试改阅新广场](docs/map-development.md)。源码包含[联机客户端](src/online/)，配置[可选服务](docs/online.md)后可在 3D 场景加入房间。

仓库自带像素人物、植被、街景印刷品、简化道具和[转换好的 CS2 运行素材](assets/cs2/)。克隆后即可使用同一套模型、动作和音效，无需单独下载或转换。游戏原始文件留在本机。参见[运行包校验与 CS2 原始文件获取方法](docs/cs2-assets.md)和[第一人称操作与模型导入](docs/first-person.md)。

打开[本地身法练习](http://127.0.0.1:5174/game/3d?map=binhai&at=阅新广场&scene=real&mode=cs2)，按 **B** 打开武器库，在「投掷物」里装备烟雾弹，按住 **X** 后松开低抛，切回主武器按 **J** 穿烟。详见[人物阴影与互动烟雾](docs/real-match-effects.md)。桌面端可在实景菜单切换画质优先、均衡和帧率优先。

### 构建与检查

```bash
npm run build
npm run preview
```

生产文件在 `dist/`。部署到站点根目录，保留 `/assets/` 和 `/game/` 静态文件，将其余前端路由回退到 `index.html`，以便直接访问和刷新 `/game/3d`。开发入口与生产预览的端口以终端输出为准。

```bash
npx playwright install chromium
npm run test:standalone
npm run test:campus
npm run test:landscape
npm run test:mobile
npm run test:water
npm run test:first-person
```

校园检查覆盖像素界面、旧链接跳转、滨海地图、伙伴菜单、模型装配、门厅往返和水面反射。可通过 `CHROMIUM_EXECUTABLE_PATH` 指向已安装的 Chromium。`npm run check:cs2` 校验运行素材，构建后可用 `npm run check:cs2 -- --dist` 检查产物。

`npm run test:landscape` 检查草叶裁剪、树根与道路的边界、树冠和光照、车轮转向与着地、篮圈高度和挂网位置。在开发服务器上可对照[湖畔树林](http://127.0.0.1:5174/game/3d?map=binhai&scene=real&at=映清湖&view=avenue)、[南门草坪](http://127.0.0.1:5174/game/3d?map=binhai&scene=real&at=学府路南门&view=grass)、[停车区](http://127.0.0.1:5174/game/3d?map=binhai&scene=real&at=篮球场&view=car)和[篮筐近景](http://127.0.0.1:5174/game/3d?map=binhai&scene=real&at=篮球场&view=rim)。

### 实景的窗内视差

从一号教学楼的[讲台方向](http://127.0.0.1:5174/game/3d?map=binhai&scene=real&mode=orbit&at=一号教学楼&view=blackboard)切到[后排方向](http://127.0.0.1:5174/game/3d?map=binhai&scene=real&mode=orbit&at=一号教学楼&view=backRow)，可以检查同一扇窗里的课桌、黑板和走廊门。窗外移动时，近处桌椅应比远墙移动得快。建模、重新烘焙和其他预览机位见[滨海窗内场景](scripts/campus-interiors/README.md)。

### 实景的移动端加载

手机横竖屏共用同一套画质设置。低内存设备可以直接打开[轻量实景](http://127.0.0.1:5174/game/3d?map=binhai&scene=real&mode=walk&quality=lite)。运行 `npm run test:mobile` 检查延迟下载、横竖屏切换和加载中断后的恢复，详见[移动端测试说明](docs/real-mobile.md)。

### 滨海实景的水面

在[映清湖石桥](http://127.0.0.1:5174/game/3d?map=binhai&scene=real&mode=orbit&at=映清湖&view=stonearch)看倒影，转到[近岸逆光](http://127.0.0.1:5174/game/3d?map=binhai&scene=real&mode=orbit&at=映清湖&view=spangle)或[博语广场踏石池](http://127.0.0.1:5174/game/3d?map=binhai&scene=real&mode=orbit&at=博语广场&view=basin)点按水面。运行 `npm run test:water` 检查水面合成、遮挡、倒影复用和触控。详见[水体参考依据和实现](docs/real-water.md)。

### 滨海实景的树木和光照

近看[一食堂的枝叶](http://127.0.0.1:5174/game/3d?map=binhai&scene=real&at=一食堂&view=leaves)，转到[映清湖逆光](http://127.0.0.1:5174/game/3d?map=binhai&scene=real&at=映清湖&view=backlight)检查叶片透光和树下的投影，也可以在[篮网下方](http://127.0.0.1:5174/game/3d?map=binhai&scene=real&at=篮球场&view=net)查看细绳与树冠叠在一起时的边缘。示例使用 5174 端口，本地运行时以 Vite 的输出为准。

- 在[一食堂叶脉近景](http://127.0.0.1:5174/game/3d?map=binhai&scene=real&at=一食堂&view=veins)、[映清湖透光树冠](http://127.0.0.1:5174/game/3d?map=binhai&scene=real&at=映清湖&view=sunleaf)和[图书馆复叶](http://127.0.0.1:5174/game/3d?map=binhai&scene=real&at=图书馆&view=fronds)检查正反面的光照。沿[树皮](http://127.0.0.1:5174/game/3d?map=binhai&scene=real&at=映清湖&view=ridges)改变角度，检查裂隙视差和[根部接地](http://127.0.0.1:5174/game/3d?map=binhai&scene=real&at=映清湖&view=foot)。
- 修改叶形后用 Node.js 24 执行 `npm run build:branchlets`，同时更新三张线性数据贴图。`branchlets-v1.png` 按树种和枝形排列，用 3 × 3 子采样积分法线、色素和覆盖率，RGB 预乘覆盖率。`leaf-frames-v1.png` 保存各片叶子的局部坐标和方向，只读第 0 级。`leaf-veins-v1.png` 保存叶脉切线空间法线的 XY 分量、叶脉密度和粗糙度。折叠单叶、柳叶和落叶也使用这份叶脉数据。修改轮廓时同时检查 `shootOutline` 的边界。
- 更新图书馆树木时，在包含 `jacaranda_tree.gltf`、`.bin` 和 10 张对应的 1K JPEG 贴图的目录上运行 `node scripts/bake-jacaranda.mjs <目录>`。文件名见脚本。主枝按连续表面积筛选，树干抬高和枝叶避让楼体时同步变换法线。运行 `npm run test:landscape` 检查退化三角形、表面朝向和枝杈与墙体的距离。
- 普通树干和树根在 8 米内使用树皮高度、法线和遮蔽数据，远处保留法线和粗糙度。图书馆前四棵树分别使用树干、枝干和复叶对应的材质。校外远景树带使用简化材质。滨海实景各模式共享 `binhai-grove-v1.bin` 的植被间接光，浏览器无法解压或数据损坏时使用原有天空光照。
- 改动太阳方向或建筑遮挡后，按[离线光照说明](scripts/campus-light/README.md)更新对应校区。单独修改叶脉和叶形只需重建枝叶贴图。湖面反射按可见水域裁剪，向下看时也会保留画面外的对岸树木。镜头停止后刷新完整采样。
- [映清湖树冠](http://127.0.0.1:5174/game/3d?map=binhai&scene=real&at=映清湖&view=canopy)可验证环视避让。远距离环视时，紧贴镜头的枝叶向枝柄收拢。步行、驾驶、近距离观察和阴影仍用完整树形。
- 在支持浮点渲染的桌面浏览器上，实景在移动中会重用上一帧的颜色和深度。高像素比屏幕优先减少场景采样，其他大画布根据连续多帧的耗时调整。运动中的枝叶和地砖可能稍柔和。停下或放大瞄准时，场景恢复到画布分辨率。第一人称前景和界面始终保持画布分辨率。详见[帧率与画面对照](docs/real-performance.md)。
- `npm run test:landscape` 还会检查单采样和多重采样下的枝叶轮廓、镜头微动时的叶缘闪烁、树冠密度、倒影偏移、遮挡裁剪以及镜头矩阵恢复。测帧率时应在同一设备和画布尺寸下持续移动镜头，静止时环境动画有单独的更新频率。
- 完成 `npm run build` 后可用 `npm run bench:landscape` 测量高密度屏幕，或用 `npm run bench:landscape -- dist 1` 测量普通屏幕。脚本在本机预览构建，用 1152 × 768 的浏览器窗口测试映清湖和图书馆树下转动镜头，以及三处步行。每次预热后记录 4.3 秒，只统计实际绘制场景的帧，输出画布尺寸、平均帧率、帧间隔中位数、第 95 百分位、最长帧间隔和开始操作后新链接的着色器程序数。比较前后版本时，请保持设备、浏览器、显示缩放和显卡负载一致。

## 设计与代码

| 想了解什么 | 阅读入口 |
| --- | --- |
| 《猛兽派对》风格研究与制作 | [场景美术规范](docs/party-animals/scene.md) · [四景互动图册](https://miaozeqiu.github.io/tjfsuis/party-animals/scene.html) · [验收单示例](docs/party-animals/review.md#example) |
| 建筑、道路、树木、光照和毛发 | [滨海校园实作](docs/party-animals/scene-campus.md) · [动漫渲染](src/binhai3d/) · [马场道建筑存档](src/machang3d/) |
| 字体、色板、菜单状态和触屏布局 | [界面与交互](docs/party-animals/ui.md) · [主题样式](src/binhai3d/campusHud.css) |
| 修改地图和本地验证 | [入门示例与文件索引](docs/map-development.md) · [可选联机与地图导出](docs/online.md) |
| 校园数据、像素绘制和步行路线 | [校区地图](src/campus/maps.ts) · [场景绘制](src/campus/render.ts) · [共享模块](shared/) |
| 实景材质、反射和第一人称视角 | [实景渲染](src/real3d/) · [操作和本地模型](docs/first-person.md) |
| 同机位对照与控件误差 | [验收清单](docs/party-animals/review.md) · [两本手册、取样表和三个离线工具](docs/party-animals/reference/README.md) |

欢迎提交改进。涉及视觉变化时，请附上校区、地点、视口尺寸和同一视角下的前后截图。涉及交互时，请注明输入设备和复现步骤。

## 许可

原创程序代码采用 [MIT](LICENSE)。图片、模型、字体、音频、研究原稿及第三方内容保留各自的权利与许可，详见[素材与授权](THIRD_PARTY.md)。
