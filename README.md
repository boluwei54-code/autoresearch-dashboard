<h1 align="center">自动科研迭代面板</h1>

<p align="center"><strong>面向计算机科学研究的自动迭代 Skill，配有科研可视化面板。</strong></p>

<p align="center">
  <a href="#快速开始">快速开始</a> ·
  <a href="#自动迭代技能">自动迭代技能</a> ·
  <a href="templates/README.md">十天示例</a> ·
  <a href="visualization/README.md">部署说明</a>
</p>

[![科研迭代面板预览，展示五版基准、五轮实验、八次运行和同日回切](https://raw.githubusercontent.com/boluwei54-code/autoresearch-dashboard/main/docs/dashboard.png)](docs/dashboard.png)

*十天合成科研示例。截图已展开到运行层。12 月 5 日的双向箭头展示了试用新基准后，当天回到冻结版本的过程。点击图片可查看原图。*

## 项目功能

适用于计算机科学领域中可通过实验验证的研究，包括算法、模型和系统评测。Skill 帮助研究者与智能体围绕基准、对照和结果推进实验，面板在时间轴上展示从测评任务到单次运行的迭代过程。

- **迭代面板。** 在同一张时间图上逐层展开测评任务、基准、实验和运行。点开节点读正文，点开箭头查承接和回切理由。
- **自动迭代技能。** 运行前写假设和判定标准，运行后把结果、失败和依据写回科研目录，再据此决定下一轮。
- **本地科研目录。** 用 Markdown 和逐样本表保存证据。Go 服务读取已登记的目录，项目列表存于本机 SQLite。

## 快速开始

需要 Go 1.24 或更新版本，以及本机 C 编译器。在仓库根目录运行：

```sh
./visualization/wblviz register --name "十天科研迭代示例" templates
./visualization/wblviz serve
```

打开[本地面板](http://127.0.0.1:8765)，选择「十天科研迭代示例」。将日期定位到 **2026 年 11 月 27 日**，依次展开 **TASK-002 → BM-001_v2 → EX-002**，再点「适应一屏」即可看到示例中的运行链。

## 自动迭代技能

将此仓库安装到 Codex 的技能目录，使用 [SKILL.md](SKILL.md) 声明的技能名调用。结合[迭代指南](references/iteration.md)和[目录规范](references/registry.md)，可以查看何时新建基准、实验或运行，以及各阶段应写回哪些文档。

使用 Node.js 校验示例目录：

```sh
node visualization/scripts/validate_graph.mjs templates
```
