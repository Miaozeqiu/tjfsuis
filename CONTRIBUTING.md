# 参与校园漫游开发

[返回首页](README.md) · [本地运行](README.md#本地运行) · [地图开发](docs/map-development.md) · [场景检查](#在浏览器里检查场景) · [提交改动](#提交改动)

## 从哪里开始

- **修正地点或路线**　先[修改阅新广场的说明](docs/map-development.md#用阅新广场试改一次)，再对照像素地图和 3D 场景中的入口、道路与通行范围。
- **调整建筑或画面**　先选一个能看到变化的机位。保存地点链接、浏览器窗口尺寸和修改前的截图，后面用相同条件对照。
- **反馈问题**　[新建 Issue](https://github.com/Miaozeqiu/tjfsuis/issues/new)，附上地点、场景、设备、操作步骤和你看到的结果。图上有误的地方可以直接圈出来。

| 想了解什么 | 阅读入口 |
| --- | --- |
| 《猛兽派对》风格研究与制作 | [场景美术规范](docs/party-animals/scene.md) · [四景互动图册](https://miaozeqiu.github.io/tjfsuis/party-animals/scene.html) · [验收单示例](docs/party-animals/review.md#example) |
| 建筑、道路、树木、光照和毛发 | [滨海校园实作](docs/party-animals/scene-campus.md) · [动漫渲染](src/binhai3d/) · [马场道建筑存档](src/machang3d/) |
| 字体、色板、菜单状态和触屏布局 | [界面与交互](docs/party-animals/ui.md) · [主题样式](src/binhai3d/campusHud.css) |
| 修改地图和本地验证 | [入门示例与文件索引](docs/map-development.md) · [可选联机与地图导出](docs/online.md) |
| 校园数据、像素绘制和步行路线 | [校区地图](src/campus/maps.ts) · [场景绘制](src/campus/render.ts) · [共享模块](shared/) |
| 实景材质、反射和第一人称视角 | [实景渲染](src/real3d/) · [操作和本地模型](docs/first-person.md) |
| 同机位对照与控件误差 | [验收清单](docs/party-animals/review.md) · [两本手册、取样表和三个离线工具](docs/party-animals/reference/README.md) |

## 构建与检查

按[本地运行说明](README.md#本地运行)安装依赖，在仓库根目录运行以下命令。

```bash
npm run build
npx playwright install chromium
npm run test:standalone
npm run test:standalone -- --preview
```

`test:standalone` 会启动临时服务器，逐一打开三个场景，并检查单人模式是否请求了外部服务。加上 `--preview` 时检查已构建的 `dist/`。本机已有 Chromium 时，可用 `CHROMIUM_EXECUTABLE_PATH` 指向浏览器可执行文件。

按改动选择对应的检查，下面的命令各自独立运行。

| 命令 | 检查内容 |
| --- | --- |
| `npm run test:campus` | 像素界面、旧链接、滨海地图、伙伴菜单、模型装配和主楼大厅往返 |
| `npm run test:landscape` | 树木、草地、道路边界、车辆、篮筐与光照 |
| `npm run test:mobile` | 手机横竖屏、延迟加载和中断恢复 |
| `npm run test:water` | 遮挡、倒影、波纹和触控 |
| `npm run test:first-person` | 第一人称移动、装备与输入 |
| `npm run check:cs2` | 运行文件与版本清单，构建后加 `-- --dist` 可核对产物 |

本地预览生产构建时运行 `npm run preview`。部署时把 `dist/` 的内容放在站点根目录，保留 `/assets/` 和 `/game/` 静态文件，其余前端路由回退到 `index.html`，以便直接访问和刷新 `/game/3d`。

## 在浏览器里检查场景

以下链接使用 `npm run dev` 的默认端口 5174。使用其他端口时，请同步修改链接。

### 第一人称与身法练习

打开[本地身法练习](http://127.0.0.1:5174/game/3d?map=binhai&at=阅新广场&scene=real&mode=cs2)，按 **B** 打开武器库，在「投掷物」里装备烟雾弹，按住 **X** 后松开低抛，切回主武器按 **J** 穿烟。详见[人物阴影与互动烟雾](docs/real-match-effects.md)。桌面端可在实景菜单切换画质优先、均衡和帧率优先。

身法练习支持 WASD 移动、反向键急停、按住 Shift 静步、按住 Ctrl 或点按 C 蹲下。数字 1 至 3 选择装备，4 选择投掷物，Q 切回上一件。触屏使用摇杆、装备栏和动作键，音效可在暂停菜单切换。

- 默认上滚或下滚一格跳一次，落地时再滚可接跳。按 H 打开「操作说明」，在「滚轮跳」中选择双向、上滚、下滚或关闭。未绑定跳跃的方向用于切换装备。浏览器会记住选择，并保留之前手动设置过的「滚轮下跳」偏好。
- 空格和触屏「跳跃」键独立生效。关闭「长按连跳」后，需要在触地瞬间重新按键或滚动滚轮。

### 绿地、车辆与球场

`npm run test:landscape` 检查草叶裁剪、树根与道路的边界、树冠和光照、车轮转向与着地、篮圈高度和挂网位置。在开发服务器上可对照[湖畔树林](http://127.0.0.1:5174/game/3d?map=binhai&scene=real&at=映清湖&view=avenue)、[南门草坪](http://127.0.0.1:5174/game/3d?map=binhai&scene=real&at=学府路南门&view=grass)、[停车区](http://127.0.0.1:5174/game/3d?map=binhai&scene=real&at=篮球场&view=car)和[篮筐近景](http://127.0.0.1:5174/game/3d?map=binhai&scene=real&at=篮球场&view=rim)。

### 实景的窗内视差

从一号教学楼的[讲台方向](http://127.0.0.1:5174/game/3d?map=binhai&scene=real&mode=orbit&at=一号教学楼&view=blackboard)切到[后排方向](http://127.0.0.1:5174/game/3d?map=binhai&scene=real&mode=orbit&at=一号教学楼&view=backRow)，可以检查同一扇窗里的课桌、黑板和走廊门。窗外移动时，近处桌椅应比远墙移动得快。建模、重新烘焙和其他预览机位见[滨海窗内场景](scripts/campus-interiors/README.md)。

### 实景的移动端加载

手机横竖屏共用同一套画质设置。低内存设备可以直接打开[轻量实景](http://127.0.0.1:5174/game/3d?map=binhai&scene=real&mode=walk&quality=lite)。运行 `npm run test:mobile` 检查延迟下载、横竖屏切换和加载中断后的恢复，详见[移动端测试说明](docs/real-mobile.md)。

### 滨海实景的水面

在[映清湖石桥](http://127.0.0.1:5174/game/3d?map=binhai&scene=real&mode=orbit&at=映清湖&view=stonearch)看倒影，转到[近岸逆光](http://127.0.0.1:5174/game/3d?map=binhai&scene=real&mode=orbit&at=映清湖&view=spangle)或[博语广场踏石池](http://127.0.0.1:5174/game/3d?map=binhai&scene=real&mode=orbit&at=博语广场&view=basin)点按水面。运行 `npm run test:water` 检查水面合成、遮挡、倒影复用和触控。详见[水体参考依据和实现](docs/real-water.md)。

### 滨海实景的树木和光照

修改道路、建筑轮廓、树位或太阳方向后，按[光照烘焙](scripts/campus-light/README.md)的顺序检查植树位置、天空光和两档树影图集。修改枝叶轮廓或投影材质时也要重验树影。运行 `npm run test:landscape` 可以检查同一地块在近处、远处和转身后的投影，以及建筑细节过渡。[性能对照](docs/real-performance.md)记录了测量方法，也说明如何分别测试树木提交量、内存和整帧耗时。

近看[一食堂的枝叶](http://127.0.0.1:5174/game/3d?map=binhai&scene=real&at=一食堂&view=leaves)，转到[映清湖逆光](http://127.0.0.1:5174/game/3d?map=binhai&scene=real&at=映清湖&view=backlight)检查叶片透光和树下的投影，也可以在[篮网下方](http://127.0.0.1:5174/game/3d?map=binhai&scene=real&at=篮球场&view=net)查看细绳与树冠叠在一起时的边缘。

- 在[一食堂叶脉近景](http://127.0.0.1:5174/game/3d?map=binhai&scene=real&at=一食堂&view=veins)、[映清湖透光树冠](http://127.0.0.1:5174/game/3d?map=binhai&scene=real&at=映清湖&view=sunleaf)和[图书馆复叶](http://127.0.0.1:5174/game/3d?map=binhai&scene=real&at=图书馆&view=fronds)检查正反面的光照。沿[树皮](http://127.0.0.1:5174/game/3d?map=binhai&scene=real&at=映清湖&view=ridges)改变角度，检查裂隙视差和[根部接地](http://127.0.0.1:5174/game/3d?map=binhai&scene=real&at=映清湖&view=foot)。

#### 生成树木数据

- 修改叶形后用 Node.js 24 执行 `npm run build:branchlets`，同时更新三张线性数据贴图。`branchlets-v1.png` 按树种和枝形排列，用 3 × 3 子采样积分法线、色素和覆盖率，RGB 预乘覆盖率。`leaf-frames-v1.png` 保存各片叶子的局部坐标和方向，只读第 0 级。`leaf-veins-v1.png` 保存叶脉切线空间法线的 XY 分量、叶脉密度和粗糙度。折叠单叶、柳叶和落叶也使用这份叶脉数据。修改轮廓时同时检查 `shootOutline` 的边界。
- 更新图书馆树木时，在包含 `jacaranda_tree.gltf`、`.bin` 和 10 张对应的 1K JPEG 贴图的目录上运行 `node scripts/bake-jacaranda.mjs <目录>`。文件名见脚本。主枝按连续表面积筛选，树干抬高和枝叶避让楼体时同步变换法线。运行 `npm run test:landscape` 检查退化三角形、表面朝向和枝杈与墙体的距离。
- 普通树干和树根在 8 米内使用树皮高度、法线和遮蔽数据，远处保留法线和粗糙度。图书馆前四棵树分别使用树干、枝干和复叶对应的材质。校外远景树带使用简化材质。滨海实景各模式共享 `binhai-grove-v1.bin` 的植被间接光，浏览器无法解压或数据损坏时使用原有天空光照。
- 改动太阳方向或建筑遮挡后，按[离线光照说明](scripts/campus-light/README.md)更新对应校区。单独修改叶脉和叶形只需重建枝叶贴图。湖面反射按可见水域裁剪，向下看时也会保留画面外的对岸树木。镜头停止后刷新完整采样。
- [映清湖树冠](http://127.0.0.1:5174/game/3d?map=binhai&scene=real&at=映清湖&view=canopy)可验证环视避让。远距离环视时，紧贴镜头的枝叶向枝柄收拢。步行、驾驶、近距离观察和阴影仍用完整树形。

#### 测量帧率

- 在支持浮点渲染的桌面浏览器上，实景在移动中会重用上一帧的颜色和深度。高像素比屏幕优先减少场景采样，其他大画布根据连续多帧的耗时调整。运动中的枝叶和地砖可能稍柔和。停下或放大瞄准时，场景恢复到画布分辨率。第一人称前景和界面始终保持画布分辨率。详见[帧率与画面对照](docs/real-performance.md)。
- `npm run test:landscape` 还会检查单采样和多重采样下的枝叶轮廓、镜头微动时的叶缘闪烁、树冠密度、倒影偏移、遮挡裁剪以及镜头矩阵恢复。测帧率时应在同一设备和画布尺寸下持续移动镜头，静止时环境动画有单独的更新频率。
- 完成 `npm run build` 后可用 `npm run bench:landscape` 测量高密度屏幕，或用 `npm run bench:landscape -- dist 1` 测量普通屏幕。脚本在本机预览构建，用 1152 × 768 的浏览器窗口测试映清湖和图书馆树下转动镜头，以及三处步行。每次预热后记录 4.3 秒，只统计实际绘制场景的帧，输出画布尺寸、平均帧率、帧间隔中位数、第 95 百分位、最长帧间隔和开始操作后新链接的着色器程序数。比较前后版本时，请保持设备、浏览器、显示缩放和显卡负载一致。

## 提交改动

- 简述改了哪个地点、解决了什么问题，以及实际跑过的检查。
- 画面改动请附同机位、同视口的前后截图。操作改动请说明输入设备和复现步骤。
- 新增素材请[注明来源与使用范围](THIRD_PARTY.md#提交新素材)。请勿提交原始游戏档案、导出中间文件、账号或生产配置。
