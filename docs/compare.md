# 鳌太行记 · 体验对比和验收

本次交付包为 `aotai-trek-remake-toy.zip`，SHA-256 为 `f1390d41a28d4186af9915b2038be368110986f89913b5df351b678335ec32ae`。以下数据来自 T3 内置浏览器和 Apple M3 Pro，屏幕 DPR 2。原作记录见[实际入局评测](original-audit.md)。涉及手机的尺寸均为 CSS 视口。

| 项目 | 公开作品 | 鳌太行记 | 证据与限制 |
| --- | --- | --- | --- |
| 起始菜单 | 390×844、390×420 观察到侧转 | 四个视口直立，三个入口常驻，按钮在进场时可点 | [半屏](compare/screens/entry-390x420.webp) · [竖屏](compare/screens/entry-390x844.webp) · [站内横屏](compare/screens/final-home.webp) |
| 画面 | 林区地表、岩面、第一人称手部动作 | 分层岩面、林冠投影、植被、雪面足迹、冰湖反射、可切换穿戴与三种镜头 | [攀岩](compare/screens/final-rock.webp) · [湖面](compare/screens/ice-reflection.webp) · [降雨](compare/screens/winter-raincoat.webp)。审美由实际画面判断 |
| 主线 | 进入并恢复单人进度，未走完 | 87.3 km 等效路程、24 处地貌、25 件物资、两种装载和三档难度，昼夜天气、体温和体力、失足、扎营、三段偶遇 | [玩法和存档](gameplay.md) · [站内全线](compare/screens/light-finish.webp) |
| 短局和附加内容 | 4 项均进局，完成石林。未找到独立每日或剧情关卡 | 4 项均通过，另有每日挑战、21 项成就、遇见羚牛、12 张本机明信片 | [四项入口](compare/screens/quick-landscape.webp) · [站内攀岩结算](compare/screens/final-clear.webp) · [相册](compare/screens/album-restored.webp) |
| 启动 | 外页首次 FCP 2644 ms，重访 1188 ms | 交付包内页 FCP 660 ms，输入 1182 ms。外页首次绘制 660 ms，load 1796 ms，首次读到菜单 1863 ms | [站内检测](compare/screens/final-metrics.webp)。外壳、公开页和内嵌游戏计时口径不同，未证明每次两秒可玩 |
| 帧率 | 原作不能直接读取游戏引擎帧率。录屏中明显变化约 22.5 次/秒 | 本机解压林地绘制 60.0 fps，站内岩隙两个窗口为 56.6 和 54.5 fps。早期同方法录屏约 25.4 次变化/秒 | 下文列出帧间隔、低值和采样方法。手机持续运行未验证 |
| 联机 | 进入 39 人公共分线，确认他人移动与大厅选项 | 本机双端实测好友房、公共匹配、协作、重连。100 客户端连接测试通过 | [部署说明](../server/README.md)。无外部部署与域名申请，站内包不提供公网联机 |
| 数据 | 公开页已有排行，单人能续玩 | 五个榜位、两份受限大小的云档、可续玩的本机存档 | [实际读榜](compare/screens/final-rank.webp)。预览无可用 Toy 标识，平台写入与 App 接口未开放 |
| 体积 | 公开页面未披露 ZIP 大小 | 5,775,584 字节，解包 6,368,442 字节，10 个文件，无 KTX2 | 低于 50 MB。原作无可比包体，不能宣称更小 |

## 点选挑战到出现局内界面

单位为毫秒。T3 在站内从定位按钮开始，到第一次能读到局内 HUD 截止，包含自动化工具调度和读取延迟。原作每项一次，本作每版每项三次取中位数。两步版合计选中与确认两段。最后一列使用 a909baa0 版本，与交付包的短局布局及入口一致。后续调整了画质调节、手册与背包滚动。[全部样本](compare/entry-timing.json)

| 挑战类型 | 原作单次 | 本作选中后确认 | 一次点击，有入场位移 | 一次点击，按钮固定 |
| --- | ---: | ---: | ---: | ---: |
| 攀岩 | 695 | 1224 | 789 | 299 |
| 雪坡 | 421 | 1225 | 823 | 278 |
| 逆风 | 2255 | 900 | 689 | 545 |
| 受伤爬行 | 998 | 937 | 783 | 539 |

