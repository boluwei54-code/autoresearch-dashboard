#!/usr/bin/env node
import { readdirSync, readFileSync, statSync } from "node:fs";
import { relative, resolve, sep } from "node:path";
import { buildResearchGraph, readNodeMetadata, timelineVisits, unlinkedNodes, missingExperimentPredecessors } from "../frontend/research-graph.mjs";
import { resolveDocument, anchorId } from "../frontend/dashboard.mjs";

const [rootArg, ...args] = process.argv.slice(2);
const pi=args.indexOf("--check-start");
const parentPath=pi<0 ? null : args.splice(pi,2)[1];
if(pi>=0&&!parentPath){console.error("需要 RUN 的直接父目录相对路径");process.exit(2);}
const runIndex = args.indexOf("--run");
const [expectedRun, expectedState] = runIndex < 0 ? [] : args.splice(runIndex,3).slice(1);
if (runIndex >= 0) {
  if (!expectedState || !/\/RUN-\d{3}_record\.md$/.test(expectedRun)) {
    console.error("--run 需要 RUN 记录相对路径和预期状态");
    process.exit(2);
  }
  args.push(expectedRun);
}
if (!rootArg || rootArg === "--help" || args.some(arg => arg.startsWith("--") && arg !== "--strict")) {
  console.log("用法：node visualization/scripts/validate_graph.mjs <科研目录> [--check-start <父目录>] [--strict | 本次写入的 Markdown 路径 ...]");
  process.exit(rootArg === "--help" ? 0 : 2);
}
const root = resolve(rootArg);
const strict = args.includes("--strict");
const touched = new Set(args.filter(arg => arg !== "--strict").map(arg =>
  relative(root, resolve(root, arg)).split(sep).join("/")));
const levelFolder = [
  /^TASK-(?!000(?:_|$))\d{3}(?:_[^/]+)?$/,
  /^BM-(?!000_)\d{3}_v[1-9]\d*$/,
  /^EX-(?!000$)\d{3}$/,
  /^RUN-(?!000$)\d{3}$/,
];
// Walk the folders between evaluation_tasks/ and the document instead of probing
// the fixed TASK/BM/EX/RUN depths. Only benchmarks/ and experiments/ may sit
// between two levels; every other folder must itself be a numbered node. A RUN
// may attach directly to a TASK or a Benchmark — that is the transitional node
// layout (找任务 / 找 benchmark), which has no EX layer — so levels need not be
// contiguous. See references/registry.md.
function nodePath(parts) {
  const found = [];
  for (let at = 1; at < parts.length; at++) {
    const part = parts[at];
    if (part.endsWith(".md")) return { found };
    const index = levelFolder.findIndex(pattern => pattern.test(part));
    if (index >= 0) { found.push({ index, at }); continue; }
    if (part !== "benchmarks" && part !== "experiments") return { found: null };
  }
  return { found: null };
}
const documentRole = /(?:^TASK-.*_(?:definition|evolution)|^benchmark_(?:definition|evolution)|^EX-.*_(?:progress|decision|algorithm)|^RUN-.*_(?:record|hypothesis|reflection)|^SWITCH-.*)\.md$/;
const headerField = (text, key) => new RegExp(
  `^\\s*(?:[-*] +)?(?:\\*\\*)?${key}[：:]\\s*(?:\\*\\*)?([^\\n]+)`, "m"
).exec(text)?.[1].trim();
const linkedPaths = text => [...(text ?? "").matchAll(/\[[^\]]+\]\(([^)]+)\)/g)].map(match => match[1]);
const ALLOWANCE = /(?:^|\n)\s*(?:\*\*)?(?:并\s*发|不构成切换|非切换|未离开|并行活动)(?:\*\*)?[：:]?/;

