<h1 align="center">自动科研迭代面板</h1>

<p align="center"><strong>面向计算机科学的自动科研迭代技能与可视化面板</strong></p>

<p align="center">
  <a href="#快速开始">快速开始</a> ·
  <a href="#自动迭代技能">自动迭代技能</a> ·
  <a href="visualization/README.md">部署说明</a>
</p>

[![科研迭代面板，展示研究议题、测评任务、基准、实验、运行与决策](https://raw.githubusercontent.com/boluwei54-code/autoresearch-dashboard/main/docs/dashboard.png)](docs/dashboard.png)

*蓝色条表示科研工作，橙色菱形表示决策。图中两组复核从同一起点分叉，随后汇合。*

## 项目功能

适用于计算机科学领域中可通过实验验证的研究，包括算法、模型和系统评测。Skill 帮助研究者与智能体围绕基准、对照和结果推进实验，面板在时间轴上展示从研究议题到单次运行的迭代过程。

- **迭代面板。** 在同一张时间图上逐层展开研究议题、测评任务、基准、实验和运行。点击橙色菱形查看承接、分叉、汇合与回切的依据。
- **自动迭代技能。** 运行前写假设和判定标准，运行后把结果、失败和依据写回科研目录，再据此决定下一轮。
- **本地科研目录。** 用 Markdown 和逐样本表保存证据。Go 服务读取已登记的目录，项目列表存于本机 SQLite。

## 快速开始

需要 Go 1.24 或更新版本，以及本机 C 编译器。在仓库根目录运行：

```sh
./visualization/wblviz register --name "科研模板示例" "$PWD/templates"
./visualization/wblviz serve
```

打开[本地面板](http://127.0.0.1:8765)，选择已登记的项目。点击卡片展开下一层，点击左侧名称阅读正文。

## 自动迭代技能

将此仓库安装到 Codex 的技能目录，使用 [SKILL.md](SKILL.md) 声明的技能名调用。结合[迭代指南](references/iteration.md)和[目录规范](references/registry.md)，可以查看何时新建基准、实验或运行，以及各阶段应写回哪些文档。

使用 Node.js 严格校验科研目录：

```sh
node visualization/scripts/validate_graph.mjs /path/to/research --strict
```
