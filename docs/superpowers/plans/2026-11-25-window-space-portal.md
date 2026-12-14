# 窗户穿越太空彩蛋 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 点击交互书房的窗玻璃后，从实际点击位置穿越到全屏动态太空，并可再次点击或按 Escape 无损返回书房。

**Architecture:** 沿用 Three.js Raycaster 物件点击，只把玻璃注册为 `space` 动作并附带屏幕坐标。React 层挂载独立 `SpacePortal`，复用现有 `StarField` 和真实深空资产，以 clip-path 星门动画覆盖书房；书房 canvas 不卸载，只在门户期间暂停高频渲染。

**Tech Stack:** React 19、TypeScript、Three.js、CSS clip-path/animation、现有 StarField Canvas 2D。

**约束:** 当前任务不执行 git commit、push 或部署，因此本计划不包含提交步骤。

---

## 文件结构

- 新建 `src/components/room/SpacePortal.tsx`：太空层生命周期、入口坐标、退出、焦点与 reduced-motion。
- 修改 `src/components/room/types.ts`：增加 `space` 动作和入口坐标类型。
- 修改 `src/components/room/highQualityScene.ts`：将窗玻璃注册为空间入口。
- 修改 `src/components/room/RoomCanvas.tsx`：把点击坐标传给动作处理层。
- 修改 `src/components/room/InteractiveRoom.tsx`：管理门户状态、临时暂停书房渲染并恢复焦点。
- 修改 `src/room.css`：星门扩张/收缩、闪光、暗角和 reduced-motion。
- 新建临时验证 `/tmp/window-space-portal-red.cjs`：源码契约，先 RED 后 GREEN。

### Task 1: 建立失败契约

**Files:**
- Create: `/tmp/window-space-portal-red.cjs`
- Test: `src/components/room/{types,highQualityScene,RoomCanvas,InteractiveRoom,SpacePortal}.tsx`

- [ ] **Step 1: 写入静态契约**

```js
const fs = require('node:fs');
const root = '/Users/moonshot/workspace/github/zqlApp';
const read = (file) => fs.readFileSync(`${root}/${file}`, 'utf8');
const contracts = [
  ['space action', /'space'/.test(read('src/components/room/types.ts'))],
  ['click origin type', /RoomActionOrigin/.test(read('src/components/room/types.ts'))],
  ['interactive glass', /markAction\(glass,\s*'space'\)/.test(read('src/components/room/highQualityScene.ts'))],
  ['origin passed from canvas', /onActionRef\.current\(action,\s*selectedQuote,\s*origin\)/.test(read('src/components/room/RoomCanvas.tsx'))],
  ['portal component', fs.existsSync(`${root}/src/components/room/SpacePortal.tsx`)],
  ['portal wired', /<SpacePortal/.test(read('src/components/room/InteractiveRoom.tsx'))],
];
const failed = contracts.filter(([, pass]) => !pass);
if (failed.length) {
  console.error(`WINDOW SPACE RED (${failed.length}/${contracts.length} missing)`);
  failed.forEach(([name]) => console.error(`- ${name}`));
  process.exit(1);
}
console.log('WINDOW SPACE GREEN');
```

- [ ] **Step 2: 运行并确认按功能缺失而失败**

Run:

```bash
node /tmp/window-space-portal-red.cjs
```

Expected: 非零退出，输出 `WINDOW SPACE RED`，列出尚未实现的动作、玻璃、坐标和门户组件。

### Task 2: 注册窗玻璃点击与坐标传递

**Files:**
- Modify: `src/components/room/types.ts`
- Modify: `src/components/room/highQualityScene.ts:231-246,604-607`
- Modify: `src/components/room/RoomCanvas.tsx:12-20,44,346-383`
- Test: `/tmp/window-space-portal-red.cjs`

- [ ] **Step 1: 扩展类型**

在 `types.ts` 增加：

```ts
export type RoomActionOrigin = { x: number; y: number };
```

并把 `'space'` 加入 `RoomAction`。

- [ ] **Step 2: 把玻璃加入可交互集合**

在 `createArchitecture` 中设置：

```ts
glass.name = 'Interactive window glass portal';
markAction(glass, 'space');
```

返回 `{ root, glass, rain: createRain(...) }`。场景构建后执行：

```ts
interactive.push(architecture.glass);
```

- [ ] **Step 3: 传递真实点击位置**

`RoomCanvasProps.onAction` 改为：

```ts
onAction: (action: RoomAction, quote?: RoomQuote, origin?: RoomActionOrigin) => void;
```

把 `'space'` 加入 `actions`，并在 `pickAction` 中构造：

```ts
const origin = { x: event.clientX, y: event.clientY };
```

桌面和触摸分支都调用：

```ts
onActionRef.current(action, selectedQuote, origin);
```

- [ ] **Step 4: 运行契约确认前三项转绿**

Run: `node /tmp/window-space-portal-red.cjs`

Expected: 仍因门户组件/接线缺失而失败，但 `space action`、`click origin type`、`interactive glass`、`origin passed from canvas` 不再出现在失败列表。

### Task 3: 实现 SpacePortal

**Files:**
- Create: `src/components/room/SpacePortal.tsx`
- Modify: `src/room.css`
- Test: `/tmp/window-space-portal-red.cjs`

- [ ] **Step 1: 新建门户组件**

组件接收：

```ts
type SpacePortalProps = {
  origin: RoomActionOrigin;
  onReturn: () => void;
};
```

挂载后聚焦 `role="dialog"` 容器，复用 `<StarField />`；通过 CSS 变量写入入口坐标。输入武装 500ms 后，主指针点击启动 700ms 收缩；Escape 调用同一退出函数。`prefers-reduced-motion` 下退出延迟为 0。清理计时器和键盘监听，避免卸载后更新状态。

