# Surge iOS · GitHub 固定版

六个模块按下表的固定版本安装。只启用同一应用的一个版本。脚本地址固定到具体提交或上游发布版本，script-update-interval=-1 禁用脚本定时更新。首次下载需要访问 GitHub。保留 Surge 自身资源缓存，运行时不读取同目录的 JS 文件。

| 模块 | 固定版本地址 |
|---|---|
| 高德极简 · 1.6.1 · GitHub | [复制模块链接](https://raw.githubusercontent.com/mklsw/proxy/ios-github-v1/surge/github/Amap-1.6.1.sgmodule) |
| 哔哩哔哩精简 · 1.0.4 · GitHub | [复制模块链接](https://raw.githubusercontent.com/mklsw/proxy/bili-v1.0.4/surge/github/Bili-1.0.4.sgmodule) |
| 滴滴首页与券包过滤 · 1.0.0 · GitHub | [复制模块链接](https://raw.githubusercontent.com/mklsw/proxy/ios-github-v1/surge/github/DiDi-1.0.0.sgmodule) |
| 京东精简 · 1.0.1 · GitHub | [复制模块链接](https://raw.githubusercontent.com/mklsw/proxy/jd-v1.0.1/surge/github/JD-1.0.1.sgmodule) |
| 拼多多精简 · 1.0.0 · GitHub | [复制模块链接](https://raw.githubusercontent.com/mklsw/proxy/ios-github-v1/surge/github/PDD-1.0.0.sgmodule) |
| 微信文章与外链 · 1.0.2 · GitHub | [复制模块链接](https://raw.githubusercontent.com/mklsw/proxy/wechat-v1.0.2/surge/github/WeChat-1.0.2.sgmodule) |

京东 1.0.1 保留首页精简。对主 API 的非 HTTPS TCP 443 使用 REJECT-DROP，减少快速重试。部分内容会等待约十秒，首页可能先显示缓存。测试 API 和 HTTPS 过滤范围不变。需要恢复原回退方式可使用 [JD 1.0.0](https://raw.githubusercontent.com/mklsw/proxy/ios-github-v1/surge/github/JD-1.0.0.sgmodule)。

微信 1.0.2 需要主配置已有「💬 WeChat」策略组。只将 sni.cdn.wechat.com 的 QUIC 与 HTTPS 443 交给该组，包含 IP 连接的 TLS SNI 匹配。规则无法区分复用这个主机名的其他媒体。未额外解密视频或配置固定 IP。若不使用此策略组，请选 [WeChat 1.0.0](https://raw.githubusercontent.com/mklsw/proxy/ios-github-v1/surge/github/WeChat-1.0.0.sgmodule)。

B 站 1.0.4 保持原去广告参数和「首页、动态、我的」底栏。只启用 1.0.4，等脚本就绪后完全退出 B 站再打开。播放、推荐、动态、搜索、热门及历史记录中的预加载地址使用 [Sparkle 5e580b2](https://github.com/kokoryh/Sparkle/blob/5e580b289d59233aed42cd5ec2bb0df1a673a0c1/src/utils/bilibili.ts#L210-L343) 的 CDN 逻辑。它会按音视频轨道给主备链接排序，把部分链接改成腾讯云镜像，并将识别到的 MCDN 完整地址交给 proxy-tf-all-ws.bilivideo.com。与该版本原逻辑相同，部分改写使用明文 HTTP，链路上可能看到包含签名参数的地址。

只改播放接口或预加载返回的链接。没有端口封锁、DNS 拦截、裸 IP 强制 HTTP 解析、额外 CDN 解密或逐段探测，不再读写 1.0.3 的备用地址缓存。若播放器绕过返回地址自行连接 IP，这个版本不再拦截该连接。复测请核对实际承载下载字节的域名。需要回退时停用 1.0.4 并启用 [B 站 1.0.3](https://raw.githubusercontent.com/mklsw/proxy/bili-v1.0.3/surge/github/Bili-1.0.3.sgmodule)。

1.0.4 的合并响应脚本采用 [GPL-3.0](licenses/Sparkle-GPL-3.0.txt)。[构建说明、选址源码和适配代码](../../scripts/bili104/) 列出固定依赖及验证方法。其他版本与独立脚本沿用各自许可。

B 站 1.0.3 试用版支持普通和带 `_hr1` 等标记的 m4s 分段。去广告设置和「首页、动态、我的」沿用 1.0.2。新版不再拼接腾讯云地址或发起 HEAD 探测。在 PlayViewUnite 响应里，如果主地址为 IP 或 MCDN 域名的 8000 端口，优先采用同轨、同路径、未过期的 B 站 UPOS 备用链接，原地址保留在候选列表中。已测高速 IP 保持不变。若播放器随后自行分配裸 IP，沿用原来的 HTTP 解析范围，按分段路径查找原始备用链接，保留 Range。连续重试同一范围时尝试下一条，再回到原地址。未提供符合条件的备用链接时保持原请求。不会拦截全部 8000 端口。

为跨脚本匹配，最多 32 条分段记录保存在本机 Surge 的 `mklsw.bili.backups.v103`，每条最多两个带签名的链接。只使用 15 分钟内且未到期的记录，过期项随下一次写入清理。请勿分享该存储内容。回退时停用 1.0.3，再启用 [B 站 1.0.2](https://raw.githubusercontent.com/mklsw/proxy/bili-v1.0.2/surge/github/Bili-1.0.2.sgmodule)。

播放响应脚本基于 [Biliverse ADBlock v0.7.5](https://github.com/Biliverse/ADBlock/releases/tag/v0.7.5) 的 response.bundle.js。原始文件的 SHA-256 见 [依赖清单](../stable/dependencies.json)，许可见 [licenses](licenses)。从仓库根目录运行 `python3 scripts/build_bili_player.py /path/to/response.bundle.js` 可重新生成。运行 `node tests/test_bili_103.js` 测试播放器响应、去广告、备用链接和回退。

B 站 1.0.2 试用版保留 1.0.1 的去广告和三项底栏。对 8 个已知 IPv4 地址的 8000 端口启用 HTTP 解析，其他地址仅处理 Surge 已识别且 URL 显式带 8000 端口的请求。仅处理带 B 站播放器标识和签名参数、按字节范围下载的 /v1/resource/upgcxcode/ 音视频分段，保留已观察到的高速节点。无全局端口拦截或新增解密域名。

首次尝试用 HTTPS HEAD 向 upos-sz-mirrorcos.bilivideo.com 检查相同资源，传递原签名查询串，禁用 Cookie 和跟随跳转。探测超时设为 1 秒。仅在确认媒体类型、长度和范围支持后切换，保留 Range。探测成功缓存 90 秒，失败或连续重复同一范围时用原地址 30 秒。HEAD 成功仍可能出现实际 GET 失败，需由播放器发起重试。遇到异常请停用 1.0.2 并启用 [B 站 1.0.1](https://raw.githubusercontent.com/mklsw/proxy/bili-v1.0.1/surge/github/Bili-1.0.1.sgmodule)。

B 站 1.0.1 将底栏精简为「首页、动态、我的」，顶部栏目和其他规则保持不变。切换后若仍显示旧底栏，请完全退出并重新打开 B 站。需要恢复五项底栏时可停用 1.0.1，切回 [B 站 1.0.0](https://raw.githubusercontent.com/mklsw/proxy/ios-github-v1/surge/github/Bili-1.0.0.sgmodule)。

在 Surge 模块页使用 URL 安装。若有本地旧版，请在切换时停用它，以免重复处理。确认依赖已就绪后再打开对应应用。使用 [SHA256SUMS](SHA256SUMS) 核对模块内容。

与原固定版共用过滤范围。微信外链与高德启动保护由本仓库托管，滴滴只使用原生规则。B 站依赖 Biliverse ADBlock、Redirect 和 BiliUniverse Enhanced，京东与拼多多依赖 Hey-sayiwanna。固定依赖的地址及校验值见 [清单](../stable/dependencies.json)。GitHub 地址不可用时不要清理现有缓存。

升级请发布新标签并核验下载，避免覆盖已验证的版本。
