# 科研可视化

- `frontend/` 存放浏览器页面、时间图与交互。
- `backend/` 存放 Go HTTP API、Markdown 读取和 SQLite 项目登记。
- `scripts/` 存放图谱校验器，与面板共用同一套图解析。
- `state/` 存放本机的 SQLite 登记库。项目正文仍保存在各自的科研目录里。

## 启动和登记

需要 Go 1.24+；SQLite 驱动通过 CGO 构建，需要本机 C 编译器。从 skill 根目录运行以下命令。

```sh
./visualization/wblviz register --name "项目名称" /path/to/research
./visualization/wblviz serve
node visualization/scripts/validate_graph.mjs /path/to/research
```

打开 http://127.0.0.1:8765/。已有 SQLite 库和项目编号沿用。运行器优先用 PATH 中的 Go，也可通过 `WBLVIZ_GO` 指定可执行文件。

## 分开运行前后端

可在两个终端分别执行：

```sh
./visualization/wblviz serve --api-only --port 8765 --allow-origin http://127.0.0.1:8766
./visualization/wblviz serve --frontend-only --port 8766
```

打开 http://127.0.0.1:8766/?api=http://127.0.0.1:8765 。后端只接受来自显式允许的本机 origin 的跨源读取。
