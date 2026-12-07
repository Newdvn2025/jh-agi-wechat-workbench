# 本地版 v1.0.0 界面留档

截图使用独立 Chrome 会话和示例内容。手机视口 390 × 800，桌面视口 1440 × 960。源码、锁文件和截图由同名 Git 标签定位。

| 页面 | 快照 |
| --- | --- |
| 手机 · 选题 | [01-topics-mobile.png](01-topics-mobile.png) |
| 手机 · 创作 | [02-create-mobile.png](02-create-mobile.png) |
| 手机 · 我的 | [03-me-mobile.png](03-me-mobile.png) |
| 手机 · 我的文章 | [04-articles-mobile.png](04-articles-mobile.png) |
| 手机 · 我的 IP | [05-ip-mobile.png](05-ip-mobile.png) |
| 桌面 · 创作 | [06-create-desktop.png](06-create-desktop.png) |

## 查看旧版本

在项目目录运行 `git tag --list` 查看已归档版本，运行 `git show local-v1.0.0 --stat` 查基线。已有未提交改动时，可从标签新建分支或为旧版本开独立检出目录后再启动预览。

- `main` 当前指向交付基线。
- `commercial` 用于国内多人使用的商用路线。
- `local-deploy` 用于后续本地部署和独立交付。
- 本地配置、密钥、用户数据、运行时图片和浏览器草稿单独备份。可用源码和锁文件重建前端。仓库存放在当前电脑。
