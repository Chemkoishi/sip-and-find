# 调酒练习的三轮迭代

本次从公开版 0.9.3 出发。下表记录当时的内部迭代编号，三轮功能均已纳入正式版 v0.9.4。公开版本以 GitHub Releases 为准。

| 来源 | 观察 | 项目中的实现 |
| --- | --- | --- |
| [CAEN 调酒游戏](https://mini.caen.games/narikiri-bartender/) | 调制面板连接成品评分、查看图鉴和再来一杯。 | 0.9.4 加入指定配方、随机选练习目标和对应评分。目标从本地酒谱取得。 |
| [PhET 浓度模拟](https://phet.colorado.edu/sims/html/concentration/latest/concentration_all.html?locale=zh_CN) | 操作容器时，量测仪器随实际状态更新。 | 0.9.5 在倒入时显示杯中量、目标量及差额，提交仍使用真实倒入记录。 |
| [Paprika 配方手册](https://www.paprikaapp.com/help/v4/windows/) | 配方阅读支持换算用量和勾销材料。 | 0.9.5 支持调整练习份量，并以软件识别出的原方单位核算进度。 |
| [Chess.com 对局复盘](https://support.chess.com/en/articles/8584089-how-does-game-review-work) | 检查关键差错并重新尝试，再查看反馈。 | 0.9.6 保存练习结果，比较同一目标的历次表现并重练。 |

各版回归核对本地酒谱、中文与来源文字、材料规格、自由试调、触屏工具交互和实际量评分。练习功能沿用原有Canvas、杯型、粒子预算和评分公式。酒名、原料和用量优先使用本地可追溯配方。
