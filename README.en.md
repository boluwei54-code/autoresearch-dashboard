<p align="center"><a href="README.md">简体中文</a> · <strong>English</strong></p>

![CS-RSI — AutoResearch with a dashboard](docs/cs-rsi.png)

**CS-RSI is a Codex skill for computer science research, paired with a local experiment dashboard.** Record a hypothesis and a decision rule before each run. Save the outcome and the next decision afterward. When you start a new session, the project files tell you why a benchmark changed, which control challenged a hypothesis, and what is still running.

[Quick start](#quick-start) · [Use the skill](#use-the-skill) · [Deployment guide in Chinese](visualization/README.md)

## Dashboard

[![Research timeline with six runs under one experiment](docs/dashboard-timeline.png)](docs/dashboard-timeline.png)

The example shows six runs on the same day. Blue bars represent work. Select an orange diamond to read the reasoning behind a change. The dashboard and bundled example records are in Chinese.

## What you can track

- **Research history.** Follow an investigation through its evaluation tasks, benchmarks, experiments, and individual runs. Expand a bar to see the next level or select a name on the left to read its Markdown record.
- **Decisions.** Trace a change back to the evidence that motivated it. Follow parallel branches, see where their results come together, or inspect a return to an earlier approach.
- **Local records.** Keep hypotheses, results, and per-sample tables in your project directory. The Go server reads registered directories. A local SQLite database stores the project list.

## Quick start

You need Git, Go 1.24 or later, and a C compiler. On macOS or Linux, run the following commands to explore the bundled example.

```sh
git clone https://github.com/boluwei54-code/autoresearch-dashboard.git CS-RSI
cd CS-RSI
./visualization/cs-rsi register --name "Example project" "$PWD/templates"
./visualization/cs-rsi serve
```

Open the [local dashboard](http://127.0.0.1:8765) and select **Example project**. To view your own research, run the registration command again with a different name and the absolute path to your research directory.

## Use the skill

Install the repository as a Codex skill under the name `CS-RSI`. Keep your research files outside the skill directory. Start a session in your project and try this prompt:

> $CS-RSI Read the latest experiment records. Summarize what the evidence supports, list unfinished runs, and propose one controlled test with a decision rule. Wait for my review before launching it.

See [SKILL.md](SKILL.md) for the entry point, the [iteration guide](references/iteration.md) for when to write results, and the [directory guide](references/registry.md) for where they belong.

With Node.js installed, validate the example from the repository root:

```sh
node visualization/scripts/validate_graph.mjs templates --strict
```

Replace `templates` with your research directory to check your own records.