点选后不再需要寻找确认按钮。可以用箭头、横滑、鼠标悬停和键盘焦点浏览场景再出发。单次原作观测、不同缓存和网络条件限制了比较强度，未在此环境复现原作永久卡在 00:00 的情况。

[旧的二次确认](compare/screens/quick-before.webp) · [桌面](compare/screens/quick-desktop.webp) · [横屏](compare/screens/quick-landscape.webp) · [半屏](compare/screens/quick-half.webp) · [竖屏](compare/screens/quick-portrait.webp)

## 交付包性能

- 独立解压到空目录，确认入口响应与包内同为 1,000,395 字节。首个场景提交与输入就绪均为 548 ms，FCP 764 ms，高清材质 823 ms。调整到 1280×720，按 W 从林口行至 3.8 km，在 27.98 秒内采到 1680 个绘制周期，P50 / P95 / P99 分别为 16.6 / 18.5 / 19.6 ms，最长 35 ms，均值约 60.0 fps。[帧间隔与样本口径](compare/draws.json)
- a909baa0 站内攀岩在录屏和窗口改变期间测得 44.6 fps，固定 844×390 自动档复测 46.7 fps，省电档 58.4 fps，恢复自动档 58.7 fps。高刷新率下外页回调可以达到 120 Hz，不能代表内页真实绘制。自动档改为按活跃游戏绘制间隔调分辨率，负载高时下调，三个连续稳定窗口后逐步恢复。
- 更新自动画质后，29d423ab 站内相同岩隙开场固定 844×390，近期 600 个活跃帧间隔平均折算 58.6 fps，P95 25.1 ms。f1390d41 初段读数 56.6 fps，P95 25.2 ms，恢复后读数 54.5 fps，P95 19.0 ms。不同时间系统负载不同，无法把全部变化归因于画质调整。这是游戏提交绘制的频率，无法测得物理显示器实际呈现的帧数。
- 站内实际切换至 [390×420 半屏](compare/screens/final-half.webp) 和 [390×844 竖屏](compare/screens/final-portrait.webp)，无需重新开始，00:56 走完 32 m 岩面，54 步、0 滑落，内置循迹 00:55，100416 分。读榜与云档均明确提示无标识，尝试同步成绩后本机记录保留。游戏控制台无错误，宿主报过 pointer-lock 属性警告。

## 站内全线实玩与记录范围

同一账号、同一台电脑，在平台生成的真实预览内从整备走到结算。行进使用游戏内循迹，手动选择装备、补给、镜头、事件和营地。录像包括停留与菜单，分段录制之间有切换，未变速且没有音轨。下列为三次独立实测。轻装局有一段录像保存失败。

| 候选包 | 难度 | 里程 | 游戏计时 | 循迹时长 | 步数 | 滑落 | 分数 |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| ee307eaa | 远行重装 | 87.3 km | 12:54 | 12:38 | 1893 | 0 | 438336 |
| 29d423ab | 严冬重装 | 87.3 km | 12:48 | 12:40 | 1893 | 0 | 443513 |
| **f1390d41** | **漫游轻装** | **87.3 km** | **12:53** | **12:39** | **1893** | **0** | **433364** |

轻装局使用交付包。选择[湖蓝外套、7.96 kg 轻装](compare/screens/final-light-pack.webp)，沿途在 4.5 km 处尝试[无帐篷扎营](compare/screens/light-no-tent.webp)，收到缺少装备的提醒。22.2 km 在[双峰肩](compare/screens/light-wildlife.webp)成功观察羚牛，自动停步后拍照。45.0 km 尝试[无炉具融雪](compare/screens/light-no-stove.webp)，收到物资不足提示。53.3 km 至 64.7 km 之间，T3 保存第 5 段录像时返回 ENOSPC。该段保留了[木屋](compare/screens/light-hut.webp)、[营地](compare/screens/light-camp.webp)、[记录仪](compare/screens/light-track.webp)、[雪峰](compare/screens/light-top.webp)的截图。后续在[蓝镜湖](compare/screens/light-lake.webp)取水，[当日到达终点](compare/screens/light-finish.webp)。录像标注了跳段，没有借用其他局填补。

