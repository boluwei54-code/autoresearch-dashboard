# RUN-001 假设与验证

**模拟教学案例（合成）。** 本文件是 BM-001_v1 EX-001 的 RUN-001 假设文档。

## 本次检验与总体假设的关系

检验 [EX-001 总体假设](../EX-001_progress.md)：候选排序/内部对照能否提高同一冻结集合评测上的集合 EM。本次是**原始对照**，其余固定。

## 子假设

**EX-001-HY-001。** 参照条件在同一分母（115）上取得 21/115；若该改动有效，新增正确数减退步数应至少为 4。

## 事前判定（可复算）

- 用 [逐样本配对结果](paired_results.csv) 复算：新增 = `baseline_correct=0 且 candidate_correct=1` 的行数；退步 = `baseline_correct=1 且 candidate_correct=0` 的行数；净增 = 新增 − 退步，分母 115。
- 净增 ≥4 判为支持；净减判为反驳；其余记证据不足。

## 模型、环境与配置

使用冻结集合评测的 115 个模拟编号样本，比较同一批编号上的两组判定。固定输入范围、评分程序和分母，按编号排序后做逐样本配对。所有指标及证据为合成演示数据；本教学 RUN 以固定模拟输出复盘，未加载基模或 checkpoint。

## 机制（含公式）

集合输出先由行间打分得到候选函数排序，再按阈值取集合：

$$x_i=\operatorname{mean}_{t\in I_i}h_t,\quad s_{ij}=\frac{q_i^{\top}k_j}{\sqrt r}$$

$$\hat S=\{i:\max_{j\in V_i}s_{ij}\ge\tau\}$$

公式块对照实现变量名：$s_{ij}$ 对应 `adapter.score(x)`，集合阈值 $\tau$ 对应 `select.threshold(s)`，集合输出 $\hat S$ 对应 `candidate_ids`。

查看：[本轮进展](../EX-001_progress.md) ｜ 运行记录：[RUN-001](RUN-001_record.md)
