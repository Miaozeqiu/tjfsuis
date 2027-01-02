# 在本地改滨海校区

只需克隆 [tjfsuis](https://github.com/Miaozeqiu/tjfsuis)。内置地图由前端代码构建，三个场景都能在本机运行。第一次安装依赖需要访问 npm 或已有的包缓存。

```bash
git clone https://github.com/Miaozeqiu/tjfsuis.git
cd tjfsuis
npm ci
npm run dev
```

使用 Node.js 24 和支持 WebGL 2 的浏览器。端口被占用时执行 `npm run dev -- --port 5190`，同时把下方链接的端口改为 5190。默认无需创建环境文件、启动数据库或登录。

## 用阅新广场试改一次

1. 打开[阅新广场的像素地图](http://127.0.0.1:5174/game?map=binhai&at=阅新广场)。在地点提示出现时按 **E**，查看广场说明。
2. 在 [binhaiLayout.ts](../src/campus/binhaiLayout.ts) 搜索 `南门进校`，修改 `point` 的说明文字，保留地点名和坐标。保存后刷新页面，再按 **E** 核对文字。
3. 打开[动漫场景](http://127.0.0.1:5174/game/3d?map=binhai&mode=walk&at=阅新广场)和[实景场景](http://127.0.0.1:5174/game/3d?map=binhai&scene=real&mode=walk&at=阅新广场)。在 [routes.ts](../src/binhai3d/routes.ts) 找到 `stop('阅新广场', [0, 53], [0, 84], …)`。`at` 是观察目标，`stand` 是步行落点。将第二组坐标小幅平移，刷新后查看人物位置，再按 **M** 核对地图。
4. 用 **WASD** 从广场走到主楼台阶。切换场景，检查能否到达同一个地点。修改地形后还要检查摄像机、台阶高度和墙边通行。

## 按改动找文件

| 目标 | 从哪里开始 | 一起检查 |
| --- | --- | --- |
| 地点、说明、出入口 | [像素布局](../src/campus/binhaiLayout.ts) 的 `point`、`door`、`prop` | [3D 机位](../src/binhai3d/routes.ts)与[名称、别名和跳转](../src/campus/views.ts) |
| 道路、路口、湖岸 | [校区平面](../src/campus/binhaiPlan.ts) 的 `lanes`、`lake`、`island` | [路面与高度](../src/binhai3d/roads.ts)、[像素投影](../src/campus/binhaiLayout.ts)、[湖面反射](real-water.md) |
| 3D 建筑和入口 | 从 [buildings](../src/binhai3d/campus.ts) 找到对应楼宇函数 | [Model.footprint](../src/binhai3d/model.ts) 登记的障碍体、[轮廓判断](../src/binhai3d/footprint.ts)和[伙伴碰撞](../src/binhai3d/wallContact.ts) |
| 像素画面和操作 | [地图构建](../src/campus/maps.ts)、[绘制](../src/campus/render.ts)、[页面](../src/pages/PixelWalkPage.vue) | [仓库内的像素渲染模块](../shared/)和小地图 |
| 树木、外墙和日照 | [植被](../src/binhai3d/campusVegetation.ts)、[实景树木](../src/real3d/trees.ts)、[外墙材质](../src/real3d/facadeMaterials.ts) | 改动遮挡物或日照方向后，按[光照说明](../scripts/campus-light/README.md)检查烘焙数据 |
| 界面与场景切换 | [漫游页](../src/pages/Binhai3D.vue)、[菜单](../src/binhai3d/TourMenu.vue)、[切换器](../src/campus/SceneSwitch.vue) | [界面规范](party-animals/ui.md)、移动端和键盘操作 |

3D 平面使用 `[x, z]`，像素地图使用 `[x, y]` 格子。`project` 会分段压缩纵向距离，新增标记时先用它换算，再根据门口与通道微调。建筑的可见几何与碰撞范围分别定义，新增墙体时要给入口留出通道。

## 提交前检查

```bash
npm run build
npx playwright install chromium
npm run test:standalone
npm run test:standalone -- --preview
npm run test:campus
```

`test:standalone` 检查三个场景、带房间码的旧链接、菜单、快捷键和网络请求，也会验证 CS2 第一人称模型按需加载。`--preview` 检查已有的 `dist/`，先用默认配置重新构建。`test:campus` 覆盖场景切换、地图导航、大厅和水面。已安装 Chromium 时可通过 `CHROMIUM_EXECUTABLE_PATH` 指定可执行文件。

多人房间使用独立的碰撞数据。前端开发和上述检查都不需要房间服务。需要联调或导出碰撞时，见[可选服务说明](online.md)。
