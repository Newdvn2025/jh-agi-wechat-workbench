# Git 使用指南
## 用图形界面看分支、做版本留档和恢复旧版

适用于个人项目和小团队。刚开始可以只用图形界面，命令行用于核对当前状态、同时打开两个版本，或者找回误操作前的提交。

## 1. 用哪个工具看分支和提交

| 工具 | 从哪里看 | 适合什么时候用 |
| --- | --- | --- |
| **VS Code** | 打开项目文件夹 → 左侧「源代码管理」→ 展开 **Source Control Graph**。点一条提交可以看文件差异。看单个文件时用 **Timeline**。 | 已经用 VS Code 写代码，想在同一个窗口看历史和改动。 |
| **GitHub Desktop** | **File → Add Local Repository**，选择包含 `.git` 的项目目录。顶部 **Current Branch** 切换分支，**Changes** 看未提交改动，**History** 看当前分支的提交。 | 希望用独立应用点鼠标完成日常切换、提交和撤销。 |
| **Sourcetree** | 添加已有的本地仓库，左侧选分支或标签，在历史图中看提交关系。 | 想把多条分支和标签放在同一张图里看。 |

本地仓库可以用图形工具查看。添加已有仓库和发布仓库是两个操作。如果只打算本机管理，打开项目后就可以看历史。用 VS Code 时，状态栏的分支名称也可以直接点开切换列表。 [VS Code 历史图](https://code.visualstudio.com/docs/sourcecontrol/history) · [VS Code 分支和工作树](https://code.visualstudio.com/docs/sourcecontrol/branches-worktrees) · [GitHub Desktop 提交操作](https://docs.github.com/en/desktop/managing-commits/options-for-managing-commits-in-github-desktop) · [Sourcetree](https://www.atlassian.com/software/sourcetree)

## 2. 先弄明白四件事

| 概念 | 它代表什么 | 例子 |
| --- | --- | --- |
| 工作区 | 当前目录里的文件，可能有你今天刚改、还没存进历史的内容。 | 刚改了一页登录界面 |
| 提交（commit） | 保存到 Git 历史中的一份已跟踪内容快照，带提交号和说明。 | `完善移动端登录` |
| 分支（branch） | 一条开发路线的当前位置。继续提交，分支会向前移动。 | `main`、`commercial`、`feature/email-login` |
| 标签（tag） | 给某个明确的提交起名字，方便以后回到这次交付。通常保留旧标签指向。 | `v1.2.0`、`local-v1.0.0` |

下面的 ASCII 图和 Git 历史图表达的是同一种关系。两条线刚分出来时指向同一个提交，有了各自的新提交才会分叉。

```text
A ── B [v1.0.0] ── C [main]
       ├── D ── E [commercial]
       └── F      [local-deploy]
```

![从同一个交付标签分出两条开发线](git-guide-images/01-branches.png)

图中使用通用示例标签，圆点代表各条线未来可能增加的提交。

看图时先找你关心的分支名或标签，点它所在的提交，再看提交说明和文件差异。日期可用于缩小范围，最终用**标签或提交号**确认版本。

## 3. 分支多了，怎么找得回来

在仓库根目录运行以下命令。也可以让 Codex 代查，再给你一张人能看懂的表。

```sh
git status --short --branch          # 当前在哪条分支，有没有未提交的改动
git branch -avv                     # 本地分支、已知远程分支和各自最新一笔提交
git tag --list                      # 版本标签
git log --graph --all --decorate --oneline -n 35
git show --stat v1.0.0              # 查看某个版本包含哪些文件变化
git log main..commercial --oneline   # commercial 有而 main 没有的提交
git diff --stat main commercial      # 直接比较两条分支的文件差异
```

长期分支按用途命名，临时分支按任务命名。一个可复用的约定是 `main` 放稳定版本，`commercial` 或 `local-deploy` 放长期变体，`feature/email-login` 放具体任务。分支数量多时，在 README 或开发计划里维护一张简短的分支表，写**用途、起点、最新交付标签**。历史图负责显示关系，分支表负责记录当初为什么开这条线。

## 4. 日常怎么做

### 新任务从哪里开始

先检查工作区，再从明确的起点开分支。下面两条是不同选择，按目标选一条。

```sh
git status --short --branch
git switch -c feature/email-login commercial   # 从商用线最新提交出发
git switch -c experiment/editor-v2 v1.0.0      # 从固定交付版本出发
```

如果分支已经在本机，直接 `git switch commercial`。远程有新进度时，`git fetch origin` 会更新远程跟踪信息。确认当前分支关联的远程和上游分支后，可用 `git pull --ff-only` 在能快进时更新当前分支，已分叉时停止，避免自动产生合并。

切换前如果有未提交修改，Git 在部分情况会把它们带到下一条分支，也可能因为覆盖风险拒绝切换。先做一笔工作提交，或者临时保存：

```sh
git stash push -u -m "登录页写到一半"
git stash list
git stash apply 'stash@{0}'    # 确认条目后，在准备继续工作的分支应用
```

`-u` 也暂存未跟踪文件，已忽略文件仍需另行处理。确认恢复结果后再清理该条 stash。需要长期留存时，用分支和提交更容易找回。

### 改完怎么存

```sh
git status --short
git diff
git add src/login.js docs/login.md
git diff --staged
git commit -m "增加邮箱验证码登录"
```

一笔提交尽量对应一件可说明的改动。提交前核对暂存内容，尤其是 `.env`、密钥、数据库导出和真实用户截图。已经进入历史的密钥需要吊销或轮换，即使后来删掉文件，旧提交仍可能含有它。

### 一次交付怎么做成能认出来的版本

在提交里放本次变更说明、界面截图和必要的运行说明。截图用演示数据，按版本建目录，例如 `docs/snapshots/v1.2.0/`。写清楚截图页面、手机或桌面尺寸、依赖安装方式和配置模板，再给**包含这些文件的那次提交**打标签：

```sh
git status --short
git tag -a v1.2.0 -m "v1.2.0：邮箱登录与选题库交付"
git show --stat v1.2.0
```

界面截图用来找回当时的样子，标签用来找到当时的源码。运行旧版还需要匹配的依赖、配置和数据。Git 切换版本不会回滚数据库、浏览器存储或已经部署的网站。

### 两条路线怎么同步一个修复

只需要某一笔改动时，先切到接收分支，再用 `git cherry-pick 提交号` 带入这笔提交。要引入整条开发线，再考虑 `git merge 分支名`，先确认其中的其他改动也适合这条路线。两种操作都可能遇到冲突，先用 `git status` 看冲突文件，完成核对再继续，也可分别用 `git cherry-pick --abort` 或 `git merge --abort` 退出这次操作。

## 5. 回退之前，先选你想得到的结果

| 你想做什么 | 用什么 |
| --- | --- |
| 只看旧代码、比对页面或运行旧版 | 从旧标签开一个独立工作树。 |
| 在旧版基础上继续开发一个变体 | 从标签或提交号创建新分支。 |
| 撤销一次已经提交的错误改动 | 用 `git revert` 生成一笔反向提交。 |
| 只把某个文件恢复到历史版本 | 用 `git restore --source=版本 -- 文件`，先确认当前文件改动已保存。 |
| 文件选错，想从本次待提交清单移出 | 用 `git restore --staged -- 文件`，文件编辑仍在工作区。 |
| 把当前分支指针强行移回旧提交 | 这是改历史的操作。先保留当前提交并确认改动已保存。共享分支优先用 `revert`。 |

### 看旧版，保留当前项目窗口

![旧版预览和当前项目使用独立目录](git-guide-images/02-worktree.png)

```sh
git worktree add --detach ../project-preview-v1.0.0 v1.0.0
git worktree list
```

在新目录启动旧版，用另一个端口和一份测试数据。需要修改并长期保留时，从旧版本开一条新分支和工作树：

```sh
git worktree add -b experiment/from-v1 ../project-from-v1 v1.0.0
```

两个目录共享 Git 历史，各自拥有工作区。同一条普通分支通常只能在一个工作树里检出。删除临时工作树前，先核对该目录里的未提交改动和运行数据。 [Git worktree 文档](https://git-scm.com/docs/git-worktree)

### 撤销一笔已经提交的改动

![撤销 B 时新增提交 C 并保留 B](git-guide-images/03-revert.png)

图中的 B 代表要撤销的提交号。

先在历史图里确认错误提交，核对所在分支，然后运行 `git revert 提交号`。GitHub Desktop 可在 **History** 里右键对应提交，选 **Revert Changes in Commit**。测试通过后再推送这笔撤销。后续修改与该提交重叠时可能需要处理冲突，合并提交也需要单独判断应保留哪一侧。 [Git revert 文档](https://git-scm.com/docs/git-revert) · [GitHub Desktop 撤销提交](https://docs.github.com/en/desktop/managing-commits/options-for-managing-commits-in-github-desktop)

### 误删了分支或回退错了

先停下来，运行 `git reflog --date=local`，找操作前的提交。找到后用 `git branch rescue/recovered 提交号` 给它留一个名字，再打开核对。reflog 一般是当前仓库的本地记录，有过期机制。它可以帮你找回曾经到达过的提交，无法保证恢复从未提交或暂存的文件。 `reset --hard`、`git clean` 和图形界面的「丢弃改动」前，先确认待保留的文件都有独立副本。 [Git reflog 文档](https://git-scm.com/docs/git-reflog)

## 6. Git 留档和备份

本机仓库能保护版本历史。电脑或磁盘丢失时，需要另一份副本。可以用私有远程仓库，也可以离线备份到另一块磁盘。

- **私有远程**：确认远程目标无误后，用 `git push -u origin 当前分支名` 上传所需分支。交付标签可单独用 `git push origin v1.2.0` 上传。提交和标签在本地创建后，需要分别确认远程已收到。
- **离线备份**：运行 `git bundle create ../project-backup.bundle --all` 保存引用与历史，随后用 `git bundle verify ../project-backup.bundle` 检查。可在独立目录用 `git clone ../project-backup.bundle project-restored` 试恢复，再查 `git branch -a` 和 `git tag`。把备份文件放到独立设备。 [Git bundle 文档](https://git-scm.com/docs/git-bundle)
- **业务数据与配置**：数据库、用户上传、浏览器草稿、未提交文件、被忽略的配置和密钥，按项目另做备份。旧版上线时，还要核对数据库结构和部署配置能否兼容。

## 7. 以后怎么直接向 Codex 提需求

- 「帮我列出本地和远程分支、最近一次提交和交付标签，工作区有没提交的文件也标出来。」
- 「从 `main` 当前版本开 `feature/emoji-picker`，先检查工作区，再开始改。」
- 「把现在这版存成 `v1.2.0`，同时留手机和桌面截图。」
- 「从 `v1.0.0` 开独立预览，我要跟现在的版本并排对照。」
- 「在 `commercial` 撤销那笔邮箱登录改动，保留历史；先告诉我找到的是哪个提交。」
- 「找回误删分支最后一次提交，先建一个恢复分支方便核对。」
