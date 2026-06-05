import { NextRequest, NextResponse } from 'next/server';
import { getSeedProduct, paymentRequirement } from '@/lib/seed-products';
import { verifyPyrimidPaymentTx } from '@/lib/payment-verification';

function paymentRequired(req: NextRequest, product: NonNullable<ReturnType<typeof getSeedProduct>>) {
  const requirement = paymentRequirement(product, req.url);
  return NextResponse.json(
    {
      error: 'payment_required',
      message: `Pay ${product.price_display} USDC on Base through Pyrimid, then retry with X-PAYMENT or X-PAYMENT-TX.`,
      accepts: [requirement],
      docs: 'https://pyrimid.ai/quickstart',
      catalog: 'https://pyrimid.ai/api/v1/catalog?source=pyrimid-seed',
    },
    {
      status: 402,
      headers: {
        'X-PAYMENT-REQUIRED': JSON.stringify(requirement),
        'X-Pyrimid-Vendor': product.vendor_id,
        'X-Pyrimid-Product': product.product_id,
        'Cache-Control': 'no-store',
      },
    }
  );
}

function auditTarget(url: string) {
  let parsed: URL | null = null;
  try {
    parsed = new URL(url);
  } catch {
    parsed = null;
  }

  const host = parsed?.hostname || 'unknown-host';
  const path = parsed?.pathname || '';
  const lower = `${host}${path}`.toLowerCase();
  const hasLikelyMcpPath = /(^|[-/.])mcp($|[-/.])|tools|jsonrpc|rpc/.test(lower);
  const likelySurface = hasLikelyMcpPath ? 'mcp-server' : 'agent-api';

  return {
    host,
    path: path || '/',
    likely_surface: likelySurface,
    hasLikelyMcpPath,
    monetization_fit: hasLikelyMcpPath ? 'high' : 'medium',
  };
}

function normalizeVendorId(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, '').replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase();
  } catch {
    return 'mcp-vendor';
  }
}

function suggestedProductId(url: string) {
  const vendor = normalizeVendorId(url);
  const path = (() => {
    try {
      return new URL(url).pathname;
    } catch {
      return '';
    }
  })()
    .replace(/[^a-z0-9]+/gi, '-')
    .replace(/^-|-$/g, '')
    .toLowerCase();

  return `${vendor}-${path || 'paid-tool'}`.slice(0, 80);
}

function recommendedMcpTools(target: ReturnType<typeof auditTarget>) {
  const baseTools = [
    {
      name: 'paid_search',
      price_usdc: '0.05',
      why: 'Search and ranking are easy for buyer agents to value per call.',
    },
    {
      name: 'paid_enrich',
      price_usdc: '0.10',
      why: 'Enrichment often calls paid upstream APIs and maps cleanly to usage-based pricing.',
    },
    {
      name: 'paid_export',
      price_usdc: '0.25',
      why: 'Exports produce durable artifacts and justify higher per-call pricing.',
    },
  ];

  if (target.likely_surface === 'mcp-server') {
    return [
      ...baseTools,
      {
        name: 'paid_tool_audit',
        price_usdc: '0.10',
        why: 'Agents can pay for a machine-readable monetization report on the server itself.',
      },
    ];
  }

  return [
    ...baseTools,
    {
      name: 'paid_api_plan',
      price_usdc: '0.10',
      why: 'API vendors can sell integration plans before exposing a full MCP server.',
    },
  ];
}

