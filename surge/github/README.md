# Surge iOS · GitHub 固定版

六个模块按下表的固定版本安装。只启用同一应用的一个版本。脚本地址固定到具体提交或上游发布版本，script-update-interval=-1 禁用脚本定时更新。首次下载需要访问 GitHub。保留 Surge 自身资源缓存，运行时不读取同目录的 JS 文件。

| 模块 | 固定版本地址 |
|---|---|
| 高德极简 · 1.6.1 · GitHub | [复制模块链接](https://raw.githubusercontent.com/mklsw/proxy/ios-github-v1/surge/github/Amap-1.6.1.sgmodule) |
| 哔哩哔哩精简 · 1.0.1 · GitHub | [复制模块链接](https://raw.githubusercontent.com/mklsw/proxy/bili-v1.0.1/surge/github/Bili-1.0.1.sgmodule) |
| 滴滴首页与券包过滤 · 1.0.0 · GitHub | [复制模块链接](https://raw.githubusercontent.com/mklsw/proxy/ios-github-v1/surge/github/DiDi-1.0.0.sgmodule) |
| 京东精简 · 1.0.1 · GitHub | [复制模块链接](https://raw.githubusercontent.com/mklsw/proxy/jd-v1.0.1/surge/github/JD-1.0.1.sgmodule) |
| 拼多多精简 · 1.0.0 · GitHub | [复制模块链接](https://raw.githubusercontent.com/mklsw/proxy/ios-github-v1/surge/github/PDD-1.0.0.sgmodule) |
| 微信文章与外链 · 1.0.2 · GitHub | [复制模块链接](https://raw.githubusercontent.com/mklsw/proxy/wechat-v1.0.2/surge/github/WeChat-1.0.2.sgmodule) |

京东 1.0.1 保留首页精简。对主 API 的非 HTTPS TCP 443 使用 REJECT-DROP，减少快速重试。部分内容会等待约十秒，首页可能先显示缓存。测试 API 和 HTTPS 过滤范围不变。需要恢复原回退方式可使用 [JD 1.0.0](https://raw.githubusercontent.com/mklsw/proxy/ios-github-v1/surge/github/JD-1.0.0.sgmodule)。

微信 1.0.2 需要主配置已有「💬 WeChat」策略组。只将 sni.cdn.wechat.com 的 QUIC 与 HTTPS 443 交给该组，包含 IP 连接的 TLS SNI 匹配。规则无法区分复用这个主机名的其他媒体。未额外解密视频或配置固定 IP。若不使用此策略组，请选 [WeChat 1.0.0](https://raw.githubusercontent.com/mklsw/proxy/ios-github-v1/surge/github/WeChat-1.0.0.sgmodule)。

B 站 1.0.1 将底栏精简为「首页、动态、我的」，顶部栏目和其他规则保持不变。切换后若仍显示旧底栏，请完全退出并重新打开 B 站。需要恢复五项底栏时可停用 1.0.1，切回 [B 站 1.0.0](https://raw.githubusercontent.com/mklsw/proxy/ios-github-v1/surge/github/Bili-1.0.0.sgmodule)。

在 Surge 模块页使用 URL 安装。若有本地旧版，请在切换时停用它，以免重复处理。确认依赖已就绪后再打开对应应用。使用 [SHA256SUMS](SHA256SUMS) 核对模块内容。

与原固定版共用过滤范围。微信外链与高德启动保护由本仓库托管，滴滴只使用原生规则。B 站依赖 Biliverse ADBlock、Redirect 和 BiliUniverse Enhanced，京东与拼多多依赖 Hey-sayiwanna。固定依赖的地址及校验值见 [清单](../stable/dependencies.json)。GitHub 地址不可用时不要清理现有缓存。

升级请发布新标签并核验下载，避免覆盖已验证的版本。
