# 参考示例写项目文件


## 模板目录的组织结构

`templates/` 是一套**填好的完整科研案例**，也是写正式文件时的唯一参照。**所有项目文件必须按模板的结构写，不自行发明文件类型或章节。** 目录按科研的五层组织，和正式项目一一对应：

```
templates/
├── investigations/INV-001/INV-001_progress.md  研究议题
├── research_question.md            研究问题（根，一份）
├── compute_resources.md            服务器、模型与授权边界（根，一份）
├── benchmark_catalog/
│   └── benchmark_catalog.md        候选数据总库（每条 DATA 一版）
└── evaluation_tasks/
    ├── evaluation_task_index.md    任务索引（跨 TASK 的任务表）
    ├── TASK-NNN_<名称>/             一个测评任务
    │   ├── TASK-NNN_definition.md      任务定义（主文档）
    │   ├── TASK-NNN_evolution.md       任务演变（桥：含父方案启动）
    │   └── benchmarks/
    │       ├── benchmark_index.md      本任务的版本索引
    │       └── BM-NNN_vN/              一个基准版本
    │           ├── benchmark_definition.md   版本定义（主文档）
    │           ├── benchmark_evolution.md    版本演变（桥：非首版才有）
    │           ├── baselines/
    │           │   ├── baseline_registry.md  对照方法登记
    │           │   └── baseline_results.md   基线结果（分子分母）
    │           └── experiments/
    │               ├── experiment_overview.md  设计约束 + 实验概况
    │               └── EX-NNN/               一轮实验
    │                   ├── EX-NNN_progress.md     本轮进展（主文档）
    │                   ├── EX-NNN_algorithm.md    本轮算法与公式
    │                   ├── EX-NNN_decision.md     决策（桥：含父方案启动）
    │                   ├── SWITCH-NNN.md          切换/回切记录（按需）
    │                   └── RUN-NNN/              一次实际执行
    │                       ├── RUN-NNN_record.md       运行记录（主文档，含开始时刻）
    │                       ├── RUN-NNN_hypothesis.md   假设与事前判定
    │                       └── RUN-NNN_reflection.md   反思（桥：有承接时才有）
            └── RUN-NNN_hypothesis.md
```

所有 RUN 必须归属 INV → TASK → BM → EX → RUN。纯讨论、选题和决策留在 INV。实际筛查或试跑须定义任务、核查口径和实验方法，再在 EX 下登记 RUN。禁止跳层。

**「主文档」是每个节点的锚点**：目录下必须有它，桥文件都指向它，图谱节点也由它代表。上面标了「主文档」的那几份缺一不可。

**五层各有职责**：INV 定「为什么研究」，TASK 定「测什么」，BM 定「用什么数据、怎么判分」，EX 定「本轮试什么机制」，RUN 记「这一次实际怎么跑的」。想改哪一层的内容，就写哪一层的文件，别写错层。

`templates/` 里的示例**讲同一个项目、同一组数字、同一套符号**，从 INV → TASK → BM → EX → RUN 逐层看下来引用完全对得上。写文件前，先从下面的表找到同类示例，再读真实项目里相邻的索引、上游定义和已有证据。遵循实际项目的文件命名、编号及约束。已有同名文档时按原结构更新对应条目；新建时沿用同类示例的**章节配方与证据粒度**——**示例的厚度就是下限，不得比示例更薄**。

示例中的公式一律用 LaTeX（行内 `$...$`、独立 `$$...$$`）。符号约定见各示例：隐藏向量 $h_{\ell,t}$、行向量 $x_i$、行投影 $q_i,k_j,v_j$、打分 $s_{ij}$、归一化权重 $a_{ij}$、行写回 $\delta_i$、组间分差 $g(A,B)$、排序损失 $\mathcal L_{\rm rank}$、总损失 $\mathcal L$、参数量 $P$。**公式块下方要说明它与代码变量的对应**，例如「$q_i$ 对应 `adapter.query(x)`」。

