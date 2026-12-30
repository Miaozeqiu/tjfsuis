# 滨海窗内场景

实景版的教学楼、主楼、图书馆和宿舍共用一张带透明通道的 [WebP 图集](../../public/game/real/binhai-rooms-v1.webp)。每扇外窗在原本的玻璃材质中采样。模型只用于离线渲染，网页不会下载 Blender 文件。门厅、食堂、报告厅的通透玻璃和已有室内空间沿用各自的材质。

## 从哪边看

教室参考校园资料 P43、P44。面向黑板时，左手边是两扇采光窗，右手边是走廊门和高窗。窗外看进来时，黑板在左端，后排在右端，正对窗户的是走廊一侧。桌椅分成六排，每排按 2、3、2 分组。教学楼山墙上的独立窄窗按过道处理，不显示教室。阅览室参考 P25、P45，寝室参考 P27、P47、P48。房间尺寸与布置根据照片估计，不能视为实测平面图。

从 `/game/3d?map=binhai&scene=real&mode=orbit&at=一号教学楼&view=sideSeats` 开始，修改下面的两个查询参数即可换机位。

| at | view | 检查内容 |
| --- | --- | --- |
| 一号教学楼 | `sideSeats`、`blackboard`、`backRow` | 同一扇窗，分别看向走廊、讲台和后墙 |
| 一号教学楼 | `projector` | 投影幕和吊装投影仪 |
| 三号教学楼 | `westClass`、`eastClass` | 侧翼窗框与室内视差 |
| 图书馆 | `stacks` | 阅览桌、台灯和书架 |
| 8 号宿舍 | `room` | 床梯、上铺和中间过道 |

## 重建

日常开发直接使用已生成的贴图。需要调整家具时，在前端目录安装项目的 npm 依赖。下面用 Python 3.11 和独立的临时目录生成整套模型、渲染图与图集。

```bash
work="$(mktemp -d)"
python3.11 -m venv "$work/venv"
"$work/venv/bin/python" -m pip install 'numpy==1.26.4' 'bpy==4.5.7'
"$work/venv/bin/python" -B scripts/campus-interiors/bake.py "$work/rooms" --samples 48 --density 125 --width 1920 --save
node scripts/campus-interiors/pack.mjs "$work/rooms" "$work/binhai-rooms-v1.webp"
cp "$work/binhai-rooms-v1.webp" public/game/real/binhai-rooms-v1.webp
npm run test:landscape
```

快速检查朝向可在烘焙命令后加 `--rooms lecture --preview --samples 8 --width 960`。预览只输出检查图，合并图集需要四个房间的全部正交视图。每个房间的 `room.png` 是室内视角。教室还会输出窗边的 `side.png`，普通教室另有拆去天花板和后墙的 `layout.png`。`--save` 会保存可编辑的场景。再次烘焙时会根据 `model.py` 重新搭建房间，需把希望保留的布局改动写入该文件。

## 模型与着色器约定

- 在模型中，以米为单位，X 轴从黑板指向后排，Y 轴从采光窗指向走廊，Z 轴向上。教室宽 7.68 米，深 6.4 米，高 3.84 米。宿舍宽 3.84 米，高 3.2 米。
- `bake.py` 按物件组切换相机可见性。被隐藏的物件仍会投影并参与间接光照。墙上保留明暗，家具图层带透明通道。
- `pack.mjs` 依次将普通教室、投影教室、阅览室、宿舍放入 2048 × 2048 的四个象限。每个象限左侧为对面墙、左墙、右墙，右侧为地面、天花板、桌面或床面。下方四条为家具切片。教室的最后一条分给投影仪、讲台正面、侧面和台面。所有切片边缘外扩 8 像素。
- [玻璃着色器](../../src/real3d/interiors.ts)用视线求交决定看见哪面墙。教室的两组竖向切片相互垂直，按距离合并，并插入桌面。窗户局部坐标原点在玻璃中心，进入房间坐标前要补上窗台高度和半扇窗高。更改座位间距时同步调整 `Model.class_furniture` 与 `roomView`。
- 普通移动端使用 1024 像素的图集，轻量模式使用 512 像素的图集。构建时直接生成两种小图并加入内容哈希。近窗的玻璃反射由现有反射系统处理。远处逐渐过渡到简化着色，图集不可用时仍可进入校园。
- `real-interiors.playwright.js` 检查四个朝向的窗户分组，并在 WebGL 中对黑板、走廊墙、后墙和桌面取样。`real-classrooms.playwright.js` 单独检查实景几何、门洞和三号楼侧窗。

技术参考包括 [Joost van Dongen 的 Interior Mapping 论文](https://www.proun-game.com/Oogst3D/CODING/InteriorMapping/InteriorMapping.pdf)及 [J Tuason 对《漫威蜘蛛侠 2》窗户着色和烘焙流程的介绍](https://jtuason.artstation.com/projects/XgVxQL)。本项目用正交切片和房间包围盒实现浏览器端视差，适用于从建筑外侧观察。走进房间、近距离绕到家具背后、动态室内阴影需要单独的可进入场景。