严冬局从 12.88 kg 出发，走完三次山中偶遇。在 [33 km](compare/screens/winter-tracker.webp) 走了 719 步，记录仪显示已见 10 处地貌。到 [寒泉洼](compare/screens/winter-refill.webp) 补水，融雪一次，随后[领取暖手袋](compare/screens/winter-wind-gear.webp)。在[星火营地](compare/screens/winter-headlamp.webp) 搭帐时已是 20:16，搭帐用了 12 分钟，煮汤后余 10 次燃气，次日 [06:15 睡醒](compare/screens/winter-wake.webp)，体力回满，头灯已关闭。经过[砾雪峰](compare/screens/winter-summit-hud.webp) 和[蓝镜湖](compare/screens/winter-lake.webp)，在[69.6 km](compare/screens/winter-shore.webp) 仍为干岸。收下[最后一封回信](compare/screens/winter-letter.webp)附带的修补贴并使用，之后[返回林地](compare/screens/winter-lower-forest.webp)，最终[获得寒锋成就](compare/screens/winter-finish.webp)。本次在双峰肩接近观察区末端时错过羚牛，另两次均成功，早先的[远行记录](compare/screens/host-full-wildlife-photo.webp)有成功留影。

## 交付包本机复测 · 不开循迹

在 ZIP 的独立解压副本选择远行重装，完整走到驿站。游戏结算为 [87.3 km，12:20，1895 步，0 滑落，循迹 00:00，468186 分](compare/screens/manual-finish.webp)。浏览器以真实时间运行，输入由 T3 派发键盘、指针按下与松开事件。没有修改角色位置、生命体征、速度、模拟时钟或得分。

- 在岩壁用[移动摇杆加稳身](compare/screens/manual-grip.webp)，触发摇杆的 [pointercancel](compare/screens/manual-cancel.webp)，稳身保持，随后用备用“前进”按钮继续移动。部分路段按 W 加空格，沿路手动处理角色物资、镜头与事件。
- 查看[随身记录仪](compare/screens/manual-tracker.webp)，在[泉边接水](compare/screens/manual-replenish.webp)。56.9 km 保存退出，首页[继续行程](compare/screens/manual-resume.webp)恢复地点与时间。期间 T3 一次截图和一次点击等待超时，重读页面确认存档后继续。
- 这局没有睡到天亮。开头灯登上[夜色下的雪峰](compare/screens/manual-summit.webp)，通过[夜间湖岸](compare/screens/manual-night-lake.webp)，沿[林间小路](compare/screens/manual-tree-line.webp)抵达[终点木屋](compare/screens/manual-last.webp)。完整录屏按七段顺序合并，15:22.11，无音轨，包含菜单停留。机器负载较高，这局只作为玩法与输入验收。

## 滚动与点击验收

只测初始画面会漏掉滚动时的遮挡。上一版在 844×390 的“背包 → 工具”滚到 183 px，分类栏挡住了备用电源的按钮中心。滚到 218 px 时能从分类上沿看到上一行。修订后分类位于独立行，内容只能在其下方滚动。用相同轨迹点击“充电”获得电量充足的真实提示，电源未被扣减。

[原滚动状态](compare/screens/pack-scroll-before.webp) · [修复后](compare/screens/pack-scroll-after.webp) · [实际点击](compare/screens/pack-use-after.webp) · [原手册](compare/screens/guide-scroll-before.webp) · [调整后手册](compare/screens/guide-scroll-after.webp)

[B 站预览内滚到最下方](compare/screens/final-pack-bottom.webp) · [回到充电按钮并操作](compare/screens/final-pack-power.webp)

