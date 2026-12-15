---
name: wblreaserch
description: Use when planning, resuming, or reviewing a research project with a benchmark, baseline methods, hypothesis-driven experiments, and evidence records, or when registering its local research dashboard.
---

# WBL 科研协作

本 skill 管一套**自动科研**的记录与推进：以 INV（科学问题及其演变）统领 TASK（测什么）→ Benchmark（用什么数据、怎么判分）→ EX（本轮试什么机制）→ RUN（一次实际执行），每层用 Markdown 落盘，用 `visualization/` 里的脚本校验并渲染成图谱。项目记录留在用户的工作区，本目录只存通用指南、模板与展示工具。

从用户指定的项目根目录开始。先读该项目根下的 `AGENTS.md` 与 `research_question.md`，再按下面的流程走。

## 五级科研结构

所有 RUN 必须归属 INV → TASK → BM → EX → RUN。纯讨论、选题和决策留在 INV。实际筛查或试跑须定义任务、核查口径和实验方法，再在 EX 下登记 RUN。禁止跳层。

INV → TASK → Benchmark → EX → RUN。只有 RUN 登记运行时间，INV 至 EX 由下属 RUN 汇总日期，无有效记录显示日期待确认。首次打开只显示 INV，点击后逐级展开。科研并行在箭头标明，硬件并发只记 RUN 批次，DEC 只保存决策正文。登记前读取[五级归属和示例](references/graph.md#五级归属)。

## 先判定研究关系，再启动工作

新 RUN 启动前用 `node visualization/scripts/validate_graph.mjs <科研目录> --check-start <EX 相对路径>` 核对归属。追加验证、阶段完成、等待和跨天不产生切换。同一方向继续追加 RUN。实际切换才在目标节点写 SWITCH 并说明理由。并行开展的新方向在演变页注明「箭头标记：并行」。

## 强制入口 · 先定位议题，每次状态变化立即落盘

先读 [议题、决策与运行回写](references/iteration.md#议题与决策)。先建或复用 INV，试跑也须指明所属议题。大方向或测评方案取舍用 DEC 汇总，联合变更只写一次。RUN 的调度与科研并行分别登记。

**每次启动、完成、失败、中断都要立即回写 RUN、EX 和已关联的 INV 并读回核对**，随后运行 `node visualization/scripts/validate_graph.mjs <科研目录> --run <RUN记录相对路径> <预期状态>`。保留退出码与检查结果。非零先修复，禁止宣称完成或推进下一轮。接手时先对照调度器、日志和未收尾记录，补记意外退出。聊天、计划和命令提交都不能代替落盘。

## 试跑候选 TASK 或 Benchmark

先在目标 TASK 和 Benchmark 目录创建规范命名的定义页，页首写编号、暂定名称和 `状态：试验中`。正式定义、准入结论和演变理由可暂留空。从第一次试跑起，EX 和 RUN 都写在目标目录，保留当次的假设、实际口径、开始时刻和结果。下列正式准入和基线要求在正式采用前完成。

按事先写下的判定标准复核关键 RUN。结果稳定且决定采用时，把状态改为「已采用」，补全定义、适用范围、证据和决定日期（正文），更新对应层的约束与历程；确实替换了旧方案才登记正式切换。证据不足就继续试跑，决定放弃则写「已放弃」及理由，保留原目录。

各研究方向可独立推进，实际调度批次只写在 RUN。同批调度、可能分属不同 TASK、BM 或 EX 的 RUN，在各自记录页首写相同的 `并行批次：batch-20261205-01`，每一批使用项目内唯一的新标识。批次只表达调度；同 EX 内有共同科研起点时仍按原规范登记分叉起点。上层按子 RUN 时间自动显示活动，正式采用与切换由决策文档说明。

## 两个主流程

### 流程一：什么记录都没有的时候

1. **定研究问题。** 先写 `research_question.md`：要回答什么、为什么现在回答不了。这一步不写实验，只写问题。
2. **先建 INV，再定 TASK。** 在议题记录研究目标、准入标准和进展，TASK 定义页首写所属议题。 在上一步的问题下，把「测什么」写成一个 TASK：输入是什么、输出是什么、判分看什么。**如果连要测哪个任务都还不知道（正在找任务），就把「找任务」本身登记成一个 TASK**——研究问题写「哪一个任务值得做」，候选任务按 Benchmark 逐条登记。找任务的过程同样要有 RUN、有证据，不许只留在对话里。
3. **进基准准入。** 定好 TASK 后，按[基准准入](references/benchmark_intake.md)三步走：登记候选的实测字段（**输入形态、输出形态、判分器三格必须带真实案例**）→ 逐条核对本方要求 → 采用/改造/不采用。这一步的结论写进该 Benchmark 的 `benchmark_definition.md`。
4. **先量对照。** **新建 Benchmark 后的第一个 EX、第一个 RUN，就是量对照算法在这个新基准上的分数**，除非用户明确说本轮不需要。没有同口径对照，后面任何提升都无从判断。
5. 之后才进入流程二。

### 流程二：做完一个 RUN，发现效果不好

按顺序做，不要跳：

1. **回写。** 先按[科研节点判断与必写文档](references/iteration.md#科研节点判断与必写文档)更新 `RUN-xxx_record.md` 和上层 `EX-xxx_progress.md`。**结果只写在聊天里不算完成。**
2. **判断卡在哪一层。** 对照本 EX 已登记的固定项与 RUN 可调范围，判断这次是「调参没调好」还是「机制本身不对」。**这一判断决定停在哪一层，见下一节。**
3. **在正确的一层收束或升层。** 同一层内继续就开新 RUN；要动机制就收束本 EX、开新 EX。上层决策在对应演变页 写明上一轮证据和下一步问题。
4. **落盘后校验。** 运行 `visualization/scripts/validate_graph.mjs`（见[使用规范](references/norm.md)）。**报错就先修再重跑**，别带着错交接。
5. **再启动新 RUN。** 启动前逐项核对可调范围，并确认新 RUN 有边（见[使用规范](references/norm.md)）。

## 该在哪一层做这件事

拿到「继续迭代」的念头时，**第一件事不是开 RUN，而是核对本 EX 已登记的可调范围**。落在范围内 → 新 RUN，属自由发挥；落不进去 → 以当前 EX 继续推进即违反规范，必须升到相应层级。

| 想改的东西 | 去哪一层 | 要留什么记录 |
| --- | --- | --- |
| 学习率、种子、微批、重试、消融开关 | **不升层**，新 RUN | 逐项取值写进 `RUN-xxx_hypothesis.md` |
| 算法核心、总体假设、判定标准、固定配置 | **新 EX** | 收束旧 EX → 登记 演变记录（「上一轮结果 → 本轮要问什么」） |
| 数据、划分、评分口径 | **新 BM** | 演变记录 + 新版本定义页 |
| 核心科学问题变化 | **新 INV** | 写 INV 进展页和 演变记录，说明新问题依据、旧方向去留 |
| 测的任务本身变了 | **新 TASK** | 演变记录 + 任务定义页 |
| 还不知道该测什么任务 | **新 TASK**（登记「找任务」这件事） | 研究问题写「哪一个任务值得做」，候选按 BM 登记 |

**只有 EX 已登记的可调项能自由发挥，其余一律要留痕。**

## 阅读顺序

| 想干什么 | 读哪份 |
| --- | --- |
| 照着模板新建或补写项目文件 | [模板与写法](references/templates.md) |
| 知道每次落盘要过哪些检查（**先读这份**） | [使用规范](references/norm.md) |
| 规划、分析或续做实验 | [AI 迭代判断](references/iteration.md) |
| 确认前端渲染是否正常、怎么启动 | [前端](references/frontend.md) |

细则分散在其余 reference 里，按上面四份里的引用进：目录与编号见 [registry.md](references/registry.md)，结果页写法见 [writing.md](references/writing.md)，图谱字段与连边见 [graph.md](references/graph.md)，时间轴与回流见 [timeline.md](references/timeline.md)，登记目录与文档图 URL 见 [dashboard.md](references/dashboard.md)，基准准入见 [benchmark_intake.md](references/benchmark_intake.md)。

接手已有项目时，先定位项目当前状态，再按请求进入对应流程。只查看前端时直接读[前端](references/frontend.md)。
