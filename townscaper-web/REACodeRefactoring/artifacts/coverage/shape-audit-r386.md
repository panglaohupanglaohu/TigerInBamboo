# 表外 · next[1]「形状漂移对账」结案（r386）

> 这一项连挂五轮（r381 立、r383 换查法、r384/r385 未动）。本轮用可复算的静态检索器做完，结论：**全仓 0 条**。

## 1. 病型是什么

「期望值按**旧 data 形状**取值」：数组 ↔ Set ↔ Map ↔ TypedArray ↔ 对象字面量互串。
典型形态：

- `const used = []` 之后调 `used.add(...)`（array 用 Set 的 API，会抛 TypeError）；
- `const seen = new Set()` 之后写 `seen[id]`（**不会抛错**，只会恒 undefined —— 静默失效，最危险）；
- `const byId = new Map()` 之后写 `byId[3]`（同上，静默）；
- 对象字面量上调 `.has()` / `.push()`。

历史检索式 `grep "expect ="` 只能抓到「拿旧常量当期望值」的那一处（`c09-terrain-c:167`，r381 已修），**抓不到形状互串**。所以五轮都在同一个检索式上空转。

## 2. 本轮做法：不用 grep，用静态形状对账

新增 `tools/shape-audit-r386.mjs`（只读、不改任何 src）：

1. **建绑定**：扫 `const/let/var NAME = RHS` 与 `this.NAME = RHS`，RHS **锚定开头**判容器类型
   （`new Set(` / `new Map(` / `new TypedArray(` / `[]` / `[...]` / `new Array(` / `Array.from(` / `{`）。
   - 一行多声明（`const a = [], b = new Set()`）按**顶层逗号**拆开，逐个绑定；
   - 行内嵌套声明（`const f = () => { const out = []; … }`）单独补扫；
   - **函数参数一律记为「形状未知」** —— 参数遮蔽是这类静态扫描的主要误报源。
2. **定形状**：按行序取**最近的前一条绑定**；绑定形状未知 ⇒ 跳过（不猜）。
3. **对账**：核每个 `NAME.member` 与 `NAME[...]`，成员不属于该容器 API 集即报。
   - TypedArray 本来就有 `reduce/map/filter/sort`，不计入违规；
   - 对象字面量只有**当方法调用**（`obj.push(`）才算，`fx.pop++` 这类同名计数器属性合法。

## 3. 检测器自身的可信度（关键）

「0 条」只有在能抓到已知病型时才可信。固化回归测试 `tests/shape-audit-r386.mjs` +
样本 `tests/fixtures/shape-drift/{drift,clean}.mjs`（`fixtures/` 目录已被扫描器排除，不污染全仓计数）：

```
$ node tests/shape-audit-r386.mjs
PASS shape audit r386: 4 种植入漂移全命中 / clean 0 误报 / 全仓 src+tests 0 候选
EXIT=0
```

- `drift.mjs`：`used(array).add` / `seen(set)[x]` / `byId(map)[x]` / `plain(object).has(` —— **4/4 命中**，且逐条核对过名字与违规成员（防止「凑够 4 条但抓错人」）；
- `clean.mjs`：Set 用 `add/has/size`、Map 用 `set/get`、数组用 `push/length/includes`、TypedArray 用 `[i]`+`reduce`、对象数组下标 —— **0 误报**。

## 4. 全仓结果

```
$ node tools/shape-audit-r386.mjs --json
{ "files": 1281, "count": 0, "ambiguousNames": 35537 }
```

| 范围 | 文件 | 候选 |
|---|---|---|
| `src/` | 417 | **0** |
| `tests/` | 867 | **0** |

garden / field-plots / hub 三族逐点核对（这几处是 r381 点名要看的）：

- `src/core/garden-paths.js` 返回 `{ path: Set, hub: number\|null, endpoints: array, reachable: number }`；
- 消费方全部按 Set 用：`src/build/yard-r56.js:28` `for (const id of …path)`、`src/build/buildings.js:131` 同、
  `src/build/garden-plots-c07.js:89` 用 `plan.path.has(b.id)`、`tests/garden-paths.mjs` 用 `.has/.size/[...]` —— **一致**；
- `garden.paths` 是 `build.pathCells`（`Set`）经 `src/world/worldmesh.js:261` 透出，
  消费方 `tests/courtyard-grass-browser.cjs:41/46/48` 与 `garden.html` 全用 `for…of` / `.size` —— **一致**；
- `hubs` 是 Set：`src/build/garden-plots-c07.js:60` 建、`buildings.js:671` 取 `.size`、`:167` 用 `.has` —— **一致**；
- `field-plots` 族用 `Map`（`plotOf`）+ 数组（`plots`），`field-plot-map.js` 全按 `.get` / 下标正确使用 —— **一致**。

## 5. 结论与遗留

- **形状漂移：0 条**，全仓（含 tests）无「数组/Set/Map/TypedArray/对象字面量互串」的成员调用。这一项可以结案。
- 一处**有意为之的多态**，不算漂移但记录在案：`src/core/region-groups.js:105`
  `labels instanceof Map ? labels.get(i) : labels[i]` —— 显式分支，两侧形状各自正确。
- 检测器有已知盲区（诚实列出，不要当成「已证明无 bug」）：
  1. 跨文件/跨模块返回值的形状不做推断，只在该文件内按最近声明判；
  2. 经函数返回值拿到的容器（无本地声明）不判 —— 这类只能靠运行时测试兜；
  3. 参数被重新赋值为另一种形状时不判（参数一律视为未知）。
- 因此本项的定位是「**静态可判的那一类已清零**」，不是「形状问题不存在」。
