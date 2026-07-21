# 🔍 座签生成器 — 项目体检报告

> 评估日期：2026-07-01
> 评估范围：全项目（架构、代码质量、测试、性能、可访问性、工程化、文档）
> 项目类型：React + TypeScript + Vite 前端单页应用

---

## 总体评价

这是一个**工程质量不错**的前端工具项目。代码结构清晰、TypeScript 类型使用得当、测试覆盖了核心逻辑、UI 交互设计合理。主要改进空间在工程化基础设施和组件测试覆盖。以下从 **8 个维度** 进行详细评估。

---

## 一、架构与代码组织 ⭐⭐⭐⭐

### ✅ 做得好的

| 要点 | 说明 |
|------|------|
| 关注点分离 | `lib/` 放纯逻辑，`components/` 放 UI，边界清晰 |
| 类型集中管理 | `types.ts` 集中定义所有接口和类型别名 |
| 代码分割 | `exportVectorPdf` 和 `importNames` 都用动态 `import()`，减小首屏体积 |
| 计算缓存 | `computeLayout` 用 `useMemo` 包裹，避免不必要的重算 |

### ⚠️ 可优化的

1. **`SettingsPanel.tsx` (619行) 过于臃肿** — 包含 8 个内部子组件和一个字体检测副作用逻辑。建议拆分为独立模块：
   - `components/settings/FontChecker.ts` — 字体检测逻辑
   - `components/settings/NumberField.tsx`
   - `components/settings/Toggle.tsx`
   - `components/settings/AlignButton.tsx`
   - `components/settings/SectionTitle.tsx`
   - `components/settings/NameSlotField.tsx`

2. **`exportVectorPdf.ts` (545行) 职责过多** — 字体匹配的 20+ 个 `matchesXxx` 函数（约 50 行）应提取到 `lib/fontMatcher.ts`，与 `fontOptions.ts` 构成字体子系统。

3. **`VECTOR_FONT_SOURCES` 与 `placardFontOptions` 数据重复** — 两者都定义了字体 URL、label、postscriptName。一个改了另一个容易遗漏。建议合并为单一数据源：

   ```
   fontOptions.ts (唯一数据源)
        ↑
        ├── exportVectorPdf.ts (引用)
        └── styles.css / SettingsPanel (引用)
   ```

4. **`App.tsx` 状态管理逻辑可提取为自定义 Hook** — 建议提取 `usePlacardApp()` 或 `usePlacardState()`，让组件专注于渲染。

5. **`styles.css` (1095行) 单体文件** — 可按区域拆分：`base.css` / `topbar.css` / `settings-panel.css` / `preview.css` / `print.css`，或迁移到 CSS Modules。

---

## 二、TypeScript 类型安全 ⭐⭐⭐⭐½

### ✅ 做得好的

- `strict: true` + `noUnusedLocals` + `noUnusedParameters` 全面开启
- 联合类型 + 字面量类型使用恰当（`DuplexMode`, `FoldLayoutMode` 等）
- `satisfies` 关键字用于 `VECTOR_FONT_SOURCES` 确保类型安全
- `PlacardSettings` 接口设计完整，字段含义清晰

### ⚠️ 可优化的

1. **过多的 `as unknown as Xxx` 类型断言** — 集中在 `exportVectorPdf.ts` 中处理 fontkit 库：

   ```typescript
   // 现状：多处 as unknown as
   const baseFontkit = fontkit as unknown as FontkitWithCreate;
   return {
     create: (fontBytes: Uint8Array) => baseFontkit.create(fontBytes, postscriptName)
   } as unknown as PdfLibFontkit;
   ```

   建议封装一个类型安全的适配器层，将断言集中在一处。

2. **`MutableRefObject<(HTMLDivElement | null)[]>`** — 复杂的嵌套泛型可提取为类型别名：

   ```typescript
   type PageRefs = MutableRefObject<(HTMLDivElement | null)[]>;
   ```

