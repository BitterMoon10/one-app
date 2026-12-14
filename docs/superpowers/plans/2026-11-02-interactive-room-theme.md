# 交互书房主题 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 在现有「一键换装」中新增第三种【交互】主题，用 Three.js 低多边形雨夜书房展示白开水资料、作品、片单和书单，并保留前两种主题与移动端可用性。

**Architecture:** 共享 `theme.ts` 负责三主题持久化和订阅；App 在 interactive 时以 InteractiveRoom 替换 Routes，切回后恢复原路由。RoomCanvas 负责 3D 场景与射线交互，React DOM 负责所有信息面板和等价操作按钮，任何内容都不依赖 WebGL 才能阅读。

**Tech Stack:** React 19、TypeScript、React Router、Three.js 0.186、Tailwind CSS、原生 CSS、Node 契约脚本、Puppeteer。

**约束:** 不新增依赖，不修改个人文案，不复制参考站素材。用户未授权本次实施过程中的 git commit/push，因此所有任务只改本地文件并验证，不执行提交步骤。

---

### Task 1: 三主题状态与共享切换菜单

**Files:**
- Create: `src/utils/theme.ts`
- Create: `src/components/theme/ThemeSwitcher.tsx`
- Modify: `src/components/pirate/SiteHeader.tsx`
- Modify: `index.html`
- Test: `/tmp/interactive-theme-red.cjs`

- [ ] **Step 1: 写失败契约**

```js
const fs = require('node:fs');
const assert = require('node:assert/strict');
const theme = fs.readFileSync('src/utils/theme.ts', 'utf8');
const switcher = fs.readFileSync('src/components/theme/ThemeSwitcher.tsx', 'utf8');
assert.ok(theme.includes("interactive"));
assert.ok(theme.includes("export const setTheme"));
assert.ok(theme.includes("export const subscribeTheme"));
for (const label of ['盗版', '赛博', '交互']) assert.ok(switcher.includes(label));
```

- [ ] **Step 2: 运行并确认因文件不存在而失败**

Run: `node /tmp/interactive-theme-red.cjs`
Expected: FAIL，`ENOENT` 或找不到 `interactive`，不是语法错误。

- [ ] **Step 3: 实现主题工具**

```ts
export type Theme = 'pirate' | 'cyber' | 'interactive';
const THEME_KEY = 'zql-theme';

export const getTheme = (): Theme => {
  const value = document.documentElement.dataset.theme;
  return value === 'cyber' || value === 'interactive' ? value : 'pirate';
};

export const setTheme = (theme: Theme) => {
  document.documentElement.dataset.theme = theme;
  try { localStorage.setItem(THEME_KEY, theme); } catch { /* 仅本次会话生效 */ }
};

export const subscribeTheme = (listener: (theme: Theme) => void) => {
  const observer = new MutationObserver(() => listener(getTheme()));
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  return () => observer.disconnect();
};
```

`ThemeSwitcher` 用按钮展开菜单，三个选项调用 `setTheme`；当前项有 `aria-checked`，点击外部和 Escape 关闭，菜单项标签严格为「盗版」「赛博」「交互」。`SiteHeader` 删除二选一 state/toggle，渲染共享组件。`index.html` 将恢复逻辑改为：

```js
const theme = window.localStorage.getItem('zql-theme');
document.documentElement.setAttribute(
  'data-theme',
  theme === 'cyber' || theme === 'interactive' ? theme : 'pirate'
);
```

- [ ] **Step 4: 运行契约和静态检查**

Run: `node /tmp/interactive-theme-red.cjs && npx eslint src/utils/theme.ts src/components/theme/ThemeSwitcher.tsx src/components/pirate/SiteHeader.tsx`
Expected: 契约 PASS，eslint 0 errors。

### Task 2: 书房 DOM、信息面板与全部内容入口

**Files:**
- Create: `src/components/room/types.ts`
- Create: `src/components/room/RoomPanel.tsx`
- Create: `src/components/room/InteractiveRoom.tsx`
- Create: `src/room.css`
- Test: `/tmp/room-dom-red.cjs`

- [ ] **Step 1: 写失败契约**

```js
const fs = require('node:fs');
const assert = require('node:assert/strict');
const room = fs.readFileSync('src/components/room/InteractiveRoom.tsx', 'utf8');
for (const token of ['ABOUT_ME', 'MOVIE_LIST', 'BOOK_LIST', '关于我', '我的作品', '片单与书单', '流畅模式', '美短起司']) {
  assert.ok(room.includes(token), `missing ${token}`);
}
assert.ok(room.includes("data-room-panel"));
```

- [ ] **Step 2: 运行并确认失败**

Run: `node /tmp/room-dom-red.cjs`
Expected: FAIL，文件不存在。

- [ ] **Step 3: 定义动作和面板接口**

