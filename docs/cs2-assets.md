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

## 本项目如何取得 CS2 原始素材

我们在 Apple 芯片的 Mac 上用 **DepotDownloader** 从 Steam 内容服务器按需下载 VPK 分卷，再用 **Source 2 Viewer CLI** 读取和导出资源。整个流程无需安装或运行 CS2 客户端。我们也曾启动整包下载，随后中止，改为按依赖补齐文件。

日常开发直接使用仓库里的 [239 个运行文件](../assets/cs2/)。下面记录的是原始素材的来源和首批下载方法。首批分卷只覆盖部分输入，无法单独重建运行包。

### 当时的工具和版本

| 项目 | 实际记录 |
| --- | --- |
| 下载工具 | [DepotDownloader 3.4.0](https://github.com/SteamRE/DepotDownloader/releases/tag/DepotDownloader_3.4.0)，使用 `DepotDownloader-macos-arm64.zip` |
| 查看与导出工具 | [Source 2 Viewer 21.2](https://github.com/ValveResourceFormat/ValveResourceFormat/releases/tag/21.2)，使用 `cli-macos-arm64.zip` |
| Steam 数据来源 | App `730`，`public` 分支，资源仓库（Depot）`2347770` |
| 2026 年 12 月 27 日使用的清单 | Manifest `2937179926468589707`，对应 `game/csgo/pak01_dir.vpk` 和同版本编号分卷 |

当时使用 [DepotDownloader 的匿名模式](https://github.com/SteamRE/DepotDownloader/blob/DepotDownloader_3.4.0/README.md)，没有输入个人 Steam 账号。日志显示该会话能访问 `2347770`，也有其他 Depot 拒绝访问。可用权限和历史版本会变化，请只获取有权访问的资源。

### 先查索引，再下载需要的分卷

在项目外准备一个空目录，把两个工具及其随附文件解压到 `tools/`，把[首批筛选脚本](../scripts/cs2/select_assets.py)保存到该目录根部。脚本沿用原来的路径筛选规则，只读索引文本，使用 Python 3 标准库。下面的命令以该目录为工作目录，省略了机器相关的路径和并发设置。

**1. 查询可用清单并获取主索引。** `-manifest-only` 只取文件清单。`-os windows` 指定要查询的目标平台，执行工具依然用 macOS 版。第二次请求只下载 `index.txt` 中列出的主索引。

```bash
mkdir -p gamefiles
chmod +x tools/DepotDownloader tools/Source2Viewer-CLI
tools/DepotDownloader -app 730 -os windows -dir gamefiles -manifest-only
printf '%s\n' 'game/csgo/pak01_dir.vpk' > index.txt
tools/DepotDownloader -app 730 -os windows -depot 2347770 \
  -dir gamefiles -filelist index.txt 2>&1 | tee index.log
```

**2. 读取索引并生成两份清单。** 确认索引下载成功后，用 `--vpk_dir` 输出资源目录。脚本从中选出武器和手臂模型、第一人称动作、骨架与动画图。`paths.txt` 保存 VPK 内的路径，`files.txt` 按条目的 `fnumber` 去重，列出待下载的分卷。

```bash
vpk=gamefiles/game/csgo/pak01_dir.vpk
tools/Source2Viewer-CLI -i "$vpk" --vpk_dir > list.txt
python3 select_assets.py
```

**3. 按同一版本下载分卷。** 当时从日志确认版本后，将 `-manifest 2937179926468589707` 写入下载命令。下方改为从 `index.log` 取值，以免新索引配上旧分卷。索引更新后要重新生成 `paths.txt` 和 `files.txt`。

```bash
manifest=$(awk '/^Manifest [0-9]+ / {print $2; exit}' index.log)
if [ -n "$manifest" ] && [ -s files.txt ]; then
  tools/DepotDownloader -app 730 -depot 2347770 -manifest "$manifest" \
    -dir gamefiles -filelist files.txt
else
  echo '未取得 Manifest 或分卷列表，请先检查索引下载和筛选结果。' >&2
fi
```

当时的 `list.txt` 有 145,331 行。筛选得到 1,014 个条目，包括 101 个模型、710 个动作片段、133 个动画图和 70 个骨架，分布在 20 个分卷中。首批分卷落盘约 1.92 GiB，未计后续补充文件。

> 2027 年 1 月 2 日复核时，匿名查询仍能取得同一份清单。本地索引和首批 20 个分卷均与清单中的大小和校验值一致。重新运行筛选脚本生成的两份文本与当时的记录逐字节相同。其他版本的编号和数量可能不同。

### 下载之后做了什么

1. 用 [Source 2 Viewer CLI](https://s2v.app/ValveResourceFormat/guides/command-line.html) 从主索引指向的分卷中按路径导出到 `Original/`。再用 `--vpk_create` 将这批条目在本地打成中间文件 `CS2-viewmodel.vpk`。
2. 读取本地小包，使用 `--gltf_export_format glb --gltf_export_animations` 导出模型与动作，使用 `-d` 导出动作源数据。当时 `GLB/` 中对应 101 个模型和 710 个动作文件。
3. 另行查找模型引用的材质及其贴图，按声音路径补取音频。另三份下载清单 `mat.txt`、`tex.txt`、`snd.txt` 分别列了 23、65、30 个分卷。人物、外观和物理数据也经过后续整理。

## 本地实验与项目默认素材分开

[本地组合脚本](../scripts/pack-viewmodels.mjs)从 Git 忽略的 `vendor/CS2-Assets/` 读取已整理的 `Textured/`、`GLB/`、`Source/` 和配套材料。它不能直接读取 VPK，也不负责重建整套 239 个文件。已有对应输入时，可运行 `npm run build:viewmodels`，产物写到 `src/real3d/kit/project.local/`。在 `.env.local` 中设置 `CAMPUS_PROJECT_DIR=src/real3d/kit/project.local` 并重启 Vite 即可单独预览。这个目录会整体替代默认运行包。移除该设置并重启即可恢复。

不要提交 Steam 安装文件、VPK、原始导出、转换中间文件或本地实验目录。运行文件中的第三方内容不纳入本项目的 MIT 代码许可，使用或分发前请确认相应授权。
