# 安装与使用 pdd-quality

适用 macOS、Linux 和支持用户级技能目录的 Codex。只安装一个入口。四份阶段指南和 TLA+ 参考文件由入口按需读取。已有完整插件且能够发现同名技能时，选择一种安装方式，避免出现重复入口。

## 1. 准备环境

准备 Git、Node 24、npm 和 JDK 17 或更高版本。确认以下命令均可用。若使用 nvm，可先执行 `nvm install 24` 和 `nvm use 24`。

```sh
node -v
npm -v
java -version
javac -version
```

## 2. 安装

选择固定位置保存工具仓库。下列命令在空目录环境使用。已有 main 的工作副本可直接进入仓库，执行最后两行。

```sh
git clone --branch main --single-branch https://github.com/noO0oOo0ob/pdd-kit.git "$HOME/pdd-quality"
cd "$HOME/pdd-quality" &&
npm ci --ignore-scripts --no-audit &&
node scripts/quality-skill.ts install
```

独立入口只需 Node 和 JDK 运行验证，无需构建 Rust 模块。请在可信目录安装，使用私有临时目录保存证据。

安装器在本机下载并校验演示依赖，运行真实 TLC、JUnit 及门禁测试，成功后显示 `Ready: $pdd-quality`。安装不会调用模型。源码运行入口使用当前 Node 和 JDK 命令目录，无需全局安装 CLI 或修改 shell 配置。

安装器将用户级目录 `~/.agents/skills/pdd-quality` 链接到工具仓库的 `.cache/pdd-quality-skill`。工具仓库必须保留。已有其他来源的同名条目时停止，不覆盖。不要提交 .cache 内容。

## 3. 验收

切换到任意被测仓库。下面第一条应列出 init、check、compare。第二条可选，会再次执行合成验证。

```sh
"$HOME/.agents/skills/pdd-quality/quality" --help
"$HOME/.agents/skills/pdd-quality/quality" demo
```

在 Codex 中打开新的会话，输入 `$pdd-quality` 并选择该技能。若未发现，重启宿主。技能的实际入口是 SKILL.md，同目录的 quality 是命令启动器。独立安装时使用该启动器，check 会自动传入已校验的 TLC，不要再追加 --jar。

## 4. 第一次使用

在目标仓库的新会话中粘贴以下任意一段，用实际业务目标替换示例。独立审查最好提供需求原文，并明确基线和验证范围。

### 审查本次修改

> $pdd-quality 审查当前未提交变更，以 HEAD 为基线。产品要求撤销后再编辑必须清空重做记录。先从需求定义判断标准，再分析实现，探索异常操作顺序。发现反例后在隔离副本生成临时测试，分别运行两个版本。给出证据与未验证条件。不要修改业务仓库。

### 发现未知问题

> $pdd-quality 只探索这个模块的超时、重试和重复提交。没有需求依据的假设按 probe 处理，不自动修复。先说明哪些行为可以用真实环境复现。

### 运行已有回归

> $pdd-quality 使用本项目已评审的模型和配置执行固定回归，同时运行相关实现测试。禁止改写模型和断言。报告失败步骤、未完成检查及证据位置。

## 5. 如何读结果

先看检查是否完成，再看实现是否能复现。模型反例不是已确认缺陷。probe 即使发现问题也可能退出 0。只有基线满足、候选违反同一业务断言时，才归类为新增回归候选。比较依赖相同的测试适配器和环境。没有两个可运行版本时只报告已有证据。详细命令和结果协议见[验证指南](quality.md)。

安装提供任务指导和执行工具。Agent 由当前宿主驱动，按授权使用独立上下文。安装不会自动监听代码提交、开通远端 CI、修改业务仓库或授权执行不可信代码。运行被测项目和模型前使用无凭证隔离环境。

## 6. 更新与卸载

回到实际安装所用的工具仓库。若目录不同，请替换首行路径。

```sh
cd "$HOME/pdd-quality" &&
git fetch origin main:refs/remotes/origin/main &&
(git switch main || git switch -c main --no-track origin/main) &&
git merge --ff-only origin/main &&
npm ci --ignore-scripts --no-audit &&
node scripts/quality-skill.ts install
```

卸载只移除当前副本创建的用户级链接。请先卸载再移动或删除工具仓库。

```sh
cd "$HOME/pdd-quality"
node scripts/quality-skill.ts uninstall
```

## 常见问题

- 若默认 Node 过旧，请在同一终端切换到 Node 24 后重新执行安装。
- 若提示缺少依赖，先确认 npm ci 成功，且 java 和 javac 来自可用 JDK。
- 若出现端口绑定异常，在允许本机回环通信的隔离环境运行 TLC。不要将未完成检查记作通过。
- 如果清空过 .cache、移动过运行时或升级过 JDK，请重新安装。若工作副本已移动，先核实旧链接归属，避免覆盖其他技能。
- 在同一机器重复安装会复用工具依赖并重新自检。首次需要公共依赖网络访问。若摘要校验失败，请核实下载来源，不能跳过校验。


## 维护 fork

每个 PR 和 main 更新都运行 Quality scenario。它检查 TypeScript、TLC 输出与配置、启动器引号、真实反例、Java 双版本回放和隔离安装。CodeQL 和依赖审查独立运行。修改依赖时如果 GitHub 的依赖图接口返回 403，需单独处理，不能视为通过。

本 fork 在 Actions 设置中停用了上游的 test、tools 和 source install 工作流，保留原始文件。同步上游后核对开关和 Quality scenario 的结果。如需维护全套验证器或发布工具，先在 Actions 重新启用对应工作流。独立安装不覆盖上游原生模块和所有平台。
