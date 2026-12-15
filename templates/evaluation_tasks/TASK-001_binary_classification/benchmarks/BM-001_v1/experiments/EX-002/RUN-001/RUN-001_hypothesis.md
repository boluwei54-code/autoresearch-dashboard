# RUN-001 假设与验证

**模拟教学案例（合成）。** 本文件是 EX-002 首个 RUN（RUN-001）的假设文档。

## 本次检验与总体假设的关系

检验 [EX-002 总体假设](../EX-002_progress.md)：保留行自身表征能否提高同一冻结对照集上的分类准确率。本次只改变**固定残差权重**（$\rho$ 取固定值），其余固定。机制定义见 [EX-002 算法](../EX-002_algorithm.md)。

## 子假设

**EX-002-HY-01。** 加入固定残差权重的自身项后，参照条件在同一分母上取得 33/60；若有效，新增正确数减退步数应至少为 4（分母 60）。

## 事前判定（可复算）

- 用 [逐样本配对结果](paired_results.csv) 复算：新增正确 = `baseline_correct=0 且 candidate_correct=1` 的行数；退步 = `baseline_correct=1 且 candidate_correct=0` 的行数；净增 = 新增 − 退步，分母 60。
- 净增 ≥4 判为支持；净减判为反驳；其余记证据不足。

## 模型、环境与配置

使用冻结对照集的 60 个编号样本（`file-dev-001`…`file-dev-060`），比较同一批编号上的两组判定。固定输入范围、评分程序和分母，按编号排序后做逐样本配对。所有指标及证据为合成演示数据。本教学 RUN 以固定模拟输出复盘，未加载基模或 checkpoint。

## 机制（含公式）

$h_{\ell,t}$ 为第 $\ell$ 层第 $t$ 个 token 的隐藏向量，$I_i$ 为第 $i$ 行映射到的有效 token 集合。行向量 $x_i=\operatorname{mean}_{t\in I_i}h_t$；$q_i=Qx_i$、$k_j=Kx_j$、$v_j=Vx_j$；$s_{ij}=q_i^{\top}k_j/\sqrt r$；$a_{ij}=e^{s_{ij}}/\sum_{k\in V_i}e^{s_{ik}}$；$\delta_i=O\sum_{j\in V_i}a_{ij}v_j$。本次写回保留行自身表征：$h'_t=h_t+\rho W_{\rm self}x_{i(t)}+(1-\rho)\delta_{i(t)}$，本次取固定 $\rho$。总损失 $\mathcal L=\mathcal L_{\rm answer}+0.1\,\mathcal L_{\rm rank}$。

公式块对照实现的变量名：$x_i$ 对应 `row_mean(h, I)`，$q_i/k_j/v_j$ 对应 `adapter.query(x)` / `adapter.key(x)` / `adapter.value(x)`，$\delta_i$ 对应 `adapter.writeback(a, v)`，$\rho W_{\rm self}x_i$ 对应 `adapter.self_term(x, rho)`。

查看：[本轮进展](../EX-002_progress.md) ｜ 算法：[EX-002 算法](../EX-002_algorithm.md) ｜ 运行记录：[RUN-001](RUN-001_record.md)
