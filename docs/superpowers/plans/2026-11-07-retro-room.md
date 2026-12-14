# 复古单电脑书房 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 将现代双工位替换为八九十年代单CRT电脑书房，黑白粒子逐字输出英文代码，右下角持续闪烁 `.-`/`...`。

**Architecture:** 保留 InteractiveRoom、主题、真实车流和加载生命周期。highQualityScene 只替换桌子、电脑及屏幕；独立 retroScreen 负责打字、粒子与闪烁，不复制个人数据到多个渲染路径。

**Tech Stack:** React、TypeScript、Three.js、Poly Haven CRT/木桌、CanvasTexture、Puppeteer。

**约束:** 用户明确不再等待确认，直接实施到完成。不执行git commit/push，不新增依赖，不修改原始个人资料。

---

### Task 1: 恢复真实CRT与木桌资产

**Files:**
- Restore: `public/models/television_02/*`
- Modify: `public/models/CREDITS.md`
- Modify: `src/components/room/sceneAssets.ts`

- [ ] **Step 1:** 用 `/tmp/ph-television_02.json` 中2k URL重新下载gltf/bin/PBR纹理，MD5校验。manifest table改WoodenTable_01，新增television，补回CC0说明。
- [ ] **Step 2:** 写 `/tmp/retro-room-red.cjs` 检查真实文件与manifest，先确认缺文件FAIL，再恢复PASS。真实加载阶段按新资源计算，不保留第二工位。

### Task 2: 复古房间与黑白打字屏幕

**Files:**
- Create: `src/components/room/retroScreen.ts`
- Modify: `src/components/room/highQualityScene.ts`
- Modify: `src/components/room/RoomCanvas.tsx`
- Modify: `src/components/room/InteractiveRoom.tsx`

- [ ] **Step 1:** 扩展契约：只有一个电脑、木桌、无第二工位、黑白粒子、逐字英文代码、右下角 `.-`/`...`，先FAIL。
- [ ] **Step 2:** 恢复真实CRT机身和独立复古键盘，中央只有一台电脑；移除现代显示器、遥控器、第二金属桌。保留灯、书、磁带、植物与真车，墙面改温暖浅色。
- [ ] **Step 3:** retroScreen 用CanvasTexture绘制黑底白字、等宽字体、扫描线和白点。按时间逐字显示 `const me` 等英文代码，行间暂停，完成后循环；右下角独立切换 `.-`/`...`，loFi冻结。
- [ ] **Step 4:** 用Raycaster采样真实CRT前脸贴合屏幕，不能外浮或越界。保留about、1–6、focus、加载进度和资源释放，可见文案改回电脑。

### Task 3: 实际画面与回归验收

**Files:**
- Create: `/tmp/room-retro-desktop.png`
- Create: `/tmp/room-retro-mobile.png`
- Create: `/tmp/room-retro-crt.png`

- [ ] **Step 1:** 浏览器验证单电脑与八九十年代构图，近景黑白代码、右下闪烁、两帧逐字变化、loFi不变。
- [ ] **Step 2:** 更新真实点击坐标和资产数，原全量18项、三主题、one day、手机、降级、第三方请求全部通过。
- [ ] **Step 3:** 独立视觉复核，不接受现代双工位或彩色屏幕；最终build/room eslint/git diff --check通过后提供本地预览，不提交。
