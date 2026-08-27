# 第一版验收记录

验收依据：[PRD.md](./PRD.md) 第 10 节。自动化总入口为 `pnpm verify`，浏览器测试按单 worker 顺序运行，因为产品是单用户、单 SQLite 文件应用，避免多个测试同时改写同一份数据。

## 10.1 页面和导航

- 通过：默认首页、七个一级页面、选中状态、直接路由和刷新保持。
- 证据：`tests/e2e/shell.spec.ts`、`tests/e2e/dashboard.spec.ts`。

## 10.2 首页

- 通过：今日事项与完成度、首页直接完成、自动保存备忘、备忘编辑/删除/撤销/转事项、四模块实时摘要和摘要跳转。
- 证据：`tests/integration/dashboard.test.ts`、`tests/e2e/dashboard.spec.ts`。

## 10.3 今日计划

- 通过：有时间/无时间事项、自动排序、编辑、完成/恢复、删除/撤销、切换日期、顺延，以及健身、游戏、目标、备忘来源关系。
- 事项界面明确显示“来自健身 / 来自游戏 / 来自目标 / 来自备忘”。
- 证据：`tests/integration/tasks-memos.test.ts`、各跨模块集成测试、`tests/e2e/today.spec.ts`、`tests/e2e/goals.spec.ts`。

## 10.4 健身计划

- 通过：多动作训练方案、本周日期安排、开始训练、逐组重量/次数/完成状态、临时加组、结束训练和历史记录；安排与完成状态同步今日计划，首页展示当天及近七天摘要。
- 证据：`tests/integration/fitness.test.ts`、`tests/e2e/fitness.spec.ts`、首页聚合测试。

## 10.5 饮食计划

- 通过：四餐独立记录、计划与实际区分、餐食删除、常用菜品增改删并回填指定餐次、食材加入购物清单、购物项增改删/勾选/清除，首页实时摘要。
- 饮食不会自动生成今日事项。
- 证据：`tests/integration/meals.test.ts`、`tests/e2e/meals.spec.ts`、首页聚合测试。

## 10.6 游戏娱乐

- 通过：资料、可选封面、四种状态、平台、进度、评分、笔记、最近游玩时间和娱乐安排；安排生成带来源的今日事项并同步完成状态，首页展示游玩数和最近安排。
- 证据：`tests/integration/games.test.ts`、`tests/e2e/games.spec.ts`。

## 10.7 未来规划

- 通过：近期/中期/长期目标、目标增改删、里程碑和行动增改删/完成、行动发送今日计划和双向完成同步，首页展示目标及下一步。
- 证据：`tests/integration/goals.test.ts`、`tests/e2e/goals.spec.ts`。

## 10.8 本地持久化

- 通过：所有写操作直接进入 SQLite；刷新、浏览器重开等价的新浏览器上下文、生产服务停止后重新启动均能读取原数据；设置页显示真实文件路径、文件状态、保存时间和数据数量。
- 通过：模拟写入失败时显示全局错误提示，不显示为已保存。
- 自动测试没有主动重启用户电脑；生产进程重启持久化已经验证，电脑重启后仍读取同一 `%LOCALAPPDATA%\PersonalLifeApp\data\life.sqlite`，可在用户下次正常重启后做最终人工复核。
- 证据：`tests/integration/persistence.test.ts`、`scripts/Test-Production.ps1`、`tests/e2e/errors.spec.ts`。

## 10.9 备份和恢复

- 通过：完整 JSON 导出包含格式版本、创建时间、设置、所有业务表和二进制封面；恢复前格式校验和数量预览；输入精确确认语后才可覆盖；覆盖前自动生成安全 SQLite 副本；恢复使用单事务，损坏文件不会留下部分数据。
- 证据：`tests/integration/data.test.ts`、`tests/e2e/settings.spec.ts`。

## 10.10 基础体验和边界

- 通过：点击和键盘可操作，`N` 快速新增会按模块创建不同原生数据；所有单项软删除都会显示全局撤销入口；清空和覆盖恢复均需二次确认；模块具备空状态；三种主题持久保存。
- 通过：健身、饮食、游戏、目标使用独立数据结构和专用流程，不是任务列表换名。
- 视觉检查：1440×1000 下首页和设置页无横向溢出、无错误覆盖层、无控制台错误，截图见 `artifacts/dashboard.png` 和 `artifacts/settings.png`。
- 证据：`tests/e2e/quick-create.spec.ts`、`tests/e2e/undo.spec.ts`、`tests/e2e/settings.spec.ts`、`scripts/visual-check.mjs`。
