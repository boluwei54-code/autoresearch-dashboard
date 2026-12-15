# 运行假设与算法

**模拟教学案例（合成）。** 本文件是 EX-001 正式验证 RUN（RUN-003）的假设文档。

## 本次检验与总体假设的关系

检验 [EX-001 总体假设](../EX-001_progress.md) 的正式效果：行间聚合是否在独立验证集上改善长文件分类、同时维持短文件表现。沿用 [RUN-001 的算法定义](../RUN-001/RUN-001_hypothesis.md)，并用 RUN-002 确认的微批 1、固定权重与分类阈值。

## 子假设

**EX-001-HY-02。** 在冻结配置下，行间聚合相对 LoRA 在独立验证集长文件组至少净增 4/40，短文件组净减至多 1/40。对照为 BL-001 LoRA，共用同一 80 份独立验证样本与同一阈值。

## 事前判定（可复算）

- 用 RUN-003 的 [逐文件配对结果](paired_results.csv) 复算：长组净增 = 新增答对数 − 退步数，分母 40；短组同理。
- 支持：长组净增 ≥4/40 且短组净减 ≤1/40。反驳：长组出现净下降且可比性检查通过。其余：证据不足。
- 发现集只用于提出假设，不并入独立验证集分母。

## 模型、环境与配置

本教学 RUN 使用固定模拟输出复盘，实际未加载基模或 checkpoint，也没有 GPU、混合精度或随机种子。复盘程序使用 Python 3 标准库。样本索引与预测路径见 [运行记录](RUN-003_record.md)。执行参数为 RUN-002 确认的微批 1。

## 机制（含公式）

沿用逐层行间聚合：$x_i=\operatorname{mean}_{t\in I_i}h_t$，$q_i=Qx_i$、$k_j=Kx_j$、$v_j=Vx_j$；$s_{ij}=q_i^{\top}k_j/\sqrt r$，$a_{ij}=e^{s_{ij}}/\sum_{k\in V_i}e^{s_{ik}}$，$\delta_i=O\sum_{j\in V_i}a_{ij}v_j$。行写回为 $h'_t=h_t+\delta_{i(t)}$，训练目标为答案位负对数似然。本次只对冻结配置做前向与评分，不做训练。

公式块对照实现的变量名：$x_i$ 对应 `row_mean(h, I)`，$q_i/k_j/v_j$ 对应 `adapter.query(x)` / `adapter.key(x)` / `adapter.value(x)`，$\delta_i$ 对应 `adapter.writeback(a, v)`。

查看：[本轮进展](../EX-001_progress.md) ｜ 运行记录：[RUN-003](RUN-003_record.md) ｜ 基线：[结果](../../../baselines/baseline_results.md)
