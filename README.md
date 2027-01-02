<p align="center">
  <a href="https://tjfsu.is/game/3d?map=binhai&amp;mode=walk"><img src="docs/preview/readme/binhai.svg" width="100%" alt="TJFSU.IS · 天津外国语大学校园漫游"></a>
</p>

<h1 align="center">天外漫游</h1>

<p align="center">天津外国语大学滨海校区的开源互动地图。沿湖集章、带伙伴散步，或开车逛校园。</p>

<p align="center">
  <a href="package.json"><img src="docs/preview/readme/stack.svg" width="306" alt="Vue 3 · TypeScript · Three.js · WebGL 2"></a>
</p>

<p align="center">
  <strong><a href="https://tjfsu.is/game/3d?map=binhai&amp;mode=walk">在线漫游</a></strong> ·
  <a href="#本地运行">本地运行</a> ·
  <a href="https://miaozeqiu.github.io/tjfsuis/">设计图册</a> ·
  <a href="README.en.md" lang="en">English</a>
</p>

## 在线预览

<table>
  <tr>
    <td align="center" width="33%">
      <a href="https://tjfsu.is/game?map=binhai&amp;at=映清湖">
        <img src="docs/preview/readme/pixel.jpg" width="100%" alt="映清湖与主楼的像素地图"><br>
        <strong>像素 2D</strong>
      </a><br>映清湖
    </td>
    <td align="center" width="33%">
      <a href="https://tjfsu.is/game/3d?map=binhai&amp;mode=walk&amp;at=湖心亭">
        <img src="docs/preview/readme/cartoon.jpg" width="100%" alt="柯基和水豚在湖心亭前"><br>
        <strong>动漫 3D</strong>
      </a><br>湖心亭
    </td>
    <td align="center" width="33%">
      <a href="https://tjfsu.is/game/3d?map=binhai&amp;at=阅新广场&amp;mode=walk&amp;scene=real">
        <img src="docs/preview/readme/real.jpg" width="100%" alt="从阅新广场望向主楼"><br>
        <strong>实景 3D</strong>
      </a><br>阅新广场
    </td>
  </tr>
</table>

<kbd>WASD</kbd> 移动，<kbd>M</kbd> 地图，<kbd>Esc</kbd> 菜单。像素地图按 <kbd>E</kbd> 互动，动漫场景按 <kbd>B</kbd> 换伙伴。支持触屏。

## 本地运行

推荐 Node.js 24 和支持 WebGL 2 的浏览器。地图开发和单人漫游无需登录或启动后端。

```bash
git clone --depth 1 https://github.com/Miaozeqiu/tjfsuis.git
cd tjfsuis
npm ci
npm run dev
```

打开 [本地像素地图](http://127.0.0.1:5174/game) 或 [滨海 3D](http://127.0.0.1:5174/game/3d?map=binhai&mode=walk)。若 5174 已占用，运行 `npm run dev -- --port 5190`，并把链接端口改为 5190。

第一次改地图，可以[给阅新广场换一句介绍](docs/map-development.md#用阅新广场试改一次)。保存后刷新[广场页面](http://127.0.0.1:5174/game?map=binhai&at=阅新广场)，按 <kbd>E</kbd> 查看。

## 设计与代码

- **校园地图**　[地图开发指南](docs/map-development.md) · [像素绘制](src/campus/render.ts) · [3D 建筑](src/binhai3d/campus.ts)
- **美术设计**　[四景互动对照](https://miaozeqiu.github.io/tjfsuis/party-animals/scene.html) · [《猛兽派对》风格手册](docs/party-animals/README.md) · [滨海实作](docs/party-animals/scene-campus.md)
- **实景渲染**　[湖面反射](docs/real-water.md) · [窗内视差](scripts/campus-interiors/README.md) · [移动端加载](docs/real-mobile.md) · [帧率对照](docs/real-performance.md)
- **第一人称**　[身法练习](https://tjfsu.is/game/3d?map=binhai&at=阅新广场&scene=real&mode=cs2) · [操作与模型导入](docs/first-person.md) · [互动烟雾](docs/real-match-effects.md)
- **多人联机**　[联机客户端](src/online/) · [服务配置与地图导出](docs/online.md)

[CS2 运行素材](assets/cs2/)已随仓库提供，无需安装游戏或自行转换。详见[原始素材获取与版本校验](docs/cs2-assets.md)。

## 参与贡献

地图上有不对的地方？欢迎[提交问题](https://github.com/Miaozeqiu/tjfsuis/issues/new)，附上地点和截图。提交画面改动时，请提供同一机位的前后对照。

[贡献指南](CONTRIBUTING.md) · [构建与测试](CONTRIBUTING.md#构建与检查) · [实景检查机位](CONTRIBUTING.md#在浏览器里检查场景)

## 许可

原创代码采用 [MIT](LICENSE) 许可。图片、模型、字体、音频和研究资料保留各自的权利与许可，详见[素材与授权](THIRD_PARTY.md)。
