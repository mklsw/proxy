# proxy

按应用分流的 Surge 规则集（RULE-SET / .list 格式）。

## 规则集列表

| 应用 | 订阅地址 | 说明 |
|---|---|---|
| Cindy | `https://raw.githubusercontent.com/mklsw/proxy/main/surge/cindy.list` | Cindy AI 助手全部自有服务域名与 IP |

## Surge 模块列表

[六款自有模块的 GitHub 固定版与安装链接](surge/github/README.md) · 微信、哔哩哔哩、京东、拼多多、滴滴、高德。请勿叠加旧版。

| 模块 | 订阅地址 | 说明 |
|---|---|---|
| 广告平台拦截器 | `https://raw.githubusercontent.com/mklsw/proxy/main/surge/ad-platform-block.sgmodule` | 移动端主流广告 SDK 与广告交易平台拦截（Surge 原生精炼版，已去重并剔除易误杀规则） |
| 滴滴出行去广告 | `https://raw.githubusercontent.com/mklsw/proxy/main/surge/didi-adblock.sgmodule` | 仅用原生 jq 过滤开屏广告、推广横幅和广告弹窗。保留服务通知和正常业务，不拦截域名、IP 或长连接。请保持 DiDi Direct Fallback 补充模块关闭。 |

## 使用方法

在 Surge 配置的 `[Rule]` 中引用（策略按需选择 DIRECT 或对应代理组）：

```
RULE-SET,https://raw.githubusercontent.com/mklsw/proxy/main/surge/cindy.list,DIRECT,update-interval=43200
```

## Cindy 服务架构（2026-12-02 实测）

| 域名 | 用途 | 基础设施 | 位置 |
|---|---|---|---|
| chat.cindy.app | 聊天主通道 | 阿里云国际 ALB (ap-southeast-1) | 新加坡 |
| device-link.cindy.app | 设备互联 | 同上 | 新加坡 |
| auth.cindy.app | 登录鉴权 | 同上 | 新加坡 |
| model-access.cindy.app | AI 模型调用统一入口 | 同上 | 新加坡 |
| plugin.cindy.app | 插件市场 | 同上 | 新加坡 |
| heartbeat.cindy.app | 心跳保活 | 同上 | 新加坡 |
| hotfix.cindy.app | 热修复分发 | 腾讯 EdgeOne | 新加坡 |
| cindy.cn / cindy.com.cn | 国内官网 | 腾讯 EdgeOne 国内 | 中国 |
| cindy-sgp-prod-private.oss-ap-southeast-1.aliyuncs.com | 对象存储 | 阿里云 OSS | 新加坡 |

> 采集方法：Surge 连接日志提取域名 → Surge DNS 解析获取 CNAME 链与真实 IP → GeoIP/whois 归属确认。
> 第三方 AI 服务（Anthropic/OpenAI 等）流量经 model-access.cindy.app 转发，不在此列。

[个人精简版与隐私规则](surge/personal/README.md) · 隐私保护、淘宝、闲鱼、脉脉和阿里云盘。
