---
name: wblreaserch
description: Use when planning, resuming, or reviewing a research project with a benchmark, baseline methods, hypothesis-driven experiments, and evidence records, or when registering its local research dashboard.
---

# WBL 科研协作

从用户指定的现有项目根目录开始。各科研分区以 Markdown 文件为正式记录。读项目的 AGENTS.md、研究问题和最近的实验决策，再定位对应证据。沿用现有目录及命名。项目记录留在各自工作区，skill 目录只存通用指南和展示工具。


## 科研任务完成条件

执行实验前先查[科研节点判断与必写文档](references/iteration.md#科研节点判断与必写文档)，按当前节点执行判断并回写。

1. **启动 RUN 后持续跟进。** 确认日志或产物持续推进后估算剩余耗时，调用等待工具等待剩余时间的一半，到时重新检查并估时。因可修复的执行脚本问题失败时，先写回失败证据，再修脚本、另开 RUN 重跑，并重复这套等待流程。详见[稳定运行、等待与重试](references/iteration.md#稳定运行等待与重试)。
2. **RUN 跑完或失败必须回写。** 更新 `RUN-xxx_record.md` 和 `EX-xxx_progress.md`。成功时写实际结果、分母、行为观察和证据。失败时写失败点、已完成进度、日志及处置。正式基线有更新时同时写回 `baseline_results.md`。**结果只写在聊天里不算完成。**
3. **EX 收束和实际切换必须留记录。** 在 `EX-xxx_progress.md` 写总体假设的判定、依据和下一步。实际承接、切换及回切按阶段表补对应的桥或切换记录。新开 EX 时先登记[固定项、RUN 可调范围与换 EX 条件](references/iteration.md#ex-固定项与-run-可调范围)，每次启动 RUN 前逐项核对。改变固定项或超出范围必须开新 EX。
4. **科研 Markdown 写入后必须校验。** 按[落盘后自检](references/registry.md#落盘后自检)对本轮写入的文件运行 `visualization/scripts/validate_graph.mjs`。发现错误就修正并重跑，交接时报告校验结果。

## 阅读顺序

1. **先建立工作区上下文。** 读 [科研目录、模板写作与前端展示](references/registry.md)，定位研究问题、任务、benchmark 版本、基线和当前实验。需要新建或补写时，从其中的「参考示例写项目文件」进入 [示例工作区](templates/README.md)，打开与目标文件对应的示例。用真实项目的编号、配置和证据填写。
2. **再判断本轮研究怎么推进。** 规划、分析或续做实验时读 [AI 迭代判断](references/iteration.md)。先看已有结果与对照，再写假设、验证方案和判定标准。按该文档各步的示例填写 RUN 内的假设和运行记录。每个 EX 根目录只保留一份进展文档，先写本轮总体假设、预期与结束条件，再汇总 RUN 的证据和决定理由。每个 RUN 说明检验的是总体假设的哪个子问题。沿用本轮机制的调参和排错使用新 RUN；改机制或假设开新 EX。区分实验支持、反驳和证据不足，并标记哪些决定已经由用户确认。每次自动迭代按第 1 步文档的「自动迭代中哪些节点必须连边」登记同层承接。实际切换或回切 TASK、Benchmark、EX 时，每次写一份切换记录。每次写入或修改科研 Markdown 后，按第 1 步的「落盘后自检」运行 `visualization/scripts/validate_graph.mjs`，修正错误并重跑。
3. **运行和记录证据。** 按第 2 步的运行前检查核对授权、版本、数据用途和对照条件。用第 1 步的数据目录与 RUN 代码规范登记数据版本、代码入口、配置、原始结果、失败和完整分母，再按第 1 步的「写给读者的三类结果页」写基线结果、本轮进展和实验概况。
4. **需要展示时。** 回到第 1 步文档的「登记科研目录与打开文档图」一节。收到登记请求时按该节执行持久登记，再进入目录卡查看 Markdown 连线图。进入或刷新研究历程时默认定位今天。图中 RUN 使用实际开始日，TASK、BM、EX 的跨度由下属 RUN 的开始日推导。

接手已有项目时，先定位项目当前状态，再按请求进入对应步骤。只查看前端时直接使用第 4 步。
