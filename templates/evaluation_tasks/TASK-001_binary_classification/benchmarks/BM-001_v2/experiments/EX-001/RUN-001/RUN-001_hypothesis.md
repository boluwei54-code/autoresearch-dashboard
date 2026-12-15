# RUN-001 假设与验证

**模拟教学案例（合成）。** 本文件是 BM-001_v2 EX-001 首个 RUN（RUN-001）的假设文档。

## 本次检验与总体假设的关系

检验 [EX-001 总体假设](../EX-001_progress.md)：按长度分层校准能否提高同一冻结对照集上的分类准确率。本次只改变**原始权重**，其余固定。

## 子假设

**EX-001-HY-01。** 采用原始权重做长度分层校准后，参照条件在同一分母上取得 34/60；若有效，新增正确数减退步数应至少为 4（分母 60）。

## 事前判定（可复算）

- 用 [逐样本配对结果](paired_results.csv) 复算：新增正确 = `baseline_correct=0 且 candidate_correct=1` 的行数；退步 = `baseline_correct=1 且 candidate_correct=0` 的行数；净增 = 新增 − 退步，分母 60。
- 净增 ≥4 判为支持；净减判为反驳；其余记证据不足。

## 模型、环境与配置

使用冻结对照集 file-strata 的 60 个编号样本（`file-strata-001`…`file-strata-060`），比较同一批编号上的两组判定。固定输入范围、评分程序和分母，按编号排序后做逐样本配对。所有指标及证据为合成演示数据；本教学 RUN 以固定模拟输出复盘，未加载基模或 checkpoint。

## 机制（含公式）

行向量 $x_i=\operatorname{mean}_{t\in I_i}h_t$；$q_i=Qx_i$、$k_j=Kx_j$、$v_j=Vx_j$；$s_{ij}=q_i^{\top}k_j/\sqrt r$；$\delta_i=O\sum_{j\in V_i}a_{ij}v_j$。本轮把打分阈值按长度分层：设超长层阈值 $\tau_{\rm xl}$、普通长层阈值 $\tau_{\rm l}$，判定

$$\hat y=\begin{cases}\texttt{review}, & \max_{i}s_{i}\ge \tau_{\ell}\\ \texttt{no\_review}, & \text{否则}\end{cases},\qquad \tau_\ell=\begin{cases}\tau_{\rm xl},&\text{超长}\\ \tau_{\rm l},&\text{普通长}\end{cases}$$

公式块对照实现的变量名：$x_i$ 对应 `row_mean(h, I)`，$s_{ij}$ 对应 `adapter.score(x)`，分层阈值对应 `calibrate.length_thresholds(s, layer)`。

查看：[本轮进展](../EX-001_progress.md) ｜ 运行记录：[RUN-001](RUN-001_record.md) ｜ 基线：[结果](../../../baselines/baseline_results.md)
