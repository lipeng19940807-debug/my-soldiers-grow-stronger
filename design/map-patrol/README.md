# 地图敌军行军形象

本轮范围：河谷巡逻与北境巡逻，从圆点简笔人物和单旗占位改为共用透明绘画小队。不改变兵力、碰撞、出生、追击或战斗数值。

AI 设计：内置 image_gen，2026-11-08。关键提示：Chinese historical strategy overworld, five soldiers, vertical overhead camera, compact wedge formation, iron-grey lamellar armor, terracotta red capes, wood shields, short spears, crimson pennant, warm sepia ink outlines, transparent background, no text/UI/ground. 已查看原有 atlas 和实际地图截图，沿用暖色手绘线条。原图 ai-patrol-reference.png 是设计/资产来源，不是运行截图。

实现：透明原图优化为 256px PNG（54,286 bytes），运行精灵 enemy-patrol.png。共用 map-patrol-art.js 绘制，按实际坐标变化转向，移动时有微幅节奏和三点尘土，停止不播放。红色阵营+文字「敌军」区分蓝色我军；巡逻、追击、返岗均有文字；追击加感叹号。原检测范围环保留。河谷没有持久 mode，渲染根据实际移动速度区分 28/s 巡逻和 80/s 追击；北境使用模型 mode。该状态仅在 WeakMap 保存，不污染存档。

映射：AI小队 → public/assets/expedition/enemy-patrol.png → src/map-patrol-art.js → expedition-art.js / region-north-art.js。

限制：单幅队列通过转向与轻微步频表现移动，不是逐人骨骼动画；没有宣称完成真机或 TapTap 容器验收。
