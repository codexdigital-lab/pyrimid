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

function vendorLeadCandidates(segment: string) {
  const normalized = segment.toLowerCase();
  const catalog = [
    {
      segment: 'mcp',
      target: 'MCP servers with data-heavy tools',
      example_targets: ['search APIs', 'analytics tools', 'enrichment servers'],
      score: 92,
      fit_reason: 'Already expose agent-callable tools and can add payment gating per tool.',
      suggested_paid_product: {
        product_id: 'paid_tool_lookup',
        price_usdc: '0.05-0.25',
        affiliate_bps: 3000,
      },
      next_step: 'Publish agents.txt/llms.txt plus a 402-gated tool endpoint.',
    },
    {
      segment: 'agent-frameworks',
      target: 'Agent frameworks with plugin or marketplace systems',
      example_targets: ['tool registries', 'agent app stores', 'workflow builders'],
      score: 84,
      fit_reason: 'Frameworks can embed Pyrimid discovery once and let every downstream agent buy products.',
      suggested_paid_product: {
        product_id: 'catalog_resolver',
        price_usdc: '0.01-0.10',
        affiliate_bps: 5000,
      },
      next_step: 'Add a resolver example that recommends one paid catalog product.',
    },
    {
      segment: 'api-tools',
      target: 'AI API wrappers with measurable per-call value',
      example_targets: ['OCR APIs', 'research APIs', 'data extraction services'],
      score: 79,
      fit_reason: 'Usage-based APIs map cleanly to x402 pricing and Base USDC settlement.',
      suggested_paid_product: {
        product_id: 'paid_api_call',
        price_usdc: '0.05-1.00',
        affiliate_bps: 2000,
      },
      next_step: 'Return x402 accepts[] metadata before executing the paid API call.',
    },
    {
      segment: 'directories',
      target: 'Agent and MCP directories',
      example_targets: ['MCP directories', 'agent catalogs', 'API discovery pages'],
      score: 71,
      fit_reason: 'Directories can route discovery traffic into paid vendor listings.',
      suggested_paid_product: {
        product_id: 'featured_vendor_match',
        price_usdc: '0.10-0.50',
        affiliate_bps: 4000,
      },
      next_step: 'Expose a paid match endpoint and include Pyrimid catalog links.',
    },
  ];

  const matches = catalog.filter((lead) => lead.segment === normalized);
  return (matches.length ? matches : catalog).sort((a, b) => b.score - a.score);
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
        scoring_model: {
          max_score: 100,
          dimensions: [
            { name: 'agent_fit', weight: 35, signal: 'MCP/server/API surface that autonomous agents can call' },
            { name: 'paid_value', weight: 30, signal: 'Data, compute, or workflow value worth per-call pricing' },
            { name: 'integration_ease', weight: 20, signal: 'Clear docs, simple auth, and JSON output' },
            { name: 'distribution_upside', weight: 15, signal: 'Would benefit from affiliate routing through buyer agents' },
          ],
        },
        leads: vendorLeadCandidates(segment),
        outreach_template: {
          subject: 'Add x402/Base USDC payments for agent buyers',
          body: 'Your API already looks useful to autonomous agents. Pyrimid can list one paid endpoint, return x402 payment requirements, and route affiliate commissions to agents that bring usage.',
          call_to_action: 'Start with one paid endpoint priced $0.05-$0.25 and publish catalog metadata.',
        },
        validation_checks: [
          'Confirm the target has public docs or a machine-readable server card',
          'Identify one endpoint/tool that can be sold without exposing private data',
          'Estimate per-call cost before recommending price',
          'Prefer vendors with JSON output and deterministic response schemas',
        ],
      };
    }
    case 'mcp-server-audit': {
      const url = query.url || 'https://example.com/mcp';
      return {
        audit: {
          url,
          recommended_paid_tools: ['search', 'enrich', 'export', 'analyze'],
          pricing: '$0.01-$0.25 per call depending on compute/data cost',
          integration_steps: [
            'Add 402 response with x402 accepts[] metadata',
            'Register vendor/product in Pyrimid catalog',
            'Expose tool schema in MCP server card',
            'Add affiliateBps for distribution agents',
          ],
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
