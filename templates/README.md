# 七天的科研迭代示例

导航名称：教学示例工作区

这是一份供开源演示的合成科研工作区。时间轴覆盖 **2026 年 11 月 27 日至 12 月 8 日**，包含四个测评任务。共 8 版 Benchmark、17 个 EX、47 个 RUN。

**所有文件讲同一个项目、同一组数字、同一套公式符号。** 从 INV 逐层看到 RUN，引用完全对得上——这是刻意的：**示例的厚度就是正式文档的下限**。

## 工作区结构

```text
research_question.md
compute_resources.md
benchmark_catalog/
  benchmark_catalog.md
  DATA-002/v1/{manifest.json, validation_index.csv}
evaluation_tasks/
  evaluation_task_index.md
  TASK-001_binary_classification/           # 2026-11-27 ~ 11-29
    benchmarks/
      BM-001_v1/
      BM-001_v2/
  TASK-002_function_selection/              # 2026-12-01 ~ 12-06
    benchmarks/
      BM-001_v1/ … BM-001_v5/
  TASK-003_task_survey/                     # 2026-12-07（调研 TASK）
    benchmarks/BM-001_v1/experiments/EX-001/RUN-001/ RUN-002/
  TASK-004_patch_localization/              # 2026-12-08 起
    benchmarks/
      BM-001_v1/                            # 调研 Benchmark
        experiments/EX-001/RUN-001/ RUN-002/
```

每版正式 Benchmark 下都有 `baselines/` 与 `experiments/`。实验按 EX 编号展开，单次运行的假设、记录和桥放在对应 RUN 目录。`EX-xxx_algorithm.md` 在需要完整数学定义时另放。

所有 RUN 必须归属 INV → TASK → BM → EX → RUN。纯讨论、选题和决策留在 INV。实际筛查或试跑须定义任务、核查口径和实验方法，再在 EX 下登记 RUN。禁止跳层。

## 分阶段读法

| 阶段 | 从哪里看 | 在图上会看到什么 |
| --- | --- | --- |
| 11 月 27–29 日 | [文件复核初版](evaluation_tasks/TASK-001_binary_classification/benchmarks/BM-001_v1/benchmark_definition.md) | 试跑失败、工程修复、独立验证、EX 切换 |
| 11 月 29 日–12 月 1 日 | [文件复核第二版](evaluation_tasks/TASK-001_binary_classification/benchmarks/BM-001_v2/benchmark_definition.md) | Benchmark 更换后重新建立基线 |
| 12 月 1–3 日 | [函数选择初版](evaluation_tasks/TASK-002_function_selection/benchmarks/BM-001_v1/benchmark_definition.md) | 从文件标签走到函数选择代理测评 |
| 12 月 3–6 日 | [函数选择第二版](evaluation_tasks/TASK-002_function_selection/benchmarks/BM-001_v2/benchmark_definition.md) | 困难样本验证、预检扩展版、同日回切、机制复验 |
| 12 月 7 日 | [任务调研（调研 TASK）](evaluation_tasks/TASK-003_task_survey/TASK-003_definition.md) | 按 BM 和 EX 记录调研执行 |
| 12 月 8 日 | [行段定位（调研 Benchmark）](evaluation_tasks/TASK-004_patch_localization/benchmarks/BM-001_v1/benchmark_definition.md) | 按 BM 和 EX 记录调研执行 |

## 示例里刻意写全的东西

读这套示例时，注意下面几处是**正式文档也必须有的**，不是可选装饰：

1. **机制写成可对照实现的公式**。见 [EX-002 算法](evaluation_tasks/TASK-002_function_selection/benchmarks/BM-001_v2/experiments/EX-002/EX-002_algorithm.md)：张量维度、投影、掩码、归一化分母、残差、训练目标、参数量统计，并在公式旁标注对应的代码变量（如 $q_i$ 对应 `adapter.query(x)`）。
2. **每个数字带分母**。写 `27/40`、`16/99`，不写孤立的百分比。不同分母、不同提示、不同基模的数字**并列不相减**，并显式标注口径。
3. **事前判定可复算**。见 [RUN-001 假设](evaluation_tasks/TASK-001_binary_classification/benchmarks/BM-001_v1/experiments/EX-001/RUN-001/RUN-001_hypothesis.md)：写明长文件组至少净增 4/40、短文件组净减至多 1/40，事后直接对照，不把事后解释回填成旧规则。
4. **失败照实记录**。见 [失败试跑](evaluation_tasks/TASK-001_binary_classification/benchmarks/BM-001_v1/experiments/EX-001/RUN-001/RUN-001_record.md)：第 7 份显存不足，只产出 6/12，保留为未完成且不报准确率。
5. **设计约束与实验概况同一份文件**。见 [实验概况](evaluation_tasks/TASK-001_binary_classification/benchmarks/BM-001_v1/experiments/experiment_overview.md)：先写设计约束（基模、范式、组件位置、层放置、预算），再写实验概况（基准范围、已实测多轮表、计划单列）。
6. **图谱字段只出现在该出现的地方**。`导航名称`／`状态` 写在节点主文档页首；**只有 RUN 记录**写 `时间`（实际开始日）＋`时间性质：运行开始`＋`时间依据`；TASK、BM、EX 的日期由下属 RUN 推导，不自己写。桥文件写 `关系` 与 `承接节点`。
7. 所有 RUN 必须归属 INV → TASK → BM → EX → RUN。纯讨论、选题和决策留在 INV。实际筛查或试跑须定义任务、核查口径和实验方法，再在 EX 下登记 RUN。禁止跳层。

## 图上能看到什么

在面板打开此目录后，将日期定位到 **2026-11-27**。点 TASK → Benchmark → EX 展开 RUN。封面视图展开 TASK-002 → BM-001_v2 → EX-002，能看到从融合对照、调权重到消融和独立复核及最终冻结的多次 RUN。Benchmark 层可见换版切换边，点击边可读到对应依据。

详细写法见 目录、编号与写作约束（`../references/registry.md`）。
