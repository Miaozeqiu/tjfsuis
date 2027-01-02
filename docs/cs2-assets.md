# CS2 素材与原始文件获取

[返回项目](../README.md) · [第一人称操作](first-person.md) · [素材与授权](../THIRD_PARTY.md)

## 直接运行项目

克隆玩家端后运行 `npm ci` 和 `npm run dev`，打开[滨海校区身法练习](http://127.0.0.1:5174/game/3d?map=binhai&scene=real&mode=cs2&at=阅新广场)。开发地图、界面、动画播放或单人玩法时无需安装 CS2、启动后端或自行转换文件。

[assets/cs2/](../assets/cs2/) 随代码一起提交，使用普通 Git 文件。项目按需加载这套运行包。进入像素地图、动漫场景或普通实景步行时，不会提前下载第一人称模型包和声音包。

| 位置 | 内容 |
| --- | --- |
| `viewmodels.glb`、`kit-sounds.bin`、`muzzle.webp` | 三个基础装备位共用的手臂、模型、动作、音效和特效图集 |
| `Actors/`、`Finishes/`、`Surfaces/`、`Cards/` | 四套人物、外观、材质贴图和选择页缩略图 |
| `Arsenal/` | 63 个装备条目的预览，其他装备的模型和音效，以及第三人称动作、投掷物、碰撞与倒地数据 |

## 校验版本与离线打包

同一提交以 [assets/cs2.sha256](../assets/cs2.sha256) 中每个文件的 SHA-256 为准。当前共 239 个文件，约 233.4 MiB。以下命令在玩家端仓库根目录执行。

```bash
npm run check:cs2
npm run build
npm run check:cs2 -- --dist
```

第一条检查路径、文件内容和[装备表](../src/real3d/arsenal.json)的对应关系。`npm run build` 会先执行同样的检查。最后一条按内容核对 `dist/assets/` 中的构建产物，允许 Vite 重命名文件。

如需通过离线介质在有权使用这些素材的设备之间传递，运行 `npm run pack:cs2`。生成的 `cs2-runtime-<版本>.zip` 只含 `assets/cs2/` 与校验表。版本号取校验表 SHA-256 的前 16 位。ZIP 不需要提交，日常开发直接拉取项目即可。

若检查失败，先备份自己的修改，再从同一 Git 提交恢复报错的文件与校验表。不要混用不同提交的文件。若校验通过但画面仍与其他人不同，检查本地是否设置了 `CAMPUS_PROJECT_DIR`，并在「装备与人物」里清除自行导入的模型覆盖。

## 从 Steam 获取原始素材

仅在需要核对来源或研究转换流程时执行以下步骤。

1. 在支持 CS2 的电脑上登录 Steam，从 [Counter-Strike 2 官方商店页](https://store.steampowered.com/app/730/CounterStrike_2/) 将游戏加入库并完成安装。应用 ID 为 `730`。
2. 在 Steam 库中右键点击 Counter-Strike 2，选择「管理」里的「浏览本地文件」。从打开的安装目录进入 `game/csgo/`。主资源索引是 `pak01_dir.vpk`，同目录下的编号分卷需要保留在原处。
3. 如需查阅文件，可从 [Source 2 Viewer 官网](https://s2v.app/) 获取查看器。在 Explorer 中展开已安装的 Counter-Strike 2，打开 `game/csgo/pak01_dir.vpk`。也可使用查看器的 `steam:730/game/csgo/pak01_dir.vpk` 路径。各类模型、材质和声音的位置见 [CS2 文件索引](https://s2v.app/ValveResourceFormat/games/counter-strike-2.html)与[查找游戏文件](https://s2v.app/ValveResourceFormat/guides/finding-files.html)。
4. 将游戏安装目录留在项目外。需要本地实验时，仅把有权使用的工作文件放入 Git 已忽略的 `vendor/CS2-Assets/`。记录 Steam 构建号、查看器版本和导出选项，以便复核差异。原版游戏更新后，相同路径下的内容也可能改变。

### 本地实验与项目默认素材分开

[本地组合脚本](../scripts/pack-viewmodels.mjs)读取已整理的 `Textured/`、`GLB/`、`Source/` 和配套材料。它不能直接读取 VPK，也不负责重建整套 239 个文件。已有对应输入时，可运行 `npm run build:viewmodels`，产物写到 `src/real3d/kit/project.local/`。在 `.env.local` 中设置 `CAMPUS_PROJECT_DIR=src/real3d/kit/project.local` 并重启 Vite 即可单独预览。这个目录会整体替代默认运行包。移除该设置并重启即可恢复。

不要提交 Steam 安装文件、VPK、原始导出、转换中间文件或本地实验目录。运行文件中的第三方内容不纳入本项目的 MIT 代码许可，使用或分发前请确认相应授权。