使用独立的本机测试环境，先通过首次提示并保存一个普通单人进度，再回到首页。将 [检查脚本](../tools/controls.mjs) 作为模块在本机游戏文档内加载，按四种视口分别执行 `inspectLocalJourney()`。脚本操作真实 UI，会在测试环境留下本机行程，不能在正式账号或其他人的存档上使用。检查点包括初始位置、183 px、218 px 和底部，滚动不足时按最大滚动距离去重。统计只包含中心在当前可视区域内的可用控件，重复位置按不同状态计数。中心点击检查用 `elementFromPoint`，宽高要求至少 44 CSS px，同时查水平溢出和视口外控件。

| 外部 CSS 视口 | 各版本状态数 | 开发版控件 | 交付包控件 | 交付包异常 |
| --- | ---: | ---: | ---: | ---: |
| 390×420 | 28 | 271 | 268 | 0 |
| 390×844 | 23 | 270 | 267 | 0 |
| 844×390 | 28 | 273 | 270 | 0 |
| 1280×720 | 23 | 254 | 251 | 0 |
| **合计** | **102** | **1068** | **1056** | **0** |

[开发版记录](compare/controls.json) · [独立解压包](compare/release-controls.json)。两者的差异是每个尺寸下联机大厅的 3 个未启用控件。未配置获准的外部服务时，生产版不能建房或加入房间。

## 适用范围