核心结构：

```tsx
<div
  ref={rootRef}
  className="space-portal"
  data-space-portal="open"
  data-closing={closing}
  role="dialog"
  aria-modal="true"
  aria-label="太空穿越彩蛋，点击任意位置或按 Escape 返回书房"
  tabIndex={-1}
  style={portalStyle}
  onPointerDown={handlePointerDown}
>
  <StarField />
  <div className="space-portal-flash" aria-hidden="true" />
  <div className="space-portal-vignette" aria-hidden="true" />
</div>
```

- [ ] **Step 2: 添加门户视觉 CSS**

实现以下状态：

```css
.space-portal {
  --space-origin-x: 50vw;
  --space-origin-y: 40vh;
  position: fixed;
  inset: 0;
  z-index: 130;
  overflow: hidden;
  isolation: isolate;
  background: #02030c;
  outline: none;
  cursor: zoom-out;
  animation: space-portal-enter 1500ms cubic-bezier(.16,.84,.24,1) both;
}
.space-portal > canvas { z-index: 0; }
```

入口动画从 `circle(0 at var(--space-origin-x) var(--space-origin-y))` 扩张到 `circle(150vmax at ...)`，伴随轻微 scale/brightness；`data-closing='true'` 反向收缩。闪光层只在入口阶段衰减，暗角层持续存在。媒体查询 `prefers-reduced-motion: reduce` 改为 120ms 淡入淡出，关闭 clip-path、scale 和闪光。

- [ ] **Step 3: 运行 TypeScript 局部检查**

Run:

```bash
export PATH="/Users/moonshot/.nvm/versions/node/v22.20.0/bin:$PATH"
npx eslint src/components/room/SpacePortal.tsx
```

Expected: 退出 0。

### Task 4: 在 InteractiveRoom 接线

**Files:**
- Modify: `src/components/room/InteractiveRoom.tsx`
- Test: `/tmp/window-space-portal-red.cjs`

- [ ] **Step 1: 增加门户状态**

```ts
const [spaceOrigin, setSpaceOrigin] = useState<RoomActionOrigin | null>(null);
```

- [ ] **Step 2: 包装 canvas 动作**

新增 `handleCanvasAction`：当动作是 `space` 时保存 canvas 返回的坐标；坐标缺失时使用视口 `(68%, 38%)`。其他动作原样交给 `activateAction`。

- [ ] **Step 3: 管理 Escape 与返回焦点**

父级全局键盘处理在门户打开时直接返回，让 `SpacePortal` 独占 Escape。`closeSpacePortal` 清空坐标并调用 `focusScene()`。

- [ ] **Step 4: 渲染并暂停背后场景**

```tsx
<RoomCanvas
  loFi={loFi || spaceOrigin !== null}
  onAction={handleCanvasAction}
  ...
/>
{spaceOrigin && <SpacePortal origin={spaceOrigin} onReturn={closeSpacePortal} />}
```

在 `.room-shell` 添加 `data-space-portal={spaceOrigin ? 'open' : 'closed'}` 供浏览器验证。

- [ ] **Step 5: 运行契约至 GREEN**

Run: `node /tmp/window-space-portal-red.cjs`

Expected: `WINDOW SPACE GREEN`。

### Task 5: 浏览器行为与视觉验证

**Files:**
- Screenshots: `/tmp/window-space-portal-desktop.png`
- Screenshots: `/tmp/window-space-portal-mobile.png`

- [ ] **Step 1: 确认唯一开发服务**

Run:

```bash
lsof -nP -iTCP:5174 -sTCP:LISTEN
curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:5174/me
```

Expected: 只有一个监听进程，HTTP `200`。

- [ ] **Step 2: 桌面验证**

在浏览器以 1440×900 打开 `/me` 的交互主题：点击窗玻璃，确认门户从该点扩张到真实深空；等待稳定后点击任意位置，确认回到同一书房画面。再次进入并按 Escape，确认返回。点击窗框不触发，拖动椅子不触发。

- [ ] **Step 3: 手机验证**

以 iPhone 14 Pro 393×852 打开，拖动到可见窗玻璃后触摸，确认星门覆盖安全区；再次触摸返回，无页面滚动、无双击缩放或残留黑屏。

- [ ] **Step 4: 状态保持**

记录进入前后的 `.room-shell` `data-chair-x/data-chair-z`、书房 canvas 身份和唱片状态；门户返回后应保持一致，canvas 不应重建。

### Task 6: 最终静态与生产验证

**Files:**
- Verify all modified files

- [ ] **Step 1: ESLint**

Run:

```bash
export PATH="/Users/moonshot/.nvm/versions/node/v22.20.0/bin:$PATH"
npx eslint src/components/room/SpacePortal.tsx src/components/room/InteractiveRoom.tsx src/components/room/RoomCanvas.tsx src/components/room/highQualityScene.ts src/components/room/types.ts
```

Expected: 退出 0。

- [ ] **Step 2: 生产构建**

Run: `npm run build`

Expected: TypeScript 与 Vite 构建退出 0；仅允许项目既有 Browserslist、Tailwind duration 和 chunk-size 警告。

- [ ] **Step 3: 差异检查**

Run: `git diff --check`

Expected: 退出 0、无输出。

- [ ] **Step 4: 记录边界**

不得宣称完整 18 项书房回归，除非原 `/tmp/high-quality-room-verify.cjs` 仍存在并实际 fresh 运行通过。最终记录本彩蛋的 RED→GREEN、桌面/手机实测、构建、ESLint 与 diff-check 证据。
