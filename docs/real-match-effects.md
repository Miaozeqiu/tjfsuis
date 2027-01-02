# 实景练习中的人物阴影和烟雾

[返回项目](../README.md) · [第一人称操作](first-person.md) · [渲染性能对照](real-performance.md)

## 在本地试一遍

执行 `npm ci` 和 `npm run dev` 后，打开[阅新广场的身法练习](http://127.0.0.1:5174/game/3d?map=binhai&at=阅新广场&scene=real&mode=cs2)。若开发服务器使用了别的端口，请替换链接里的端口。

1. 找一块向阳的铺砖，背对太阳略微低头。用 **1、2、3** 切换装备，按 **C** 蹲下，再起身跳跃。注意脚边的影子和手持物的轮廓。
2. 面向空地，按 **B** 打开武器库，在「投掷物」里选择烟雾弹并点击「装备并返回」。按住 **X**，看到「松开投掷」后松开低抛。等它弹跳、停稳，再从侧面走近。烟团会绕过障碍物，展开后持续约 18 秒。
3. 切回 **1** 或 **2**，瞄准烟团中心按 **J**。烟中会出现一条短暂的通道，然后逐渐回填。
4. 要试驱散效果，保持站位和视角，按 **B** 重新打开武器库。投掷物共用冷却时间。单人练习中，打开武器库会暂停烟雾消散，冷却仍在计时。等烟雾弹的 22 秒冷却结束，再装备「高爆手雷」并返回，按住 **X** 后松开。观察烟雾被驱散后重新聚拢的过程。
5. 按 **T** 回到步行，检查烟层是否消失。按 **Y** 可再次进入练习。

按 **4** 可切回已装备的投掷物。仅在本地改用不带武器库的示例道具时，**4** 和 **5** 才直接低抛烟雾弹和高爆手雷。

## 渲染过程

- [人物投影](../src/online/localCaster.ts)使用[简化全身骨架](../src/online/runners.ts)。第一人称的手部镜头与世界镜头分开，太阳相机只需要身体网格的位置和骨骼权重。位置、姿态与光向稳定后复用深度图。近身投影在桌面使用 384 × 384 深度图，移动端使用 192 × 192。
- [投掷轨迹](../src/real3d/throwPhysics.ts)以 64 Hz 的固定步长推进。烟弹落稳后，[扩散网格](../src/real3d/smoke/volume.ts)按每格 0.5 米构建 32 × 32 × 32 的空间。固体格阻挡传播，剩余格记录烟雾到达的先后。
- [通道和冲击](../src/real3d/smoke/practice.ts)共享同一个时间轴。射线被墙体截断，高爆弹会检查烟团是否被墙隔开。[体积渲染](../src/real3d/smokeScreen.ts)利用场景深度限制采样范围，让前景墙面挡住烟团。
- 镜头静止时可以单独更新烟层和手部。桌面菜单可选画质优先、均衡、帧率优先。后两档会在移动时调整远景采样，界面和第一人称装备独立绘制。

体积烟雾依据 RudAns 的 [GTL-Render-VolumetricSmoke](https://github.com/RudAns/GTL-Render-VolumetricSmoke/tree/4b87fce5b7ad3ec7864260797103623dd4b9c231) 移植到 WebGL 2，保留[原 MIT 声明](../src/real3d/smoke/LICENSE.txt)。扰动场由本仓库的脚本生成。

## 复测

```sh
node scripts/bake-smoke.mjs --check
npx playwright install chromium
npm run test:effects
```

第一条命令校验三维噪声数据。浏览器检查覆盖投掷与碰撞、多个烟团合并与消散、显存资源释放、近身阴影，以及在公开版中切换画面设置、穿烟、驱散和退出练习。测试使用仓库自带的模型。

## 联机与高级渲染检查

下文记录客户端的实现和对照实验。单人练习只需上面的检查。涉及多人房间的测试需要[配置本机服务](online.md)，装备与角色测试需要配套的本地素材。

### 阴影

[本地投影](../src/online/localCaster.ts)只向光源相机提交身体和手持物。单人模式延后加载投影骨架，不解码整套服装图像，也不为这道影子启动布娃娃物理。进入房间时借用房间已有的玩家资源。内存恢复路径使用轻量骨架。

[玩家阴影](../src/real3d/playerShadows.ts)使用独立的太阳深度图。根据影子可能触及的视锥选择投影者，不能只看人物自身是否在屏幕内。光源相机按纹素对齐，避免慢走时边缘游移。远端玩家的身体和装备与正常画面取同一姿态，倒地以后继续取物理结果。姓名牌、枪口闪光、地面接触斑和界面都不参与投影。

| 路径 | 本人深度图边长 | 其他玩家深度图边长 | 其他玩家选取距离 |
| --- | ---: | ---: | ---: |
| 桌面 | 384 | 1024 | 33 米 |
| 手机 | 192 | 640 | 22 米 |
| 低内存 | 192 | 384 | 14 米 |

本人和其他玩家各用一张深度图。单人和联机时，本人的投影都覆盖相同的 5.4 米范围。远端人物进入视野时，哪怕完全被墙面或浓烟挡住，也不能让本人脚边的影子出现分辨率跳变。本人保持静止时复用投影，切换装备、变更姿势或阳光方向会使其失效。其他玩家离开后释放多人深度图。

在[画面合成](../src/real3d/daylight.ts)中，利用主场景深度还原接收点，查询两张深度图并取较强的遮挡，再检查校舍和树木是否已经挡住直射光。同一束阳光不会扣减两遍。角色移动无需重画校园太阳阴影。

[人物骨骼](../src/online/fieldActors.ts)按动作版本和根节点变换复用已算好的关节矩阵。联机插值改了位置，即使动作还没采到下一帧，也要更新整套世界矩阵。倒地后让物理模拟接管，关节停止使用这个缓存。[姿态回归](../scripts/real-field-palette.playwright.js)逐件切换现有装备，逐矩阵对照 Three.js 完整更新，同时检查未变化的姿势和倒地后的第一帧。

[瞄准镜边缘回归](../scripts/real-scope-shadow.playwright.js)使用 AWP 第二档倍率。镜外的人物仍可能把影子投进准星，所以[联机动作更新](../src/online/players.ts)在跳过镜外骨架前，会用太阳方向和可见范围判定影子能否入镜。测试固定镜头和时间，比较常规视野与窄视野下取到的姿势投影，覆盖站立、蹲下、换刀和切回步枪。落在镜外且投影无法入镜的角色应继续跳过采样。

## 移动中的背景复用

[移动背景](../src/real3d/shift.ts)保存略宽于视口的线性颜色和深度，使用当前视角重投影。人物、手持物、动效以及需要独立刷新的植被继续使用当前帧。桌面转向时把额外视野向旋转方向平移，同时为突然反向保留余量。只有投影稳定、四个远处角点及滤波边界仍在上一张图内，才允许复用。遇到近墙、太阳阴影更新、需要新绘制的湖面反射、开火或镜头变化过大时，回到常规绘制路径。开镜和装备预览沿用原有的取样规则。

| 档位 | 最多复用帧数 | 最大间隔 | 总位移上限 |
| --- | ---: | ---: | ---: |
| 桌面画质优先 | 0 | 0 | 0 |
| 均衡 | 2 | 26 毫秒 | 约 13 厘米 |
| 帧率优先 | 3 | 38 毫秒 | 约 20 厘米 |

三项限制同时生效。运动中细线、栏杆和新露出的边缘可能出现少量差异。普通移动端仅在可用半精度目标时启用，站定和移动共用一份额外缓冲。低内存恢复模式禁用移动背景复用。

帧率优先档连续承压时，单步间隔可放宽到 38 毫秒。单步位移上限从约 13 厘米随帧间隔增加，按每秒 6.5 米估算，最多约 20 厘米。仍从上一次真正绘制背景时计算总间隔和总位移。每秒 30 帧时最多借用一帧。在低负载、跳转视角和其他画质档位，保留原来的单步限制。

靠近立柱时，沿旧的远处视线取样可能只读到天空。桌面端同时投影到镜头前方 3 米处，从两次查询中较近的表面开始求交。南门顶棚、标牌和金属构件逐帧提交，避免细杆两侧的天空覆盖前景。测试时沿校门步道前进，注意门柱外侧和顶棚上缘。

桌面上的窗洞、玻璃、窗棂整组重绘，避免一侧窗框用旧深度，另一侧玻璃用新深度。重投影时颜色根据周围样本重建，材料粗糙度取最近的实际纹素，防止玻璃和天空的混合值给哑光表面引入反光。帧率优先且运动时采用单采样的路径使用紧凑 RGB 浮点颜色，此时不计算依赖粗糙度的局部屏幕空间反射。

[湖面](../src/binhai3d/lakeFrame.ts)用两张最近使用的帧缓冲保存折射需要的颜色和深度。按尺寸与纹理类型一起匹配，尺寸相同但存储格式不同也不能混用。在远处转向时给平面反射保留额外视野，近处优先保证反射细节。镜像相机要用单独的投影，不能直接套用移动背景的扩展矩阵。

[静止房间](../src/real3d/fieldLayer.ts)仅复用未移动的背景。玩家、装备和烟雾使用实时深度合成。近处树叶、草地和有变化的水面需要更频繁地刷新。离开房间和更改画质时应释放不再需要的目标。

只在多人站定、近处没有草木和湖面动效且不需要反射时，允许远处风动背景间隔最长约 106 毫秒刷新一次，帧率优先为 125 毫秒。近处背景沿用 41 毫秒和 65 毫秒。玩家动画、枪械、投射物与烟雾仍独立更新，视角、窗口或太阳阴影变化会提前结束缓存。

### 高刷新率下的绘制队列

[提交控制](../src/real3d/idleLayers.ts)在快速连续的动画回调期间用 WebGL 同步对象检查前面几帧的进度。GPU 尚未完成最旧的绘制时，保留最新姿态与待刷新标记，避免连续堆积过期画面。查询使用零超时，输入、联机、声音和模拟继续运行。活动画面按 4 个提交检查，静态合成按 3 个检查。新开火、切换预览和超时可以提前提交。这是应用层调度，不能约束浏览器合成器的总排队数量。

## 如何复验

前端使用仓库既有依赖、项目资源和 Playwright 浏览器。下面的脚本分别占用本地端口和 GPU，应串行运行。旧源码和旧构建需要同一套地图和模型。示例中的 OLD_SRC 为待对照源码树，OLD_DIST 为对应的本地构建目录。

```sh
node scripts/bake-smoke.mjs --check
node scripts/runGolden.mjs --first-person
node scripts/runGolden.mjs --landscape
node scripts/runGolden.mjs --mobile
node scripts/runGolden.mjs --campus
node scripts/runGolden.mjs
VITE_ARENA_URL=ws://127.0.0.1:3003/play/v1 VITE_ASSET_BASE=/ npm run build -- --base /
```

在本地启动编译版预览后，使用单人练习复查按键。满员测试依赖本机房间服务，每轮创建独立好友房。不要将负载测试指向在线服务。

```sh
ONLINE_SITE=http://127.0.0.1:5196 node scripts/practice.playwright.mjs --still-smoke
node scripts/measure-match-effects.mjs --shots=./test-output/smoke
node scripts/measure-match-effects.mjs --compare="$OLD_SRC"
node scripts/measure-match-effects.mjs --compare="$OLD_SRC" --mobile --browser=webkit
node scripts/measure-match-effects.mjs --compare="$OLD_SRC" --mobile --lite
node scripts/measure-crowd.mjs "$OLD_SRC" --profile=quality --solo --step-ms=16.666667
node scripts/measure-crowd.mjs "$OLD_SRC" --profile=quality --solo --step-ms=16.666667 --no-player-shadow
node scripts/measure-crowd.mjs "$OLD_SRC" --profile=speed --same-profile --solo --step-ms=33.333
node scripts/measure-landscape.mjs dist 1 "$OLD_DIST" 1920x1080 --first-person --targets --compare-profiles --uncapped
node scripts/measure-room.mjs dist "$OLD_DIST" --desktop --targets --patrol --uncapped
node scripts/measure-landscape.mjs dist 2 "$OLD_DIST" 1164x926 --first-person --targets --compare-profiles --uncapped
node scripts/measure-room.mjs dist "$OLD_DIST" --desktop --viewport=1164x926 --dpr=2 --targets --patrol --uncapped
node scripts/measure-room.mjs dist "$OLD_DIST" --desktop --same-profile --profile=balanced --turn --gpu-queue
node scripts/measure-room.mjs dist "$OLD_DIST" --desktop --same-profile --profile=balanced --turn --gpu-queue --uncapped --reverse
```

为核对加入人物阴影前的路径，可以在单人对照中加 `--no-player-shadow`。它阻止本地投影骨架进入场景，校舍、道路、树木和手部照明保持开启。保持其他参数不变，去掉这个选项复测带投影的完整效果。将步长依次设为 16.666667、19.8、22.5 和 27 毫秒，观察每组日志中的 `targets`。取样策略取决于设备能力，同步长并不保证跨设备配置一致。

视口参数以 CSS 像素为单位。房间脚本默认模拟手机触控，桌面测试需加 `--desktop`。`--viewport=1164x926 --dpr=2` 模拟两倍像素比的桌面窗口。记录中的 `canvas` 表示最终合成画布尺寸，单人脚本的 `world` 和房间脚本的 `firstPass` 记录场景绘制尺寸和采样。去掉 `--uncapped` 在本机显示刷新限制下复测。

用 `--turn` 分别测原地转向和边走边转，它与 `--patrol` 互斥。`--gpu-queue` 在提交绘制后插入少量同步标记，记录从首次清屏到下次轮询发现 GPU 已完成的时间，以及这段时间又提交的帧数。结果受动画帧轮询间隔影响，不能代表显示器实际出画时间。评估吞吐时关闭该诊断并复跑。

对单人测试加 `--reverse-order`、房间测试加 `--reverse` 复跑一轮，两次结果等权统计。满员移动轮遇到复活时会重新发出行走输入。单列实际移动帧率，使用相邻两帧均存活且速度超过 10 u/s 的间隔数除以累计时长。固定机位脚本在批次边界等 GPU 绘制完成，输出的是渲染用时，不能将倒数直接当作线上帧率。

### 换局与离房检查

在本地房间服务运行时，从前端目录使用构建输出。缺省时以触控视口跑一整局并继续下一局，约 11 分钟。加 `--cycles=8` 可在同一页反复进入并离开 8 个满员房间。这一项用于检查进出房间后的资源回收，不测整局时长。

```sh
node scripts/check-room-resources.mjs dist --desktop
node scripts/check-room-resources.mjs dist --webkit
node scripts/check-room-resources.mjs dist --lite
node scripts/check-room-resources.mjs dist --lite --cycles=8
node scripts/check-room-resources.mjs dist --desktop --awp
```

每行数据对应启动、房间内采样或离房后的单人状态。整局测试还检查结算、下一局、复活和烟雾与人物投影的使用。脚本要求整个过程只加载一个文档，每次建房只出现一条连接，退出时连接确实关闭。

加 `--awp` 会改用 AWP，反复切换两档倍率、射击、装填和低抛烟雾弹。脚本同时观察镜罩和提交给 WebGL 的透视投影矩阵。`zoom1` 和 `zoom2` 记录符合相应倍率的绘制帧，整局测试要求两档都出现。短测可能遇到刚开局就被击败的情况，只记录次数。

`live` 和 `peak` 按 WebGL 对象的创建与显式释放次数统计。脚本仅通过弱引用跟踪句柄。初期随着可见区域、装备和姿势变化，缓冲区数量会增长。留意充分预热后连续离房时的变化。对象数不能用于估算设备的实际内存，也不应用这套计数脚本对比帧率。
