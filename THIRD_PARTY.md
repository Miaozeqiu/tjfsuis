# 代码、素材与研究资料

[MIT](LICENSE) 授权适用于本项目的原创程序代码，包括前端、共享渲染模块、脚本、着色器以及网页工具的原创程序部分。目录里同时存在未按 MIT 授权的作品。请按文件来源区分，尤其是 HTML 中内嵌的图像和字体。

| 范围 | 使用说明 |
| --- | --- |
| 依赖库 | 各自的许可证随 npm 包分发。版本见 [package-lock.json](package-lock.json) |
| 校园照片、视频取样、渲染图、封面和音频 | 权利归各自作者或权利人。涉及的实景参考和单独授权见[素材清单](public/game/real/credits.txt) |
| 两本研究原稿、场景练习渲染图、校园对照图、图录与取样资料 | 供查阅研究和复核。公开画面不随代码重新授权。来源、场景编号和取样条件见[资料索引](docs/party-animals/reference/README.md) |
| 第一人称练习 | 示例道具来自[项目生成脚本](scripts/build-samples.mjs)。[CS2 运行素材](docs/cs2-assets.md)含由 Counter-Strike 2 素材转换的模型、动作、贴图、声音及衍生数据。Valve 和相关权利人保留各自权利，MIT 代码许可不覆盖这些内容。原始游戏档案和导出文件不随库提供。自行导入的文件沿用原许可 |
| 名称、校徽与标记 | 名称用于识别地点或说明参考对象。使用本项目代码不附带对相关名称、标记或作品的授权 |

## 字体与几何

- [得意黑](https://github.com/atelier-anchor/smiley-sans) 的界面子集使用 [Campus Display 许可](public/game/fonts/CampusDisplay-OFL.txt)。[方舟像素字体](https://github.com/TakWolf/ark-pixel-font) 的子集使用 [Campus Pixel 许可](public/game/fonts/CampusPixel-OFL.txt)。
- 校园题字和建筑用字使用 [Ma Shan Zheng](public/game/real/mashanzheng-OFL.txt) 与 [Libre Caslon Text](public/game/real/librecaslontext-OFL.txt)。上述字体保留 SIL Open Font License。明信片练习内嵌的字体附有各自的许可。
- 树木几何使用 Daniel Greenheck 的 [EZ-Tree](https://github.com/dgreenheck/ez-tree)，保留 [MIT 声明](public/game/real/ez-tree-license.txt)。天空、草地、树皮和道路等使用 [Poly Haven](https://polyhaven.com/license) 的 CC0 素材。
- 马场道的《[工商学院教学楼2](https://commons.wikimedia.org/wiki/File:工商学院教学楼2.jpg)》由 TJArchi-Studio 拍摄，原图和由此裁切、透视校正的窗户与空调贴图采用 [CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0/)。

## 体积烟雾

[扩散与渲染代码](src/real3d/smoke/README.md)和[扰动场生成脚本](scripts/bake-smoke.mjs)基于 RudAns 的 [GTL-Render-VolumetricSmoke](https://github.com/RudAns/GTL-Render-VolumetricSmoke/tree/4b87fce5b7ad3ec7864260797103623dd4b9c231)，保留 [MIT 许可与署名](src/real3d/smoke/LICENSE.txt)。仓库中的 `worley.bin` 由脚本生成，可用 `node scripts/bake-smoke.mjs --check` 复核。

## 提交新素材

请注明作者、来源页、允许的使用范围以及做过的裁切或改编。无法确认能否公开分发时，请保留在本地并提供独立可用的演示方案。不要提交账号、生产配置或包含他人个人信息的原图。