3. **`Object.fromEntries` 返回类型** — `fontAvailability` 的 `Object.fromEntries()` 可加类型断言保证 `Record<string, boolean>`。

---

## 三、测试体系 ⭐⭐⭐½

### ✅ 做得好的

- 6 个测试文件覆盖：layout、typography、cutLines、nameParsing、importNames、downloadFileName
- 集成测试真实生成 PDF 并验证页数/字节数
- 边界条件测试充分（零边距、超大座签、空名单）
- 使用真实字体文件做 PDF 测试

### ⚠️ 可优化的

1. **缺少组件测试** — `SettingsPanel`、`PreviewCanvas`、`SummaryBar`、`CutLineControls` 完全没有测试。建议至少加：
   - `SettingsPanel`：字体切换、数量输入、裁剪线切换
   - `PreviewCanvas`：翻页、缩放、座签选择

2. **缺少 App 级集成测试** — 无端到端流程测试（输入名单 → 调整设置 → 预览 → 导出）

3. **无测试覆盖率配置** — 建议在 `vitest` 中开启：

   ```typescript
   // vitest.config.ts
   test: {
     coverage: {
       provider: 'v8',
       reporter: ['text', 'lcov'],
       thresholds: { lines: 80 }
     }
   }
   ```

4. **测试中使用转义 Unicode** — `"张三"` 不如直接写 `"张三"` 可读。建议统一用中文字符。

5. **`exportPdf.test.ts` 只测了像素增强函数** — 实际 PDF 生成的集成测试缺失（对比 `exportVectorPdf.test.ts` 的测试完整性）。

---

## 四、性能 ⭐⭐⭐⭐

### ✅ 做得好的

- 布局算法用候选人排序（`pageCount → perPage → utilization → orientation → flow`），一次计算得最优解
- PDF 字体加载后不重复请求
- 字体检测用了 `alive` flag 防止组件卸载后的状态更新

### ⚠️ 可优化的

1. **字体可用性检测开销大** — 每次挂载对 9 个字体各发 HEAD + 回退 GET（最多 18 个请求）。建议：
   - 缓存检测结果到 `sessionStorage`
   - 或改为并行 HEAD 请求，失败则标记不可用（不发起 GET 回退）

2. **缺少 `React.memo` / `useCallback`** — 子组件如 `PlacardBlockView`、`TextSlotView` 每次父组件渲染都重建。添加 `React.memo` 可减少不必要的重渲染。

3. **`computeLayout` 无防抖** — 用户拖动滑块（如 `nameSpacingScale`、`fontSizePt`）时每个中间值都触发完整布局重算。建议对连续型参数加 50-100ms 防抖。

4. **`html2canvas` 4x 缩放比** — 对多页 A4 是内存密集操作。可考虑根据导出页数动态调整 scale。

5. **CSS 无代码分割** — 1095 行 CSS 全量加载。可考虑迁移到 CSS Modules 或使用 `@import` 按需加载。

---

## 五、可访问性 (A11y) ⭐⭐⭐

### ✅ 做得好的

- 语义化 HTML5 标签（`<header>`, `<main>`, `<aside>`, `<section>`）
- `aria-label` 和 `aria-pressed` 在交互元素上使用恰当
- `role="note"` / `role="status"` 标注辅助信息
- 按钮元素不用 div 模拟

### ⚠️ 可优化的

1. **键盘导航不完整** — 预览区座签卡片不可通过 Tab 键访问。建议添加 `tabIndex={0}` 和键盘事件处理（Enter/Space 选中）。

2. **焦点指示器缺失** — checkbox toggle 和按钮的 `:focus-visible` 样式未定义。建议添加：

   ```css
   :focus-visible {
     outline: 2px solid var(--accent);
     outline-offset: 2px;
   }
   ```

3. **颜色对比度问题** — `--muted: #667085` 在白色背景上对比度约 5.1:1，`--subtle: #98a2b3` 约 3.5:1（未达到 WCAG AA 的 4.5:1 标准）。

