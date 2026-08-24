#!/usr/bin/env node
/**
 * dsh-kankan-mail — MCP stdio server for kankan.email (AI Agent 邮箱).
 * Zero-dependency, NDJSON JSON-RPC 2.0 over stdin/stdout (the framing the
 * official @modelcontextprotocol/sdk StdioClientTransport speaks).
 */
import { createInterface } from 'node:readline';

const VERSION = '0.1.0';
const BASE = (process.env.KANKAN_BASE_URL || 'https://kankan.email/api/v1').replace(/\/+$/, '');

const ADDRESS = process.env.KANKAN_ADDRESS || '';
const MAIL_KEY = process.env.KANKAN_MAIL_KEY || '';

function mailHeaders(address, key) {
  const a = address || ADDRESS;
  const k = key || MAIL_KEY;
  if (!a || !k) throw new Error('Mailbox address and mail_key are required (set KANKAN_ADDRESS / KANKAN_MAIL_KEY env or pass them as arguments)');
  return { 'X-Mail-Key': k };
}

async function api(method, path, { address, key, body, anonymous = false } = {}) {
  const headers = { Accept: 'application/json' };
  if (!anonymous) Object.assign(headers, mailHeaders(address, key));
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const res = await fetch(BASE + path, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  let data;
  try { data = JSON.parse(text); } catch { data = { raw: text }; }
  if (!res.ok) {
    const msg = (data && (data.error?.message || data.error)) || `HTTP ${res.status}`;
    throw new Error(`kankan.email ${method} ${path} failed: ${typeof msg === 'string' ? msg : JSON.stringify(msg)}`);
  }
  return data;
}

const TOOLS = [
  {
    name: 'create_mailbox',
    description: '在 kankan.email 创建一个新的 AI Agent 邮箱，返回邮箱地址和 mail_key（请提醒用户妥善保存 mail_key）',
    inputSchema: {
      type: 'object',
      properties: {
        name_hint: { type: 'string', description: '期望的邮箱名提示（可选）' },
      },
    },
  },
  {
    name: 'list_messages',
    description: '列出某个邮箱收到的邮件',
    inputSchema: {
      type: 'object',
      properties: {
        address: { type: 'string', description: '邮箱地址；缺省用 KANKAN_ADDRESS 环境变量' },
        key: { type: 'string', description: 'mail_key；缺省用 KANKAN_MAIL_KEY 环境变量' },
        after_id: { type: 'string', description: '只返回比此 ID 更新的邮件（增量拉取）' },
      },
    },
  },
  {
    name: 'send_mail',
    description: '通过 kankan.email 邮箱对外发送邮件',
    inputSchema: {
      type: 'object',
      properties: {
        to: { type: 'string', description: '收件人邮箱地址' },
        subject: { type: 'string', description: '邮件主题' },
        body: { type: 'string', description: '邮件正文（纯文本）' },
        address: { type: 'string', description: '发件邮箱地址；缺省用 KANKAN_ADDRESS' },
        key: { type: 'string', description: 'mail_key；缺省用 KANKAN_MAIL_KEY' },
      },
      required: ['to', 'subject', 'body'],
    },
  },
  {
    name: 'renew_mailbox',
    description: '续租邮箱（延长有效期）',
    inputSchema: {
      type: 'object',
      properties: {
        address: { type: 'string', description: '邮箱地址；缺省用 KANKAN_ADDRESS' },
        key: { type: 'string', description: 'mail_key；缺省用 KANKAN_MAIL_KEY' },
      },
    },
  },
  {
    name: 'pay_order',
    description: '支付订单（如邮箱套餐升级/续费）',
    inputSchema: {
      type: 'object',
      properties: {
        order_no: { type: 'string', description: '订单号' },
        method: { type: 'string', description: '支付方式' },
      },
      required: ['order_no', 'method'],
    },
  },
  {
    name: 'order_status',
    description: '查询订单状态',
    inputSchema: {
      type: 'object',
      properties: {
        order_no: { type: 'string', description: '订单号' },
      },
      required: ['order_no'],
    },
  },
];

async function callTool(name, args) {
  switch (name) {
    case 'create_mailbox': {
      const body = {};
      if (args.name_hint) body.name_hint = args.name_hint;
      const out = await api('POST', '/mailboxes', { anonymous: true, body });
      return `${JSON.stringify(out)}\n\n注意：请妥善保存返回的 mail_key，它只在此处返回一次。`;
    }
    case 'list_messages': {
      const q = new URLSearchParams();
      if (args.after_id) q.set('after_id', String(args.after_id));
      const qs = q.toString() ? `&${q}` : '';
      return await api('GET', `/mailboxes/${encodeURIComponent(args.address || ADDRESS)}/messages?key=${encodeURIComponent(args.key || MAIL_KEY)}${qs}`);
    }
    case 'send_mail': {
      return await api('POST', `/mailboxes/${encodeURIComponent(args.address || ADDRESS)}/send`, {
        address: args.address,
        key: args.key,
        body: { to: args.to, subject: args.subject, body: args.body },
      });
    }
    case 'renew_mailbox':
      return await api('POST', `/mailboxes/${encodeURIComponent(args.address || ADDRESS)}/renew`, { address: args.address, key: args.key });
    case 'pay_order':
      return await api('POST', '/pay', { body: { order_no: args.order_no, method: args.method } });
    case 'order_status':
      return await api('GET', `/orders/${encodeURIComponent(args.order_no)}`);
    default:
      throw new Error(`Unknown tool: ${name}`);
  }
}

// ---- MCP JSON-RPC over stdio (newline-delimited JSON) ----

function send(msg) {
  process.stdout.write(JSON.stringify(msg) + '\n');
}

async function handleMessage(msg) {
  const { method, id, params } = msg;
  if (id === undefined || id === null) return null; // notification — no response

  const result = (r) => ({ jsonrpc: '2.0', id, result: r });
  const error = (code, message) => ({ jsonrpc: '2.0', id, error: { code, message } });

  try {
    switch (method) {
      case 'initialize':
        return result({
          protocolVersion: params?.protocolVersion ?? '2024-11-05',
          capabilities: { tools: {} },
          serverInfo: { name: 'dsh-kankan-mail', version: VERSION },
        });
      case 'ping':
        return result({});
      case 'tools/list':
        return result({ tools: TOOLS });
      case 'tools/call': {
        const name = params?.name;
        const toolArgs = params?.arguments ?? {};
        try {
          const out = await callTool(name, toolArgs);
          const text = typeof out === 'string' ? out : JSON.stringify(out, null, 2);
          return result({ content: [{ type: 'text', text }], isError: false });
        } catch (e) {
          return result({ content: [{ type: 'text', text: String(e.message || e) }], isError: true });
        }
      }
      default:
        return error(-32601, `Method not found: ${method}`);
    }
  } catch (e) {
    return error(-32603, String(e.message || e));
  }
}

let inFlight = 0;
let stdinClosed = false;
function maybeExit() {
  if (stdinClosed && inFlight === 0) process.exit(0);
}

const rl = createInterface({ input: process.stdin, terminal: false });
rl.on('line', (line) => {
  const trimmed = line.trim();
  if (!trimmed) return;
  let msg;
  try { msg = JSON.parse(trimmed); } catch { return; }
  inFlight++;
  handleMessage(msg)
    .then((out) => { if (out) send(out); })
    .catch(() => {})
    .finally(() => { inFlight--; maybeExit(); });
});
rl.on('close', () => { stdinClosed = true; maybeExit(); });
process.on('SIGINT', () => process.exit(0));
process.on('SIGTERM', () => process.exit(0));