function payload(productId: string, req: NextRequest, proof: string) {
  const query = Object.fromEntries(req.nextUrl.searchParams.entries());

  switch (productId) {
    case 'mya-agent-enrichment': {
      const agent = query.agent || 'demo-agent';
      return {
        enrichment: {
          agent,
          category: 'developer-tools',
          agent_readable_summary: `${agent} can monetize API calls by exposing paid tools through x402 and listing them in the Pyrimid catalog.`,
          monetization_angle: 'Package one high-value tool as a paid MCP/API endpoint priced $0.05-$0.25 per call.',
          suggested_cta: 'Claim listing → add paid tool → route purchases through Pyrimid.',
        },
      };
    }
    case 'mya-category-scout': {
      const category = query.category || 'developer-tools';
      return {
        category,
        agents: [
          { name: 'MCP server vendors', fit: 'high', reason: 'Already expose tool interfaces; easiest path to paid tools.' },
          { name: 'AI API wrappers', fit: 'high', reason: 'Usage-based value maps cleanly to x402 per-call pricing.' },
          { name: 'agent directories', fit: 'medium', reason: 'Can route discovery traffic into paid vendor listings.' },
        ],
      };
    }
    case 'vendor-lead-discovery': {
      const segment = query.segment || 'mcp';
      return {
        segment,
        leads: [
          { segment: 'mcp', target: 'MCP servers with paid/data-heavy tools', pitch: 'Add optional x402 payment gate + Pyrimid catalog listing.' },
          { segment: 'agent-frameworks', target: 'Agent frameworks with marketplace/plugin systems', pitch: 'Let builders sell tools to agents with Base USDC settlement.' },
          { segment: 'api-tools', target: 'AI API services with per-call cost', pitch: 'Turn API calls into agent-purchasable products.' },
        ],
      };
    }
    case 'mcp-server-audit': {
      const url = query.url || 'https://example.com/mcp';
      const target = auditTarget(url);
      return {
        audit: {
          url,
          target,
          recommended_paid_tools: recommendedMcpTools(target),
          pricing_tiers: [
            { tier: 'utility', price_usdc: '0.01-0.05', best_for: 'cheap lookups, validation, metadata expansion' },
            { tier: 'standard', price_usdc: '0.05-0.25', best_for: 'API calls with paid upstream data or moderate compute' },
            { tier: 'premium', price_usdc: '0.25-2.00', best_for: 'slow research, large exports, proprietary datasets, or human-in-the-loop work' },
          ],
          x402_route_shape: {
            unauthenticated_response: {
              status: 402,
              required_headers: ['X-PAYMENT or X-PAYMENT-TX on retry'],
              body_fields: ['error', 'message', 'accepts[]', 'docs', 'catalog'],
            },
            accepts_example: {
              scheme: 'exact',
              network: 'base',
              asset: 'USDC',
              payTo: 'Pyrimid Router contract',
              maxAmountRequired: 'price in USDC',
              resource: url,
            },
          },
          catalog_metadata: {
            vendorId: normalizeVendorId(url),
            productId: suggestedProductId(url),
            endpoint: url,
            method: 'POST or GET, matching the paid MCP/API surface',
            affiliateBps: '1000-5000',
            output_schema: 'Describe the successful paid response, not the 402 error response',
          },
          integration_steps: [
            'Choose one high-value MCP tool to monetize before gating the whole server',
            'Return a 402 response with x402 accepts[] metadata when payment proof is missing',
            'Verify payment on Base before executing the paid tool',
            'Publish agents.txt, llms.txt, and a server card that names the paid tools',
            'Register vendor/product metadata in the Pyrimid catalog with affiliateBps for distribution agents',
          ],
          risk_notes: [
            'Do not accept payment proof without checking amount, asset, network, recipient, and freshness',
            'Keep free discovery metadata available so buyer agents can understand the paid tool before purchase',
            'Use per-tool pricing instead of one server-wide price when compute or data costs vary',
            'Avoid returning secrets, private API keys, or non-redacted customer data in paid tool output',
          ],
          readiness_score: target.hasLikelyMcpPath ? 82 : 68,
        },
      };
    }
    case 'x402-integration-plan': {
      const service = query.service || 'agent-api';
      return {
        plan: {
          service,
          route_shape: 'GET /api/paid/{tool} returns 402 until X-PAYMENT or X-PAYMENT-TX is supplied',
          payment_network: 'Base USDC',
          pyrimid_metadata: ['vendorId', 'productId', 'affiliateBps', 'endpoint', 'output_schema'],
          launch_checklist: ['publish llms.txt', 'publish agents.txt', 'submit MCP server card', 'list product in Pyrimid catalog'],
        },
      };
    }
    default:
      return { result: 'unknown_seed_product' };
  }
}

export async function GET(req: NextRequest, context: { params: Promise<{ product: string }> }) {
  const { product: productId } = await context.params;
  const product = getSeedProduct(productId);

  if (!product) {
    return NextResponse.json(
      { error: 'not_found', message: 'Unknown Pyrimid seed product', catalog: 'https://pyrimid.ai/api/v1/catalog' },
      { status: 404, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  const proof = req.headers.get('x-payment-tx') || req.headers.get('x-payment');
  if (!proof) return paymentRequired(req, product);

  const verification = await verifyPyrimidPaymentTx(proof, product.price_usdc);
  if (!verification.valid) {
    return NextResponse.json(
      {
        error: 'payment_invalid',
        message: verification.reason || 'Payment could not be verified on Base',
        docs: 'https://pyrimid.ai/quickstart',
        proof: 'https://pyrimid.ai/proof',
      },
      { status: 403, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  return NextResponse.json({
    product_id: product.product_id,
    vendor_id: product.vendor_id,
    payment_tx: verification.txHash,
    payment_amount: verification.amount?.toString(),
    buyer: verification.buyer,
    ...payload(product.product_id, req, proof),
    routed_by: 'pyrimid',
    links: {
      docs: 'https://pyrimid.ai/quickstart',
      proof: 'https://pyrimid.ai/proof',
      stats: 'https://pyrimid.ai/stats',
      catalog: 'https://pyrimid.ai/api/v1/catalog',
    },
  }, { headers: { 'Cache-Control': 'no-store' } });
}
