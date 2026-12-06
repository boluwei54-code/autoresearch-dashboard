# 候选数据集总库

## DATA-001 项目 C/C++ 开发数据

源项目有冻结 C/C++ train200 及 C/C++ dev60。dev60 可用于函数集合定位的开发评测。任务内的实际选用、版本、协议与历史分数见 [TASK-002 的 benchmark 索引](../evaluation_tasks/TASK-002_function_selection/benchmarks/benchmark_index.md)。

## DATA-002 模拟文件级复核分类集

供 TASK-001 演示，使用虚构文件 ID 与标签。登记示例见 [TASK-001 基准](../evaluation_tasks/TASK-001_binary_classification/benchmarks/BM-001_v1/benchmark_definition.md)。

### 文件索引

| 划分 | 项目路径 | 样本数 | 内容 |
| --- | --- | ---: | --- |
| 独立验证 | [validation_index.csv](DATA-002/v1/validation_index.csv) | 80 | 模拟样本 ID 与分组 |
| 版本清单 | [manifest.json](DATA-002/v1/manifest.json) | 80 | v1 范围及验证索引 SHA-256 |

此教学例提供独立验证索引和模拟预测产物。正式训练划分及原始文件不在示例包中。DATA-001 的实物沿用源项目历史位置，此模板只有文字示例，不登记未经确认的数据路径。
