# Surge iOS 个人精简版

这组模块只使用 Surge 原生规则、空响应与 jq，不加载外部脚本。使用固定版本标签，校验值见 [SHA256SUMS](SHA256SUMS)。按需安装，停用对应的旧模块以免重复处理。

| 模块 | 用途与保留内容 |
|---|---|
| [隐私保护](https://raw.githubusercontent.com/mklsw/proxy/privacy-v1.0.1/surge/personal/Privacy-1.0.1.sgmodule) | 对四个淘宝统计域名和两个脉脉追踪与错误报告域名提前拒绝，不解密正文。和通用广告拦截搭配。 |
| [淘宝精简](https://raw.githubusercontent.com/mklsw/proxy/personal-v1.0.0/surge/personal/Taobao-1.0.0.sgmodule) | 按开屏和广告接口处理，混合内容仅过滤明确标注的广告。保留普通视频、图片和业务接口。 |
| [闲鱼精简](https://raw.githubusercontent.com/mklsw/proxy/personal-v1.0.0/surge/personal/Goofish-1.0.0.sgmodule) | 去开屏、首页及搜索广告，保留未知卡片。订单详情、用户策略和个人工具不参与改写。 |
| [脉脉精简](https://raw.githubusercontent.com/mklsw/proxy/personal-v1.0.0/surge/personal/Maimai-1.0.0.sgmodule) | 去开屏和明确标注的广告，保留职位、正文、评论、支付和礼物。 |
| [阿里云盘精简](https://raw.githubusercontent.com/mklsw/proxy/personal-v1.0.0/surge/personal/Alipan-1.0.0.sgmodule) | 仅过滤首页营销组件与活动入口。保留顶部文件夹，不拦截共享 IP 网段。未使用此应用时保持停用。 |

四个应用模块需要 HTTPS 解密，只将列出的主机追加至原有设置。解密以主机为范围，实际改写按路径匹配。网络分流沿用主配置，不在这里指定代理、整段 IP 或全域直连。未标注的推广、缓存内容及新版接口可能保留。遇到异常时仅停用对应模块。接口线索参考 RuCu6、可莉，过滤逻辑在本仓库维护。

运行 python3 -m unittest discover -s tests 检查发布内容和样例，安装 jq 后才能执行响应过滤测试。样例测试不代表所有客户端版本的实际效果。

脉脉诊断或故障上报受影响时可单独切回 [隐私保护 1.0.0](https://raw.githubusercontent.com/mklsw/proxy/personal-v1.0.0/surge/personal/Privacy-1.0.0.sgmodule)。两个版本仅启用一个。
