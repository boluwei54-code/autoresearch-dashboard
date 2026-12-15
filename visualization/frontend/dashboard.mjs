import { buildResearchGraph, createTimeline } from "./research-graph.mjs";
const rootDocuments = new Map([
  ["research_question.md", "研究问题"],
  ["benchmark_catalog.md", "候选数据集"],
  ["benchmark_catalog/benchmark_catalog.md", "候选数据集"],
  ["compute_resources.md", "资源"],
]);

const sections = new Map([
  ["investigations", "研究议题"], ["questions", "研究问题"], ["benchmarks", "候选数据集"], ["evaluation_tasks", "测评任务"], ["methods", "方法与对标"],
  ["constraints", "自迭代约束"], ["experiments", "实验与运行"], ["analyses", "结果分析"],
  ["hypotheses", "假设与检验"], ["decisions", "研究决策"], ["resources", "资源"],
]);

export function documentPath(relativePath) {
  const [, section, ...parts] = relativePath.split("/");
  const path = [section, ...parts].join("/");
  if (rootDocuments.has(path)) return path;
  if (!parts.length && rootDocuments.has(section)) return section;
  return sections.has(section) && parts.at(-1)?.toLowerCase().endsWith(".md")
    ? [section, ...parts].join("/") : null;
}

// GitHub-style heading anchor: lowercase, drop punctuation, spaces to hyphens.
export function anchorId(text) {
  return String(text).replace(/`([^`]*)`/g, "$1").replace(/\*+/g, "").trim().toLowerCase()
    .replace(/[^\p{L}\p{N}_\-\s]/gu, "").replace(/\s+/g, "-").replace(/-{2,}/g, "-")
    .replace(/^-+|-+$/g, "");
}

// A `#fragment` addresses a heading inside the target document; it is not part of
// the document path. Resolving it as one would make the link unopenable.
export function resolveDocument(current, target) {
  if (/^[a-z][a-z\d+.-]*:|^\//i.test(target)) return null;
  const file = target.split("#")[0];
  if (!file) return current;
  const path = current.split("/").slice(0, -1);
  for (const part of file.split("/")) {
    if (part === "..") {
      if (!path.length) return null;
      path.pop();
    } else if (part && part !== ".") {
      path.push(part);
    }
  }
  return path.join("/");
}

// A stable, shareable link for one document inside a registered project:
//   #<projectId>/<documentRelativePath>
export function documentHref(projectId, documentRelativePath = "", view) {
  const path = "#" + encodeURIComponent(documentRelativePath ? `${projectId}/${documentRelativePath}` : String(projectId));
  return view ? path + "?view=" + encodeURIComponent(JSON.stringify(view)) : path;
}

export function parseLocation(hash) {
  const [path,query = ""] = (hash ?? "").replace(/^#/, "").split("?", 2);
  let raw;
  try { raw = decodeURIComponent(path); } catch { return null; }
  const slash = raw.indexOf("/");
  const projectId = slash < 0 ? raw : raw.slice(0, slash);
  const rest = slash < 0 ? "" : raw.slice(slash + 1);
  const cut = rest.indexOf("#");
  const state = {projectId, document: cut < 0 ? rest : rest.slice(0, cut)};
  if (cut >= 0) state.anchor = rest.slice(cut + 1);
  if (!/^\d+$/.test(projectId)) return null;
  const serialized = new URLSearchParams(query).get("view");
  if (serialized) {
    try {
      const view = JSON.parse(serialized);
      if (view && typeof view === "object" && !Array.isArray(view)) state.view = view;
    } catch { /* A damaged view can still open its project or document. */ }
  }
  return state;
}

function element(tag, value = "") {
  const node = document.createElement(tag);
  node.textContent = value;
  return node;
}

function plainClick(event) {
  return event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
}

function inline(node, text, follow) {
  const pattern = /\[([^\]]+)\]\(([^)]+)\)|`([^`]+)`|\*\*([^*]+)\*\*/g;
  let cursor = 0;
  for (const match of text.matchAll(pattern)) {
    node.append(text.slice(cursor, match.index));
    if (match[1]) {
      const destination = follow(match[2]);
      if (destination) {
        const link = element("a", match[1]);
        link.href = destination.href;
        if (destination.open) link.addEventListener("click", event => {
          if (!plainClick(event)) return;
          event.preventDefault();
          destination.open();
        });
        node.append(link);
      } else node.append(match[0]);
    } else node.append(element(match[3] ? "code" : "strong", match[3] ?? match[4]));
    cursor = match.index + match[0].length;
  }
  node.append(text.slice(cursor));
}

function markdown(source, follow) {
  const result = document.createDocumentFragment();
  const lines = source.split(/\r?\n/);
  const rich = (tag, text) => {
    const node = element(tag);
    inline(node, text, follow);
    return node;
  };
  const listItem = /^(?:([-+*])|(\d+)\.)\s+(.+)/;
  const cells = row => row.trim().replace(/^\||\|$/g, "").split("|").map(cell => cell.trim());
  for (let index = 0; index < lines.length; index++) {
    const line = lines[index];
    if (!line.trim()) continue;
    const heading = /^(#{1,6})\s+(.+)/.exec(line);
    const item = listItem.exec(line);
    if (/^```/.test(line)) {
      const code = [];
      while (++index < lines.length && !/^```/.test(lines[index])) code.push(lines[index]);
      const block = element("pre");
      block.append(element("code", code.join("\n")));
      result.append(block);
    } else if (heading) {
      const node = rich("h" + heading[1].length, heading[2]);
      node.id = anchorId(heading[2]);
      result.append(node);
    } else if (item) {
      const tag = item[1] ? "ul" : "ol";
      const list = element(tag);
      let child = item;
      while (child && Boolean(child[1]) === Boolean(item[1])) {
        list.append(rich("li", child[3]));
        child = listItem.exec(lines[++index] ?? "");
      }
      index--;
      result.append(list);
    } else if (line.includes("|") && lines[index + 1]?.includes("|")
      && cells(lines[index + 1]).every(cell => /^:?-{3,}:?$/.test(cell))) {
      const table = element("table");
      const row = (content, tag) => {
        const tr = element("tr");
        tr.append(...cells(content).map(cell => rich(tag, cell)));
        return tr;
      };
      const head = element("thead");
      head.append(row(line, "th"));
      const body = element("tbody");
      index += 2;
      while (lines[index]?.includes("|")) body.append(row(lines[index++], "td"));
      index--;
      table.append(head, body);
      result.append(table);
    } else if (/^>\s?/.test(line)) {
      result.append(rich("blockquote", line.replace(/^>\s?/, "")));
    } else {
      result.append(rich("p", line));
    }
  }
  return result;
}

const branchLabels = new Map([
  ...sections, ["benchmarks", "Benchmark"], ["benchmark_catalog", "数据集总库"], ["baselines", "对比算法与结果"], ["experiments", "实验"],
]);

const documentLabels = new Map([
  ...rootDocuments,
  ["evaluation_task_index.md", "测评任务约束与历程"],
  ["benchmark_index.md", "Benchmark 约束与历程"],
  ["benchmark_definition.md", "Benchmark 定义"],
  ["baseline_registry.md", "对比算法登记"],
  ["baseline_results.md", "基线结果"],
  ["experiment_overview.md", "实验概况与设计约束"],
]);

// Bridge filenames are numbered per level; the frontend shows them by purpose.
function bridgeEntry(name) {
  if (/^RUN-\d+_reflection\.md$/.test(name)) return { label: "反思", rank: 0 };
  if (/^RUN-\d+_hypothesis\.md$/.test(name)) return { label: "运行假设与算法", rank: 1 };
  if (/^RUN-\d+_record\.md$/.test(name)) return { label: "运行记录", rank: 2 };
  if (/^EX-\d+_decision\.md$/.test(name)) return { label: "决策", rank: 0 };
  if (/^EX-\d+_progress\.md$/.test(name)) return { label: "本轮实验进展", rank: 1 };
  if (/^EX-\d+_algorithm\.md$/.test(name)) return { label: "本轮算法与假设", rank: 2 };
  if (/^TASK-\d+_evolution\.md$/.test(name)) return { label: "任务演变", rank: 0 };
  if (name === "benchmark_evolution.md") return { label: "版本演变", rank: 0 };
  return null;
}

function folderLabel(folder, path, documents) {
  const taskId = /^(TASK-\d+)(?:_|$)/.exec(folder)?.[1];
  const isBenchmark = /^BM-\d+_v\d+$/.test(folder);
  const isExperiment = /^EX-\d+$/.test(folder);
  const isRun = /^RUN-\d+$/.test(folder);
  if (!(taskId || isBenchmark || isExperiment || isRun)) return branchLabels.get(folder) ?? folder;

  const id = taskId ?? folder;
  const file = taskId ? id + "_definition.md" : isBenchmark ? "benchmark_definition.md"
    : isExperiment ? id + "_progress.md" : id + "_record.md";
  const primary = documents.get(path + "/" + file) ?? "";
  const secondary = isExperiment ? documents.get(path + "/" + id + "_algorithm.md")
    : isRun ? documents.get(path + "/" + id + "_hypothesis.md") : "";
  const source = [primary, secondary].filter(Boolean).join("\n");
  const explicit = /^导航名称[：:]\s*(.+)$/m.exec(source)?.[1];
  const namedHeading = source.split(/\r?\n/).map(line => /^#{1,2}\s+(.+)$/.exec(line)?.[1])
    .find(heading => heading?.startsWith(id + " ") || heading?.startsWith(id + "｜"));
  const inferred = namedHeading?.slice(id.length).replace(/^[\s｜·:：]+/, "");
  const label = explicit ?? inferred;
  return label ? id + " · " + label : id;
}

export function buildDocumentTree(documents) {
  const root = new Map();
  for (const path of [...documents.keys()].sort((a, b) => orderKey(a).localeCompare(orderKey(b)))) {
    let children = root;
    const files = path.split("/");
    let prefix = "";
    for (const folder of files.slice(0, -1)) {
      prefix = prefix ? prefix + "/" + folder : folder;
      if (!children.has(folder)) {
        children.set(folder, { label: folderLabel(folder, prefix, documents), children: new Map() });
      }
      children = children.get(folder).children;
    }
    const name = files.at(-1);
    const bridge = bridgeEntry(name);
    const title = /^#\s+(.+)$/m.exec(documents.get(path))?.[1] ?? name;
    const label = bridge?.label ?? documentLabels.get(path) ?? documentLabels.get(name) ?? title;
    children.set(name, { label, path });
  }
  return root;
}

// Bridge documents read before the state they explain; otherwise keep path order.
function orderKey(path) {
  const name = path.split("/").at(-1);
  const bridge = bridgeEntry(name);
  if (!bridge) return path;
  return path.replace(/[^/]+$/, `${bridge.rank}\u0000${name}`);
}

function start() {
  const feedback = document.querySelector("#feedback");
  const home = document.querySelector("#home");
  const folders = document.querySelector("#folders");
  const workspace = document.querySelector("#workspace");
  const timelinePanel = document.querySelector("#timeline");
  const closeReader = document.querySelector("#close-reader");
  const article = document.querySelector("article");
  const body = document.querySelector("#document-body");
  const timeline = createTimeline(timelinePanel, {
    onDocument: path => show(path),
    projectDocuments: branch => {
      if (!active) return [];
      const task = branch.find(id=>/^evaluation_tasks\/TASK-[^/]+$/.test(id));
      const benchmark = branch.find(id=>/\/BM-\d+_v\d+$/.test(id));
      const taskIndex = task && task + "/benchmarks/benchmark_index.md";
      return [...active.documents].flatMap(([path, source]) => {
        const localPath = benchmark && path.startsWith(benchmark + "/")
          ? path.slice(benchmark.length + 1) : "";
        if (!rootDocuments.has(path) && !path.startsWith("investigations/") && path !== "evaluation_tasks/evaluation_task_index.md" &&
            path !== taskIndex && !/^(?:benchmark_[^/]+|baselines\/[^/]+|experiments\/experiment_overview)\.md$/.test(localPath)) return [];
        const title = /^#\s+(.+)$/m.exec(source)?.[1];
        return [{path, label:rootDocuments.get(path) ?? title ?? path.split("/").at(-1)}];
      });
    },
    onViewChange: replace => saveView(replace),
    onBack: () => {
      hideReader({save:false});
      routed = "";
      history.pushState(null, "", location.pathname + location.search);
      renderHome();
    },
  });
  closeReader.addEventListener("click", hideReader);
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && !workspace.hidden) hideReader();
  });
  let generation = 0;
  let routed = null;          // hash string last acted on, so popstate+hashchange do not double-load
  let active = null;
  let readerPath = "";
  let loading = false;

  function setLocation(projectId, document, view, replace = false) {
    const href = documentHref(projectId, document, view);
    if (location.hash === href) return;
    routed = href;
    history[replace ? "replaceState" : "pushState"](null, "", href);
  }

  function saveView(replace = false) {
    if (!active || loading || workspace.hidden) return;
    const view = timeline.getView();
    if (readerPath && article.scrollTop) view.readerTop = Math.round(article.scrollTop);
    setLocation(active.id, readerPath, view, replace);
  }

  function hideReader({save = true} = {}) {
    if (article.hidden) return;
    article.hidden = true;
    readerPath = "";
    if (save) saveView();
  }

  article.addEventListener("scroll", () => {
    if (readerPath && !article.hidden) saveView(true);
  }, {passive:true});

  function show(path, { push = true, anchor: requested = "" } = {}) {
    const [file, fragment] = path.split("#");
    const anchor = anchorId(requested || fragment || "");
    readerPath = file;
    article.hidden = false;
    body.replaceChildren(markdown(active.documents.get(file), target => {
      const resolved = resolveDocument(file, target);
      if (active.documents.has(resolved)) {
        const destination = resolved.split("#")[0];
        const hash = resolved.slice(destination.length + 1);
        return {
          href: documentHref(active.id, destination, timeline.getView()) + (hash ? "#" + encodeURIComponent(hash) : ""),
          open: () => show(resolved),
        };
      }
      if (/^https?:\/\//i.test(target)) return { href: target };
      return null;
    }));
    if (anchor) {
      const target = body.querySelector("#" + CSS.escape(anchor));
      if (target) article.scrollTop = target.offsetTop - article.offsetTop;
    } else article.scrollTop = 0;
    if (push) saveView();
  }

  function openProject(project, requestedDocument = "", view = {}, requestedAnchor = "") {
    active = project;
    home.hidden = true;
    workspace.hidden = false;
    article.hidden = true;
    readerPath = "";
    const found = project.documents.has(requestedDocument);
    const fallback = project.documents.has("research_question.md") ? "research_question.md" : project.documents.keys().next().value;
    const target = found ? requestedDocument : fallback;
    const graph = buildResearchGraph(project.documents, resolveDocument);
    graph.projectName = project.name;
    timeline.setModel(graph, found ? target : "", view);
    if (target && (found || !graph.nodes.size)) {
      show(target, {push:false, anchor: requestedAnchor});
      if (Number.isFinite(view.readerTop)) article.scrollTop = Math.max(0,view.readerTop);
    }
    if (!found && !requestedDocument && !location.hash) setLocation(project.id);
    loading = false;
    feedback.textContent = requestedDocument && !found ? "未找到指定文档。" : "";
  }

  const requestedAPI = new URLSearchParams(location.search).get("api");  let apiOrigin = location.origin;
  if (requestedAPI) {
    try {
      const address = new URL(requestedAPI);
      if (address.protocol === "http:" && ["localhost","127.0.0.1"].includes(address.hostname) &&
          requestedAPI.replace(/\/$/,"") === address.origin) apiOrigin = address.origin;
    } catch { /* Keep the default same-origin API for malformed addresses. */ }
  }

  async function readApi(url) {
    const response = await fetch(new URL(url,apiOrigin), { cache: "no-store" });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error ?? "无法读取登记记录");
    return data;
  }

  async function loadProject(id, requestedDocument = "", view, requestedAnchor = "") {
    const ticket = ++generation;
    loading = true;
    feedback.textContent = "读取项目文档…";
    try {
      const project = await readApi("/api/workspaces/" + id);
      const entries = Object.entries(project.documents);
      const hasTaskStructure = entries.some(([path]) => /^(evaluation_tasks|investigations)\//.test(path));
      const documents = new Map(hasTaskStructure
        ? entries.filter(([path]) => path.startsWith("investigations/") || rootDocuments.has(path) || path.startsWith("evaluation_tasks/"))
        : entries);
      if (generation === ticket) openProject({ ...project, documents }, requestedDocument, view, requestedAnchor);
    } catch (error) {
      if (generation === ticket) {
        loading = false;
        feedback.textContent = error.message;
      }
    }
  }

  async function renderHome() {
    const ticket = ++generation;
    active = null;
    loading = false;
    home.hidden = false;
    workspace.hidden = true;
    folders.replaceChildren();
    feedback.textContent = "读取登记列表…";
    try {
      const projects = await readApi("/api/workspaces");
      if (generation !== ticket) return;
      feedback.textContent = projects.length ? "" : "暂无已登记的科研目录。";
      for (const project of projects) {
        const card = element("a");
        card.className = "folder-card";
        card.href = "#" + project.id;
        const cover = element("div");
        cover.className = "project-cover";
        for (const offset of [0, 12, 29, 37, 55]) {
          const line = element("i");
          line.style.marginLeft = offset+"%";
          cover.append(line);
        }
        card.append(cover,element("strong", project.name),element("span","打开工作区  ↗"));
        card.addEventListener("click", event => {
          if (!plainClick(event)) return;
          event.preventDefault();
          loadProject(project.id);
        });
        folders.append(card);
      }
    } catch (error) {
      if (generation === ticket) feedback.textContent = error.message;
    }
  }

  function route() {
    if (location.hash === routed) return;
    routed = location.hash;
    const parsed = parseLocation(location.hash);
    if (parsed) loadProject(parsed.projectId, parsed.document, parsed.view, parsed.anchor);
    else renderHome();
  }

  window.addEventListener("hashchange", route);
  window.addEventListener("popstate", route);
  route();
}

if (typeof document !== "undefined") start();