- 实测主线和短局、轻重装、手册、暂停续玩、联机与额外玩法。没有复用公开作品的代码、关卡或素材，也没有把关注门槛、作者推广和付费入口引入游戏。每日挑战与沿途故事是独立设计。音画制作记录见[美术与声音](art-direction.md)。
- [WebSocket 服务](../server/README.md)在本机用两个独立浏览器会话测试了建房、按号加入、匹配、走位、风灯、热茶、致谢、队伍时钟和自动重连。100 个连接压力测试不等于一百人同屏长跑。只在回环地址运行，未部署外部主机，也未申请或提交域名。站内包需要获批 WSS 服务后重新构建才能联网。
- 预览通过[官方上传页](https://www.bilibili.com/toy/publish/)生成。[Toy SDK](https://s1.hdslb.com/bfs/seed/toy/app/sdk/toy-sdk.js) 正常加载，读取云档和榜单实际返回缺少 Toy 标识，写云档和交分能力关闭，分数和存档仍在本机。榜位、字节预算和冲突合并有自动化测试，未验证平台写入或跨设备同步。
- 桌面浏览器里测过键鼠、摇杆、备用按键、多点指针和中断，借助切离与返回验证过恢复。按[宿主说明](https://www.bilibili.com/toy/publish/sdk)，App 的方向、半屏与安全区仍需实机验收。桌面模拟无法证明手机持续 60 fps。
- 相同 CSS 尺寸不保证站点内边距、渲染分辨率或天气相同。12 组未修改方向的对照图与原始站内截图只保留在本地，避免公开第三方画面和账号信息。原作长线和原作全部隐藏事件没有逐一核实，无法断言所有方面均优于原作。

<details>
<summary>展开历史版本的测量、限制与测试截图</summary>

## 早期版本记录 · 客户端首轮

测试环境为本机 T3 预览、Apple M3 Pro、桌面屏幕 DPR 2。尺寸指外部 CSS 视口。站内页面有宿主边距，预览 844×390 时游戏实际为 838×378。尺寸模拟与手机性能必须分开。

| 项目 | 公开作品 | 本项目首次实测 | 能够支持的结论 |
| --- | ---: | ---: | --- |
| 首次内容绘制 | 2644 ms | 本机生产包 816 ms | 本机首屏低于 2 秒。网络与外壳不同，不能宣称同网络提速 |
| 再次打开 | 1188 ms | 开发页 600 ms | 开发页和线上重访不可直接比较 |
| 攀岩录屏 | 282 对 / 12.56 秒，22.5 次/秒 | 327 对 / 13.56 秒，24.1 次/秒 | 相同截取方法下此段变化频率较高。两段录屏约 30 fps，不能证明引擎帧率 |
| 窄屏 | 竖屏、半屏的画面和控件侧转 | 均保持直立 | 已在 4 个指定尺寸检查标题、摇杆、重心条与动作区 |
| 进入主线 | 首次有关注要求 | 不要求账号或关注 | 可以直接在本地选装备进局 |
| 短局 | 4 个均进局，石林完成 | 4 个规则测试通过，岩隙和爬行手动验收 | 伤腿目标与可见的亮灯帐篷一致 |
| 多人 | 公共分线及好友房入口，实见其他角色 | 本机两端建房、加入、公匹、共建、信号、互助与重连 | 本地端到端已验证，无外网实例，不能比较公网质量 |
| 宿主 | 公开作品已在平台运行 | 真实预览已玩，原生写入受限 | 不能用本机纪录证明云端成功 |
| 包体 | 无法从页面确认 | 约 5.25 MB，12 个文件 | 满足 50 MB 预算，原作 ZIP 不明 |

生产版首页 [桌面](compare/screens/entry-1280x720.webp) · [横屏](compare/screens/entry-844x390.webp) · [竖屏](compare/screens/entry-390x844.webp) · [半屏](compare/screens/entry-390x420.webp)

主线实景 [林口](compare/screens/main-1280x720.webp) · [山雨](compare/screens/traverse-rain.webp) · [夜行](compare/screens/night-camp-approach.webp) · [次日](compare/screens/day-two-summit-approach.webp) · [结算](compare/screens/journey-clear.webp)

联机 [相距 4 米](compare/screens/multi-two.webp) · [共建](compare/screens/multi-gift.webp) · [重连后](compare/screens/multi-resume.webp)

### 长线运行

从起点整备到实际结束，远行难度 87.3 km，模拟耗时 12:44，内置循迹 12:35。1893 步、0 滑落、438985 分。手动处理了补给、攀登、换装、过夜、支线、暂停与镜头。完成后首页不再提供旧局续玩。早期包湖岸出现误判，随后已修正并加入干地和落水回归测试，首轮成绩对应修正之前的版本。

| WebGL 屏幕绘制采样 | 样本时长 | 平均帧率 | P95 帧间隔 | 最大间隔 |
| --- | ---: | ---: | ---: | ---: |
| 林区 | 21.52 s | 57.34 | 20.4 ms | 402 ms |
| 寒泉洼到风蚀梁 | 20.17 s | 59.05 | 19.4 ms | 26 ms |
| 风鼓岭 | 35.45 s | 58.51 | 23.2 ms | 30 ms |

每个动画周期只统计第一次 WebGL 索引绘制，首个区段另排除离屏绘制。测试包含不同光照、地形切换和浏览器观测负担。GPU 真正上屏频率和手机稳定 60 fps 均待验证。未使用自造数字补全空缺。

### 宿主与发布边界

在 [官方预览入口](https://www.bilibili.com/toy/publish/) 上传通过检查的 ZIP，进入实际预览 iframe。短局“最后一盏灯”完成 21 m、43 步、00:51，尝试同步分数。主线保存至 0.4 km，重新加载后可继续。检测见站内“设置 → 查看连接”。[Toy SDK](https://s1.hdslb.com/bfs/seed/toy/app/sdk/toy-sdk.js) 在预览路径禁止写入。真实预览未开放成绩与云档写入，读请求没有返回可用数据。按 [平台文档](https://www.bilibili.com/toy/publish/sdk) 容器模式只在 App 提供。本机输入测试包含多点取消，实际 App 触控、App 内安全区与方向切换未做真机验收。无发布或提交操作。

## 早期版本记录 · 完整行程复测

本轮使用 SHA-256 以 ee307eaa 开头的 13 文件候选包。解压后 6,318,182 字节，ZIP 5,795,828 字节。从独立解压副本启动，1280×720 的 FCP 为 704 ms，绘制提交与输入就绪均约 508 ms。站内一次加载的外页首次绘制为 5724 ms，重访约 2327 ms 读到菜单。后者并未等到全部纹理，故不视为达到 2 秒目标。

| 相同林地行走样本 | 采样 | 绘制周期 | 平均帧率 | P95 间隔 | 最长间隔 |
| --- | ---: | ---: | ---: | ---: | ---: |
| 优化前 | 28.10 s | 1652 | 58.75 | 20.0 ms | 35 ms |
| 优化后 | 27.90 s | 1675 | 60.00 | 19.2 ms | 31 ms |

两版均从林口向前走到约 3.8 km，视口 1280×720，画布 1697×954。统计有 WebGL 索引绘制的浏览器动画周期。岩面攀登录制约 29.72 fps，22.96 秒内有 583 对明显变化，约 25.4 次/秒。并排截图使用原始分辨率，不同步模拟时间、天气或路线几何。

| 实际验收 | 结果 |
| --- | --- |
| B 站站内全线 | 远行难度，从 0 至 87.3 km，计时 12:54，1893 步，0 滑落，循迹 12:38。438336 分。亲自选择物资、执行补给、互动、观察、过夜和换装 |
| 操作与地形 | 双指事件取消单指后另一指继续。实际导航切离页面暂停并保存，回到 1.8 km。修复后走过 69.6 km 未误触落水 |
| 短程 | 四局全部在浏览器通关。雪坡 72 步、逆风 63 步均未开启循迹。B 站还完成伤腿匍匐 43 步 |
| 同步 | 真实双端的房号、公共匹配、位置、建造、赠送、致谢、信号、自动重连均通过。两端错时入房后在三个采样点读数一致 |
| 命中区域 | 17 个界面 × 4 尺寸，共检查 702 个当前可见控件，低于 44×44 CSS px、中心点被挡、横向滚动溢出均为零。可滚动区域以当前可见部分为限 |
| 画面 | 外套切换、关节握持、树干与大岩块碰撞、草甸羚牛、测量员、室内营灯、实时湖面反射在诊断与实玩镜头中分别核验 |
| 声音 | 四段原创 MP3 可完整解码，林地与风口、平静与险情按状态过渡。T3 录像没有音轨，不用于声音对比 |

[控件观测数据](compare/controls.json) · [检查方法](../tools/controls.mjs) · [本机明信片](compare/screens/album-restored.webp) · [冰湖反射](compare/screens/ice-reflection.webp) · [双人湖岸](compare/screens/team-final-lake.webp) · [帐篷近景](compare/screens/camp-geometry.webp)

原作截图、对比原图和站内录屏保留在本地，避免把第三方游戏画面与创作者信息发布到仓库。拥有本地截图时，使用 `node tools/compare.mjs` 生成四种尺寸 × 三类画面的并排对照。相应目录为 docs/compare/private，网页入口 index.html 可在离线状态直接查看。

站内预览的自有游戏画面
[全线结算](compare/screens/host-full-clear.webp) · [雪峰](compare/screens/host-full-summit.webp) · [湖岸](compare/screens/host-full-lake-edge.webp) · [现场留影](compare/screens/host-full-wildlife-photo.webp) · [平台能力](compare/screens/host-host-availability.webp)

## 早期版本记录 · 启动与慢网复查

基线问题是标题和材质晚于交互菜单显示。现在构建时将标题与材质首级采样内联到入口，等待该级别完成解码后提交首帧。场景从第一帧起可操作。高清图在 load 事件发生后流式替换。没有使用整幅静态背景代替场景。

在解压副本故意让所有高清图延迟 4.8 秒。输入在 727 ms 就绪，FCP 832 ms，点击挑战时高清图仍为 0/4，界面和 WebGL 正常，高清图随后全部可用。站内新预览从导航起约 1520 ms 可读完整菜单，游戏内部 FCP 508 ms，输入就绪 979 ms。FCP 可包含启动提示，判断可玩时间应看输入就绪与菜单。均为一次可重复的开发环境观测，不能推断所有用户网络。

站内日常风口挑战实际完成，01:07、63 步、0 滑落、内置循迹 01:06。844×390 窗口中本机渲染器最近 600 个活跃帧间隔均值折算为 59.3 fps，P95 为 19.4 ms。窗口尺寸模拟不改变设备类型。

[慢网下的首帧](compare/screens/launch-base.webp) · [高清到达后](compare/screens/launch-ready.webp) · [宿主能力与计时](compare/screens/host-status.webp) · [每日结算](compare/screens/daily.webp)

</details>
