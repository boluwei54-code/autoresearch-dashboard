const TYPES = { investigation: "研究议题", task: "测评任务", benchmark: "Benchmark", experiment: "实验", run: "运行" };
const KIND = {
  task: /^TASK-\d+(?:_|$)/,
  benchmark: /^BM-\d+_v\d+$/,
  experiment: /^EX-\d+$/,
  run: /^RUN-\d+$/,
};
const BRIDGE = /(?:(?:INV|TASK)-\d+_evolution|benchmark_evolution|EX-\d+_decision|RUN-\d+_reflection)\.md$/;
const SWITCH = /(?:^|\/)SWITCH-\d{3,}\.md$/;
const DAY = 86400000;
const dateLabel = day => new Date(day * DAY).toISOString().slice(0, 10);

// A node folder is any segment matching its level's pattern. Walking segments
// instead of probing the fixed TASK/BM/EX/RUN depths is what lets a transitional
// TASK or Benchmark hang RUNs directly beneath it.
function identity(path) {
  const parts = path.split("/");
  if (parts[0] === "investigations" && /^INV-\d{3}$/.test(parts[1]) &&
      (parts.length === 2 || parts[2] === parts[1]+"_progress.md" ||
       parts[2] === parts[1]+"_evolution.md" || SWITCH.test(path))) {
    return {id:parts.slice(0,2).join("/"), type:"investigation", code:parts[1]};
  }
  if (parts[0] !== "evaluation_tasks") return null;
  const valid = [];
  for (let at = 1; at < parts.length; at++) {
    const part = parts[at];
    if (part.endsWith(".md")) break;
    const type = Object.keys(KIND).find(key => KIND[key].test(part));
    if (type) {
      valid.push({ id: parts.slice(0, at + 1).join("/"), type, code: part.split(type === "task" ? "_" : "\u0000")[0], parent: valid.at(-1)?.id });
      continue;
    }
    // Only the documented container folders may sit between two levels.
    if (part !== "benchmarks" && part !== "experiments") break;
  }
  return valid.at(-1) ?? null;
}

function dayNumber(year, month, day) {
  const value = Date.UTC(year, month - 1, day);
  const date = new Date(value);
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  return value / DAY;
}

function parseDate(text) {
  const trimmed = text.trim();
  const clock = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?(?=\D|$)/.exec(trimmed);
  if (clock) {
    const day = dayNumber(+clock[1], +clock[2], +clock[3]);
    const [h, mi, s] = [+clock[4], +clock[5], +(clock[6] ?? 0)];
    if (day === null || h > 23 || mi > 59 || s > 59) return null;
    const label = `${clock[1]}-${clock[2]}-${clock[3]} ` +
      `${String(h).padStart(2, "0")}:${String(mi).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
    return { day, end: day, label, approximate: false, at: day * 86400 + h * 3600 + mi * 60 + s };
  }
  const iso = /^(\d{4})-(\d{2})(?:-(\d{2}))?(?=\D|$)/.exec(trimmed);
  const chinese = /^(\d{4})\s*年\s*(\d{1,2})\s*月\s*(?:(\d{1,2})\s*日|(上旬|中旬|下旬))?/.exec(trimmed);
  const match = iso ?? chinese;
  if (!match) return null;
  const [, y, m, d, part] = match;
  const date = dayNumber(+y, +m, +(d ?? 1));
  if (date === null) return null;
  const monthEnd = Date.UTC(+y, +m, 0) / DAY;
  const lo = d ? date : date + ({ 上旬: 0, 中旬: 10, 下旬: 20 }[part] ?? 0);
  const hi = d ? date : { 上旬: date + 9, 中旬: date + 19 }[part] ?? monthEnd;
  let label = d ? `${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}` : `${y}-${m.padStart(2, "0")}${part ?? ""}`;
  if (/至|—/.test(text) && d) label += " 起";
  return { day: lo, end: hi, label, approximate: !d || lo !== hi };
}

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;
const DATE_TIME = /^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}(?::\d{2})?$/;

const field = (text, name) => new RegExp(`^\\s*(?:[-*] +)?(?:\\*\\*)?${name}[：:]\\s*(?:\\*\\*)?([^\\n]+)`, "m").exec(text)?.[1].trim();
const links = text => [...text.matchAll(/\[([^\]]+)\]\(([^)]+)\)/g)].map(m => ({ label: m[1], target: m[2] }));

function mainRank(path) {
  if (/\/(?:TASK-\d+_definition|benchmark_definition|(?:EX|INV)-\d+_progress|RUN-\d+_record)\.md$/.test(path)) return -1;
  if (/(?:_definition|_progress|_record)\.md$/.test(path)) return 0;
  return BRIDGE.test(path) ? 3 : 1;
}

function nameOf(node, documents) {
  for (const p of node.docs) {
    const text = documents.get(p);
    const name = field(text, "导航名称");
    if (name && !BRIDGE.test(p)) return name;
    const heading = text.split("\n").map(line => /^(?:#|##)\s+(.+)$/.exec(line)?.[1])
      .find(title => title?.startsWith(node.code + " "));
    if (heading && !BRIDGE.test(p)) return heading.slice(node.code.length + 1);
  }
  return node.type === "task" ? node.id.split("_").slice(1).join(" ").replaceAll("_", " ") : TYPES[node.type];
}

function metadataHeader(text) {
  return text.split(/^#{2,6}\s+|^```/m, 1)[0];
}

export function readNodeMetadata(source) {
  const text = metadataHeader(source);
  const rawDate = field(text, "时间");
  const exact = DATE_ONLY.test(rawDate ?? "") || DATE_TIME.test(rawDate ?? "") ? parseDate(rawDate) : null;
  const kind = field(text, "时间性质");
  const basis = field(text, "时间依据");
  const name = field(text, "导航名称");
  const status = field(text, "状态");
  const warnings = [];
  if (rawDate !== undefined) {
    if (!exact && rawDate !== "未核实") warnings.push("时间须为有效的 YYYY-MM-DD（可加 HH:MM:SS）或未核实");
    if (exact && !kind) warnings.push("缺少时间性质");
    if (!basis) warnings.push("缺少时间依据");
  }
  return { rawDate, exact, kind, basis, name, status, warnings };
}

function reaches(graph, source, target, visited = new Set()) {
  if (source === target) return true;
  if (visited.has(source)) return false;
  visited.add(source);
  return (graph.get(source) ?? []).some(next => reaches(graph, next, target, visited));
}

