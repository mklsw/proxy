# 服务规则库

2026-12-12 整理。各表只定义匹配条件，不指定代理或出口。目录内的 manifest.json 给出建议顺序、类型和 SHA-256。域名优先，IP 规则置后并使用 no-resolve。远程管理、局域网及个人例外应由使用者单独配置。

- surge/*.list 供 Surge RULE-SET 使用（其中 surge/cn-domainset.list 为前缀点号格式的 DOMAIN-SET，已扣除广告遥测、共享云暂缓项与海外规则冲突）。
- clash/*.yaml 是可编辑的 Clash 规则源，按清单设置 domain 或 ipcidr。
- mihomo/*.mrs 是对应 YAML 的二进制形式。可用 mihomo convert-ruleset domain yaml 输入文件 输出文件 重新生成。telegram-ip 使用 ipcidr。
- ai-all 合并前六组，使用合并表时跳过对应的细分组。Apple、Microsoft 等基础表已扣除优先分类覆盖的条目。
- Telegram 网段仅保留符合官方清单和路由覆盖筛选条件的社区前缀。未使用共享云厂商整段来判断 AI 业务。

## 来源与修改

依照各上游许可保留来源和版权声明。修改包括提取域名和地址、补充公开服务端点、区分产品、筛除共享依赖、合并重复规则及转换格式。各上游原有部分保留相应许可，包含 Sukka 规则的合并部分遵循 GNU AGPL v3，其他新增整理内容按 GNU GPL v3 提供。许可文件仅适用于本目录的相应内容。

- [Loyalsoldier/clash-rules](https://github.com/Loyalsoldier/clash-rules/tree/cfca662055d4d32e5ad04ab58b3a2dbf8df0828f) · [GPL-3.0](licenses/Loyalsoldier--clash-rules.txt)
- [MetaCubeX/meta-rules-dat](https://github.com/MetaCubeX/meta-rules-dat/tree/87817e7477e76c6f6ce55a6ea29c44ac0279fc1c) · [GPL-3.0](licenses/MetaCubeX--meta-rules-dat.txt)
- [QuixoticHeart/rule-set](https://github.com/QuixoticHeart/rule-set/tree/0635b9696f66f5c4c69e8127c8bc0e983825cdee) · [GPL-3.0](licenses/QuixoticHeart--rule-set.txt)
- [SukkaLab/ruleset.skk.moe](https://github.com/SukkaLab/ruleset.skk.moe/tree/3891c38ac3cfcbda915f4dd4553d409b8767c7a2) · [AGPL-3.0](licenses/SukkaLab--ruleset.skk.moe.txt)
- [VPSDance/ai-proxy-rules](https://github.com/VPSDance/ai-proxy-rules/tree/8fab6a95ee4ace4957eeec870ecc5cdfa34d300b) · [MIT](licenses/VPSDance--ai-proxy-rules.txt)
- [felixonmars/dnsmasq-china-list](https://github.com/felixonmars/dnsmasq-china-list/tree/b44ef0e836079f8064f0ba2e2e23839659795c8a) · [WTFPL](licenses/felixonmars--dnsmasq-china-list.txt)
- [v2fly/domain-list-community](https://github.com/v2fly/domain-list-community/tree/51adeaf86cb21c3a32963d9f4a42e2e3d29f7f9c) · [MIT](licenses/v2fly--domain-list-community.txt)

Sukka's Ruleset · https://ruleset.skk.moe · https://github.com/SukkaW/Surge
Apple CDN 上游另标注 https://github.com/felixonmars/dnsmasq-china-list 。
Telegram 官方范围可在 https://core.telegram.org/resources/cidr.txt 查阅。
