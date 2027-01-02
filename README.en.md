<p align="center">
  <a href="https://tjfsu.is/game/3d?map=binhai&amp;mode=walk"><img src="docs/preview/readme/binhai.svg" width="100%" alt="TJFSU.IS · Binhai Campus"></a>
</p>

<h1 align="center">TJFSU Campus Tour</h1>

<p align="center">Tour the Binhai campus of Tianjin Foreign Studies University in your browser. Collect stamps, meet companions by the lake, or drive around campus.</p>

<p align="center">
  <a href="package.json"><img src="docs/preview/readme/stack.svg" width="306" alt="Vue 3 · TypeScript · Three.js · WebGL 2"></a>
</p>

<p align="center">
  <strong><a href="https://tjfsu.is/game/3d?map=binhai&amp;mode=walk">Live demo</a></strong> ·
  <a href="#quick-start">Quick start</a> ·
  <a href="https://miaozeqiu.github.io/tjfsuis/">Gallery</a> ·
  <a href="README.md" lang="zh-CN">中文</a>
</p>

## Explore the campus

<table>
  <tr>
    <td align="center" width="33%">
      <a href="https://tjfsu.is/game?map=binhai&amp;at=映清湖">
        <img src="docs/preview/readme/pixel.jpg" width="100%" alt="Pixel map of the lake and main hall"><br>
        <strong>Pixel 2D</strong>
      </a><br>Lake
    </td>
    <td align="center" width="33%">
      <a href="https://tjfsu.is/game/3d?map=binhai&amp;mode=walk&amp;at=湖心亭">
        <img src="docs/preview/readme/cartoon.jpg" width="100%" alt="A corgi and a capybara by the lake"><br>
        <strong>Toon 3D</strong>
      </a><br>Pavilion
    </td>
    <td align="center" width="33%">
      <a href="https://tjfsu.is/game/3d?map=binhai&amp;at=阅新广场&amp;mode=walk&amp;scene=real">
        <img src="docs/preview/readme/real.jpg" width="100%" alt="The main building from the square"><br>
        <strong>Realistic</strong>
      </a><br>Square
    </td>
  </tr>
</table>

Move with <kbd>WASD</kbd>, open the map with <kbd>M</kbd> and use <kbd>Esc</kbd> for the menu. In 2D, press <kbd>E</kbd> to read about a landmark or collect a stamp. In the cartoon scene, press <kbd>B</kbd> to switch companions. Touch controls are available on mobile. The tour and detailed guides are in Chinese.

## Quick start

We recommend Node.js 24 and a browser with WebGL 2 support for the 3D scenes. You can edit the map and explore solo without an account or a backend.

```bash
git clone --depth 1 https://github.com/Miaozeqiu/tjfsuis.git
cd tjfsuis
npm ci
npm run dev
```

Open the local [pixel map](http://127.0.0.1:5174/game) or [3D campus](http://127.0.0.1:5174/game/3d?map=binhai&mode=walk). If port 5174 is busy, run `npm run dev -- --port 5190` and change the port in the links to 5190.

For a first edit, search for `南门进校` in [binhaiLayout.ts](src/campus/binhaiLayout.ts). Change the description of `阅新广场`, reload [the square](http://127.0.0.1:5174/game?map=binhai&at=阅新广场) and press <kbd>E</kbd>.

## Project guide

- **Map** &nbsp; [Editing guide](docs/map-development.md) · [Pixel renderer](src/campus/render.ts) · [3D buildings](src/binhai3d/campus.ts)
- **Art** &nbsp; [Interactive comparisons](https://miaozeqiu.github.io/tjfsuis/party-animals/scene.html) · [Art and UI guides](docs/party-animals/README.md) · [Campus examples](docs/party-animals/scene-campus.md)
- **Rendering** &nbsp; [Water](docs/real-water.md) · [Window interiors](scripts/campus-interiors/README.md) · [Mobile](docs/real-mobile.md) · [Performance](docs/real-performance.md)
- **First person** &nbsp; [Movement practice](https://tjfsu.is/game/3d?map=binhai&at=阅新广场&scene=real&mode=cs2) · [Controls and model import](docs/first-person.md) · [Smoke](docs/real-match-effects.md)
- **Multiplayer** &nbsp; [Room client](src/online/) · [Optional service setup and map export](docs/online.md)

The [converted CS2 runtime assets](assets/cs2/) ship with this repository. There’s no need to install the game or convert any files. See [asset sources and verification](docs/cs2-assets.md).

## Contributing

[Report a map issue](https://github.com/Miaozeqiu/tjfsuis/issues/new) with the location and a screenshot. For visual changes, include before and after shots from the same camera position.

[Contributing guide](CONTRIBUTING.md) · [Build and test](CONTRIBUTING.md#构建与检查) · [Camera positions](CONTRIBUTING.md#在浏览器里检查场景)

## License

Original code is available under the [MIT License](LICENSE). Images, models, fonts, audio and research materials have separate terms. See [third-party credits and permissions](THIRD_PARTY.md).
