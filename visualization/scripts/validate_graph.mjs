#!/usr/bin/env node
import { readdirSync, readFileSync, statSync } from "node:fs";
import { relative, resolve, sep } from "node:path";
import { buildResearchGraph, readNodeMetadata, timelineVisits, unlinkedNodes, missingExperimentPredecessors } from "../frontend/research-graph.mjs";
import { resolveDocument } from "../frontend/dashboard.mjs";

const [rootArg, ...args] = process.argv.slice(2);
if (!rootArg || rootArg === "--help" || args.some(arg => arg.startsWith("--") && arg !== "--strict")) {
  console.log("用法：node visualization/scripts/validate_graph.mjs <科研目录> [--strict | 本次写入的 Markdown 路径 ...]");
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
const documentRole = /(?:^TASK-.*_(?:definition|evolution)|^benchmark_(?:definition|evolution)|^EX-.*_(?:progress|decision|algorithm)|^RUN-.*_(?:record|hypothesis|reflection)|^SWITCH-.*)\.md$/;
const headerField = (text, key) => new RegExp(
  `^\\s*(?:[-*] +)?(?:\\*\\*)?${key}[：:]\\s*(?:\\*\\*)?([^\\n]+)`, "m"
).exec(text)?.[1].trim();
const linkedPaths = text => [...(text ?? "").matchAll(/\[[^\]]+\]\(([^)]+)\)/g)].map(match => match[1]);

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
  const depth = parts.length;
  const levels = [3,5,7,8];
  const level = levels.indexOf(depth);
  const ancestors = [1,3,5,6].slice(0,level + 1);
  if (level < 0 || parts[0] !== "evaluation_tasks" || (level >= 1 && parts[2] !== "benchmarks") ||
      (level >= 2 && parts[4] !== "experiments") ||
      ancestors.some((index,i) => !levelFolder[i].test(parts[index]))) {
    report(path,"目录或节点编号不符合 TASK / BM / EX / RUN 的层级与格式");
    return;
  }
  const code = parts[ancestors.at(-1)].split("_")[0];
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
  const predecessor = headerField(header,"承接节点");
  const refs = linkedPaths(predecessor);
  if (switching || /_(?:evolution|decision|reflection)\.md$/.test(file)) {
    if (!switching && !(level === 2 ? ["承接","待核实"] : ["承接","并行"]).includes(relation)) report(path,level === 2 ? "EX 决策必须登记承接；历史证据不足先标待核实" : "新桥须明确填写「关系：承接」或「关系：并行」");
    if (relation === "并行" && (level === 1 || predecessor)) report(path,"并行桥不可填写承接节点；Benchmark 只登记实际切换或参考");
    if (switching || relation === "承接") {
      const target = refs.length === 1 ? resolveDocument(path,refs[0]) : null;
      if (!target || !docs.has(target) || !target.endsWith("/" + [
        target?.split("/").at(-2)?.split("_")[0] + "_definition.md",
        "benchmark_definition.md",
        target?.split("/").at(-2) + "_progress.md",
        target?.split("/").at(-2) + "_record.md",
      ][level])) report(path,"承接节点须唯一指向存在的上游主 Markdown");
    }
  }
  const reference = headerField(header,"参考文件");
  if (reference) {
    const paths = linkedPaths(reference);
    if (!paths.length || paths.some(target => !docs.has(resolveDocument(path,target))))
      report(path,"参考文件须为能解析到项目 Markdown 的相对链接");
  }
}
for (const [path,text] of docs) checkDocument(path,text);

const graph = buildResearchGraph(docs, resolveDocument);
for (const issue of graph.issues) {
  const structural = /检测到迭代环|切换链|日内顺序重复|切换记录缺少/.test(issue.reason);
  report(issue.path, issue.reason, structural);
}
const {visits, edges} = timelineVisits(graph);
const degrees = new Map([...visits.keys()].map(key => [key,{in:[],out:[]}]));
for (const edge of edges) {
  degrees.get(edge.fromVisit).out.push(edge);
  degrees.get(edge.toVisit).in.push(edge);
}
for (const edge of edges) {
  if (edge.type !== "switch") continue;
  const prior = visits.get(edge.fromVisit);
  const returnsSameDay = edges.some(next => next.type === "switch" &&
    next.to === edge.from && next.day === edge.day && next.order > edge.order);
  if (returnsSameDay && prior.day < edge.day && prior.end >= edge.day) {
    report(edge.path, `启用段 ${prior.key} 跨进同日回切：旧段须止于前一天，离开日活动归回切段`, true);
  }
}
const isolated = {single:0, independent:0, unexplained:0};
const missingExperimentEdges = missingExperimentPredecessors(graph, edges);
for (const id of missingExperimentEdges) {
  report(graph.nodes.get(id).main, "同 Benchmark 的非起点 EX 缺正式入边；须核实上一轮并登记承接或切换", true);
}
for (const [id,status] of unlinkedNodes(graph, edges)) {
  const node = graph.nodes.get(id);
  isolated[status]++;
  if (status === "single") {
    console.log(`无边 · 单节点分支 ${node.main}`);
  } else if (status === "independent") {
    console.log(`无边 · 有独立理由 ${node.main}：见 ${node.independentReason}`);
  } else {
    const edited = node.docs.some(path => touched.has(path));
    if (!missingExperimentEdges.has(id)) report(node.main, "同层同父有多个节点，本节点无入边也无出边。核实后补承接或切换；若独立，注明「独立理由」", edited);
  }
}
for (const [key,degree] of degrees) {
  const node = graph.nodes.get(visits.get(key).nodeId);
  for (const [direction,list] of Object.entries(degree)) {
    if (list.length > 1) report(node.main,`同一启用段 ${key} 有 ${list.length} 条${direction === "out" ? "出" : "入"}边：${list.map(edge => edge.path).join("、")}`,true);
  }
}
for (const {severity,path,reason} of notices.values()) console.log(`${severity} ${path}：${reason}`);
console.log(`无边节点：${isolated.single} 个单节点分支、${isolated.independent} 个有独立理由、${isolated.unexplained} 个待核对。`);
const errors = [...notices.values()].filter(item => item.severity === "错误").length;
console.log(`图谱共 ${graph.nodes.size} 节点、${edges.length} 条边；${errors} 错误、${notices.size - errors} 提示。`);
process.exitCode = errors ? 1 : 0;
