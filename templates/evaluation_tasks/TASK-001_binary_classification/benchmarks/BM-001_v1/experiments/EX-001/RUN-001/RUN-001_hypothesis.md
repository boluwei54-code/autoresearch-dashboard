# 运行假设与算法

**模拟教学案例（合成）。** 本文件是 EX-001 首个 RUN（RUN-001）的假设文档，与 [运行记录](RUN-001_record.md) 配对。

## 本次检验与总体假设的关系

参见 [本轮总体假设](../EX-001_progress.md)。本 RUN 只确认参考实现能跑通长输入，属于工程试跑，**不判定分类提升**。准确率由后续正式验证给出。

## 子假设

**EX-001-HY-01。** 在保持 LoRA、SFT 与完整输入的前提下，每层加入可训练的行间信息聚合。候选与基线共用训练划分、评测划分和输出协议；候选可训练参数 126M，低于该基模的 150M 上限。发现集上固定基线的长文件正确数为 25/40、短文件 33/40；文件难度与长度可能同时变化，这条观察只能用来提出假设。

## 事前判定（可复算）

- **支持门槛：** 独立验证集长文件组至少净增 4/40，且短文件组净减至多 1/40。两条同时满足才继续扩大验证。
- **反驳条件：** 若长文件组出现净下降，且配置与可比性检查通过，本配置的预期方向被反驳。
- **其余：** 记为证据不足。
- **工程与正式分离：** 试跑（RUN-001、RUN-002）只验证工程入口；正式比较只使用预先冻结的配置（RUN-003）。净增按 40 的分母逐份配对计算：净增 = 新增答对数 − 退步数。

## 模型、环境与配置

本教学 RUN 使用固定模拟输出复盘，实际未加载基模或 checkpoint，也没有 GPU、混合精度或随机种子。复盘程序使用 Python 3 标准库。样本索引与预测路径见 [运行记录](RUN-001_record.md)。

## 机制（含公式）

以下是该虚构候选的逐层行间聚合示意。$h_{\ell,t}$ 是第 $\ell$ 层第 $t$ 个 token 的隐藏向量，$I_i$ 是原始第 $i$ 行映射到的有效 token 集合，$r$ 为投影秩（行宽）。

$$x_i=\operatorname{mean}_{t\in I_i}h_t,\quad q_i=Qx_i,\ k_j=Kx_j,\ v_j=Vx_j$$

$$s_{ij}=\frac{q_i^{\top}k_j}{\sqrt r},\qquad a_{ij}=\frac{e^{s_{ij}}}{\sum_{k\in V_i}e^{s_{ik}}},\qquad \delta_i=O\!\!\sum_{j\in V_i}a_{ij}v_j$$

$V_i$ 为行 $i$ 可见的前序行集合（因果掩码）；空集跳过写回，此时 $\delta_i=0$。返回主干的写回为 $h'_t = h_t + \delta_{i(t)}$。训练目标为答案位的负对数似然：

$$\mathcal L=\operatorname{mean}_{t\in\text{答案}}\bigl[-\log p_\theta(y_t\mid \text{输入}, y_{<t})\bigr]$$

公式块对照实现的变量名：$x_i$ 对应 `row_mean(h, I)`，$q_i/k_j/v_j$ 对应 `adapter.query(x)` / `adapter.key(x)` / `adapter.value(x)`，$\delta_i$ 对应 `adapter.writeback(a, v)`。$Q,K,V\in\mathbb R^{r\times d}$、$O\in\mathbb R^{d\times r}$，每层新增 $4dr$ 个权重（无偏置）。L 形矩阵须符合相应基模预算。先验收维度、空行、无可用邻域和等价批处理，再做正式对照。

查看：[本轮进展](../EX-001_progress.md) ｜ 运行记录：[RUN-001](RUN-001_record.md) ｜ 基线：[结果](../../../baselines/baseline_results.md)