export function buildResearchGraph(documents, resolve) {
  const nodes = new Map();
  const edges = [];
  const issues = [];
  for (const path of documents.keys()) {
    if (SWITCH.test(path)) continue;
    const info = identity(path);
    if (!info) continue;
    if (!nodes.has(info.id)) nodes.set(info.id, { ...info, docs: [] });
    nodes.get(info.id).docs.push(path);
  }
  for (const node of nodes.values()) {
    node.docs.sort((a, b) => mainRank(a) - mainRank(b) || a.localeCompare(b));
    node.main = node.docs[0];
    const meta = readNodeMetadata(documents.get(node.main));
    node.name = meta.name ?? nameOf(node, documents);
    node.status = meta.status;
    node.date = null;
    node.metadataWarnings = [];
    if (node.type === "run") {
      node.metadataWarnings = meta.warnings;
      node.batch = field(metadataHeader(documents.get(node.main)), "并行批次");
      if (meta.exact && meta.kind === "运行开始") {
        node.date = { ...meta.exact, kind: meta.kind, basis: meta.basis ?? "" };
      } else if (meta.exact) {
        node.evidenceDate = meta.exact.label + " · " + (meta.kind ?? "性质未记") +
          (meta.basis ? " · " + meta.basis : "");
      }
    }

    node.bridge = node.docs.find(p => BRIDGE.test(p));
  }
  // TASK paths stay stable. A reference in a decision is not ownership.
  for (const node of nodes.values()) {
    if (node.type !== "task") continue;
    const header = metadataHeader(documents.get(node.main));
    const refs = links(header.split("\n").filter(line=>field(line,"所属议题")).join("\n"));
    const target = refs.length === 1 && resolve(node.main,refs[0].target);
    const owner = target && nodes.get(identity(target)?.id);
    if (owner?.type === "investigation" && owner.main === target && target.endsWith("_progress.md")) node.parent = owner.id;
    else issues.push({path:node.main,reason:"所属议题须唯一指向 INV 进展页"});
  }
  // Only recorded RUN dates place nodes on the calendar. Parents span their dated descendants.
  const ranges = new Map();
  for (const run of nodes.values()) {
    if (run.type !== "run") continue;
    for (let parent = nodes.get(run.parent); parent; parent = nodes.get(parent.parent)) {
      parent.totalRuns = (parent.totalRuns ?? 0) + 1;
      if (!run.date) continue;
      const previous = ranges.get(parent.id) ?? { first:Infinity, last:-Infinity, runs:0, days:new Map() };
      previous.first = Math.min(previous.first, run.date.day);
      previous.last = Math.max(previous.last, run.date.day);
      previous.runs++;
      previous.days.set(run.date.day, (previous.days.get(run.date.day) ?? 0) + 1);
      ranges.set(parent.id, previous);
    }
  }
  for (const [id, range] of ranges) {
    nodes.get(id).activeDays = range.days;
    nodes.get(id).date = {
      day: range.first, end: range.last, label: dateLabel(range.first),
      kind: "下属 RUN 日期范围",
      basis: `${range.runs} 个 RUN 的最早开始日到最晚开始日；中间未必每天都有运行`,
    };
  }

  const graph = new Map();
  for (const node of nodes.values()) {
    if (!node.bridge) continue;
    const text = documents.get(node.bridge);
    const previous = text.split(/\n##\s+/).slice(1).find(section =>
      /^(?:上一|前一|上游|父版|承接)/.test(section));
    const header = metadataHeader(text);
    const relation = field(header, "关系");
    const fork = relation === "分叉";
    const merge = relation === "汇合";
    const plan = field(header,"方案起点");
    if (field(header,"并行起点")) issues.push({path:node.bridge,reason:"决策节点使用分叉起点，调度并行只标在 RUN"});
    if (plan) {
      const parent = nodes.get(node.parent);
      const refs = links(plan);
      if (!parent || refs.length!==1 || resolve(node.bridge,refs[0].target)!==parent.main ||
          !fork || field(header,"分叉起点") || field(header,"承接节点") || field(header,"共同决策")) {
        issues.push({path:node.bridge,reason:"决策节点的方案起点只能单独链接直接父方案"});
      } else {
        edges.push({from:parent.id,to:node.id,type:"fork",plan:true,path:node.bridge,
          decisionPath:parent.main,label:"方案启动 · "+parent.name});
      }
      continue;
    }
    const explicit = field(header, fork ? "分叉起点" : "承接节点");
    if (node.type === "experiment" && relation === "待核实" && !explicit) continue;

    if (relation && (!explicit || !["分叉","汇合","承接"].includes(relation))) {
      issues.push({path:node.bridge,reason:"决策节点缺少关系或上游"});
      continue;
    }
    const previousWithoutReferences = (previous ?? "").split("\n")
      .filter(line => field(line, "参考文件") === undefined).join("\n");
    const refs = explicit ? links(explicit).map(link=>link.target) :
      links(previousWithoutReferences).map(link => link.target);
    const ids = new Set(refs.map(target => {
      const resolved = resolve(node.bridge, target.replace(/\/$/, ""));
      if (nodes.has(resolved)) return resolved;
      return identity(resolved ?? "")?.id;
    }).filter(id => id && id !== node.id && nodes.get(id)?.type === node.type));
    const upstreams = [...ids];
    if ((merge ? ids.size < 2 : ids.size !== 1) || (explicit && ids.size !== refs.length) ||
        upstreams.some(id=>nodes.get(id).parent !== node.parent)) {
      issues.push({path:node.bridge,reason:"决策节点须指向同父同层的不同上游，汇合至少两个"});
      continue;
    }
    if (!explicit && /无证据依赖|并行线/.test(text)) continue;
    if (upstreams.some(id=>reaches(graph,node.id,id))) {
      issues.push({path:node.bridge,reason:"检测到迭代环"});
      continue;
    }
    const shared = field(header,"共同决策");
    const decisionPath = shared ? resolve(node.bridge,links(shared)[0]?.target ?? "") : node.bridge;
    if (shared && (links(shared).length!==1 || !documents.has(decisionPath) || !/\/DEC-\d{3}\.md$/.test(decisionPath))) {
      issues.push({path:node.bridge,reason:"共同决策须指向一份已有 DEC"});
      continue;
    }
    for (const upstream of upstreams) {
      const prior = nodes.get(upstream);
      if ((fork || merge) && prior.date && node.date && (prior.date.day > node.date.day ||
          prior.date.at > node.date.at)) issues.push({path:node.bridge,reason:"决策节点上游晚于后继"});
      if (!graph.has(upstream)) graph.set(upstream,[]);
      graph.get(upstream).push(node.id);
      edges.push({from:upstream,to:node.id,type:fork?"fork":merge?"merge":"evolution",
        path:node.bridge,decisionPath,retained:field(header,"箭头标记")==="并行",annotation:field(header,"箭头标记"),
        label:field(header,"导航名称") ?? "迭代理由"});
    }
  }
  const transitions = [];
  const switches = [];
  for (const [path, text] of documents) {
    if (!SWITCH.test(path)) continue;
    const target = nodes.get(identity(path)?.id);
    const header = metadataHeader(text);
    const ref = links(field(header, "承接节点") ?? "");
    const source = nodes.get(identity(resolve(path, ref[0]?.target ?? "") ?? "")?.id);
    const date = field(header, "切换日期") ?? "";
    const day = /^\d{4}-\d{2}-\d{2}$/.test(date) ? parseDate(date)?.day : undefined;
    const order = Number(field(header, "日内顺序"));
    const label = field(header, "导航名称");
    if (!target || !source || source.id === target.id || source.type !== target.type ||
        source.parent !== target.parent || target.type === "run" || ref.length !== 1 ||
        day === undefined || !Number.isSafeInteger(order) || order < 1 || !label ||
        !/^##\s+切换理由\s*\n\s*\S/m.test(text)) {
      issues.push({path, reason:"切换记录缺少有效端点、日期、顺序或理由"});
      continue;
    }
    switches.push({path, label, branch:field(header,"分支") ?? "", from:source.id, to:target.id, day, order, level:target.type, parent:target.parent});
  }
  const orderCounts = new Map();
  const orderKey = event => JSON.stringify([event.level, event.parent, event.day, event.order]);
  for (const event of switches) orderCounts.set(orderKey(event), (orderCounts.get(orderKey(event)) ?? 0) + 1);
  const lastByScope = new Map();
  for (const event of switches.sort((a,b) => a.day - b.day || a.order - b.order)) {
    const scope = JSON.stringify([event.level,event.parent,event.branch]);
    const previous = lastByScope.get(scope);
    if (orderCounts.get(orderKey(event)) !== 1) issues.push({path:event.path, reason:"同层同父的日内顺序重复"});
    else if (previous && previous.to !== event.from) issues.push({path:event.path, reason:"切换链不连续，缺少上一次切换或回切记录"});
    else {
      transitions.push(event);
      lastByScope.set(scope,event);
    }
  }
  const model={documents,nodes,edges,issues,transitions};
  for (const node of nodes.values()) {
    const i = LEVELS.indexOf(node.type);
    if (i>0 && nodes.get(node.parent)?.type !== LEVELS[i-1])
      issues.push({path:node.main,reason:"五级结构缺失直接上级 "+TYPES[LEVELS[i-1]]+"，须按 INV → TASK → BM → EX → RUN 登记"});
  }
  return model;

}

function lineage(nodes, id) {
  const result = [];
  for (let node = nodes.get(id); node; node = nodes.get(node.parent)) result.push(node);
  return result;
}

export function activityForDay(model, label) {
  const date = parseDate(label);
  const active = new Set();
  let runs = 0;
  if (!date) return { active, runs };
  for (const run of model.nodes.values()) {
    if (run.type !== "run" || !run.date || run.date.day !== date.day) continue;
    runs++;
    for (const node of lineage(model.nodes, run.id)) active.add(node.id);
  }
  return { active, runs };
}

const LEVELS = ["investigation", "task", "benchmark", "experiment", "run"];
const CARD_W = 146;
const CARD_H = 50;
const DAY_DETAILS_WIDTH = 368;
const COLUMN = 224;
const ROW = 90;
const HEADER = 39;

const CALENDAR_TIME_ZONE = "Asia/Shanghai";

