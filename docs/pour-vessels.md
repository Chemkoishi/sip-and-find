# 原料与倒料动画

原料架和画布共用 `web/lab/pour-sources.mjs` 的颜色。按库存规格决定器皿，搜索品牌别名不会另开一套配方或评分规则。材质、肩部、瓶口和色带用通用形状绘制。画面不放品牌名、商标、徽章、人物、文字酒标或真实包装图。外观是视觉提示，配方用酒仍以详情文字为准。

## 主色参考

| 酒类 | 参考产品 | 画面用色 |
|---|---|---|
| 金酒 | [Bombay Sapphire](https://www.bombaysapphire.com/products/bombay-sapphire/) | 湖蓝、深蓝和象牙白 |
| 伏特加 | [Absolut](https://www.absolut.com/en-us/blog/vodka-and-spirits/the-story-of-the-absolut-bottle-and-brand/) | 冰白和钴蓝 |
| 白朗姆 | [Bacardí Carta Blanca](https://www.bacardi.com/uk/en/our-rums/carta-blanca-rum) | 透明浅青、白和红 |
| 波本 | [Maker’s Mark](https://www.makersmark.com/distillery/how-its-made) | 琥珀色、奶油色和红色瓶颈 |
| 银龙舌兰 | [Patrón Silver](https://www.patrontequila.com/gift.html) | 浅绿玻璃和深绿细带 |
| 干邑 | [Hennessy V.S](https://int.hennessy.com/en-int/collection/hennessy-very-special) | 深琥珀、炭黑和暖金 |
| 三秒橙酒 | [Cointreau](https://www.cointreau.com/int/en/news/cointreau-revamped-bottle) | 棕色玻璃、米白和橙色 |
| 咖啡利口酒 | [Kahlúa Original](https://www.kahlua.com/en/products/original-coffee-liqueur/) | 咖啡棕、深黄和红 |
| 爱尔兰奶油利口酒 | [Baileys Original](https://www.baileys.com/en/products/baileys-original-irish-cream) | 近黑、酒红和浅金 |
| 红色苦味开胃酒 | [Campari](https://www.campari.com/campari-milano/) | 深红和海军蓝 |
| 橙色开胃酒 | [Aperol](https://www.aperol.com/en-us/our-products/Aperol/) | 明橙和蓝 |
| 椰子利口酒 | [Malibu](https://www.malibudrinks.com/en-us/faq/) | 白色、日落橙和棕色 |

表中列出常见酒种的配色灵感。其他细分酒种沿用相应酒系或风味配色。没有把这些网页或产品图片打入安装包。

## 柑橘和果汁

- 柠檬和青柠使用铰链式手压器，器械原理参考 [OXO 手压榨汁器](https://www.oxo.com/citrus-squeezer.html)。柑橘断面、压杆、滤孔与汁滴都由 Canvas 绘制。定量与长按使用同一条流量曲线，按实际压出的量计分，分杯模式沿用整批计量。
- 同一次压榨中，压杆压合时流量增大，回弹时减小。松开手指或中断后不再增加毫升数。一次动作的时长与出汁节奏用于游戏表现，不能由动画推断真实水果出汁率。
- 橙汁、蔓越莓汁等使用折顶纸盒，菠萝汁、西柚汁和多种果泥使用带把玻璃壶。复配果汁根据原料类型选器皿，柠檬伏特加、柠檬利口酒仍使用酒瓶。果汁粉沿用固体加入。
- 其他原料按性质使用易拉罐、挤压瓶、量壶等。所有动画复用调酒台的画布，装饰性液滴采用固定数量，不增加粒子池上限。开启减少动态效果后改为静态器皿和实时计量。
