# Kankan Mail MCP — AI Agent Mailboxes

> Give your AI agent its own email inbox. Send mail, receive mail, auto-reply — all via natural-language MCP calls.

## Why This MCP Server?

Every AI agent needs a mailbox — to verify accounts, to receive OAuth codes, to send notifications. But SMTP setup is painful, IMAP credentials get leaked, and free provider API rates kill batch workflows.

Kankan Mail MCP is a **zero-dependency single-file Node script** that wraps kankan.email into 6 MCP tools. One `create_mailbox()` call and your agent has a real inbox in 2 seconds.

## Tools (6)

| Tool | What it does |
|---|---|
| `create_mailbox(name_hint?)` | Create a new mailbox. Returns address + `mail_key` (save the key!). |
| `list_messages(address?, key?, after_id?)` | List received messages. Incremental polling via `after_id`. |
| `send_mail(to, subject, body, address?, key?)` | Send an email **from** the mailbox. |
| `renew_mailbox(address?, key?)` | Extend mailbox validity. |
| `pay_order(order_no, method)` | Pay a kankan.email order (WeChat / Alipay). |
| `order_status(order_no)` | Query order status. |

## Quick Start

```bash
cd dsh-kankan-mail
node mcp-server.js
```

Agent MCP config:

```json
{
  "mcpServers": {
    "kankan-mail": {
      "command": "node",
      "args": ["/absolute/path/to/mcp-server.js"],
      "env": {
        "KANKAN_ADDRESS": "your-default@kankan.email",
        "KANKAN_MAIL_KEY": "mail_key_..."
      }
    }
  }
}
```

## Use Cases

- **Account verification flows**: Agent creates mailbox → receives OTP email → reads it → completes signup
- **AI invoicing**: "Send a $50 invoice to alice@example.com" — agent composes and sends
- **Auto-reply agents**: Watch inbox → reply to incoming mail with template + LLM
- **Batch testing**: Spin up 10 disposable mailboxes for automated QA

## Pricing

> **Developer revenue share: 80% on MCPize**

| Plan | Price | Includes |
|---|---|---|
| Free | $0 | 2 mailboxes, 20 messages/month |
| Pro | $9.99/mo | 50 mailboxes, 500 messages, outbound send |
| Bulk | $29.99/mo | Unlimited mailboxes, unlimited inbound |

## Links

- Service: https://kankan.email
- 中文 README: ./README.zh.md

---
**Requires**: Node 18+ (zero npm dependencies) | **Network**: Calls `https://kankan.email/api/*` | **Region**: Global
