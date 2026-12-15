# 登记科研目录与打开文档图

收到「把某个目录登记到 wblreaserch」时，读取目录确认它包含约定的 Markdown。执行以下命令，用用户给的绝对路径替换示例路径。名称可选。工具按规范化绝对路径去重，同一目录重复登记会更新名称，并保留原项目编号。

```sh
./visualization/wblviz register --name "项目名称" /path/to/research
./visualization/wblviz serve
```

前端、Go 后端与本机登记库集中在 `visualization/`，启动与分开运行方法见[可视化说明](../visualization/README.md)。打开 `http://127.0.0.1:8765`。首页读取持久登记列表，点击项目卡打开文档图。若刚登记新项目，点击「刷新登记列表」。文档在打开项目或刷新浏览器时从原工作区读取。项目页直接显示时间图。点击节点展开下一层，点击上方对应的「查看正文」打开节点说明。正文中的相对 Markdown 链接可直接打开对应文档。

### 链接（可直接分享的 URL）

每篇文档都有稳定可寻址的 URL，格式为 `#<项目ID>/<文档在科研目录内的相对路径>`：

```text
http://127.0.0.1:8765/#2/research_question.md
http://127.0.0.1:8765/#2/evaluation_tasks/evaluation_task_index.md
http://127.0.0.1:8765/#2/evaluation_tasks/TASK-001_function_selection/benchmarks/BM-001_v1/baselines/baseline_results.md
```

- 用户要求「给我某个文件的链接」时，按其相对路径拼出该 URL；项目 ID 从首页登记卡片或 `GET /api/workspaces` 取。
- 只写 `#<项目ID>`（不带文档路径）会在该项目打开默认文档（通常为 `research_question.md`）。
- 路径不存在或不属于该项目时回退到默认文档，并在状态栏提示「未找到该文档」。
- 正文里的相对 Markdown 链接会渲染成同样的 URL，因此文中索引也能直接对应到 URL；`Cmd/Ctrl+点击`按浏览器默认行为在新标签打开，左键点击则在本页跳转。
- 界面上的「复制当前链接」按钮复制当前文档的 URL。
- 地址栏变化会触发路由，浏览器前进/后退可用。

登记保存在 skill 的 `state/workspaces.sqlite3`，其中只有目录路径、显示名称和项目 ID。数据库与项目 Markdown 分开保存。工具只对本机提供展示和读取，不提供网页写入接口。
