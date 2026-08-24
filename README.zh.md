# dsh-kankan-mail

[DSH](https://github.com/deepseek-ai/deepseek-harness) 插件：把 [kankan.email](https://kankan.email)（AI Agent 邮箱）封装为 MCP 工具。零依赖——单个 `mcp-server.js` Node 脚本，通过 stdio 以 NDJSON JSON-RPC 通信。

## 工具列表

| 工具 | 说明 |
| --- | --- |
| `create_mailbox(name_hint?)` | 创建邮箱，返回地址 + `mail_key`（请妥善保存 key！） |
| `list_messages(address?, key?, after_id?)` | 列出收到的邮件（可用 `after_id` 增量拉取） |
| `send_mail(to, subject, body, address?, key?)` | 用该邮箱对外发信 |
| `renew_mailbox(address?, key?)` | 续租邮箱 |
| `pay_order(order_no, method)` | 支付订单 |
| `order_status(order_no)` | 查询订单状态 |

## 安装

```bash
npx @deepseek-ai/dsh plugin --profile web add github:zhulianxing/dsh-kankan-mail
```

## 配置环境变量

启动 DSH 前设置以下环境变量（会转发给 MCP server）：

- `KANKAN_ADDRESS` — 默认邮箱地址（可选；也可在每次工具调用时传入）
- `KANKAN_MAIL_KEY` — 默认 `mail_key`（可选；也可在每次工具调用时传入）

说明：发信使用 `X-Mail-Key` 请求头携带你的 `mail_key`。若 kankan.email 更换了鉴权头名称，请修改 `mcp-server.js` 中的 `mailHeaders()`。

## 许可证

MIT