4. **缺少"跳到内容区"链接** — 对于键盘用户，建议在顶部添加 `skip-to-content` 链接。

5. **缩放控件缺少无障碍标签** — 放大/缩小/重置缩放按钮没有 `aria-label`。

---

## 六、错误处理与鲁棒性 ⭐⭐⭐½

### ✅ 做得好的

- 异步操作都有 `try-catch` + 用户友好的中文错误提示
- 字体不可用时有自动回退逻辑
- `computeLayout` 在非法输入时返回安全的空布局而非崩溃
- 文件导入失败后重置 input 值（`event.target.value = ""`）

### ⚠️ 可优化的

1. **缺少 Error Boundary** — React 渲染错误会导致整个白屏。建议添加：

   ```tsx
   // components/ErrorBoundary.tsx
   class ErrorBoundary extends React.Component<Props, {error?: Error}> { ... }
   ```

2. **`readFontVerticalMetrics` 静默吞错** — catch 块完全空，连 `console.warn` 都没有。调试时难以发现字体解析问题。

3. **`URL.revokeObjectURL` 在 30s 定时器** — 如果用户在 30s 内关闭标签页则不会执行。虽然影响很小，但改用 download 事件后的立即 revoke 更可靠：

   ```typescript
   // 当前：
   window.setTimeout(() => URL.revokeObjectURL(url), 30000);
   // 建议：在 download 事件后立即 revoke
   ```

4. **`rawNames` 和 `names` 可能不同步** — 当 `handleNameEdit` 直接修改 `names` 数组时，`rawNames` 通过 `namesToRawText` 重建。但如果未来有其他路径修改 names，rawNames 会滞后。建议将 `rawNames` 改为派生状态（`useMemo`）。

---

## 七、工程化与 DevOps ⭐⭐½

### ✅ 做得好的

- `tsc --noEmit` 在 build 前做类型检查
- `.gitignore` 正确排除字体文件（私有的方正字体不应提交）
- `package.json` 的 scripts 清晰简洁

### ⚠️ 可优化的

1. **CI 配置被删除了** — `.github/workflows/ci.yml` 处于已删除状态。建议恢复，至少包含：

   ```yaml
   steps:
     - uses: actions/checkout@v4
     - run: npm ci
     - run: npm test
     - run: npm run build
   ```

2. **缺少 ESLint 配置** — 无 `.eslintrc` 或 `eslint.config.js`。建议添加：

   ```bash
   npm i -D eslint @eslint/js typescript-eslint eslint-plugin-react-hooks
   ```

3. **缺少 Prettier 配置** — 代码风格一致性靠开发者自觉。建议添加 `.prettierrc` + `prettier` 插件。

4. **无 pre-commit hooks** — 建议用 `husky` + `lint-staged` 在提交前自动格式化和类型检查。

5. **无 CHANGELOG** — 对用户来说，版本间变化不透明。

---

## 八、文档与可维护性 ⭐⭐⭐

### ✅ 做得好的

- README 包含命令、打印指南、导出说明、维护原则
- 代码注释简洁有效（关键算法有说明）
- 维护原则明确列出了注意事项

### ⚠️ 可优化的

1. **README 提及已删除的 Tauri** — 根据 git status，所有 Tauri 相关文件已被删除。需确认 README 是否需要更新。

2. **缺 JSDoc** — 对外暴露的函数缺乏文档注释。例如 `computeLayout` 的返回值和边界行为对调用者不透明。

3. **缺架构文档** — 排版算法（candidate scoring → placement → block creation）的逻辑对新人理解门槛较高。建议在 `docs/architecture.md` 中简要说明数据流。

4. **`fontOptions.ts` 中的 `postscriptName`** — 这个字段只在 PDF 导出时使用，但定义在 UI 使用的 `PlacardFontOption` 中。职责边界不够清晰。

---

## 📊 综合评分

