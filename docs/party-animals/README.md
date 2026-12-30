# 《猛兽派对》风格设计规范

[校园漫游](../../README.md) · [在线图册](https://miaozeqiu.github.io/tjfsuis/party-animals/scene.html) · [滨海体验](https://tjfsu.is/game/3d?map=binhai&mode=walk) · [研究资料](reference/README.md)

**场景的轮廓要能指路，结构要能说明用途，材料要能在同一束光下分得开。** 先看下面两张图。左边的机车与秋林争色，右边把最大的圆筒收成灰蓝，把金色留给少量小件。车轮和桥面分开以后，连杆才看得清。

| 秋谷列车 · 初版 | 秋谷列车 · 精修 |
| --- | --- |
| [![初版红色车身和浓重秋林](images/scenes/train-first.jpg)](scene.md#color) | [![精修灰蓝车身和浅色木桥](images/scenes/train-final.jpg)](scene.md#color) |

**[阅读场景美术风格设计规范](scene.md)**　·　[拖动对比四景和校园实作](https://miaozeqiu.github.io/tjfsuis/party-animals/scene.html)　·　[下载 36 页生产手册](reference/scene/场景美术生产规范与精修经验.pdf)

| 我想解决的问题 | 建议阅读顺序 |
| --- | --- |
| 从一张参考图开始搭新场景 | [读图与灰模](scene.md#read) → [机车拆件与木箱倒角](scene.md#form) → [湖畔邮局练习](scene.md#transfer) |
| 哑光做成了塑料，颜色也不统一 | [四景配色](scene.md#color) → [同光材质试片](scene.md#surface) → [码头投影和列车七次对照](scene.md#light) |
| 改校园建筑、道路、植物或伙伴 | [滨海实作](scene-campus.md) → [铺地与店面](scene-campus.md#finish) → [树冠与绿篱](scene-campus.md#canopy) → [白毛与光照](scene-campus.md#fur) |
| 做菜单、地图、状态或触屏布局 | [界面与交互](ui.md) → [36 页 UI 研究与制作规范](reference/ui/猛兽派对UI研究与制作规范.pdf) |
| 交图和复查 | [五次验收](scene.md#review) → [实机路线与记录模板](review.md) → [图源和数据表](reference/README.md) |

## 资料怎么用

公开画面用于比较可见的关系。列车、驿站、分拣厂、遗迹和邮局是原创 Blender 练习，表中尺寸、灯光与材质来自练习工程。校园实作单列 Three.js 源码和实测。图里的显示色含光影，不能直接填进材质基色。整套资料是独立研究，由校园漫游项目整理。

当前漫游开放滨海校区。马场道图例保留为历史设计案例。像素 2D 和天外实景有各自的界面与渲染约定。

## 离线练习

下载仓库后，直接打开 [scene.html](scene.html) 可查看互动图册，保留同目录下的 CSS、JS 和图像文件。图册不依赖游戏服务器。下面三个工具可以[在线打开](https://miaozeqiu.github.io/tjfsuis/#tools)，也可在 GitHub 文件页单独下载原始 HTML，练习图片已内嵌。

| 工具 | 第一次打开时试一下 |
| --- | --- |
| [画面取样与审片](reference/scene/画面取样与审片.html) | 点“烟箱上部”，比较精修与初版。再换成自己的两张同机位图，框选同一位置并导出 CSV。 |
| [控件复核台](reference/ui/控件复核台.html) | 选 `v31`，依次看整块、邀请好友字区和底部暗带。切到“差异图”找出误差集中处。 |
| [明信片工坊](reference/ui/明信片工坊.html) | 调整边框，用方向键切换页签，编辑题字、关闭邮戳并保存 PNG。观察控件状态和成图如何对应。 |

更新视觉时，先在[验收记录](review.md)里写清机位和状态。改变共用的尺寸、色值或交互后，同步修改对应章节与样图。历史研究数据独立保存。
