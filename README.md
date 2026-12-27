# 天津外国语大学校园漫游

**[进入校园](https://tjfsu.is/game/3d?map=binhai&mode=walk)**　·　[场景预览与在线工具](https://miaozeqiu.github.io/tjfsuis/)　·　[设计规范](docs/party-animals/README.md)　·　[本地运行](#本地运行)　·　[素材与授权](THIRD_PARTY.md)

从滨海主楼前的喷泉出发，沿映清湖走到教学楼，或去马场道钟楼下看看。两个校区都能在像素地图、动漫 3D 和实景 3D 之间切换。

[![滨海主楼前的校园伙伴，点击进入动漫 3D](docs/preview/binhai.jpg)](https://tjfsu.is/game/3d?map=binhai&mode=walk)

## 在线预览

| 校区 | 像素 2D | 动漫 3D | 实景 3D |
| --- | --- | --- | --- |
| 滨海 | [主楼与映清湖](https://tjfsu.is/game?map=binhai&at=主楼) | [主楼前的校园伙伴](https://tjfsu.is/game/3d?map=binhai&mode=walk) | [阅新广场](https://tjfsu.is/game/3d?map=binhai&at=阅新广场&mode=walk&scene=real) |
| 马场道 | [钟楼周边](https://tjfsu.is/game?map=machangdao&at=钟楼) | [钟楼前的步道](https://tjfsu.is/game/3d?map=machangdao&at=钟楼&mode=walk) | [钟楼立面](https://tjfsu.is/game/3d?map=machangdao&at=钟楼&mode=walk&scene=real) |

用 **WASD** 移动，**M** 看地图，**Esc** 打开菜单。在滨海动漫场景按 **B** 切换伙伴，在像素地图按 **E** 查看地点或打卡。触屏设备可使用画面里的操作按钮。

## 本地运行

推荐 Node.js 24 和支持 WebGL 2 的浏览器。共享渲染模块已经在仓库中，两校区的内置地图不依赖后端、账号或外部素材服务。

```bash
git clone https://github.com/Miaozeqiu/tjfsuis.git
cd tjfsuis
npm ci
npm run dev
```

打开 [本地像素地图](http://127.0.0.1:5174/game) 或 [滨海动漫 3D](http://127.0.0.1:5174/game/3d?map=binhai&mode=walk)。端口占用时可运行 `npm run dev -- --port 5190`。

公开版自带绘制的像素人物、植被、街景印刷品和简化道具。在线站点另配部分贴图、人物与文件动作。公开源码保留了[第一人称交互和本地模型导入](docs/first-person.md)，未附带第三方游戏原始素材包。

### 构建与检查

```bash
npm run build
npm run preview
```

生产文件在 `dist/`。部署到站点根目录，保留 `/assets/` 和 `/game/` 静态文件，将其余前端路由回退到 `index.html`，以便直接访问和刷新 `/game/3d`。开发入口与生产预览的端口以终端输出为准。

```bash
npx playwright install chromium
npm run test:campus
npm run test:first-person
```

校园检查覆盖像素界面、两校区地图、伙伴菜单、模型装配、门厅往返和水面反射。可通过 `CHROMIUM_EXECUTABLE_PATH` 指向已安装的 Chromium。第一人称检查会标出依赖可选素材包的项目。

## 设计与代码

| 想了解什么 | 阅读入口 |
| --- | --- |
| 建筑、道路、树木、光照和毛发 | [场景美术规范](docs/party-animals/scene.md) · [动漫渲染](src/binhai3d/) · [马场道建筑](src/machang3d/) |
| 字体、色板、菜单状态和触屏布局 | [界面与交互](docs/party-animals/ui.md) · [主题样式](src/binhai3d/campusHud.css) |
| 校园数据、像素绘制和步行路线 | [校区地图](src/campus/maps.ts) · [场景绘制](src/campus/render.ts) · [共享模块](shared/) |
| 实景材质、反射和第一人称视角 | [实景渲染](src/real3d/) · [操作和本地模型](docs/first-person.md) |
| 同机位对照与控件误差 | [验收清单](docs/party-animals/review.md) · [两本手册、取样表和三个离线工具](docs/party-animals/reference/README.md) |

欢迎提交改进。涉及视觉变化时，请附上校区、地点、视口尺寸和同一视角下的前后截图。涉及交互时，请注明输入设备和复现步骤。

## 许可

原创程序代码采用 [MIT](LICENSE)。图片、模型、字体、音频、研究原稿及第三方内容保留各自的权利与许可，详见[素材与授权](THIRD_PARTY.md)。
