# Surge iOS · GitHub 固定版

六个模块按 Git 标签 ios-github-v1 安装。只启用同一应用的一个版本。脚本地址固定到具体提交或上游发布版本，script-update-interval=-1 禁用脚本定时更新。首次下载需要访问 GitHub。保留 Surge 自身资源缓存，运行时不读取同目录的 JS 文件。

| 模块 | 固定版本地址 |
|---|---|
| 高德极简 · 1.6.1 · GitHub | [复制模块链接](https://raw.githubusercontent.com/mklsw/proxy/ios-github-v1/surge/github/Amap-1.6.1.sgmodule) |
| 哔哩哔哩精简 · 1.0.0 · GitHub | [复制模块链接](https://raw.githubusercontent.com/mklsw/proxy/ios-github-v1/surge/github/Bili-1.0.0.sgmodule) |
| 滴滴首页与券包过滤 · 1.0.0 · GitHub | [复制模块链接](https://raw.githubusercontent.com/mklsw/proxy/ios-github-v1/surge/github/DiDi-1.0.0.sgmodule) |
| 京东精简 · 1.0.0 · GitHub | [复制模块链接](https://raw.githubusercontent.com/mklsw/proxy/ios-github-v1/surge/github/JD-1.0.0.sgmodule) |
| 拼多多精简 · 1.0.0 · GitHub | [复制模块链接](https://raw.githubusercontent.com/mklsw/proxy/ios-github-v1/surge/github/PDD-1.0.0.sgmodule) |
| 微信文章与外链 · 1.0.0 · GitHub | [复制模块链接](https://raw.githubusercontent.com/mklsw/proxy/ios-github-v1/surge/github/WeChat-1.0.0.sgmodule) |

在 Surge 模块页使用 URL 安装。若有本地旧版，请在切换时停用它，以免重复处理。确认依赖已就绪后再打开对应应用。使用 [SHA256SUMS](SHA256SUMS) 核对模块内容。

与原固定版共用过滤范围。微信外链与高德启动保护由本仓库托管，滴滴只使用原生规则。B 站依赖 Biliverse ADBlock、Redirect 和 BiliUniverse Enhanced，京东与拼多多依赖 Hey-sayiwanna。固定依赖的地址及校验值见 [清单](../stable/dependencies.json)。GitHub 地址不可用时不要清理现有缓存。

升级请发布新标签并核验下载，避免覆盖已验证的版本。
