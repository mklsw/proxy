# 哔哩哔哩精简 1.0.4

合并后的响应脚本采用 [GPL-3.0](../../surge/github/licenses/Sparkle-GPL-3.0.txt)。本目录仅包含 CDN 选址及与去广告脚本衔接的代码。没有引入 Sparkle 的配置文件、端口规则、DNS 规则或其他播放器功能。

- [Sparkle 5e580b2](https://github.com/kokoryh/Sparkle/tree/5e580b289d59233aed42cd5ec2bb0df1a673a0c1) 的 [选址源码](sparkle.ts) 来自 src/utils/bilibili.ts。构建程序从该提交的 [发布脚本](https://raw.githubusercontent.com/kokoryh/Sparkle/5e580b289d59233aed42cd5ec2bb0df1a673a0c1/dist/bilibili.protobuf.response.js) 提取对应的编译函数，校验完整文件后再拼装。原有的地址日志输出已关闭。实际 CDN 排序和改写函数保持不变。
- 去广告部分来自 [Biliverse ADBlock v0.7.5](https://github.com/Biliverse/ADBlock/tree/v0.7.5) 的 response.bundle.js，沿用 [Apache-2.0 及组件许可](../../surge/github/licenses/)。[构建程序](../build_bili_104.py) 从仓库内的 1.0.3 还原上游文件并校验其 SHA-256，插入两个处理点。
- [适配代码](adapter.js) 先让原过滤流程完成，再处理推荐 JSON 和 gRPC 的选定字段。字段编号参考 [Sparkle 的 proto 文件](https://github.com/kokoryh/Sparkle/tree/5e580b289d59233aed42cd5ec2bb0df1a673a0c1/proto/bilibili)。无法识别的分支保留原值。
- 仅在播放前选择地址。已签名的 MCDN 链接可能通过 HTTP 交给 B 站中转，避免公开原始播放日志。

在仓库根目录运行以下命令。将脚本路径替换为下载的固定版本文件。

```sh
python3 scripts/build_bili_104.py /path/to/bilibili.protobuf.response.js
node tests/test_bili_104.js
python3 -m unittest discover -s tests
(cd surge/github && shasum -a 256 -c SHA256SUMS)
```