| 维度 | 评分 | 评级 |
|------|------|------|
| 架构与代码组织 | ⭐⭐⭐⭐ | 良好，需拆分大文件 |
| TypeScript 类型安全 | ⭐⭐⭐⭐½ | 优秀，少量断言可收窄 |
| 测试体系 | ⭐⭐⭐½ | 核心逻辑好，缺组件测试 |
| 性能 | ⭐⭐⭐⭐ | 良好，可加防抖和 memo |
| 可访问性 | ⭐⭐⭐ | 基础好，键盘/对比度需补 |
| 错误处理 | ⭐⭐⭐½ | 覆盖全面，缺 Error Boundary |
| 工程化 | ⭐⭐½ | 功能性弱，CI/Lint/Format 缺失 |
| 文档 | ⭐⭐⭐ | README 好，缺 JSDoc 和架构文档 |

**综合评级：⭐⭐⭐½ (3.5/5)** — 一个功能完整、代码质量良好的单体前端工具。主要短板在工程化基础设施（CI/Lint/Format）和组件测试覆盖。

---

## 🎯 优化优先级建议

### 🔴 高优先级

1. **恢复 CI 配置** — 确保每次提交自动运行测试和构建
2. **添加 ESLint + Prettier** — 统一代码风格，自动发现潜在问题
3. **拆分 `SettingsPanel.tsx`** — 降低单文件复杂度，提高可维护性
4. **添加 Error Boundary** — 防止运行时错误导致白屏

### 🟡 中优先级

5. **合并字体数据源** — 消除 `VECTOR_FONT_SOURCES` 和 `placardFontOptions` 的重复
6. **添加组件测试** — 覆盖 SettingsPanel 和 PreviewCanvas 的核心交互
7. **性能优化** — 添加 `React.memo`、参数防抖、字体检测缓存
8. **提升可访问性** — 键盘导航、焦点指示器、颜色对比度

### 🟢 低优先级

9. **添加 JSDoc** — 为核心函数补充文档
10. **拆分 CSS** — 迁移到 CSS Modules 或分区文件
11. **编写架构文档** — 记录排版算法和字体系统设计
12. **添加 CHANGELOG** — 记录版本变更

---

## 📁 项目文件结构概览

```
座签生成器/
├── index.html                    # 入口 HTML
├── package.json                  # 依赖与脚本
├── tsconfig.json                 # TypeScript 配置
├── vite.config.ts                # Vite 构建配置
├── .gitignore                    # Git 忽略规则
├── README.md                     # 项目文档
├── public/
│   └── fonts/                    # 字体文件（含私有方正字体）
├── src/
│   ├── main.tsx                  # React 入口
│   ├── App.tsx                   # 根组件（约 166 行）
│   ├── types.ts                  # 全局类型定义
│   ├── styles.css                # 全局样式（约 1095 行）
│   ├── components/
│   │   ├── SettingsPanel.tsx     # 设置面板（约 619 行）⚠️ 过大
│   │   ├── PreviewCanvas.tsx     # 预览画布（约 338 行）
│   │   ├── SummaryBar.tsx        # 摘要栏（约 42 行）
│   │   └── CutLineControls.tsx   # 裁剪线控件（约 76 行）
│   └── lib/
│       ├── layout.ts             # 排版核心算法（约 458 行）
│       ├── nameTypography.ts     # 文字排版计算（约 82 行）
│       ├── nameParsing.ts        # 姓名解析（约 39 行）
│       ├── importNames.ts        # 文件导入（约 99 行）
│       ├── fontOptions.ts        # 字体选项定义（约 71 行）
│       ├── cutLines.ts           # 裁剪线逻辑（约 40 行）
│       ├── downloadFileName.ts   # 文件名生成（约 13 行）
│       ├── exportPdf.ts          # 图片型 PDF 导出（约 186 行）
│       ├── exportVectorPdf.ts    # 矢量 PDF 导出（约 545 行）⚠️ 过大
│       ├── *.test.ts             # 对应测试文件（6 个）
│       └── *.test.ts             # 对应测试文件
└── .qa/                          # QA 相关文件
```