```ts
export type RoomPanelKind = 'about' | 'media' | 'works';
export type RoomAction = RoomPanelKind | 'cat' | 'lamp' | 'zoom';
```

`RoomPanel` 接收 `kind: RoomPanelKind | null`、`onClose: () => void`、`onWatch: () => void`。kind 为 null 时不渲染；打开后关闭按钮自动聚焦，Escape 关闭，关闭后由 InteractiveRoom 把焦点还给触发按钮。

- [ ] **Step 4: 实现内容面板和对象按钮**

InteractiveRoom 直接从 `ABOUT_ME` 渲染资料与自白，从 `MOVIE_LIST`/`BOOK_LIST` 渲染封面，从 `ABOUT_ME.works` 渲染作品。底部按钮为「电脑 C」「书籍 B」「录像机 V」「猫咪」「台灯 L」「聚焦 Z」，声音按钮调用现有 `bgm.toggle()`，流畅模式按钮切换 `loFi` state。`onWatch` 调用 `setTheme('pirate')` 并 `navigate('/works')`。

猫彩蛋只显示「美短起司：今日营业结束，拒绝加班。」；不添加人物资料。流畅模式默认值为 `matchMedia('(prefers-reduced-motion: reduce)').matches`。

- [ ] **Step 5: 添加书房局部 CSS**

`.room-shell` 使用 fixed inset-0、深色背景和 100dvh；`.room-panel` 桌面位于右侧且 max-height 80dvh，手机在底部且 max-height 62dvh；所有对象按钮 min-height 44px。媒体查询只覆盖 `.room-*`，不写 pirate/cyber 全局选择器。

- [ ] **Step 6: 运行契约与 lint**

Run: `node /tmp/room-dom-red.cjs && npx eslint src/components/room/*.tsx src/components/room/types.ts`
Expected: PASS，0 errors。

### Task 3: Three.js 低多边形书房场景

**Files:**
- Create: `src/components/room/sceneObjects.ts`
- Create: `src/components/room/RoomCanvas.tsx`
- Test: `/tmp/room-scene-red.cjs`

- [ ] **Step 1: 写失败契约**

```js
const fs = require('node:fs');
const assert = require('node:assert/strict');
const scene = fs.readFileSync('src/components/room/sceneObjects.ts', 'utf8');
const canvas = fs.readFileSync('src/components/room/RoomCanvas.tsx', 'utf8');
for (const token of ['createDesk', 'createCrt', 'createLamp', 'createBooks', 'createCat', 'createRainWindow']) {
  assert.ok(scene.includes(token), `missing ${token}`);
}
for (const token of ['Raycaster', 'data-room-scene', 'forceContextLoss', 'cancelAnimationFrame']) {
  assert.ok(canvas.includes(token), `missing ${token}`);
}
```

- [ ] **Step 2: 运行并确认失败**

Run: `node /tmp/room-scene-red.cjs`
Expected: FAIL，文件不存在。

- [ ] **Step 3: 实现独立物件工厂**

每个工厂返回 `THREE.Group`，可点击子网格向上冒泡设置 `userData.action`，颜色不依赖外部贴图：

```ts
export const createCrt = () => {
  const group = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(3.6, 2.7, 1.8), new THREE.MeshStandardMaterial({ color: 0x292824 }));
  const screen = new THREE.Mesh(new THREE.BoxGeometry(2.75, 1.85, 0.08), new THREE.MeshBasicMaterial({ color: 0x335c78 }));
  screen.position.set(0, 0.2, 0.94);
  screen.userData.action = 'about';
  group.add(body, screen);
  group.userData.action = 'about';
  return group;
};
```

`createDesk` 用木色盒体；`createLamp` 用圆柱灯杆、锥体灯罩与 PointLight；`createBooks` 用多色盒体和录像机；`createCat` 用灰白球体/锥形耳朵表现美短起司，禁黄色；`createRainWindow` 用冷蓝平面、窗框和雨丝 LineSegments。CRT 另用 CanvasTexture 绘制「白开水 / Infra 工程师」。

- [ ] **Step 4: 实现 RoomCanvas 生命周期**

Props 为：

```ts
type RoomCanvasProps = {
  loFi: boolean;
  lampOn: boolean;
  zoomed: boolean;
  catPulse: number;
  onAction: (action: RoomAction) => void;
};
```

初始化 PerspectiveCamera、AmbientLight、PointLight、场景物件与 renderer；canvas 设置 `data-room-scene="true"` 和 aria-hidden。Raycaster 只响应 pointerup 且位移小于 6px 的点击，pointer 拖动仅改变有限目标角度，滚轮限制距离。手机 DPR≤1.5、雨丝减半、无阴影，桌面 DPR≤2。

- [ ] **Step 5: 实现动画和完整清理**

