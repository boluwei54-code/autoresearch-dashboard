<h1 align="center">Autoresearch Dashboard</h1>

<p align="center"><strong>A local research timeline and an agent skill for evidence-driven iteration.</strong></p>

<p align="center">
  <a href="#quick-start">Quick start</a> ·
  <a href="#agent-skill">Agent skill</a> ·
  <a href="templates/README.md">Example workspace</a> ·
  <a href="visualization/README.md">Deployment</a>
</p>

![Autoresearch Dashboard showing a ten-day timeline with five benchmark versions, two same-day switchbacks, and eight runs in the expanded experiment](docs/dashboard.jpg)

*The bundled synthetic workspace, expanded from TASK-002 through BM-001_v2 and EX-002 to RUN. The paired arrows on December 5 show a benchmark trial and its reversal.*

## What’s inside

- **Dashboard.** Explore tasks, benchmark versions, experiments, and runs on a single timeline. Open a node to read its Markdown record or click an arrow to see why the workflow moved or switched back.
- **Agent skill.** Define hypotheses, freeze comparison criteria, record the evidence from each run, and document the decision that starts the next experiment.
- **Local workspace.** Keep research records in Markdown. The Go server reads registered directories and stores the project list in a local SQLite database.

## Quick start

Requires Go 1.24+ and a C compiler for the SQLite driver. Run these commands from the repository root.

```sh
./visualization/wblviz register --name "Ten-day research example" templates
./visualization/wblviz serve
```

Open [the local dashboard](http://127.0.0.1:8765) and select **Ten-day research example**. To reproduce the screenshot, locate **2026-11-27**, expand **TASK-002 → BM-001_v2 → EX-002**, then choose **适应一屏**. The example spans November 27 through December 6, 2026.

## Agent skill

Install this repository as a skill in your agent’s configured skills directory, then invoke the name declared in [SKILL.md](SKILL.md). The skill covers what to write before a run, how to record failures and results, and when to open a new run, experiment, or benchmark version. The [iteration guide](references/iteration.md) and [workspace conventions](references/registry.md) explain how those records become timeline nodes and edges.

Validate the example or your own workspace with Node.js.

```sh
node visualization/scripts/validate_graph.mjs templates
```

## 中文说明

这是一个科研迭代面板和 Codex Skill。面板展示 TASK → Benchmark → EX → RUN 的时间线，箭头可以打开承接、切换和回切的理由。Skill 约定如何登记假设、评测口径、结果与下一轮决策。仓库内的[十天案例](templates/README.md)使用合成记录，包含可复算的逐样本示例。