export function currentCalendarDay(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en", {
    timeZone: CALENDAR_TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(now);
  const values = Object.fromEntries(parts.map(part => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}

export function timelineVisits(model) {
  const {nodes} = model;
  const visits = new Map();
  const ongoing = new Map();
  const first = new Map();
  const events = [];
  function add(nodeId, day, slot, event) {
    const key = event ? event.path : nodeId;
    const visit = {key, nodeId, day, end:day, slot, event};
    visits.set(key, visit);
    ongoing.set(nodeId, visit);
    if (!first.has(nodeId)) first.set(nodeId, key);
    return visit;
  }
  const transitions = model.transitions ?? [];
  const duplicates = new Set(transitions.map(event => JSON.stringify([event.from,event.to])));
  const finalArrival = new Map(transitions.map(event => [JSON.stringify([event.to,event.day]), event.order]));
  for (const event of transitions) {
    const node = nodes.get(event.from);
    const source = ongoing.get(event.from) ?? add(event.from, Math.min(node.date?.day ?? event.day, event.day), 0);
    const earlierVisits = [...visits.values()].filter(visit =>
      visit.nodeId === event.to && visit.day <= event.day && visit.end >= event.day);
    const slot = Math.max(-1, ...earlierVisits.map(visit => visit.day === event.day ? visit.slot : 0)) + 1;
    source.end = Math.max(source.day, event.day - 1);
    // Day-level RUN dates cannot distinguish activity before departure from activity after a same-day return.
    const laterReturn = (finalArrival.get(JSON.stringify([event.from,event.day])) ?? 0) > event.order;
    if (source.day === event.day || (!laterReturn && node.activeDays?.has(event.day))) source.end = event.day;
    ongoing.delete(event.from);
    const target = add(event.to, event.day, slot, event);
    events.push({...event, type:"switch", fromVisit:source.key, toVisit:target.key});
  }
  for (const [id,visit] of ongoing) {
    visit.end = Math.max(visit.day, nodes.get(id).date?.end ?? visit.day);
  }
  for (const node of nodes.values()) {
    if (!first.has(node.id)) visits.set(node.id, {key:node.id,nodeId:node.id,day:node.date?.day,end:node.date?.end,slot:0});
  }
  const legacy = model.edges.filter(edge => !duplicates.has(JSON.stringify([edge.from,edge.to])))
    .map(edge => ({...edge, fromVisit:first.get(edge.from) ?? edge.from, toVisit:first.get(edge.to) ?? edge.to}));
  return {visits,edges:[...legacy,...events]};
}

export function unlinkedNodes(model, edges = timelineVisits(model).edges) {  const endpoints = new Set([...edges, ...model.edges, ...(model.transitions ?? [])].flatMap(edge => edge.plan && model.nodes.get(edge.from)?.type !== "investigation" ? [edge.to] : [edge.from, edge.to]));
  return new Map([...model.nodes.keys()].filter(id=>!endpoints.has(id)).map(id=>[id,"unexplained"]));
}

export function missingExperimentPredecessors(model, edges = timelineVisits(model).edges) {
  const incoming = new Set(edges.filter(edge=>!edge.plan || edge.kind).map(edge => edge.to));
  const outgoing = new Set(edges.filter(edge=>!edge.plan).map(edge => edge.from));
  const groups = new Map();
  for (const node of model.nodes.values()) {
    if (node.type !== "experiment" || incoming.has(node.id)) continue;
    if (!groups.has(node.parent)) groups.set(node.parent, []);
    groups.get(node.parent).push(node);
  }
  return new Set([...groups.values()].flatMap(roots => roots
    .sort((a,b) => Number(outgoing.has(b.id)) - Number(outgoing.has(a.id)) ||
      (a.date?.day ?? Infinity) - (b.date?.day ?? Infinity) || a.id.localeCompare(b.id))
    .slice(1).map(node => node.id)));
}

function verticalMetrics(scale) {
  return {
    rowHeight: Math.max(8, Math.min(CARD_H, Math.round(CARD_H * scale))) + Math.max(12, Math.round(46 * scale)),
    cardHeight: Math.max(8, Math.min(CARD_H, Math.round(CARD_H * scale))),
    bandHeader: Math.max(13, Math.min(HEADER, Math.round(HEADER * scale))),
    bandPadding: Math.max(3, Math.min(8, Math.round(8 * scale))),
  };
}

export function layoutTimeline(model, availableWidth, scale = "daily", today = currentCalendarDay(), expandedDate = "", visible = new Set(model.nodes.keys()), verticalScale = 1, horizontalScale = 1, availableHeight = Infinity) {

  const fits = scale => {
    const size = verticalMetrics(scale);
    return visible.size * size.rowHeight <= availableHeight - 46;
  };
  let fit = 1;
  if (Number.isFinite(availableHeight)) {
    let low = 0.10;
    let high = Math.max(1, availableHeight / ROW);
    for (let attempt = 0; attempt < 16; attempt++) {
      const midpoint = (low + high) / 2;
      if (fits(midpoint)) low = midpoint;
      else high = midpoint;
    }
    fit = low;
  }
  const appliedVertical = Math.max(0.08, fit * verticalScale);
  const {rowHeight,cardHeight,bandHeader,bandPadding} = verticalMetrics(appliedVertical);
  const { nodes } = model;
  const {visits, edges: reasons} = timelineVisits(model);
  const edges = reasons;
  const tasks = [...nodes.values()].filter(node => node.type === "task" || node.type === "investigation")
    .sort((a,b) => (a.date?.day ?? Infinity) - (b.date?.day ?? Infinity) || a.id.localeCompare(b.id));
  const dated = [...visits.values()].filter(visit => visit.day !== undefined);
  const unknownGroups = new Set([...visits.values()].filter(v=>visible.has(v.nodeId) && v.day === undefined)
    .map(v=>v.nodeId.split("/").slice(0,2).join("/")));
  const unknownTasks = tasks.filter(node=>unknownGroups.has(node.id));
  const unknownIndex = new Map(unknownTasks.map((task, i) => [task.id, i]));
  const dateStart = availableWidth < 680 ? 145 : 244;
  const current = parseDate(today);
  const yearEnd = dayNumber(Number(today.slice(0, 4)), 12, 31);
  const minimum = Math.min(current.day, ...dated.map(visit => visit.day));
  const maximum = Math.max(yearEnd, ...dated.map(visit => visit.end));
  // Detailed view has a full column for every day, regardless of the total span.
  const dayCount = maximum - minimum + 1;
  const overviewWidth = dayCount <= 31 ? 58 : dayCount <= 92 ? 24 : dayCount <= 400 ? 7 : 3;
  const hasVisibleSwitch = edges.some(edge => edge.type === "switch" && visible.has(edge.to));
  const fitDayWidth = Math.max(36, (availableWidth - dateStart) / 10);
  const dayWidth = scale === "overview" ? Math.max(overviewWidth, hasVisibleSwitch ? CARD_W + 12 : 0) :
    Math.max(12, fitDayWidth * horizontalScale);
  const cardWidth = scale === "daily" ? Math.min(CARD_W, Math.max(10, dayWidth - Math.min(16, dayWidth / 3))) : CARD_W;
  const expandedDay = scale === "daily" ? parseDate(expandedDate)?.day : undefined;
  const extraWidth = expandedDay >= minimum && expandedDay <= maximum ? DAY_DETAILS_WIDTH : 0;
  const daySlots = new Map();
  // Rank starts within each day. Dependencies constrain display, never the reverse.
  const byDay = new Map();
  for (const visit of dated) {
    if (!visible.has(visit.nodeId)) continue;
    if (!byDay.has(visit.day)) byDay.set(visit.day, []);
    byDay.get(visit.day).push(visit);
  }
  const clocks = new Map();
  for (const n of nodes.values()) {
    if (n.type !== "run" || !Number.isFinite(n.date?.at)) continue;
    for (const ancestor of lineage(nodes,n.id)) {
      const key = ancestor.id + ":" + n.date.day;
      clocks.set(key,Math.min(clocks.get(key) ?? Infinity,n.date.at));
    }
  }
  for (const [day,items] of byDay) {
    const pending = new Set(items.map(v=>v.key));
    const before = new Map(items.map(v=>[v.key,[]]));
    for (const e of edges) if (pending.has(e.fromVisit) && pending.has(e.toVisit))
      before.get(e.toVisit).push(e.fromVisit);
    for (const v of items) {
      const parent = nodes.get(v.nodeId).parent;
      const starts = items.filter(t=>t.nodeId===parent);
      if (starts.length && !dated.some(t=>t.nodeId===parent && t.day<day && t.end>=day))
        before.get(v.key).push(starts[0].key);
    }
    const clock = v=>clocks.get(v.nodeId+":"+day) ?? Infinity;
    items.sort((a,b)=>clock(a)-clock(b) || (a.event?.order ?? 0)-(b.event?.order ?? 0)
      || a.nodeId.localeCompare(b.nodeId) || a.key.localeCompare(b.key));
    let slot = -1, previous;
    while (pending.size) {
      const v = items.find(t=>pending.has(t.key) && !before.get(t.key).some(k=>pending.has(k)))
        ?? items.find(t=>pending.has(t.key));
      const parallel = previous && Number.isFinite(clock(v)) && clock(v)===clock(previous)
        && !before.get(v.key).length && !v.event && !previous.event;
      if (!parallel) slot++;
      v.slot = slot;
      pending.delete(v.key);
      previous = v;
    }
    if (slot>0) daySlots.set(day,slot);
  }
  const slotWidth = cardWidth + 20;
  const switchWidths = new Map([...daySlots].map(([day,count]) => [day, count * slotWidth]));
  const switchPadding = [...switchWidths.values()].reduce((sum,width) => sum + width, 0);
  const dateWidth = (dayCount + 1) * dayWidth + COLUMN + extraWidth + switchPadding;
  const unknownStart = dateStart + dateWidth + 20;
  const width = Math.max(availableWidth, unknownStart + unknownTasks.length * COLUMN + 12);
  const dayPositions = new Map();
  let padding = 0;
  for (let day = minimum; day <= maximum + 1; day++) {
    dayPositions.set(day, dateStart + (day - minimum) * dayWidth + padding);
    padding += (switchWidths.get(day) ?? 0) + (day === expandedDay ? extraWidth : 0);
  }
  const xAt = day => dayPositions.get(day);
  const positions = new Map();
  const bands = [];
  const ticks = [];
  for (let day = minimum; day <= maximum; day++) {
    const date = new Date(day * DAY);
    const label = date.toISOString().slice(0, 10);
    const dom = date.getUTCDate();
    const monthStart = dom === 1;
    const weekStart = date.getUTCDay() === 1;
    // Fine granularity: every day. Coarse: only month starts (plus week starts at medium width).
    const drawLine = daySlots.has(day) || label === today || dayWidth >= 40 || monthStart || (dayWidth >= 18 && weekStart);
    const showLabel = dayWidth >= 25 || daySlots.has(day) || label === today || monthStart;
    ticks.push({
      x: xAt(day), width: xAt(day + 1) - xAt(day), label, drawLine, showLabel, today: label === today,
      month: day === minimum || monthStart ? label.slice(0,7) : "",
      weekend: dayWidth >= 40 && (date.getUTCDay() === 0 || date.getUTCDay() === 6),
    });
  }
  let y = 0;
  for (const type of LEVELS) {
    const group = [...nodes.values()].filter(node => visible.has(node.id) && node.type === type)
      .sort((a,b) => (a.date?.day ?? Infinity) - (b.date?.day ?? Infinity) || a.id.localeCompare(b.id));
    if (!group.length) continue;
    const families = new Map();
    for (const node of [...group].sort((a, b) => (a.parent ?? "").localeCompare(b.parent ?? ""))) {
      if (!families.has(node.parent)) families.set(node.parent, []);
      families.get(node.parent).push(node);
    }
    const lanes = [];
    let laneY = y + bandHeader;
    for (const [parent, siblings] of families) {
      const nodeRows = new Map();
      const ids = new Set(siblings.map(node => node.id));
      const upstream = new Map(edges.filter(edge => edge.type !== "switch").map(edge => [edge.toVisit,edge.fromVisit]));
      const ordered = [...visits.values()].filter(visit => ids.has(visit.nodeId))
        .sort((a,b) => (a.day ?? Infinity) - (b.day ?? Infinity) || a.slot - b.slot || a.key.localeCompare(b.key));
      const pending = new Set(ordered);
      const remaining = new Set(ordered.map(visit => visit.key));
      while (pending.size) {
        for (const visit of pending) {
          if (remaining.has(upstream.get(visit.key)) && visits.get(upstream.get(visit.key)).day === visit.day) continue;
          const node = nodes.get(visit.nodeId);
          const taskId = node.id.split("/").slice(0,2).join("/");
          const x = visit.day !== undefined ? xAt(visit.day) + visit.slot * slotWidth
            : unknownStart + (unknownIndex.get(taskId) ?? 0) * COLUMN;
          const nextVisit = ordered.find(other => other.nodeId === node.id && other.day === visit.end &&
            other.slot > visit.slot);
          const endX = nextVisit ? xAt(nextVisit.day) + nextVisit.slot * slotWidth : xAt(visit.end + 1);
          const rightEdge = !nextVisit && visit.end === expandedDay ? endX - extraWidth : endX;
          const span = visit.end > visit.day ? Math.max(cardWidth, rightEdge - x - 12) : cardWidth;
          if (!nodeRows.has(node.id)) nodeRows.set(node.id, nodeRows.size);
          positions.set(visit.key, {x,y:laneY + rowHeight * nodeRows.get(node.id) + bandPadding,span,visit,cardHeight});
          pending.delete(visit);
          remaining.delete(visit.key);
        }
      }
      const laneHeight = nodeRows.size * rowHeight;
      if (parent) lanes.push({ parent, y: laneY, height: laneHeight, count: siblings.length });
      laneY += laneHeight;
    }
    const height = Math.max(bandHeader + rowHeight, laneY - y) + bandPadding;
    bands.push({ type, y, height, count:group.length, lanes });
    y += height;
  }
  // Stable depth-first ordering keeps every expanded subtree contiguous.
  const rows = new Map();
  const children = new Map();
  for (const position of positions.values()) {
    const node = nodes.get(position.visit.nodeId);
    if (!rows.has(node.id)) {
      rows.set(node.id,[]);
      if (!children.has(node.parent)) children.set(node.parent,[]);
      children.get(node.parent).push(node);
    }
    rows.get(node.id).push(position);
  }
  // Cover child starts without bridging a departure and a later return.
  for (const child of [...positions.values()].reverse()) {
    const parentId = nodes.get(child.visit.nodeId).parent;
    const parent = rows.get(parentId)?.filter(p=>p.visit.day<=child.visit.day &&
      (p.visit.end>=child.visit.end || edges.some(e=>e.fromVisit===p.visit.key && e.day===child.visit.end)) && p.x<=child.x).sort((a,b)=>b.x-a.x)[0];
    if (!parent) continue;
    const next = rows.get(parentId).filter(p=>p.x>parent.x).sort((a,b)=>a.x-b.x)[0];
    const end = Math.min(child.x+child.span,next ? next.x-12 : Infinity);
    parent.span = Math.max(parent.span,end-parent.x);
  }
  const treeRows = [];
  y = 0;
  function appendBranch(node,depth) {
    const top = y;
    for (const position of rows.get(node.id)) position.y = top+bandPadding;
    treeRows.push({node,depth,top,height:rowHeight});
    y += rowHeight;

  }
  for (const node of rows.keys()) {
    const item = nodes.get(node);
    appendBranch(item,lineage(nodes,item.id).length-1);
  }
  for (const band of bands) band.y = treeRows.find(row=>row.node.type===band.type)?.top ?? 0;
  return { width, height:y, treeRows, positions, bands, ticks, dayWidth, xAt, unknownStart, unknownTasks, displayEdges:edges, switchWidths, cardHeight, bandHeader, cardWidth, appliedVertical, fit };
}

function segments(points) {
  return points.slice(1).map((point, index) => [points[index], point])
    .filter(([a,b]) => a.x !== b.x || a.y !== b.y);
}

function hitsCard([a,b], card) {
  const left = card.x - 3;
  const right = card.x + card.span + 2;
  const top = card.y - 2;
  const bottom = card.y + (card.cardHeight ?? CARD_H) + 2;
  if (a.y === b.y) return a.y > top && a.y < bottom && Math.max(a.x,b.x) > left && Math.min(a.x,b.x) < right;
  return a.x > left && a.x < right && Math.max(a.y,b.y) > top && Math.min(a.y,b.y) < bottom;
}

function overlap([a,b], [c,d]) {
  if (a.y === b.y && c.y === d.y && Math.abs(a.y - c.y) < 4) {
    return Math.max(0,Math.min(Math.max(a.x,b.x),Math.max(c.x,d.x))-Math.max(Math.min(a.x,b.x),Math.min(c.x,d.x)));
  }
  if (a.x === b.x && c.x === d.x && Math.abs(a.x - c.x) < 4) {
    return Math.max(0,Math.min(Math.max(a.y,b.y),Math.max(c.y,d.y))-Math.max(Math.min(a.y,b.y),Math.min(c.y,d.y)));
  }
  return 0;
}

function nearbyPort(point, used) {
  return used.some(other => (point.y === other.y && Math.abs(point.x - other.x) < 14) ||
    (point.x === other.x && Math.abs(point.y - other.y) < 8));
}

function horizontalPort(preferred, start, end, y, used) {
  const low = start + 4;
  const high = Math.max(low, end - 4);
  const choices = [0,14,-14,28,-28,42,-42].map(delta =>
    Math.max(low,Math.min(high,preferred + delta)));
  return choices.find(x => !nearbyPort({x,y},used)) ?? choices[0];
}

export function routeEvolutionEdge(from, to, lane, sourcePort, obstacles = [], occupied = [], sourceDay = null, ports = {}) {
  const candidates = [];
  const usedSourcePorts = ports.from ?? [];
  const usedTargetPorts = ports.to ?? [];
  const fromHeight = from.cardHeight ?? CARD_H;
  const toHeight = to.cardHeight ?? CARD_H;
  const horizontalOverlap = to.x < from.x + from.span && from.x < to.x + to.span;
  const downward = horizontalOverlap && to.y > from.y + fromHeight;
  const target = downward
    ? { x:Math.max(to.x + 16, from.x + 16), y:to.y }
    : { x:to.x, y:to.y + Math.floor(toHeight / 2) };
  const offset = sourcePort % 6;
  const dayStart = sourceDay?.start ?? from.x;
  const dayEnd = sourceDay?.end ?? from.x + from.span;
  const anchorX = Math.max(dayStart, Math.min(dayEnd - 6, dayStart + 16 + offset * 8));
  if (sourceDay?.sameDay) {
    const goesDown = to.y > from.y;
    const sourceY = goesDown ? from.y + fromHeight : from.y;
    const targetY = goesDown ? to.y : to.y + toHeight;
    const direction = goesDown ? 1 : -1;
    const inset = Math.min(6, from.span / 4, to.span / 4);
    const left = Math.max(dayStart + inset, to.x + inset);
    const right = Math.min(dayEnd, to.x + to.span) - inset;
    if (left <= right) {
      for (const shift of [0, 14, -14, 28, -28, 42]) {
        const x = Math.max(left, Math.min(anchorX + shift, right));
        const direct = [{x,y:sourceY}, {x,y:targetY}];
        if (!nearbyPort(direct[0], usedSourcePorts) && !nearbyPort(direct[1], usedTargetPorts) &&
            !obstacles.some(card => hitsCard(direct,card)) && !occupied.some(line => overlap(direct,line))) {
          return {source:direct[0], target:direct[1], segments:[direct], path:`M ${x} ${sourceY} L ${x} ${targetY}`};
        }
        candidates.push(direct);
      }
    }
    const source = {x:horizontalPort(anchorX,dayStart,dayEnd,sourceY,usedSourcePorts),y:sourceY};
    const targetStart = Math.max(to.x, dayStart);
    const targetEnd = Math.min(to.x + to.span, dayEnd);
    const arrival = targetEnd - targetStart >= 8
      ? {x:horizontalPort(anchorX,targetStart,targetEnd,targetY,usedTargetPorts),y:targetY}
      : {x:horizontalPort(to.x + to.span / 2,to.x,to.x + to.span,targetY,usedTargetPorts),y:targetY};
    const gap = (targetY - sourceY) * direction;
    if (gap > 0) {
      // Aligned or staggered neighbors can use the gap between their rows.
      // Keep both bends in that gap, even if the arrowhead has to be smaller.
      const midpoint = (sourceY + targetY) / 2;
      const elbow = [source, {x:source.x,y:midpoint}, {x:arrival.x,y:midpoint}, arrival];
      const links = segments(elbow);
      if (!nearbyPort(source, usedSourcePorts) && !nearbyPort(arrival, usedTargetPorts) &&
          links.every(link => !obstacles.some(card => hitsCard(link, card)) &&
            !occupied.some(line => overlap(link, line)))) {
        const path = [source, ...links.map(([,end]) => end)]
          .map((point, index) => `${index ? "L" : "M"} ${point.x} ${point.y}`).join(" ");
        return {source, target:arrival, segments:links, path};
      }
      candidates.push(elbow);
    }
    for (const pad of [3, 5, 8, 14, 20, 26]) {
      const exit = sourceY + direction * pad;
      const entry = targetY - direction * pad;
      const rails = new Set([
        Math.min(from.x,to.x) - pad,
        Math.max(from.x + from.span,to.x + to.span) + pad,
      ]);
      for (const card of obstacles) {
        const crossesGap = card.y < Math.max(exit, entry) &&
          card.y + (card.cardHeight ?? CARD_H) > Math.min(exit, entry);
        if (crossesGap) {
          rails.add(card.x - pad);
          rails.add(card.x + card.span + pad);
        }
      }
      for (const x of rails) {
        if (x < 0) continue;
        candidates.push([source,{x:source.x,y:exit},{x,y:exit},{x,y:entry},{x:arrival.x,y:entry},arrival]);
      }
    }
  }
  const preferred = 6 + 4 * (lane % 6);
  const rails = [...new Set([preferred,6,10,14,18,22,26,34,42,50,58,66,74,86,98])].map(gap => target.x-gap);
  if (downward && !sourceDay?.sameDay) {
    for (const shift of [0, 16, 32, 48, 64]) {
      const x = Math.max(target.x, anchorX) + shift;
      if (x >= Math.min(dayEnd, to.x + to.span) - 5) continue;
      candidates.push([{x,y:from.y + fromHeight}, {x,y:to.y}]);
    }
  }
  const leftTarget = {x:to.x,y:to.y + Math.floor(toHeight / 2)};
  for (const rail of sourceDay?.sameDay ? [] : rails.map(x => x + leftTarget.x - target.x)) {
    if (rail <= 0) continue;
    if (!sourceDay && rail > from.x + from.span + 2) {
      const source = { x:from.x + from.span, y:from.y + Math.min(fromHeight - 6, 28 + offset * 3) };
      candidates.push([source, {x:rail,y:source.y}, {x:rail,y:leftTarget.y}, leftTarget]);
    }
    for (const direction of sourceDay ? [1] : to.y >= from.y ? [1,-1] : [-1,1]) {
      const y = from.y + (direction === 1 ? fromHeight : 0);
      const source = {x:horizontalPort(anchorX,dayStart,dayEnd,y,usedSourcePorts),y};
      for (const pad of [3, 6 + 4*(sourcePort % 4), 5, 9, 13, 17, 21]) {
        const exitY = source.y + direction * pad;
        if (exitY < 0) continue;
        candidates.push([source,{x:source.x,y:exitY},{x:rail,y:exitY},{x:rail,y:leftTarget.y},leftTarget]);
      }
    }
  }
  if (sourceDay && !sourceDay.sameDay) {
    const down = to.y > from.y;
    const y = down ? from.y+fromHeight : from.y;
    const source = {x:horizontalPort(anchorX,dayStart,dayEnd,y,usedSourcePorts),y};
    const dest = {x:to.x+to.span,y:to.y+toHeight/2};
    const blocked = obstacles.filter(c=>c.y>Math.min(from.y,to.y) && c.y<Math.max(from.y,to.y));
    for (const pad of [5,9,13]) {
      const rail = Math.max(dest.x,...blocked.map(c=>c.x+c.span))+pad;
      const exit = y+(down?pad:-pad);
      candidates.push([source,{x:source.x,y:exit},{x:rail,y:exit},{x:rail,y:dest.y},dest]);
    }
  }
  let best;
  for (const route of candidates) {
    const links = segments(route);
    let score = links.length * 8;
    const last = links.at(-1);
    if (links.length > 1 && last) {
      const arrivalLength = Math.abs(last[1].x - last[0].x) + Math.abs(last[1].y - last[0].y);
      score += Math.max(0, (ports.arrowSize ?? 8) + 2 - arrivalLength) * 85;
    }
    if (sourceDay?.sameDay && route.some(point => point.x < sourceDay.columnStart || point.x >= sourceDay.columnEnd)) {
      score += 10_000;
    }
    if (nearbyPort(route[0],usedSourcePorts) || nearbyPort(route.at(-1),usedTargetPorts)) score += 10_000_000;
    for (const [index,link] of links.entries()) {
      if ((index > 0 && hitsCard(link,from)) || (index < links.length - 1 && hitsCard(link,to))) score += 1_000_000;
      score += Math.abs(link[1].x-link[0].x)*0.004 + Math.abs(link[1].y-link[0].y)*0.02;
      for (const card of obstacles) if (hitsCard(link,card)) score += 1_000_000;
      for (const line of occupied) score += overlap(link,line)*40;
      for (let earlier = 0; earlier < index - 1; earlier++) {
        // A short U-turn can place both legs under the same stroke or halo.
        const retrace = overlap(link, links[earlier]);
        if (retrace > 0) score += 100_000 + retrace * 100;
      }
      if (best && score > best.score) break;
    }
    if (!best || score < best.score) best = { route, links, score };
  }
  if (!best) return null;
  const {route,links} = best;
  const path = [route[0], ...links.map(([,end]) => end)]
    .map((point, index) => `${index ? "L" : "M"} ${point.x} ${point.y}`).join(" ");
  return { source:route[0], target:route.at(-1), segments:links, path };
}

export function visibleTimelineCards(positions, edges) {
  const cards = new Map([...positions].map(([id, position]) =>
    [id, {...position, members:new Set([id])}]));
  const cardForVisit = new Map([...positions.keys()].map(id => [id,cards.get(id)]));
  const switches = edges.filter(edge => edge.type === "switch");
  for (const departure of switches) {
    const first = positions.get(departure.fromVisit);
    if (!first || first.visit.day >= departure.day || first.visit.end + 1 !== departure.day) continue;
    const back = switches.find(event => event.to === departure.from && event.day === departure.day &&
      event.order > departure.order && positions.has(event.toVisit));
    if (!back) continue;
    const previous = cardForVisit.get(departure.fromVisit);
    const next = cardForVisit.get(back.toVisit);
    if (previous.y !== next.y || previous === next) continue;
    previous.span = Math.max(previous.x + previous.span, next.x + next.span) - previous.x;
    previous.visit = {...previous.visit, end:Math.max(previous.visit.end,next.visit.end)};
    for (const member of next.members) {
      previous.members.add(member);
      cardForVisit.set(member,previous);
    }
    cards.delete(back.toVisit);
  }
  return {cards,cardForVisit};
}

export function decisionPoint(segments, cards, placed) {
  const length = ([a,b]) => Math.abs(a.x-b.x)+Math.abs(a.y-b.y);
  const candidates = [...segments].sort((a,b)=>length(b)-length(a));
  for (const margin of [8,6,4.5]) for (const [a,b] of candidates) {
    const steps = Math.ceil(length([a,b])/2);
    for (let i=0;i<=steps;i++) {
      const ratio = 0.5 + (i%2 ? -1 : 1)*Math.ceil(i/2)/(steps+2);
      const x = a.x+(b.x-a.x)*ratio;
      const y = a.y+(b.y-a.y)*ratio;
      if (placed.some(p=>Math.abs(p.x-x)<2*margin+2 && Math.abs(p.y-y)<2*margin+2)) continue;
      if (cards.some(c=>x>c.x-margin && x<c.x+c.span+margin && y>c.y-margin && y<c.y+c.cardHeight+margin)) continue;
      return {x,y};
    }
  }
  const [a,b] = candidates[0];
  return {x:(a.x+b.x)/2,y:(a.y+b.y)/2};
}

export function createTimeline(container, { onDocument, onBack, onViewChange, projectDocuments }) {
  let model = null;
  let selected = "";
  let availableHeight = 0;
  let branch = [];

  let zoom = 0;
  let heldHorizontal = null;
  let previousRanges = [];
  let zoomAnchor = null;
  let zoomAt = () => {};
  const fitZoom = 0;
  const detailZoom = 3;
  const clampZoom = value => Math.max(-1, Math.min(detailZoom, value));
  const horizontalFor = value => (10 / 31) ** Math.max(0, -value);
  const zoomFromHorizontal = value => clampZoom(-Math.log(value) / Math.log(10 / 31));
  let scrollAnchor = "";
  let expandedDate = "";
  let focusedDate = currentCalendarDay();
  let restoredView = null;
  let readScroll = () => ({});
  function getView() {
    return {branch, selected, date:focusedDate, expanded:expandedDate,
      zoom, heldHorizontal, adaptiveZoom:true, previousRanges, ...readScroll()};
  }
  const publish = (replace = false) => onViewChange?.(replace);

  const make = (tag, label = "", className) => {
    const element = document.createElement(tag);
    element.textContent = label;
    if (className) element.className = className;
    return element;
  };
  const svg = (tag, attrs) => {
    const element = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for (const [name, value] of Object.entries(attrs)) element.setAttribute(name, value);
    return element;
  };

  function render() {
    if (!model) return;
    const { nodes } = model;
    const parents = new Set(branch);
    const visible = new Set([...nodes.values()]
      .filter(node => !node.parent || parents.has(node.parent)).map(node => node.id));
    const hasChildren = new Set([...nodes.values()].map(node => node.parent));
    const previous = container.querySelector(".timeline-scroll");
    const horizontalFactor = heldHorizontal ?? horizontalFor(zoom);
    const verticalFactor = 2 ** Math.max(0, zoom);
    const oldLeft = previous?.scrollLeft ?? 0;
    const oldTop = previous?.scrollTop ?? 0;
    const oldVerticalFactor = Number(previous?.dataset.appliedVertical ?? verticalFactor);
    const gutter = (previous?.clientWidth || container.clientWidth - 34) < 680 ? 145 : 244;
    const oldOrigin = oldLeft + gutter;
    const previousDates = [...(previous?.querySelectorAll(".day-tick") ?? [])];
    const previousDateIndex = previousDates.findLastIndex(tick => parseFloat(tick.style.left) <= oldOrigin);
    const previousDate = previousDates[previousDateIndex];
    const previousStart = parseFloat(previousDate?.style.left);
    const previousEnd = parseFloat(previousDates[previousDateIndex + 1]?.style.left);
    const dayFraction = (oldOrigin - previousStart) / (previousEnd - previousStart);
    const bar = make("div", "", "timeline-bar");
    bar.append(make("h3", model.projectName || "科研工作台"));
    bar.append(make("p", nodes.size + " 个节点 · " +
      [...nodes.values()].filter(node => node.type === "run" && node.date).length + " 次运行", "timeline-status"));
    const switchIssues = model.issues.filter(issue => SWITCH.test(issue.path)||issue.reason.startsWith("五级结构"));
    if (switchIssues.length) {
      const details = make("details", "", "timeline-status");
      details.append(make("summary", "决策待核对 " + switchIssues.length));
      for (const issue of switchIssues) {
        const button = make("button", issue.reason + " · " + issue.path);
        button.addEventListener("click", () => onDocument(issue.path));
        details.append(button);
      }
      bar.append(details);
    }
    const back = make("button", "‹  全部项目", "timeline-back");
    back.type = "button";
    back.addEventListener("click", () => onBack?.());
    const documents = projectDocuments?.(branch) ?? [];
    if (documents.length) {
      const menu = make("details", "", "timeline-doc-menu");
      menu.append(make("summary", "科研文档"));
      const list = make("div", "", "timeline-doc-list");
      for (const {path, label} of documents) {
        const button = make("button", label);
        button.type = "button";
        button.addEventListener("click", () => { menu.open = false; onDocument(path); });
        list.append(button);
      }
      menu.append(list);
      bar.append(menu);
    }
    bar.prepend(back);
    bar.append(make("span","◆ 决策","logic-key"));
    container.replaceChildren(bar);
    if (!nodes.size) {
      container.append(make("p", "当前目录暂无可绘制的科研记录。"));
      return;
    }
    const view = make("div", "", "timeline-scroll");
    view.style.setProperty("--gutter", gutter + "px");
    view.setAttribute("aria-label", "科研项目全层级时间图");
    view.tabIndex = 0;
    view.dataset.horizontalZoom = horizontalFactor;
    view.dataset.verticalZoom = verticalFactor;
    container.append(view);
    const layoutWidth = previous?.clientWidth || container.clientWidth - 34;
    const layoutHeight = Math.max(100,(availableHeight || container.clientHeight - 90));
    const graph = layoutTimeline(model, layoutWidth, "daily", currentCalendarDay(), expandedDate, visible,
      verticalFactor, horizontalFactor, layoutHeight);
    view.dataset.appliedVertical = graph.appliedVertical;
    view.classList.toggle("timeline-dense", graph.appliedVertical <= 0.75);
    view.classList.toggle("timeline-condensed", graph.appliedVertical <= 0.55);
    view.classList.toggle("timeline-micro", graph.cardHeight < 17);
    const { width, height, positions, bands, ticks, dayWidth, xAt, unknownStart, unknownTasks, displayEdges, switchWidths, cardHeight, bandHeader, cardWidth, appliedVertical } = graph;
    const unlinked = unlinkedNodes(model, displayEdges);
    const missingExperimentEdges = missingExperimentPredecessors(model, [...displayEdges, ...model.edges, ...(model.transitions ?? [])]);
    const jumps = make("nav", "", "timeline-jumps");
    jumps.setAttribute("aria-label", "跳到层级");
    for (const band of bands) {
      const jump = make("button", TYPES[band.type] + " " + band.count);
      jump.addEventListener("click", () => { view.scrollTop = band.y + (view.querySelector(".timeline-stage")?.offsetTop ?? 45) - 45; publish(); });
      jumps.append(jump);
    }
    const contextRow = make("div", "", "timeline-context");
    if (branch.length) {
      const breadcrumb = make("nav", "", "timeline-jumps timeline-branch");
      breadcrumb.setAttribute("aria-label", "已展开的科研分支");
      for (const id of branch) {
        const node = nodes.get(id);
        const document = make("button", "查看 " + node.code + " 正文");
        document.title = node.name;
        document.addEventListener("click", () => onDocument(node.main));
        breadcrumb.append(document);
      }
      contextRow.append(breadcrumb);
    }
    const rangeControls = make("div", "", "timeline-zoom");
    rangeControls.setAttribute("aria-label", "可见日期范围");
    const rangeLabel = make("span", "");
    for (const [label, title, factor] of [["−", "缩小视图", 1 / 1.35], ["+", "放大视图", 1.35]]) {
      const button = make("button", label);
      button.setAttribute("aria-label", title);
      button.disabled = factor < 1 ? zoom <= -1 : zoom >= detailZoom;
      button.addEventListener("click", () => zoomAt(zoom + Math.sign(factor - 1) * 0.25, view.clientWidth / 2, false));
      rangeControls.append(button);
      if (label === "−") rangeControls.append(rangeLabel);
    }
    const undoRange = make("button", "上一个范围");
    undoRange.disabled = previousRanges.length === 0;
    undoRange.addEventListener("click", () => {
      const last = previousRanges.pop();
      zoom = last.zoom;
      heldHorizontal = last.heldHorizontal ?? null;
      restoredView = last;
      render();
      publish();
    });
    const fitButton = make("button", "适应一屏");
    fitButton.addEventListener("click", () => {
      view.scrollTop = 0;
      if (zoom !== fitZoom || heldHorizontal !== null) zoomAt(fitZoom, view.clientWidth / 2, false, true, true);
      else publish();
    });
    jumps.append(rangeControls, undoRange, fitButton);
    const dayStatus = make("p", "", "timeline-day-status");
    dayStatus.setAttribute("role", "status");
    contextRow.append(dayStatus);
    view.before(jumps, contextRow);
    function toggleDay(label) {
      expandedDate = expandedDate === label ? "" : label;
      focusedDate = label;
      scrollAnchor = label;
      if (expandedDate) view.scrollTop = 0;
      render();
      publish();
    }
    const go = make("label", "定位日期", "timeline-date");
    const dateInput = make("input");
    dateInput.type = "date";
    if (ticks.length) {
      dateInput.min = ticks[0].label;
      dateInput.max = ticks.at(-1).label;
      dateInput.addEventListener("change", () => {
        const exact = ticks.find(tick => tick.label === dateInput.value);
        // With a coarse axis the requested day may have no tick; jump to the nearest one at or after it.
        const target = exact ?? ticks.find(tick => tick.label >= dateInput.value) ?? ticks.at(-1);
        if (target) { view.scrollLeft = Math.max(0, target.x - gutter); focusDay(target.label); publish(); }
      });
      go.append(dateInput);
      jumps.append(go);
      const pendingRuns = [...nodes.values()].filter(node => node.type === "run" && !node.date).length;
      if (pendingRuns) {
        const pending = make("button", "日期待确认 " + pendingRuns);
        pending.addEventListener("click", () => {
          view.scrollLeft = Math.max(0, unknownStart - gutter);
          view.scrollTop = 0;
          focusDay("");
          publish();
        });
        jumps.append(pending);
      }
    }
    const axis = make("div", "", "timeline-axis");
    axis.style.width = width + "px";
    const axisLabel = make("span", "", "time-tick axis-current-month");
    axis.append(axisLabel);
    const monthTicks = [];
    for (const tick of ticks) {
      if (tick.showLabel) {
        const label = make("button", tick.label.slice(-2) + (tick.today && tick.width >= 78 ? " · 今天" : ""), "time-tick day-tick" + (tick.today ? " today-tick" : ""));
        label.type = "button";
        label.dataset.date = tick.label;
        label.title = tick.label;
        label.setAttribute("aria-expanded", String(expandedDate === tick.label));
        label.addEventListener("click", () => {
          if (activityForDay(model, tick.label).runs) toggleDay(tick.label);
          else { focusDay(tick.label); publish(); }
        });
        label.style.left = tick.x + "px";
        axis.append(label);
      }
      if (tick.month) {
        const month = make("span", tick.month, "time-tick month-tick");
        month.style.left = tick.x + "px";
        axis.append(month);
        monthTicks.push({element:month, x:tick.x});
      }
    }
    if (unknownTasks.length) {
      const unknown = make("span", "日期待确认", "time-tick pending-axis");
      unknown.style.left = unknownStart + "px";
      axis.append(unknown);
      for (const [i, task] of unknownTasks.entries()) {
        const taskKey = make("span", task.code, "time-tick pending-task");
        taskKey.style.left = unknownStart + i * COLUMN + "px";
        axis.append(taskKey);
      }
    }
    let drag = null;
    let suppressDateClick = false;
    const position = clientX => clientX - view.getBoundingClientRect().left + view.scrollLeft - view.clientLeft;
    function tickAt(x) {
      return ticks.findLast(tick => tick.x <= x && x < tick.x + tick.width);
    }
    function rememberRange() {
      previousRanges = [...previousRanges.slice(-7), {zoom, heldHorizontal, ...readScroll()}];
    }
    zoomAt = (value, screenX, replace = true, remember = !replace, reset = false) => {
      let next = zoom > fitZoom && value < fitZoom ? fitZoom : clampZoom(value);
      let held = reset ? null : heldHorizontal;
      if (held !== null && next <= 0) {
        next = clampZoom(zoomFromHorizontal(held) + next);
        held = null;
      }
      if (next === zoom && held === heldHorizontal) return;
      const anchorX = view.scrollLeft + screenX;
      const tick = tickAt(anchorX);
      if (tick && (held ?? horizontalFor(next)) !== horizontalFactor) zoomAnchor = {label:tick.label, fraction:(anchorX - tick.x) / tick.width, screenX};
      if (remember) rememberRange();
      zoom = next;
      heldHorizontal = held;
      render();
      publish(replace);
    };
    axis.addEventListener("pointerdown", event => {
      if (event.pointerType === "touch" || event.button !== 0) return;
      const first = tickAt(position(event.clientX));
      if (first) drag = {id:event.pointerId, first, last:first, start:event.clientX};
    });
    axis.addEventListener("pointermove", event => {
      if (drag?.id !== event.pointerId || Math.abs(event.clientX - drag.start) < 5 && !drag.mark) return;
      if (!drag.mark) {
        axis.setPointerCapture(event.pointerId);
        drag.mark = make("div", "", "timeline-range-selection");
        axis.append(drag.mark);
      }
      drag.last = tickAt(position(event.clientX)) ?? drag.last;
      drag.mark.style.left = Math.min(drag.first.x, drag.last.x) + "px";
      drag.mark.style.width = (Math.max(drag.first.x + drag.first.width, drag.last.x + drag.last.width) -
        Math.min(drag.first.x, drag.last.x)) + "px";
    });
    axis.addEventListener("pointercancel", () => { drag?.mark?.remove(); drag = null; });
    axis.addEventListener("pointerleave", () => { if (!drag?.mark) drag = null; });
    axis.addEventListener("click", event => { if (suppressDateClick) event.stopPropagation(); }, true);
    axis.addEventListener("pointerup", event => {
      if (drag?.id !== event.pointerId) return;
      const {first, last, mark} = drag;
      drag = null;
      if (!mark) return;
      mark.remove();
      suppressDateClick = true;
      const start = first.x <= last.x ? first : last;
      const end = first.x <= last.x ? last : first;
      const viewport = view.clientWidth - 4;
      let low = 10 / 31;
      let high = 1;
      for (let i = 0; i < 14; i++) {
        const mid = (low + high) / 2;
        const candidate = layoutTimeline(model, layoutWidth, "daily", currentCalendarDay(), "", visible,
          verticalFactor, mid, layoutHeight);
        const from = candidate.ticks.find(tick => tick.label === start.label);
        const to = candidate.ticks.find(tick => tick.label === end.label);
        if (to.x + to.width - from.x <= viewport) low = mid;
        else high = mid;
      }
      rememberRange();
      expandedDate = "";
      zoom = zoomFromHorizontal(low);
      heldHorizontal = null;
      zoomAnchor = {label:start.label, fraction:0, screenX:0};
      render();
      publish();
    });
    view.append(axis);
    function updateVisibleMonth() {
      view.style.setProperty("--plot-left",(view.scrollLeft + gutter)+"px");
      const left = view.scrollLeft + gutter;
      const first = ticks.find(t=>t.x+t.width>left+1);
      const last = tickAt(view.scrollLeft + view.clientWidth - 8) ?? ticks.at(-1);
      axisLabel.textContent = first?.label.slice(0,7) ?? "日期待确认";
      for (const m of monthTicks) m.element.hidden = m.x < left;
      rangeLabel.textContent = first && last ? first.label+" 至 "+last.label : "日期待确认";
    }
    const stage = make("div", "", "timeline-stage");
    stage.style.width = width + "px";
    stage.style.height = height + "px";
    const tree = make("div","","tree-labels");
    tree.style.width = gutter-5+"px";
    const sections = new Set();
    for (const {node,depth,top,height:rowHeight} of graph.treeRows) {
      const stripe = make("div","","timeline-band");
      stripe.style.top = top+"px";
      stripe.style.height = rowHeight+"px";
      stage.append(stripe);
      const label = make("div","","tree-row");
      label.dataset.active = String(parents.has(node.id));
      if (!sections.has(node.type)) {
        sections.add(node.type);
        label.dataset.section = stripe.dataset.section = String.fromCharCode(96 + sections.size);
      }
      label.style.top = top+"px";
      label.style.height = rowHeight+"px";
      label.style.paddingLeft = gutter < 200 ? "3px" : "21px";
      const toggle = make("button",parents.has(node.id)?"▾":"▸");
      toggle.hidden = !hasChildren.has(node.id);
      toggle.setAttribute("aria-label","展开或折叠 "+node.name);
      toggle.onclick = () => cards.get(rowsByNode.get(node.id))?.click();
      const text = make("button",node.code+" "+node.name);
      text.title = "查看正文 · "+node.name;
      text.onclick = () => onDocument(node.main);
      label.append(toggle,text);
      const state = missingExperimentEdges.has(node.id) ? "unexplained" : unlinked.get(node.id);
      if (state) {
        const tag = make("button","缺边","relation-state");
        tag.title = "缺少有效来源";
        tag.style.cssText = "flex:none;margin-left:auto;font-size:10px;color:"+(state==="unexplained"?"#ba2828":"#506684");
        tag.onclick = () => onDocument(node.main);
        label.append(tag);
      }
      tree.append(label);
    }
    stage.append(tree);
    const grid = svg("svg", {width,height, class:"timeline-grid", "aria-hidden":"true"});
    const plot = svg("svg", {width,height, class:"timeline-edges", "aria-label":"实验迭代连线"});
    const gap = verticalMetrics(appliedVertical).rowHeight - cardHeight;
    const arrowSize = Math.min(7, Math.max(3, gap * 0.24));
    for (const { x, width: tickWidth, month, weekend, drawLine, today } of ticks) {
      if (weekend || today) grid.append(svg("rect", {x,y:0,width:tickWidth,height,fill:today ? "#91c9c0" : "#c9d9ec",opacity:today ? 0.19 : 0.15}));
      if (!drawLine) continue;
      grid.append(svg("line", {x1:x,y1:0,x2:x,y2:height,stroke:today ? "#679f96" : month ? "#a9bdd0" : "#dce5ef","stroke-dasharray":month || today ? "0" : "2 6"}));
    }
    if (unknownTasks.length) grid.append(svg("line", {x1:unknownStart-12,y1:0,x2:unknownStart-12,y2:height,stroke:"#a9bdd0","stroke-dasharray":"5 6"}));
    stage.append(grid,plot);

    const {cards:cardPositions,cardForVisit} = visibleTimelineCards(positions,displayEdges);
    const sourcePorts = new Map();
    const usedPorts = new Map();
    function reservePort(visit, point) {
      if (!usedPorts.has(visit)) usedPorts.set(visit, []);
      usedPorts.get(visit).push(point);
    }
    let lane = 0;
    const occupied = [];
    const decisionLayer = make("div","","decision-layer");
    const decisionPositions = [];
    const paths = [];
    const junctions = new Map();
    const junctionCards = [];
    const place = (point,edge,label) => {
      decisionPositions.push(point);
      const button = make("button","","logic-node");
      button.title = label;
      button.setAttribute("aria-label",label);
      button.dataset.decision = edge.decisionPath ?? edge.path;
      button.style.left = point.x+"px";
      button.style.top = point.y+"px";
      button.onclick = () => onDocument(button.dataset.decision);
      decisionLayer.append(button);
      return button;
    };
    for (const edge of displayEdges) {
      if (!cardForVisit.has(edge.fromVisit) || !cardForVisit.has(edge.toVisit)) continue;
      if (edge.type!=="merge" && edge.type!=="fork") {
        paths.push(edge);
        continue;
      }
      const key = JSON.stringify([edge.decisionPath,edge.type,edge.type==="merge"?edge.toVisit:edge.fromVisit]);
      if (!junctions.has(key)) junctions.set(key,[]);
      junctions.get(key).push(edge);
    }
    for (const [key,group] of junctions) {
      const edge = group[0];
      if (group.length===1) { paths.push(edge); continue; }
      const merge = edge.type==="merge";
      const anchor = cardForVisit.get(merge?edge.toVisit:edge.fromVisit);
      const firstChild = Math.min(...group.map(e=>cardForVisit.get(e.toVisit).x));
      const rail = firstChild-13;
      const targets = group.map(e=>cardForVisit.get(e.toVisit));
      const bus = !merge && rail>gutter+4 && targets.every(t=>t.y>anchor.y &&
        ![...cardPositions.values()].some(c=>c!==t && c.y>anchor.y && c.y<=t.y &&
          c.x+c.span>=rail-2 && (c.y<t.y ? c.x<=rail+2 : c.x<t.x)));
      const x = bus ? rail : Math.min(anchor.x+anchor.span-5,Math.max(anchor.x,merge ? anchor.x : firstChild)+Math.min(16,anchor.span/2));
      const y = merge ? anchor.y-gap/2 : anchor.y+anchor.cardHeight+gap/2;
      const launchDay = merge ? anchor.visit.day : Math.min(...group.map(e=>cardForVisit.get(e.toVisit).visit.day));
      const visit = {...anchor.visit,key,...(Number.isFinite(launchDay)?{day:launchDay,end:launchDay}:{})};
      const radius = Math.min(6,gap/5);
      const junction = {x:x-8,y:y-radius,span:16,cardHeight:radius*2,visit};
      cardForVisit.set(key,junction);
      junctionCards.push(junction);

      place({x,y},edge,(merge?"汇合":"分叉")+" · "+edge.label);
      paths.push({...edge,junction:true,...(merge?{fromVisit:key}:{toVisit:key})});
      if (bus) {
        const bottom = Math.max(...targets.map(t=>t.y+t.cardHeight/2));
        const d = [`M ${x} ${y} V ${bottom}`];
        occupied.push([{x,y},{x,y:bottom}]);
        for (const t of targets) {
          const cy=t.y+t.cardHeight/2, a=arrowSize;
          d.push(`M ${x} ${cy} H ${t.x} M ${t.x-a} ${cy-a*.55} L ${t.x} ${cy} L ${t.x-a} ${cy+a*.55}`);
          occupied.push([{x,y:cy},{x:t.x,y:cy}]);
        }
        plot.append(svg("path",{class:"evolution-edge",d:d.join(" "),fill:"none",stroke:"#586987","stroke-width":1.3}));
        continue;
      }
      for (const item of group)
        paths.push({...item,junction:true,...(merge?{toVisit:key}:{fromVisit:key})});
    }
    for (const edge of paths) {
      const from = cardForVisit.get(edge.fromVisit);
      const to = cardForVisit.get(edge.toVisit);
      if (!from || !to) continue;
      const port = sourcePorts.get(from) ?? 0;
      const obstacles = [...cardPositions.values(),...junctionCards].filter(position => position !== from && position !== to);
      const fromDate = from.visit;
      const toDate = (positions.get(edge.toVisit) ?? to).visit;
      const transition = Math.max(fromDate.day, Math.min(edge.day ?? toDate.day ?? fromDate.end, fromDate.end));
      const start = Math.max(from.x, xAt(transition) ?? from.x);
      const end = Math.min(xAt(transition + 1) ?? from.x + from.span, from.x + from.span);
      const sameDay = toDate.day !== undefined && transition === toDate.day;
      const route = routeEvolutionEdge(from, to, lane++, port, obstacles, occupied, {
        start, end, sameDay, columnStart:xAt(transition), columnEnd:xAt(transition + 1),
      }, {from:usedPorts.get(from), to:usedPorts.get(to), arrowSize});
      if (!route?.segments.length) continue;
      const [arrivalStart, arrivalEnd] = route.segments.at(-1);
      const dx = arrivalEnd.x - arrivalStart.x;
      const dy = arrivalEnd.y - arrivalStart.y;
      const arrivalLength = Math.hypot(dx, dy);
      const headLength = Math.min(arrowSize, arrivalLength * 0.8);
      const alongX = dx / arrivalLength * headLength;
      const alongY = dy / arrivalLength * headLength;
      const wingX = alongY * 0.55;
      const wingY = alongX * 0.55;
      const baseX = arrivalEnd.x - alongX;
      const baseY = arrivalEnd.y - alongY;
      const arrowPath = route.path +
        ` M ${baseX + wingX} ${baseY - wingY} L ${arrivalEnd.x} ${arrivalEnd.y} L ${baseX - wingX} ${baseY + wingY}`;
      occupied.push(...route.segments);
      sourcePorts.set(from, port + 1);
      reservePort(from, route.source);
      reservePort(to, route.target);
      const label = nodes.get(edge.from).code + " → " + nodes.get(edge.to).code + " · " + edge.label +
        (edge.type === "switch" ? " · " + dateLabel(edge.day) + " 第 " + edge.order + " 次" : "");
      const group = svg("g", {class:"evolution-link", "aria-hidden":"true"});
      group.append(svg("path", {class:"evolution-edge-halo", d:arrowPath, fill:"none"}),
        svg("path", {class:"evolution-edge",d:arrowPath,fill:"none",stroke:edge.type==="activity" ? "#94a3b8" : "#586987",
          "stroke-width":arrowSize <= 5 ? 1.2 : 1.65,"stroke-linejoin":"round","stroke-linecap":"round"}));
      if (!edge.junction && edge.type!=="activity") {
        const point = decisionPoint(route.segments, obstacles.concat(from,to), decisionPositions);
        if (route.segments.length===1 && route.source.x===route.target.x) point.y -= Math.sign(dy)*arrowSize/2;
        const kind = edge.kind ?? (edge.type==="fork" ? "分叉" : edge.type==="merge" ? "汇合" : edge.type==="switch" ? "切换" : "承接");
        place(point,edge,kind+" · "+label);
      }
      plot.append(group);
    }

    // Unlinked summaries remain in the history reader. References do not imply causality.
    stage.append(decisionLayer);
    const cards = new Map();
    const rowsByNode = new Map();
    function focusDay(label) {
      if (label && expandedDate && label !== expandedDate) {
        expandedDate = "";
        focusedDate = label;
        scrollAnchor = label;
        render();
        return;
      }
      focusedDate = label;
      dateInput.value = label;
      const { active, runs } = activityForDay(model, label);
      const day = parseDate(label)?.day;
      for (const [key, card] of cards) {
        const visit = cardPositions.get(key).visit;
        card.classList.toggle("map-day-active", active.has(visit.nodeId) && day >= visit.day && day <= visit.end);
      }
      for (const tick of axis.querySelectorAll("[data-date]")) {
        tick.setAttribute("aria-pressed", String(tick.dataset.date === label));
      }
      if (!label) {
        dayStatus.textContent = "日期待确认 · 不计入当天 RUN；点击卡片查看已知证据。";
        return;
      }
      if (!runs) {
        dayStatus.textContent = label + " · 当天没有已核实开始的 RUN";
        return;
      }
      const counts = new Map();
      for (const id of active) {
        const kind = nodes.get(id).type;
        counts.set(kind, (counts.get(kind) ?? 0) + 1);
      }
      dayStatus.textContent = label + " · " + runs + " 个 RUN" +
        " → " + (counts.get("experiment") ?? 0) + " 个 EX" +
        " → " + (counts.get("benchmark") ?? 0) + " 个 Benchmark" +
        " → " + (counts.get("task") ?? 0) + " 个 TASK → " + (counts.get("investigation") ?? 0) + " 个 INV";
    }

    function fitAfterNodeClick() {
      zoom = fitZoom;
      heldHorizontal = null;
      view.scrollTop = 0;
      render();
    }

    function open(path, id) {
      selected = id;
      for (const button of stage.querySelectorAll("[aria-current]")) button.removeAttribute("aria-current");
      const button = [...stage.querySelectorAll("[data-path]")].find(item => item.dataset.path === path);
      button?.setAttribute("aria-current", "true");
      onDocument(path);
    }
    const dateOwners = new Map();
    for (const {visit} of positions.values()) {
      for (const day of nodes.get(visit.nodeId).activeDays?.keys() ?? []) {
        if (day >= visit.day && day <= visit.end) dateOwners.set(visit.nodeId + ":" + day, visit.key);
      }
    }
    for (const [key, {x,y,span,visit,members}] of cardPositions) {
      const node = nodes.get(visit.nodeId);
      const card = make("button", "", "time-node map-node");
      card.dataset.kind = node.type;
      card.dataset.path = node.main;
      card.dataset.visit = key;
      cards.set(key, card);
      rowsByNode.set(node.id,key);
      card.style.left = x + "px";
      card.style.top = y + "px";
      card.style.height = cardHeight + "px";
      card.style.width = span + "px";
      if (span < 40) card.classList.add("mark-only");
      if (span > cardWidth) {
        card.classList.add("map-span");
        card.style.setProperty("--bar-end",(x+span-18)+"px");
      }
      const dates = visit.day !== undefined ? (visit.end > visit.day
        ? dateLabel(visit.day) + " → " + dateLabel(visit.end) : dateLabel(visit.day)) : "";
      card.title = node.code + " · " + node.name + (dates
        ? " · " + dates + " · " + (visit.event ? "启用记录" : node.date?.kind ?? "启用记录") + (node.date?.basis ? " · " + node.date.basis : "")
        : (node.evidenceDate ? " · 开始日待核实；已有证据 " + node.evidenceDate : " · 尚无可定位的运行开始日")) + (node.status ? " · " + node.status : "") +
        (node.metadataWarnings.length ? " · " + node.metadataWarnings.join("；") : "");
      const caption = make("span", "", "map-caption");
      const meta = make("small");
      meta.append(make("span", node.code, "node-code"));
      const displayDate = dates ? dates.replace(/\d{4}-/g, "") : "";
      if (displayDate) meta.append("  ·  " + displayDate);
      if (visit.event && members.size === 1) meta.append("  #" + visit.event.order);
      if (node.batch) meta.append("  ·  并行批次 "+node.batch);
      caption.append(meta);
      caption.append(make("strong", node.name));
      if (appliedVertical <= 0.55) {
        const compact = make("span", "", "map-compact-caption");
        const localCode = node.code.replace(/^[A-Z]+-/, "");
        const shortCode = span < 40 ? localCode.replace(/^0+(?=\d+_v)/, "").replace("_v", "v") : localCode;
        compact.append(make("span", span >= 70 ? node.code : shortCode, "map-compact-code"));
        if (span >= 108) compact.append(make("span", node.name, "map-compact-name"));
        caption.append(compact);
      }
      card.append(caption);
      const edgeStatus = missingExperimentEdges.has(node.id) ? "unexplained" : unlinked.get(node.id);
      if (edgeStatus === "unexplained") {
        const label = missingExperimentEdges.has(node.id) ? "缺承接边" : "缺边待核对";
        card.dataset.edgeStatus = edgeStatus;
        card.append(make("span", label, "map-edge-status"));
        card.title += " · " + label;
      }
      if (node.type !== "run") {
        const total = make("span", "共 " + (node.totalRuns ?? 0), "run-total");
        total.title = "下属 RUN 总数";
        card.append(total);
      }
      if (node.activeDays) {
        for (const [day, count] of node.activeDays) {
          if (!members.has(dateOwners.get(node.id + ":" + day))) continue;
          const mark = make("span", String(count), "run-day-mark");
          mark.title = dateLabel(day) + " · " + count + " 个 RUN";
          mark.style.left = (Math.max(0, xAt(day) - x) + 5) + "px";
          card.append(mark);
        }
      }
      if (node.status) card.dataset.status = node.status;
      card.setAttribute("aria-label", card.title);
      if (node.id === selected) card.setAttribute("aria-current", "true");
      if (hasChildren.has(node.id)) {
        const expanded = parents.has(node.id);
        card.setAttribute("aria-expanded", String(expanded));
        caption.firstElementChild.prepend(expanded ? "▾ " : "▸ ");
        card.addEventListener("click", () => {
          branch = lineage(nodes, node.id).reverse().map(item => item.id);
          if (expanded) branch.pop();
          selected = node.id;
          expandedDate = "";
          fitAfterNodeClick();
          const current = [...container.querySelectorAll(".map-node")].find(item => item.dataset.path === node.main);
          current?.focus({preventScroll:true});
          publish();
        });
      } else {
        card.addEventListener("click", () => {
          selected = node.id;
          fitAfterNodeClick();
          onDocument(node.main);
        });
      }
      stage.append(card);
    }
    const expandedTick = ticks.find(tick => tick.label === expandedDate);
    if (expandedTick) {
      const {active, runs} = activityForDay(model, expandedDate);
      const day = parseDate(expandedDate).day;
      const children = new Map();
      for (const id of [...active].sort()) {
        if (!visible.has(id)) continue;
        const node = nodes.get(id);
        if (!children.has(node.parent)) children.set(node.parent, []);
        children.get(node.parent).push(node);
      }
      const panel = make("section", "", "day-details");
      panel.style.left = (expandedTick.x + dayWidth + (switchWidths.get(parseDate(expandedDate).day) ?? 0) + 8) + "px";
      panel.setAttribute("aria-label", expandedDate + " RUN 归属");
      const panelHeader = make("header");
      panelHeader.append(make("strong", expandedDate + " · " + runs + " 个 RUN"));
      const close = make("button", "收起");
      close.addEventListener("click", () => toggleDay(expandedDate));
      panelHeader.append(close);
      panel.append(panelHeader, make("small", "明细随主图展开范围显示"));
      const renderGroup = parent => {
        const list = make("ul");
        for (const node of children.get(parent) ?? []) {
          const row = make("li");
          const count = node.activeDays?.get(day);
          const button = make("button", node.code + " · " + node.name);
          button.title = button.textContent;
          button.addEventListener("click", () => open(node.main, node.id));
          row.append(button);
          if (count) row.append(make("span", count + " RUN", "day-group-count"));
          if (children.has(node.id)) row.append(renderGroup(node.id));
          list.append(row);
        }
        return list;
      };
      panel.append(renderGroup(undefined));
      stage.append(panel);
    }
    view.append(stage);
    const anchoredTick = ticks.find(tick => tick.label === scrollAnchor);
    const resizedTick = ticks.find(tick => tick.label === previousDate?.dataset.date);
    const unchangedDayLeft = resizedTick && Number.isFinite(dayFraction)
      ? Math.max(0, resizedTick.x + dayFraction * resizedTick.width - gutter) : oldLeft;
    const incoming = restoredView;
    restoredView = null;
    const restoredTick = incoming && ticks.find(tick => tick.label === incoming.anchor);
    const restoredLeft = restoredTick
      ? restoredTick.x + (Number.isFinite(incoming.offset) ? incoming.offset * restoredTick.width : 0) - gutter
      : incoming?.left;
    const zoomTick = zoomAnchor && ticks.find(tick => tick.label === zoomAnchor.label);
    const zoomLeft = zoomTick ? zoomTick.x + zoomAnchor.fraction * zoomTick.width - zoomAnchor.screenX : undefined;
    zoomAnchor = null;
    view.scrollLeft = Number.isFinite(zoomLeft) ? Math.max(0, zoomLeft) : Number.isFinite(restoredLeft) ? Math.max(0,restoredLeft)
      : anchoredTick ? Math.max(0, anchoredTick.x - gutter) : unchangedDayLeft;
    scrollAnchor = "";
    view.scrollTop = Number.isFinite(incoming?.top) ? Math.max(0,incoming.top)
      : oldTop * appliedVertical / oldVerticalFactor;
    readScroll = () => {
      const origin = view.scrollLeft + gutter;
      const tick = origin < unknownStart && ticks.findLast(item => item.x <= origin);
      return tick ? {anchor:tick.label, offset:Number(((origin-tick.x)/tick.width).toFixed(4)), top:Math.round(view.scrollTop)}
        : {left:Math.round(view.scrollLeft), top:Math.round(view.scrollTop)};
    };
    updateVisibleMonth();
    focusDay(focusedDate);
    let scrollFrame = 0;
    view.addEventListener("scroll", () => {
      updateVisibleMonth();
      if (scrollFrame) return;
      scrollFrame = requestAnimationFrame(() => {
        scrollFrame = 0;
        if (view.isConnected) publish(true);
      });
    }, {passive:true});
    requestAnimationFrame(() => {
      if (!view.isConnected || !view.clientHeight || (Math.abs(view.clientHeight - availableHeight) <= 2)) return;
      availableHeight = view.clientHeight;
      render();
    });
  }

  let wheelFrame = 0;
  let wheelDelta = 0;
  let wheelX = 0;
  let lastWheelTime = -Infinity;
  let rememberWheelRange = false;
  container.addEventListener("wheel", event => {
    const view = event.target.closest(".timeline-scroll");
    if (!event.ctrlKey || !view) return;
    event.preventDefault();
    if (event.timeStamp - lastWheelTime > 250) rememberWheelRange = true;
    lastWheelTime = event.timeStamp;
    wheelDelta += event.deltaY * (event.deltaMode === 1 ? 16 : 1);
    wheelX = event.clientX - view.getBoundingClientRect().left - view.clientLeft;
    if (wheelFrame) return;
    wheelFrame = requestAnimationFrame(() => {
      wheelFrame = 0;
      const step = Math.max(-0.5, Math.min(0.5, -wheelDelta * 0.006));
      wheelDelta = 0;
      zoomAt(zoom + step, wheelX, true, rememberWheelRange);
      rememberWheelRange = false;
    });
  }, {passive:false});

  const touchDistance = touches => Math.hypot(
    touches[0].clientX - touches[1].clientX, touches[0].clientY - touches[1].clientY
  );
  let gesture = null;
  container.addEventListener("touchstart", event => {
    if (gesture || event.touches.length !== 2 || !event.target.closest(".timeline-scroll")) return;
    const start = touchDistance(event.touches);
    if (!start) return;
    const listeners = new AbortController();
    gesture = listeners;
    const initialZoom = zoom;
    let firstMove = true;
    event.preventDefault();
    function move(update) {
      if (update.touches.length !== 2) return;
      update.preventDefault();
      const ratio = touchDistance(update.touches) / start;
      const view = container.querySelector(".timeline-scroll");
      const midpoint = (update.touches[0].clientX + update.touches[1].clientX) / 2;
      if (view && Number.isFinite(ratio) && clampZoom(initialZoom + Math.log(ratio)) !== zoom) {
        zoomAt(initialZoom + Math.log(ratio), midpoint - view.getBoundingClientRect().left - view.clientLeft, true, firstMove);
        firstMove = false;
      }
    }
    function finish(update) {
      if (update.touches.length >= 2 && update.type !== "touchcancel") return;
      listeners.abort();
      gesture = null;
    }
    document.addEventListener("touchmove",move,{capture:true,passive:false,signal:listeners.signal});
    document.addEventListener("touchend",finish,{capture:true,signal:listeners.signal});
    document.addEventListener("touchcancel",finish,{capture:true,signal:listeners.signal});
  }, {passive:false});

  window.addEventListener("resize", () => {
    if (!model || !container.getBoundingClientRect().height) return;
    availableHeight = 0;
    render();
  });

  return {
    setModel(value, path = "", view = {}) {
      model = value;
      availableHeight = 0;
      const readZoom = state => Number.isFinite(state?.zoom)
        ? (state.adaptiveZoom ? Math.max(-1, state.zoom) : clampZoom(state.zoom > 0 ? Math.max(0, state.zoom - 1) : state.zoom))
        : Number.isFinite(state?.horizontal) && state.horizontal < 1 ? zoomFromHorizontal(state.horizontal) : 0;
      zoom = readZoom(view);
      heldHorizontal = Number.isFinite(view.heldHorizontal) ? view.heldHorizontal : null;
      previousRanges = (Array.isArray(view.previousRanges) ? view.previousRanges : []).slice(-8)
        .filter(item => item && (Number.isFinite(item.zoom) || Number.isFinite(item.horizontal)))
        .map(item => ({...item, zoom:readZoom({...item, adaptiveZoom:view.adaptiveZoom})}));
      const validDate = label => typeof label === "string" && /^\d{4}-\d{2}-\d{2}$/.test(label) && parseDate(label);
      focusedDate = view.date === "" || validDate(view.date) ? view.date : currentCalendarDay();
      expandedDate = validDate(view.expanded) && view.expanded === focusedDate ? view.expanded : "";
      selected = model.nodes.has(view.selected) ? view.selected : identity(path)?.id ?? "";
      branch = [];
      const route = Array.isArray(view.branch) ? view.branch.slice(0,4) : [];
      const first = model.nodes.get(route[0]);
      if (first?.type === "task" && first.parent) route.unshift(first.parent);
      for (const id of route) {
        const node = model.nodes.get(id);
        if (!node || node.type === "run" || node.parent !== branch.at(-1)) break;
        branch.push(id);
      }
      readScroll = () => ({});
      restoredView = { ...view, top:Number.isFinite(view.top) ? view.top : 0 };
      scrollAnchor = view.date === undefined && !view.anchor && !Number.isFinite(view.left)
        ? dateLabel(parseDate(focusedDate).day - 7) : focusedDate;
      render();
    },
    getView,
    render,
  };
}