loFi=false 时雨丝下降、猫待机、镜头向目标缓动；loFi=true 时取消连续 RAF，仅在 props/pointer 变化后 `render()`。卸载时取消 RAF、移除全部监听、遍历 scene dispose geometry/material/map、dispose renderer、forceContextLoss、remove canvas。WebGL 失败时只设置 `onError` 对应的 fallback，不抛出到页面。

- [ ] **Step 6: 运行契约、TypeScript 和 lint**

Run: `node /tmp/room-scene-red.cjs && npx tsc -b && npx eslint src/components/room/sceneObjects.ts src/components/room/RoomCanvas.tsx`
Expected: PASS，0 errors。

### Task 4: App 集成、三主题隔离和作品回跳

**Files:**
- Modify: `src/App.tsx`
- Modify: `src/main.tsx`（仅当尚未引入 room.css 时）
- Modify: `src/components/pirate/CyberScene.tsx`（复用 subscribeTheme，不改变视觉）
- Test: `/tmp/interactive-room-integration-red.cjs`

- [ ] **Step 1: 写失败浏览器检查**

Puppeteer 打开 `/me`，点击「一键换装」→「交互」，断言：

```js
await page.waitForSelector('[data-room-scene], .room-shell');
assert.equal(await page.$$eval('canvas[data-cyber-scene]', nodes => nodes.length), 0);
assert.equal(await page.$('.pirate-panel'), null);
assert.ok((await page.$eval('html', node => node.dataset.theme)) === 'interactive');
```

- [ ] **Step 2: 运行并确认失败**

Run: `node /tmp/interactive-room-integration-red.cjs`
Expected: FAIL，当前没有【交互】菜单项或 `.room-shell`。

- [ ] **Step 3: 集成 App**

App 用 `useEffect/useState` 订阅主题：interactive 时返回 `<InteractiveRoom />`，否则返回现有 Routes 容器；FireworksCanvas 保持原行为，CyberScene 只在 cyber 渲染。InteractiveRoom 引入 room.css，场景 fallback 也保留 DOM 按钮。作品按钮调用 `setTheme('pirate')` 后 `navigate('/works')`。

- [ ] **Step 4: 运行集成检查**

Run: `node /tmp/interactive-room-integration-red.cjs`
Expected: PASS；再选择【赛博】出现 CyberScene，选择【盗版】恢复原 `/me` 面板。

### Task 5: 交互、移动端和降级浏览器验证

**Files:**
- Create: `/tmp/interactive-room-verify.cjs`
- Create: `/tmp/interactive-room-frames-a.png`
- Create: `/tmp/interactive-room-frames-b.png`

- [ ] **Step 1: 验证全部对象与键盘**

在 `/me` 进入交互，依次点击「电脑 C」「书籍 B」「录像机 V」，断言资料、封面、作品原文；点击猫咪出现彩蛋；点击台灯比较场景截图；按 Z 检查聚焦状态；按 Escape 关闭面板。每个 3D 对象也通过计算其屏幕坐标后执行至少一次 canvas 实际点击。

- [ ] **Step 2: 验证作品回跳与刷新持久化**

作品面板点击《one day》后断言 `location.pathname === '/works'` 且 `data-theme === 'pirate'`。重新选择交互并刷新，断言仍为交互；切 cyber 刷新仍为 cyber；切 pirate 后无房间 canvas。

- [ ] **Step 3: 验证移动端与无溢出**

390×844@2x 下访问 `/me`，断言 `scrollWidth === innerWidth === 390`，全部对象按钮高度≥44px，所有面板均可阅读并关闭，保存 `/tmp/room-mobile.png`。桌面保存 `/tmp/room-desktop.png`，盗版 `/me` 保存 `/tmp/room-pirate.png`。

- [ ] **Step 4: 验证流畅模式和动画**

普通模式间隔 1.5 秒保存两帧并用 ffmpeg 转 RGB、Python 标准库计算非零像素差；流畅模式开启后连续两帧除 UI 外无场景动画。模拟 `prefers-reduced-motion: reduce`，断言流畅模式默认按下。禁用 WebGL 后仍点击电脑并读到资料。

- [ ] **Step 5: 最终完整验证**

Run:

```bash
export PATH="/Users/moonshot/.nvm/versions/node/v22.20.0/bin:$PATH"
npm run build
npx eslint src/App.tsx src/components/pirate/SiteHeader.tsx src/components/pirate/CyberScene.tsx src/components/theme/*.tsx src/components/room/*.tsx src/components/room/*.ts src/utils/theme.ts
node /tmp/interactive-theme-red.cjs
node /tmp/room-dom-red.cjs
node /tmp/room-scene-red.cjs
node /tmp/interactive-room-verify.cjs
git diff --check
```

Expected: 全部 exit 0、浏览器无 pageerror；三张截图实际目检后向用户提供 `http://localhost:5174/me`，说明尚未提交或部署。
