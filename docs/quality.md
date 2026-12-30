# 验证 AI 生成的代码

目标是独立定义正确行为，让 TLC 在有限模型中寻找反例，再让相同的测试分别调用基线和候选实现。全程可以在本地运行。模型文件、构建插件和测试程序都可能执行代码，请使用无凭证的隔离环境。运行命令前审阅模型和测试适配器。

## 从一个故意写错的编辑器开始

在本分支根目录使用 Node 24、Rust、C 编译器和带有 java、javac 的 JDK 17 或更高版本。

```sh
npm ci --ignore-scripts --no-audit
npm run build:native
node scripts/quality-demo.ts
```

首次运行下载固定的 TLC、JUnit、Hamcrest，并校验摘要。后续复用 .cache/quality-demo。脚本运行 CLI 测试和真实回放，测试退出成功表示它正确识别了故意引入的缺陷。默认发行安装命令可能使用其他版本，请从本分支执行下列入口。

在 [案例](../examples/quality/Editor.model/intent.md) 中，替换文本应该清空旧的重做记录。两个实现只有一处关键差异，候选实现漏掉了清空操作。模型只有一个用户、一个撤销位置和两个可写值。它允许自行组合编辑、撤销、重做。性质单独定义在 EditorSpec.tla 中。模型和测试均为手写示范，CLI 不会将 Java 自动转换为 TLA+。

### 亲自查看产物

下面的命令适用于类 Unix 终端。先运行上面的演示。每次使用新的输出目录，避免把旧反例当成本次结果。

```sh
e="$PWD/examples/quality"
j="$PWD/.cache/quality-demo"
run="$(mktemp -d)"
export JUNIT_CP="$j/junit.jar:$j/hamcrest.jar"
node bin/pdd-kit.mjs tool quality check "$e/Editor.model/MCEditor.tla" \
  --config "$e/Editor.model/probes/Stale.cfg" --jar "$j/tla2tools.jar" \
  --policy probe --out "$run/search"
cat "$run/search/check.json"
node bin/pdd-kit.mjs tool quality compare "$run/search" \
  --base "$e/base" --head "$e/head" --out "$run/replay" \
  -- node "$e/replay.ts"
cat "$run/replay/comparison.json"
```

一种反例是写入 A、撤销、写入 B、重做。基线仍显示 B，候选实现恢复了 A。具体反例可以变化。JUnit 根据每步真实显示值判断规则，未把模型预测的坏结果写成期望值。预期 finding 为 regression，blocked 为 false。交换两个目录可看到 fixed。

只运行已经固化的回归，下面两行分别预期成功和失败。

```sh
(cd "$e/base" && node ../replay.ts)
(cd "$e/head" && node ../replay.ts)
```

## 接入自己的代码

1. 按[安装 SOP](quality-install.md) 安装统一入口 `$pdd-quality`，让它按需加载各阶段指南。下文中的 `node bin/pdd-kit.mjs tool quality` 从工具仓库执行。在被测项目中请替换为 `"$HOME/.agents/skills/pdd-quality/quality"`，使用这个启动器时省略 --jar。
2. 选择一个对外可观察的风险场景。在相关源码旁运行 `node bin/pdd-kit.mjs tool quality init Editor.model`。先让独立上下文只读需求，完成 intent.md 和规格。另一个上下文根据真实实现提取动作。无法隔离时在评审中说明。模型和规格分别冻结后再关联。
3. 参考示例将实现、规格和 MC 模块存放在同一目录。配置只指定一条性质。固定配置放顶层，探索配置放 probes/，单独执行。命令行显式决定策略。模型来源、场景版本、跨仓库依赖和运营豁免写入评审记录。
4. 使用 check。可复用演示下载的 --jar。省略时走内置工具安装流程，从源码运行安装器需要先完成原生构建。限制每次运行的 --timeout，默认 120000 毫秒。记录模型常量和搜索边界。即使模型通过，也要运行固定实现测试。
5. 对反例使用 java-reproduce 生成临时适配器。准备两个隔离目录并固定相同依赖。compare 只运行双横线后的显式命令，不执行模型中的命令字符串。使用同一个绝对路径的可信适配器，当前目录分别指向两份实现。可传 --base-rev 与 --head-rev 记录由 CI 核实的完整提交哈希。CLI 不检出代码，也不为这些标签背书。
6. 使用 verification-review 核对行为、可达性、历史决策及风险。确认后保留最小回归测试和业务断言。删除临时插桩。涉及锁、消息和反射的行为需在相应环境中确认。有限轨迹不能证明活性。对模型遗漏，另用已有的 `pdd-kit tool tla differential` 和项目 crosscheck 适配器检查真实轨迹。

建议给验证 Agent 的起始任务如下。

> 使用 business-verification 审核当前变更。请从已确认需求提取独立判断标准，区分假设和已接受风险。单独阅读实现并建模，优先探索重试、延迟和中途失败。保留模型反例，用相同业务断言检查两个版本。给出证据、未验证范围和建议回归用例。不要修改生产实现或擅自改变需求。

## 策略与 CI

| 策略 | TLC 找到反例 | 真实回放 |
|---|---|---|
| fixed | 退出 1，保留证据 | 仅在显式 --gate 规则ID 且判定新增回归时退出 1 |
| probe | 退出 0，记录发现 | 仅供评审 |
| accepted | 需 --decision 决策ID，退出 0 | 仅供评审，到期后重新检查 |

check 与 compare 是独立命令。若只想阻断已复现的回归，CI 应先保留 fixed 的退出码 1 并检查其报告，再执行 compare。模型门禁则直接采用 check 的退出码。门禁策略与适配器应来自受信分支。ID 只用于引用评审记录，工具不验证审批权限。错误配置退出 2，工具异常、超时或证据不足退出 3，都不能算通过。仅对 check.json 中完整的 pass 声明有限模型通过。意外死锁需要另外评审。

| 基线 | 候选 | finding |
|---|---|---|
| holds | violated | regression |
| violated | violated | pre-existing |
| violated | holds | fixed |
| holds | holds | not-reproduced |
| 任一未知 | 任意 | inconclusive |

## 适配器协议与隐私

- PDD_CASE 是 case.json 的绝对路径，包含版本、模型摘要、策略、TLC 结果和完整步骤。模型摘要覆盖同目录 .tla 文件与配置内容，外部模块与环境另行记录。每个状态的 variables 值是 TLC 打印的文本，按白名单解析。不能把它们拼入 shell。
- PDD_TOKEN 是每次调用产生的关联标记。测试确实执行目标行为后，输出一行 `PDD_OBSERVATION <标记> holds` 或 `PDD_OBSERVATION <标记> violated`，两种观察均退出 0。启动失败、覆盖不足和无法验证时使用非零退出码。标记防止误读旧日志，不能抵抗恶意代码。比较命令不会隔离系统、收回网络权限或清空环境变量。
- comparison.json 仅保留摘要、判断、版本标签和执行状态。check.json、case.json 可能包含变量原值或诊断文本。使用合成数据和不含身份信息的标识，原始证据留在私有临时目录。不要直接发布执行产物。
- 示例 CI 检查的是工具和合成案例。接入业务仓库时另选可信的固定配置与真实回归测试。探索报告单独归档，模型、适配器和审批均需评审。工具不会自动派发模型调用或修改业务代码。
