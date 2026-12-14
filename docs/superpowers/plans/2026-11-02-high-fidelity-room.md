# 高保真交互书房 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 删除低多边形视觉，使用本地 CC0 真实模型、PBR 材质、照片级夜景与电影感光照，重做接近 felixrieseberg.com 的交互书房，同时保留三主题和个人数据。

**Architecture:** 沿用 `InteractiveRoom`、面板和 `theme.ts`，只替换 Three.js 场景与必要的交互状态。`RoomCanvas` 通过 GLTFLoader/RGBELoader 加载本地模型，资产清单元数据独立管理；首版先完成高保真画面，再补进入动画与 CRT 频道，最后做性能和回归验收。

**Tech Stack:** React 19、TypeScript、Three.js GLTFLoader/RGBELoader、本地 glTF+PBR 纹理、夜景 HDRI、Puppeteer。

**约束:** 不使用参考站线上资产，不保留低模风格，不新增运行时依赖，不修改个人文案，不执行 git commit/push。

---

### Task 1: 资产清单与高保真场景替换

**Files:**
- Create: `src/components/room/sceneAssets.ts`
- Create: `src/components/room/highQualityScene.ts`
- Replace: `src/components/room/RoomCanvas.tsx`
- Remove when unused: `src/components/room/sceneObjects.ts`
- Create: `public/models/CREDITS.md`
- Test: `/tmp/high-quality-room-red.cjs`

已下载并校验 MD5 的本地资产：

- `television_02` 2k：CRT 机身与 PBR 纹理。
- `WoodenTable_01` 1k：长木桌。
- `desk_lamp_arm_01` 1k：真实台灯。
- `potted_plant_02` 1k：陶盆绿植。
- `book_encyclopedia_set_01` 1k：书籍。
- `cassette_player` 1k：磁带机。
- `modern_buildings_night_1k.hdr`：窗外城市夜景。
- `studio_small_09_1k.hdr`：材质反射环境。

- [ ] **Step 1: 写失败契约**

```js
const fs = require('node:fs');
const assert = require('node:assert/strict');
for (const asset of ['television_02','WoodenTable_01','desk_lamp_arm_01','potted_plant_02','book_encyclopedia_set_01','cassette_player']) {
  assert.ok(fs.readFileSync('src/components/room/sceneAssets.ts','utf8').includes(asset), asset);
}
const source = fs.readFileSync('src/components/room/RoomCanvas.tsx','utf8');
assert.ok(source.includes('GLTFLoader'));
assert.ok(source.includes('RGBELoader'));
assert.ok(!source.includes('createStudy'));
```

先运行看到 `sceneAssets.ts` 不存在或 token 缺失的 RED。

- [ ] **Step 2: 建立资产清单与统一加载/归一化**

`sceneAssets.ts` 导出每个模型的 url、目标尺寸、位置、旋转、action，以及两个 HDRI url。`highQualityScene.ts` 提供 `loadModel`、按包围盒归一化、材质纹理色彩空间、阴影和动作标记工具；不要复制大段加载逻辑。

- [ ] **Step 3: 替换场景**

RoomCanvas 保持原 props 和 DOM 契约，加载真实模型，房间采用暖色墙面/木地板、冷蓝夜景窗框、ACES tone mapping、PBR 材质、柔和阴影和暖灯/冷窗对比。电视屏幕用独立 CanvasTexture 显示白开水；不得再出现低模猫，猫互动可保留 DOM 彩蛋，后续用相框承载。模型不得漂浮、穿桌或出画。

- [ ] **Step 4: 浏览器视觉 RED/GREEN**

先记录低模截图 `/tmp/room-desktop.png` 为旧版对照。新版截 `/tmp/room-hq-desktop.png`，必须真实显示 glTF 网格与夜景，`pageerror=[]`、所有资源 HTTP 200，主代理与独立 reviewer 目检确认不再是低模。

### Task 2: 参考站进入方式与 CRT 频道

**Files:**
- Modify: `src/components/room/InteractiveRoom.tsx`
- Modify: `src/components/room/RoomCanvas.tsx`
- Modify: `src/room.css`
- Test: `/tmp/room-entry-red.cjs`

- [ ] **Step 1: 写进入流程失败检查**

断言存在 `onReady`、加载百分比、`CLICK TO ENTER`、频道 `1–6`，先看到 RED。

- [ ] **Step 2: 实现加载与进入**

模型/HDRI 加载期间显示真实进度；就绪后允许点击进入，进入时淡出加载层。未点击前不自动播放声音，加载失败仍能用 DOM 阅读资料。

- [ ] **Step 3: 实现 CRT 频道和电脑入口**

1=关于我，2=作品，3=片单书单，4=我在想，5=猫咪彩蛋，6=屏保；C 聚焦电脑、M 磁带机、Z 电视、L 台灯、Esc 返回。保留原 C/B/V 作为辅助快捷键，所有操作仍有 DOM 等价按钮。

- [ ] **Step 4: 验证进入和频道**

真实点击 CLICK TO ENTER，数字1–6与C/M/Z/L/Esc均改变唯一状态；无重复 canvas/RAF，原三主题和作品回跳保持。

### Task 3: 性能、移动端与整体验收

**Files:**
- Modify: `src/components/room/RoomCanvas.tsx`
- Modify: `src/room.css`
- Test: `/tmp/high-quality-room-verify.cjs`

- [ ] **Step 1: 性能与加载预算**

记录首屏传输量、加载时长和FPS；桌面目标接近60fps，手机降低DPR/阴影/雨丝，资源全部本地无第三方运行时请求。Lo-fi不加载高成本动画，WebGL失败仍读资料。

- [ ] **Step 2: 桌面/手机视觉与交互回归**

保存 `/tmp/room-hq-desktop.png`、`/tmp/room-hq-mobile.png`、`/tmp/room-hq-entry.png`。验证390无横溢、568×320可关闭、所有面板内容一致、真实CRT/书/磁带机/台灯点击，修正测试坐标而非放松断言。

- [ ] **Step 3: 独立高保真对照复核**

reviewer同时看参考站截图与新版，不以“低模也可以”为标准；必须确认真实模型/材质/光照/构图接近参考风格。若仍像基础几何体，继续调整资产与镜头，不宣称高保真完成。

- [ ] **Step 4: 最终验证**

```bash
npm run build
npx eslint src/App.tsx src/components/theme/*.tsx src/components/room/*.tsx src/components/room/*.ts src/utils/theme.ts
node /tmp/high-quality-room-verify.cjs
git diff --check
```

全部通过后仅提供本地预览，不提交或部署。
