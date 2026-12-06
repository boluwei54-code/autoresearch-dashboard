# WBL Research

用时间轴和有向图浏览科研迭代。图谱按 TASK → Benchmark → EX → RUN 展开，点击箭头可以读到承接、切换或回切的理由。项目登记和解析在本机完成。

## 本地运行

需要 Go 1.24+ 和 C 编译器。启动后打开 [本地面板](http://127.0.0.1:8765/)。

```sh
./visualization/wblviz register --name "十天科研迭代示例" templates
./visualization/wblviz serve
```

可以从 TASK-002 → BM-001_v2 → EX-002 展开八次 RUN。12 月 4 日和 5 日有同日 Benchmark 回切。详见[十天合成示例](templates/README.md)。

```sh
node visualization/scripts/validate_graph.mjs templates
```

[目录与写作规范](references/registry.md) · [本地部署](visualization/README.md)