| 要写的文件 | 参考哪篇 | 章节配方与使用要点 |
| --- | --- | --- |
| `research_question.md` | [研究问题](../templates/research_question.md) | 课题 / 研究问题 / 想验证的主张 / 当前证据与结论边界。一级标题写「研究问题」，课题写在正文。写清用户确认的问题、主张、代理指标及结论范围。 |
| `benchmark_catalog/benchmark_catalog.md` | [候选数据总库](../templates/benchmark_catalog/benchmark_catalog.md) | 每条 DATA：编号+名称 / 来源 / 版本 / 许可 / 划分表 / 校验摘要 / 适用条件与限制。核实来源与可用字段，**不把候选数据写成已采用**。 |
| `evaluation_task_index.md` 和任务定义 | [任务索引](../templates/evaluation_tasks/evaluation_task_index.md)、[TASK-002 定义](../templates/evaluation_tasks/TASK-002_function_selection/TASK-002_definition.md) | 索引：任务表（任务/时段/评测目标）+ 演变链接。任务定义：输入输出评分分母表 / 为什么采用这一任务 / 与研究问题的关系 / 本任务的基准表 / 实验与汇报边界。 |
| `TASK-xxx_evolution.md` | [TASK-002 任务演变](../templates/evaluation_tasks/TASK-002_function_selection/TASK-002_evolution.md) | 上一任务留下了什么（**含证据与分母**）/ 为什么新开 / 输入输出评分对比表 / 承接关系。桥文件：首项 TASK 写议题方案起点。 |
| 任务的 `benchmark_index.md` 和版本定义 | [任务基准索引](../templates/evaluation_tasks/TASK-001_binary_classification/benchmarks/benchmark_index.md)、[基准定义](../templates/evaluation_tasks/TASK-001_binary_classification/benchmarks/BM-001_v1/benchmark_definition.md) | 索引：版本表 / 为什么建立或更换（表：版本/范围/理由）/ 后续换版记录要求。版本定义：数据与划分表 / 评分与失败口径 / 采用理由 / 使用的数据文件。 |
| `benchmark_evolution.md` | [BM-001_v2 版本演变](../templates/evaluation_tasks/TASK-001_binary_classification/benchmarks/BM-001_v2/benchmark_evolution.md) | 上一版的范围与得失（**含分母、失败**）/ 本版改了划分／评分／数据版本的哪一项及依据。桥文件：本 TASK 首版不建。 |
| `baseline_registry.md` 与 `baseline_results.md` | [基线登记](../templates/evaluation_tasks/TASK-001_binary_classification/benchmarks/BM-001_v1/baselines/baseline_registry.md)、[基线结果](../templates/evaluation_tasks/TASK-001_binary_classification/benchmarks/BM-001_v1/baselines/baseline_results.md) | 登记：候选表（方法/实现版本/预算/可比性）/ 数据与配置来源 / 冻结说明。结果：按组结果表（方法/指标/**分子分母**/失败/状态）+ 口径说明 + **不可相减警告**。从原始结果汇总，不从印象汇总。 |
| `experiment_overview.md` | 模板 `…/BM-001_v1/experiments/experiment_overview.md` | 一份文件两节。**设计约束**：适用基模与训练范式 / 固定约束 / 可训练组件位置与层放置表 / 各基模预算与分母 / 可复现口径。**实验概况**：基准范围与阶段判断 / 已实测的多轮表「改变项／同口径证据／据此采取的动作」/ 计划与技术预检单列。 |
| `EX-xxx_progress.md` | [EX-001 进展](../templates/evaluation_tasks/TASK-001_binary_classification/benchmarks/BM-001_v1/experiments/EX-001/EX-001_progress.md) | 本轮总体假设 / **固定项与 RUN 可调范围（表）** / 本轮判断与结束条件 / 为什么做这轮 / 正式验证（表）/ 正确率之外的输出行为（表）/ 下一轮。每个 RUN 一行，说明它检验总体假设的哪一部分。 |
| `EX-xxx_algorithm.md` | [EX-002 算法](../templates/evaluation_tasks/TASK-002_function_selection/benchmarks/BM-001_v2/experiments/EX-002/EX-002_algorithm.md) | 归属 / 为什么做这一轮 / 假设与改动 / 对照和事前判定 / **机制（含 LaTeX 公式）** / 参数核算（表）/ 训练与梯度 / 推理与成本 / 验收与回退 / 执行状态。需要完整数学定义时另放此文件。 |
| `EX-xxx_decision.md` | [EX-002 决策](../templates/evaluation_tasks/TASK-001_binary_classification/benchmarks/BM-001_v1/experiments/EX-002/EX-002_decision.md) | 上一 EX 的结论与证据、本轮总体假设与结束条件、为什么换方向。桥文件：由 BM 发起时写方案起点。 |
| `RUN-xxx_hypothesis.md` | [RUN-001 假设与算法](../templates/evaluation_tasks/TASK-001_binary_classification/benchmarks/BM-001_v1/experiments/EX-001/RUN-001/RUN-001_hypothesis.md) | 本次检验与总体假设的关系 / 子假设 / **事前判定（可复算）** / 模型、环境与配置 / 机制（含公式）。写明对照、独立验证样本与先验判定标准。 |
| `RUN-xxx_record.md` | [失败试跑](../templates/evaluation_tasks/TASK-001_binary_classification/benchmarks/BM-001_v1/experiments/EX-001/RUN-001/RUN-001_record.md)、[修复复跑](../templates/evaluation_tasks/TASK-001_binary_classification/benchmarks/BM-001_v1/experiments/EX-001/RUN-002/RUN-002_record.md)、[正式验证](../templates/evaluation_tasks/TASK-001_binary_classification/benchmarks/BM-001_v1/experiments/EX-001/RUN-003/RUN-003_record.md) | 按运行类型选例：本次目的 / 实际配置（表）/ 与前次差异 / 状态 / 结果（表，含分母）/ 正确率之外的行为 / 代码与产物索引。失败照实记录。只有 RUN 记录在页首写开始日。 |
| `RUN-xxx_reflection.md` | [RUN-002 反思](../templates/evaluation_tasks/TASK-001_binary_classification/benchmarks/BM-001_v1/experiments/EX-001/RUN-002/RUN-002_reflection.md) | 上一轮的结果（**含分母**）/ 它排除了什么、留下什么不确定 / 因此本轮验证什么。桥文件：只在前一轮结果存在时写。 |
| `SWITCH-xxx.md` | 见[同层节点的切换与回切](graph.md#同层节点的切换与回切) | 切换日期 / 日内顺序 / 承接节点 / 切换理由。本次启用的目标目录内从 001 顺序编号。 |
| `compute_resources.md` | [资源文档](../templates/compute_resources.md) | 项目服务器表 / 凭据与工作目录 / 模型与基座表 / 资源约束与汇报口径 / 授权边界。用实际服务器别名、运行路径、环境和授权引用填写；**凭据只写引用位置，不写明文**。 |

### 从示例到正式文档

1. 把示例的**栏目、论证顺序和厚度**当作写法参考。用实际 TASK、BM 版本、EX 和 RUN 确定落盘位置。示例编号、样本数、数字、约束和结论都需要替换，**但章节不得少于示例**——示例有的节，正式文档都要有；缺失的节要写明为什么缺。
2. 区分三类内容。计划依据来自用户决定与已有证据；实际执行依据来自配置和日志；结果依据来自可复核的输出。缺项标明「待确认」「未运行」或「缺原始证据」，写明会影响哪个判断。**禁止以零代填**。
3. 每个数字写成分数形式（如 `27/40`），百分比紧随其后；不同分母、不同提示、不同基模的数字**并列不相减**，必须显式标注口径。
4. 写完检查索引条目、父记录和证据链接能否跳到项目内实际文件。修改已有文档时保留原始记录和事前判定条件。

例如，工程修复导致复跑时，先看 RUN-001 和 RUN-002 的区别。若某个实验已有 RUN-001，下次运行新建 `RUN-002/RUN-002_record.md`，链接实际失败的运行号，并写清改了什么、哪些一致性检查通过。随后在该实验的进展文档加一行。只有实际记录支持时，才写出相应的通过结论和样本数。

## 横向研究议题

先读 templates/investigations/INV-001/ 下的主文档和 DEC-001.md，照其标题、日期和相对链接登记。新 RUN 按 iteration.md 的「议题与决策」执行双向回写。同一决定可链接多个 TASK 和 BM，决策编号在每个议题内从 001 开始。
