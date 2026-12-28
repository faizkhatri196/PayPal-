import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';

import { z } from 'zod';

const HOLDFAST_API_URL = (process.env.HOLDFAST_API_URL || 'http://localhost:4000/api/v1').replace(/\/$/, '');
const HOLDFAST_ORG_ID = process.env.HOLDFAST_ORG_ID || '';
const HOLDFAST_API_KEY = process.env.HOLDFAST_API_KEY || '';

function requireAuthConfig() {
  if (!HOLDFAST_ORG_ID || !HOLDFAST_API_KEY) {
    throw new Error('HOLDFAST_ORG_ID and HOLDFAST_API_KEY environment variables are required for authenticated MCP operations.');
  }
}

async function callHoldfastApi(path: string, options: RequestInit = {}) {
  requireAuthConfig();
  const headers = new Headers(options.headers || {});
  headers.set('x-api-key', HOLDFAST_API_KEY);
  headers.set('x-organization-id', HOLDFAST_ORG_ID);
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  const res = await fetch(`${HOLDFAST_API_URL}/orgs/${HOLDFAST_ORG_ID}${path}`, {
    ...options,
    headers,
    signal: AbortSignal.timeout(10000),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error?.message || `HTTP ${res.status}`);
  }
  return data;
}

const server = new Server(
  {
    name: 'holdfast-mcp-server',
    version: '1.0.0',
  },
  {
    capabilities: {
      tools: {},
    },
  }
);

// Define available tools
server.setRequestHandler(ListToolsRequestSchema, async () => {
  return {
    tools: [
      {
        name: 'holdfast_create_contract',
        description: 'Creates a new milestone escrow contract with PayPal authorization hold.',
        inputSchema: {
          type: 'object',
          properties: {
            title: { type: 'string', description: 'Title of the contract or task' },
            description: { type: 'string', description: 'Detailed specification of work' },
            buyer_agent_id: { type: 'string', description: 'Identifier of the hiring agent' },
            worker_agent_id: { type: 'string', description: 'Identifier of the contractor agent' },
            milestones: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  title: { type: 'string' },
                  description: { type: 'string' },
                  amount: { type: 'string', description: 'Amount in USD, e.g. "15.00"' },
                  criteria: {
                    type: 'object',
                    properties: {
                      schema_type: { type: 'string', enum: ['pricing_report', 'code_review', 'data_extraction', 'custom_json'] },
                      required_keys: { type: 'array', items: { type: 'string' } },
                      min_items: { type: 'number' },
                    },
                    required: ['schema_type', 'required_keys'],
                  },
                },
                required: ['title', 'amount', 'criteria'],
              },
            },
          },
          required: ['title', 'buyer_agent_id', 'worker_agent_id', 'milestones'],
        },
      },
      {
        name: 'holdfast_check_status',
        description: 'Retrieves current status, hold balance, and milestone progression of a contract.',
        inputSchema: {
          type: 'object',
          properties: {
            contract_id: { type: 'string', description: 'Contract ID (e.g. ct_...)' },
          },
          required: ['contract_id'],
        },
      },
      {
        name: 'holdfast_submit_deliverable',
        description: 'Worker agent submits deliverable. Runs Gate 1 (deterministic) and Gate 2 (adversarial veto), captures tranche on PayPal upon pass, and issues Acceptance Receipt.',
        inputSchema: {
          type: 'object',
          properties: {
            contract_id: { type: 'string', description: 'Contract ID' },
            milestone_id: { type: 'string', description: 'Milestone ID' },
            payload: { type: 'object', description: 'JSON deliverable data' },
          },
          required: ['contract_id', 'milestone_id', 'payload'],
        },
      },
      {
        name: 'holdfast_void_remainder',
        description: 'Voids uncaptured authorization hold on PayPal if work was rejected or canceled.',
        inputSchema: {
          type: 'object',
          properties: {
            contract_id: { type: 'string', description: 'Contract ID' },
          },
          required: ['contract_id'],
        },
      },
      {
        name: 'holdfast_get_dispute_evidence',
        description: 'Fetches cryptographic Acceptance Receipt and formatted evidence packet for PayPal Dispute Resolution.',
        inputSchema: {
          type: 'object',
          properties: {
            receipt_id: { type: 'string', description: 'Receipt ID (rcpt_...)' },
          },
          required: ['receipt_id'],
        },
      },
    ],
  };
});

// Handle tool calls
server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;

  try {
    if (name === 'holdfast_create_contract') {
      const schema = z.object({
        title: z.string().min(3),
        description: z.string().optional().default(''),
        buyer_agent_id: z.string().min(2),
        worker_agent_id: z.string().min(2),
        is_demo: z.boolean().optional(),
        milestones: z.array(z.any()).min(1),
      });
      const parsed = schema.parse(args);
      const data = await callHoldfastApi('/contracts', {
        method: 'POST',
        body: JSON.stringify(parsed),
      });
      return { content: [{ type: 'text', text: JSON.stringify(data, null, 2) }] };
    }

    if (name === 'holdfast_check_status') {
      const { contract_id } = z.object({ contract_id: z.string().min(2) }).parse(args);
      const data = await callHoldfastApi(`/contracts/${contract_id}`);
      return { content: [{ type: 'text', text: JSON.stringify(data, null, 2) }] };
    }

    if (name === 'holdfast_submit_deliverable') {
      const { contract_id, milestone_id, payload } = z.object({
        contract_id: z.string().min(2),
        milestone_id: z.string().min(2),
        payload: z.any(),
      }).parse(args);
      const data = await callHoldfastApi(
        `/contracts/${contract_id}/milestones/${milestone_id}/submit`,
        {
          method: 'POST',
          body: JSON.stringify({ payload }),
        }
      );
      return { content: [{ type: 'text', text: JSON.stringify(data, null, 2) }] };
    }

    if (name === 'holdfast_void_remainder') {
      const { contract_id } = z.object({ contract_id: z.string().min(2) }).parse(args);
      const data = await callHoldfastApi(`/contracts/${contract_id}/void`, {
        method: 'POST',
      });
      return { content: [{ type: 'text', text: JSON.stringify(data, null, 2) }] };
    }

    if (name === 'holdfast_get_dispute_evidence') {
      const { receipt_id } = z.object({ receipt_id: z.string().min(2) }).parse(args);
      const data = await callHoldfastApi(`/receipts/${receipt_id}`);
      return { content: [{ type: 'text', text: JSON.stringify(data, null, 2) }] };
    }

    throw new Error(`Unknown tool: ${name}`);
  } catch (err: any) {
    return {
      isError: true,
      content: [{ type: 'text', text: `Error calling tool ${name}: ${err.message}` }],
    };
  }
});

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error('[Holdfast MCP Server] Connected to stdio');
}

main().catch((err) => {
  console.error('[Holdfast MCP Server Error]:', err);
  process.exit(1);
});