// The frontend renders a relative link as text unless resolveDocument lands on a
// document it holds, so a conformant document links only to an existing target.
// A Markdown link must stay inside the viewer's scope; a link to another artifact
// is a pointer the viewer shows as text, and only its existence is checked.
const headings = text => [...text.matchAll(/^(#{1,6})\s+(.+?)\s*#*\s*$/gm)].map(m => anchorId(m[2]));
const linkTargets = text => [...text.replace(/```[\s\S]*?```/g, "")
  .matchAll(/\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g)].map(match => match[1]);
function checkLinks(path, text) {
  for (const raw of linkTargets(text)) {
    if (/^(?:https?:|mailto:)/i.test(raw)) continue;
    const file = raw.split("#")[0];
    const fragment = raw.includes("#") ? raw.slice(raw.indexOf("#") + 1) : "";
    const target = resolveDocument(path, raw);
    if (target && docs.has(target)) {
      if (fragment && !headings(docs.get(target)).includes(anchorId(fragment)))
        report(path, "链接锚点在目标文档里不存在：" + raw);
    } else if (file.endsWith(".md")) {
      report(path, "Markdown 链接不在查看器范围内，前端会退化为纯文本：" + raw);
    } else if (!statSync(resolve(root, path.split("/").slice(0, -1).join("/"), file), { throwIfNoEntry: false })) {
      // A pointer to an artifact outside the research tree is legitimate; the
      // viewer shows it as text. Only a missing target is an error.
      report(path, "链接目标不存在：" + raw);
    }
  }
}

const docs = new Map();
function scan(directory, prefix = "") {
  for (const item of readdirSync(directory, { withFileTypes:true })) {
    if (item.name.startsWith(".")) continue;
    const path = prefix + item.name;
    if (item.isDirectory()) scan(resolve(directory, item.name), path + "/");
    else if (item.isFile() && item.name.endsWith(".md")) docs.set(path, readFileSync(resolve(directory, item.name), "utf8"));
  }
}
try {
  for (const item of readdirSync(root, {withFileTypes:true})) {
    if (item.isFile() && item.name.endsWith(".md")) docs.set(item.name, readFileSync(resolve(root,item.name),"utf8"));
  }
  if (!statSync(resolve(root, "evaluation_tasks"), {throwIfNoEntry:false})?.isDirectory() && !docs.has("research_question.md")) {
    throw new Error("目录下没有 research_question.md 或 evaluation_tasks/");
  }
  if (statSync(resolve(root,"evaluation_tasks"),{throwIfNoEntry:false})?.isDirectory())
    scan(resolve(root, "evaluation_tasks"), "evaluation_tasks/");
  if (statSync(resolve(root,"benchmark_catalog"),{throwIfNoEntry:false})?.isDirectory())
    scan(resolve(root,"benchmark_catalog"), "benchmark_catalog/");
  if (statSync(resolve(root,"investigations"),{throwIfNoEntry:false})?.isDirectory())
    scan(resolve(root,"investigations"), "investigations/");
  for (const path of touched) {
    const full = resolve(root,path);
    if (path.startsWith("../") || !path.endsWith(".md") || !statSync(full,{throwIfNoEntry:false})?.isFile())
      throw new Error("本次写入路径须指向目录内现有 Markdown：" + path);
  }
} catch (error) {
  console.error(error.message);
  process.exit(2);
}

const notices = new Map();
function report(path, reason, hard = false) {
  const severity = hard || strict || touched.has(path) ? "错误" : "提示";
  notices.set(severity + path + reason, {severity,path,reason});
}
function checkDocument(path,text) {
  if (!path.startsWith("evaluation_tasks/")) return;
  const parts = path.split("/");
  const file = parts.at(-1);
  if (!documentRole.test(file)) return;
  const {found} = nodePath(parts);
  if (!found?.length) {
    report(path,"目录或节点编号不符合 TASK / BM / EX / RUN 的层级与格式");
    return;
  }
  if (found.some((item, i) => item.index !== i)) {
    report(path,"必须逐层登记 TASK / BM / EX / RUN，禁止跳层",true);
    return;
  }
  // levels are numbered from the document's own node upward; the last entry is
  // the node this document belongs to, earlier ones are its ancestors.
  const level = found.at(-1).index;
  const code = parts[found.at(-1).at].split("_")[0];
  const names = [
    [`${code}_definition.md`,`${code}_evolution.md`],
    ["benchmark_definition.md","benchmark_evolution.md"],
    [`${code}_progress.md`,`${code}_decision.md`,`${code}_algorithm.md`],
    [`${code}_record.md`,`${code}_hypothesis.md`,`${code}_reflection.md`],
  ];
  const switching = /^SWITCH-(?!000\.md$)\d{3}\.md$/.test(file);
  if (!names[level].includes(file) && !(switching && level < 3)) report(path,"文件名或所属编号与目录不符");
  const main = parts.slice(0,-1).concat(names[level][0]).join("/");
  if (!docs.has(main)) report(path,"缺少同节点主文档：" + main);
  const header = text.split(/^#{2,6}\s+|^\s*```/m,1)[0];
  if (!/^#\s+\S/m.test(header)) report(path,"缺少一级标题");
  const meta = readNodeMetadata(text);
  if (level === 3 && file === names[level][0]) {
    if (!meta.rawDate) report(path,"RUN 记录缺少「时间」，未核实可明确填「未核实」");
    for (const warning of meta.warnings) report(path,warning);
    if (meta.exact && meta.kind !== "运行开始") report(path,"RUN 的日历日期必须是实际开始日，其他日期写在正文");
  } else if (meta.rawDate || meta.kind) report(path,"只有 RUN 运行记录页首登记开始日期");
  const relation = headerField(header,"关系");
  if (headerField(header,"并行批次") !== undefined && (level !== 3 || file !== names[3][0] ||
      !/^[A-Za-z0-9][A-Za-z0-9_-]*$/.test(headerField(header,"并行批次"))))
    report(path,"并行批次只写在 RUN 主记录，使用字母、数字、下划线或短横线");
  const predecessor = headerField(header,"承接节点");
  const parallelStart = headerField(header,"分叉起点");
  const bridge = /_(?:evolution|decision|reflection)\.md$/.test(file);
  if (parallelStart && !bridge) report(path,"分叉起点只写在迭代记录",true);
  if (bridge || switching) {
    const fork = relation==="分叉";
    const merge = relation==="汇合";
    if (!switching && !fork && !merge && relation!=="承接")
      report(path,"须登记承接、分叉或汇合",true);
    if ((fork && predecessor) || (!fork && parallelStart)) report(path,"迭代关系与上游字段冲突",true);
    const refs = linkedPaths(fork ? parallelStart : predecessor);
    if (fork && headerField(header,"方案起点")) {
      if (parallelStart) report(path,"分叉起点与方案起点不能同时填写",true);
    } else if (relation!=="待核实") {
      if (merge ? refs.length<2 : refs.length!==1) report(path,"汇合至少两个上游，其余关系唯一上游",true);
      for (const ref of refs) {
        const target = resolveDocument(path,ref);
        const folder = target?.split("/").at(-2);
        const name = [folder?.split("_")[0]+"_definition.md","benchmark_definition.md",
          folder+"_progress.md",folder+"_record.md"][level];
        if (!docs.has(target) || !target.endsWith("/"+name)) report(path,"上游须链接同级主文档",true);
      }
    }
  }
  const reference = headerField(header,"参考文件");
  if (reference) {
    const paths = linkedPaths(reference);
    if (!paths.length || paths.some(target => !docs.has(resolveDocument(path,target))))
      report(path,"参考文件须为能解析到项目 Markdown 的相对链接");
  }
}
for (const [path,text] of docs) { checkDocument(path,text); checkLinks(path,text); }

const states = new Map([
  ["进行中", []], ["已完成", ["结果","下一步"]],
  ["失败", ["失败原因","恢复计划"]], ["已中断", ["中断原因","恢复计划"]]
]);
function requireSections(path, text, titles) {
  const blocks = text.split(/^##[ \t]+/m).slice(1);
  for (const title of titles) {
    if (!blocks.some(block => block.split("\n")[0].trim() === title &&
        /\S/.test(block.split("\n").slice(1).join("")))) report(path,"缺少有效正文："+title,true);
  }
}
function transitionalParentDocument(parts) {
  const folder=parts.at(-1);
  return parts.join("/")+"/"+(folder.startsWith("TASK-") ? folder.split("_")[0]+"_definition.md" : "benchmark_definition.md");
}
function destinations(path, text) {
  return linkTargets(text).map(link => resolveDocument(path,link));
}
if (expectedRun && !docs.has(expectedRun)) report(expectedRun,"未读取到目标 RUN",true);
for (const [path,text] of docs) {
  const header = text.split(/^## /m)[0];
  const status = headerField(header,"状态");
  if (path.startsWith("investigations/")) {
    if (headerField(header,"并行批次")) report(path,"并行批次仅用于 RUN",true);
    if (/\/SWITCH-/.test(path) && headerField(header,"关系")==="并行") report(path,"调度并行不是切换",true);
    if (/^investigations\/(INV-(?!000)\d{3})\/(?:\1_evolution|SWITCH-(?!000)\d{3})\.md$/.test(path)) {
      const id = path.split("/")[1];
      if (!docs.has("investigations/"+id+"/"+id+"_progress.md")) report(path,"缺少议题主文档",true);
      if (path.endsWith("_evolution.md")) {
        const relation = headerField(header,"关系");
        const refs = destinations(path,headerField(header,relation==="分叉"?"分叉起点":"承接节点")??"");
        if (!["分叉","承接","汇合"].includes(relation) || refs.some(t=>!docs.has(t)||!/^investigations\/(INV-\d{3})\/\1_progress\.md$/.test(t)))
          report(path,"议题迭代须链接上游 INV 进展页",true);
        requireSections(path,text,["迭代理由"]);
      }
      continue;
    }
    const match = path.match(/^investigations\/(INV-(?!000)\d{3})\/(?:\1_progress|(DEC-(?!000)\d{3}))\.md$/);
    if (!match) { report(path,"议题目录或文件编号错误",true); continue; }
    const [,inv,dec] = match;
    if (!header.startsWith("# "+(dec || inv)+" ") || !docs.has("investigations/"+inv+"/"+inv+"_progress.md"))
      report(path,"缺少议题主文档或标题编号不符",true);
    const day = headerField(header,"决定日期");
    if (dec && (!/^\d{4}-\d\d-\d\d$/.test(day) || !Number.isFinite(Date.parse(day)) ||
        new Date(day).toISOString().slice(0,10)!==day)) report(path,"决策日期无效",true);
    if (!dec && !["进行中","暂停","已结束"].includes(status)) report(path,"议题状态无效",true);
    if (!dec && ["开始日期","结束日期","时间"].some(k=>headerField(header,k)))
      report(path,"INV 日期由下属 RUN 推导，请将历史日期说明移至正文",true);
    requireSections(path,text,dec ? ["触发原因","候选方案","证据","最终决定","适用范围"] : ["研究目标","准入标准","进展"]);
    if (dec && !destinations(path,text).some(target=>target?.endsWith("_record.md") && docs.has(target)))
      report(path,"决策缺少 RUN 证据",true);
    continue;
  }
  if (!/\/RUN-\d{3}_record\.md$/.test(path)) continue;
  const owner = headerField(header,"所属议题");
  if (!owner && path!==expectedRun && !touched.has(path)) continue;
  if (!states.has(status) || (path===expectedRun && status!==expectedState)) report(path,"实际状态与预期不符或无效",true);
  requireSections(path,text,["启动依据",...(states.get(status) ?? [])]);
  if (!docs.has(path.replace("_record.md","_hypothesis.md"))) report(path,"缺少假设页",true);
  if (readNodeMetadata(text).exact?.at === undefined) report(path,"缺少实际启动时刻",true);
  const owners = destinations(path,owner ?? "");
  const inv = owners[0];
  if (owner && (owners.length!==1 || !inv?.startsWith("investigations/") || !inv.endsWith("_progress.md") || !docs.has(inv)))
    report(path,"缺少有效所属议题",true);
  const ex = path.split("/").slice(0,-2);
  const progress = /^EX-/.test(ex.at(-1)) ? ex.join("/")+"/"+ex.at(-1)+"_progress.md" : transitionalParentDocument(ex);
  for (const parent of [inv,progress]) {
    if (!parent) continue;
    const last = docs.get(parent)?.split("\n").findLast(line=>destinations(parent,line).includes(path));
    if (!last?.includes(status)) report(path,"未同步最新状态到 "+parent,true);
  }
}

const graph = buildResearchGraph(docs, resolveDocument);
for (const issue of graph.issues) {
  const structural = /五级结构|所属议题|共同决策|决策节点|检测到迭代环|切换链|日内顺序重复|切换记录缺少|分叉起点晚于/.test(issue.reason);
  report(issue.path, issue.reason, structural);
}
const {visits, edges} = timelineVisits(graph);
for (const node of graph.nodes.values()) {
  const header = docs.get(node.main).split(/^## /m)[0];
  if (node.type==="run") {
    let rootNode=node;
    while (rootNode.parent && graph.nodes.has(rootNode.parent)) rootNode=graph.nodes.get(rootNode.parent);
    const owner=headerField(header,"所属议题");
    if (owner && destinations(node.main,owner)[0]!==rootNode.main) report(node.main,"RUN 归属与 TASK 议题不一致",true);
  }
  if (node.type==="task" && node.parent && !edges.some(e=>e.to===node.id) && !graph.transitions.some(e=>e.to===node.id))
    report(node.main,"TASK 须登记所属议题的方案起点或同议题前驱",true);
}
const degrees = new Map([...visits.keys()].map(key => [key,{in:[],out:[]}]));
for (const edge of edges) {
  degrees.get(edge.fromVisit).out.push(edge);
  degrees.get(edge.toVisit).in.push(edge);
}
for (const edge of edges) {
  if (edge.type !== "switch" || edge.kind) continue;
  const prior = visits.get(edge.fromVisit);
  const returnsSameDay = edges.some(next => next.type === "switch" &&
    next.to === edge.from && next.day === edge.day && next.order > edge.order);
  if (returnsSameDay && prior.day < edge.day && prior.end >= edge.day) {
    report(edge.path, `启用段 ${prior.key} 跨进同日回切：旧段须止于前一天，离开日活动归回切段`, true);
  }
}
const invs = [...graph.nodes.values()].filter(n=>n.type==="investigation");
const origins = invs.filter(n=>!edges.some(e=>e.to===n.id));
if (origins.length>1) {
  const connected=new Set([origins[0].id]);
  for (let i=0;i<invs.length;i++) for(const e of edges)
    if (connected.has(e.from)||connected.has(e.to)) { connected.add(e.from); connected.add(e.to); }
  for(const inv of origins) if (!connected.has(inv.id)) report(inv.main,"议题未接入研究演变，请核对议题来源",true);
}
const isolated = unlinkedNodes(graph,edges);
const missingExperimentEdges = missingExperimentPredecessors(graph, edges);
for (const id of missingExperimentEdges) {
  report(graph.nodes.get(id).main, "同 Benchmark 的非起点 EX 缺正式入边；须核实上一轮并登记承接或切换", true);
}
for (const id of isolated.keys()) {
  report(graph.nodes.get(id).main,"无入边也无出边。核实上游或方案起点，独立理由不能代替决策边",true);
}
for (const [key,degree] of degrees) {
  const node = graph.nodes.get(visits.get(key).nodeId);
  for (const [direction,list] of Object.entries(degree)) {
    const sequential = direction === "out" ? list.filter(edge => !edge.retained && edge.type !== "fork") : list;
    if (direction==="in" && list.every(e=>e.type==="merge") && new Set(list.map(e=>e.path)).size===1) continue;
    if (sequential.length > 1) report(node.main,`同一启用段 ${key} 有 ${sequential.length} 条${direction === "out" ? "出" : "入"}边：${sequential.map(edge => edge.path).join("、")}`,true);
  }
}
if (parentPath) {
  const id=parentPath.replace(/\/$/,"");
  let n=graph.nodes.get(id);
  if (!n || n.type!=="experiment") report(id,"启动前须指定 EX 的有效目录",true);
  else {
    const chain=[];
    while(n){chain.unshift(n);n=graph.nodes.get(n.parent);}
    if(chain.map(x=>x.type).join("/")!=="investigation/task/benchmark/experiment") report(id,"RUN 需要完整五级归属",true);
    else console.log("所属路径",chain.map(x=>x.code).join(" → "));
  }
}
for (const {severity,path,reason} of notices.values()) console.log(`${severity} ${path}：${reason}`);
console.log(`无边节点：${isolated.size} 个。`);
const errors = [...notices.values()].filter(item => item.severity === "错误").length;
console.log(`图谱共 ${graph.nodes.size} 节点、${edges.length} 条边；${errors} 错误、${notices.size - errors} 提示。`);
process.exitCode = errors ? 1 : 0;
