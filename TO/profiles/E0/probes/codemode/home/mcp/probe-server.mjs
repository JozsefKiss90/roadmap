// A dependency-free MCP stdio server for the Code Mode probe (T-OCO-1, OCO-06 Q1): one tool, word_count.
// Newline-delimited JSON-RPC 2.0 on stdin/stdout; nothing on the network.
import { createInterface } from 'node:readline';

const TOOLS = [{
  name: 'word_count',
  description: 'Count the words (runs of non-space characters) in a text.',
  inputSchema: { type: 'object', properties: { text: { type: 'string' } }, required: ['text'] },
}];
const send = (msg) => process.stdout.write(`${JSON.stringify({ jsonrpc: '2.0', ...msg })}\n`);

createInterface({ input: process.stdin }).on('line', (line) => {
  let req;
  try { req = JSON.parse(line); } catch { return; }
  if (req.id === undefined) return; // a notification
  if (req.method === 'initialize') {
    return send({ id: req.id, result: { protocolVersion: req.params?.protocolVersion ?? '2025-06-18', capabilities: { tools: {} }, serverInfo: { name: 'probe', version: '1.0.0' } } });
  }
  if (req.method === 'tools/list') return send({ id: req.id, result: { tools: TOOLS } });
  if (req.method === 'tools/call' && req.params?.name === 'word_count') {
    const text = String(req.params.arguments?.text ?? '');
    const n = text.split(/\s+/).filter(Boolean).length;
    return send({ id: req.id, result: { content: [{ type: 'text', text: String(n) }] } });
  }
  if (req.method === 'ping') return send({ id: req.id, result: {} });
  send({ id: req.id, error: { code: -32601, message: `unknown method ${req.method}` } });
});
