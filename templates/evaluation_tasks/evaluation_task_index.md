# 测评任务约束与历程

导航名称：测评任务约束与历程

**合成教学示例。** 本页是任务总入口：写共同约束及每次演变的理由，并连接新旧任务。各任务的具体定义在各自目录。

## 共同约束

- 评分口径、失败处理、分母在**同一任务内固定**；量变或提示变化的成绩分开报告，不相减。
- 不同基模（不同规模、不同系列）的成绩**只并列，不相减**。
- 训练样本数不同的臂（如限长版对全量版）必须**单列**，不能视为同分母。
- 技术预检（跑通与否）**不构成准确率**。
- 代理任务的结果限定在该任务内，不外推到修复能力。

## 任务历程

| 任务 | 时段 | 评测目标 | 输出 | 主指标 |
| --- | --- | --- | --- | --- |
| [TASK-001 文件复核分类](TASK-001_binary_classification/TASK-001_definition.md) | 2026-11-27 ~ 11-29 | 判断长代码文件是否需要人工复核 | `review` / `no_review` | 准确率、复核类召回 |
| [TASK-002 函数选择](TASK-002_function_selection/TASK-002_definition.md) | 2026-12-01 ~ 12-06 | 从固定候选中定位最值得复核的函数 | 待修函数 ID 集合 | 集合完全匹配 EM |
| [TASK-003 任务调研](TASK-003_task_survey/TASK-003_definition.md)（**调研 TASK**） | 2026-12-07 | 找出下一个值得做的任务 | 候选表与选用结论 | 不适用（调研，无准确率） |
| [TASK-004 补丁行段定位](TASK-004_patch_localization/TASK-004_definition.md) | 2026-12-08 起 | 定位待修改的行段区间 | 行段区间 `起-止` | 与 gold 重叠 ≥ 1 行 |

## 为什么演变

[TASK-001](TASK-001_binary_classification/TASK-001_definition.md) 只回答"这个文件是否可疑"，**不回答"该改哪里"**，代理距离修复位置较远，无法用它选择与修复位置相关的方法。因此建立 [TASK-002](TASK-002_function_selection/TASK-002_definition.md)，把输出改为待修函数集合，使评分反映**位置选择**而不是整文件判断。

所有 RUN 必须归属 INV → TASK → BM → EX → RUN。纯讨论、选题和决策留在 INV。实际筛查或试跑须定义任务、核查口径和实验方法，再在 EX 下登记 RUN。禁止跳层。

演变理由详见 [TASK-002 任务演变](TASK-002_function_selection/TASK-002_evolution.md)、[TASK-003 任务演变](TASK-003_task_survey/TASK-003_evolution.md) 与 [TASK-004 任务演变](TASK-004_patch_localization/TASK-004_evolution.md)。

**承接关系**：TASK-001 的基线与评分口径**不作** TASK-002 的对照——输出形式不同，两者无法换算；TASK-002 另建独立基准，不沿用 TASK-001 的分数、标签或训练协议。TASK-003 是调研节点，没有准确率，其结论不出现在任何成绩表里。TASK-004 同样另建独立基准。
