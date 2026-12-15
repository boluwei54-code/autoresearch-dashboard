# RUN-001 假设与验证

**模拟教学案例（合成）。** 本文件是 BM-001_v2 EX-003 首个 RUN（RUN-001）的假设文档。

## 本次检验与总体假设的关系

检验 [EX-003 总体假设](../EX-003_progress.md)：分组阈值在重采样下是否稳定。本次只改变**阈值边界预检**，其余固定。

## 子假设

**EX-003-HY-01。** 在阈值边界预检下，参照条件在同一分母上取得 34/60；若有效，新增正确数减退步数应至少为 4（分母 60）。

## 事前判定（可复算）

- 用 [逐样本配对结果](paired_results.csv) 复算：新增正确 = `baseline_correct=0 且 candidate_correct=1` 的行数；退步 = `baseline_correct=1 且 candidate_correct=0` 的行数；净增 = 新增 − 退步，分母 60。
- 净增 ≥4 判为支持；净减判为反驳；其余记证据不足。

## 模型、环境与配置

使用冻结对照集 file-strata 的 60 个编号样本（`file-strata-001`…`file-strata-060`），比较同一批编号上的两组判定。固定输入范围、评分程序和分母，按编号排序后做逐样本配对。所有指标及证据为合成演示数据；本教学 RUN 以固定模拟输出复盘，未加载基模或 checkpoint。

## 机制（含公式）

行向量 $x_i=\operatorname{mean}_{t\in I_i}h_t$；$s_{ij}=q_i^{\top}k_j/\sqrt r$；判定 $\hat y=\texttt{review}\iff \max_i s_i \ge \tau$。本次在阈值边界 $\tau\pm\epsilon$ 附近做预检，检查落在边界带内的样本在重采样下是否翻转：

$$\mathcal B=\{i:\ |\max_j s_{ij}-\tau|\le \epsilon\},\qquad \text{稳定率}=\frac{|\{i\in\mathcal B:\ \hat y_i\ \text{不变}\}|}{|\mathcal B|}$$

公式块对照实现的变量名：$s_{ij}$ 对应 `adapter.score(x)`，阈值边界预检对应 `calibrate.boundary_check(s, tau, eps)`。

查看：[本轮进展](../EX-003_progress.md) ｜ 运行记录：[RUN-001](RUN-001_record.md) ｜ 基线：[结果](../../../baselines/baseline_results.md)
