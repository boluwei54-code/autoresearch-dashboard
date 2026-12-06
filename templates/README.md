# 十天的科研迭代示例

这是一份供开源演示的合成科研工作区。时间轴覆盖 **2026 年 11 月 27 日至 12 月 6 日**，包含两个测评任务。共 7 版 Benchmark、17 个 EX、41 个 RUN，RUN 记录包含日期、对照和可复算的示例结果。

| 阶段 | 从哪里看 | 在图上会看到什么 |
| --- | --- | --- |
| 11 月 27–29 日 | [文件复核初版](evaluation_tasks/TASK-001_binary_classification/benchmarks/BM-001_v1/benchmark_definition.md) | 试跑失败、工程修复、独立验证、EX 切换 |
| 11 月 29 日–12 月 1 日 | [文件复核第二版](evaluation_tasks/TASK-001_binary_classification/benchmarks/BM-001_v2/benchmark_definition.md) | Benchmark 更换后重新建立基线 |
| 12 月 1–3 日 | [函数选择初版](evaluation_tasks/TASK-002_function_selection/benchmarks/BM-001_v1/benchmark_definition.md) | 从文件标签走到函数选择代理测评 |
| 12 月 3–6 日 | [函数选择第二版](evaluation_tasks/TASK-002_function_selection/benchmarks/BM-001_v2/benchmark_definition.md) | 困难样本验证、预检扩展版、同日回切、机制复验 |

在面板打开此目录后，将日期定位到 **2026-11-27**。点 TASK → Benchmark → EX 展开 RUN，封面视图展开 TASK-002 → BM-001_v2 → EX-002，能看到从融合对照、调权重到消融和独立复核及最终冻结的八次 RUN。在 Benchmark 层，12 月 5 日可以看到 v2 → v3 → v2 两条切换边。12 月 4 日还展示 v2 → v4 → v5 → v2 的连续诊断与回切。点击边可读到对应依据。

```text
research_question.md
compute_resources.md
benchmark_catalog/
evaluation_tasks/
  evaluation_task_index.md
  TASK-001_binary_classification/
    benchmarks/
      BM-001_v1/
      BM-001_v2/
  TASK-002_function_selection/
    benchmarks/
      BM-001_v1/
      BM-001_v2/
      BM-001_v3/
      BM-001_v4/
      BM-001_v5/
```

每版 Benchmark 下都有 `baselines/` 和 `experiments/`。实验按 EX 编号展开，单次运行的假设、运行记录和证据放在对应 RUN 目录。详细写法见 [目录、编号与写作约束](../references/registry.md)。
