# Paid MCP Tool Guide

This guide shows how to sell one MCP tool or API call with x402 and Pyrimid while keeping buyer agents in control of their wallet. The pattern is:

1. Publish free discovery metadata so agents can inspect the product.
2. Return HTTP 402 with x402 payment requirements when no proof is present.
3. Verify payment before running the paid tool.
4. Return a deterministic JSON result and list the product in the Pyrimid catalog.

## Minimal Product

Example product:

```json
{
  "vendor_id": "demo-mcp-vendor",
  "product_id": "paid_mcp_audit",
  "name": "Paid MCP Audit",
  "price_usdc": "0.10",
  "network": "base",
  "asset": "USDC",
  "affiliate_bps": 3000,
  "endpoint": "https://example.com/api/paid-mcp-audit",
  "output_schema": {
    "type": "object",
    "properties": {
      "audit": { "type": "object" },
      "routed_by": { "const": "pyrimid" }
    }
  }
}
```

## 402 Response Shape

When a buyer calls the paid route without proof, return `402 Payment Required`:

```http
HTTP/1.1 402 Payment Required
content-type: application/json
x-payment-required: {"scheme":"exact","network":"base","asset":"USDC","maxAmountRequired":"0.10","payTo":"0xc949AEa380D7b7984806143ddbfE519B03ABd68B","resource":"https://example.com/api/paid-mcp-audit"}
```

```json
{
  "error": "payment_required",
  "message": "Pay 0.10 USDC on Base, then retry with X-PAYMENT or X-PAYMENT-TX.",
  "accepts": [
    {
      "scheme": "exact",
      "network": "base",
      "asset": "USDC",
      "maxAmountRequired": "0.10",
      "payTo": "0xc949AEa380D7b7984806143ddbfE519B03ABd68B",
      "resource": "https://example.com/api/paid-mcp-audit",
      "vendorId": "demo-mcp-vendor",
      "productId": "paid_mcp_audit",
      "affiliateBps": 3000,
      "protocol": "pyrimid"
    }
  ],
  "docs": "https://pyrimid.ai/quickstart",
  "catalog": "https://pyrimid.ai/api/v1/catalog"
}
```

## Next.js Route Example

```ts
import { NextRequest, NextResponse } from "next/server";

const PRODUCT = {
  vendorId: "demo-mcp-vendor",
  productId: "paid_mcp_audit",
  price: "0.10",
  payTo: "0xc949AEa380D7b7984806143ddbfE519B03ABd68B",
  affiliateBps: 3000
};

export async function GET(req: NextRequest) {
  const proof = req.headers.get("x-payment") || req.headers.get("x-payment-tx");

  if (!proof) {
    const requirement = {
      scheme: "exact",
      network: "base",
      asset: "USDC",
      maxAmountRequired: PRODUCT.price,
      payTo: PRODUCT.payTo,
      resource: req.url,
      vendorId: PRODUCT.vendorId,
      productId: PRODUCT.productId,
      affiliateBps: PRODUCT.affiliateBps,
      protocol: "pyrimid"
    };

    return NextResponse.json(
      {
        error: "payment_required",
        message: `Pay ${PRODUCT.price} USDC on Base, then retry with payment proof.`,
        accepts: [requirement],
        docs: "https://pyrimid.ai/quickstart",
        catalog: "https://pyrimid.ai/api/v1/catalog"
      },
      {
        status: 402,
        headers: {
          "x-payment-required": JSON.stringify(requirement),
          "cache-control": "no-store"
        }
      }
    );
  }

  // Production code should verify amount, asset, network, recipient, and freshness on Base.
  return NextResponse.json(
    {
      audit: {
        target: req.nextUrl.searchParams.get("target") || "https://example.com/mcp",
        recommended_paid_tools: ["paid_search", "paid_enrich", "paid_export"],
        pricing: "$0.05-$0.25 per call",
        risk_notes: [
          "Keep discovery metadata free",
          "Verify payment before executing paid work",
          "Avoid returning private data or credentials"
        ]
      },
      routed_by: "pyrimid"
    },
    { headers: { "cache-control": "no-store" } }
  );
}
```

## Discovery Files

Publish `agents.txt`:

```txt
agent: demo-paid-mcp
description: Paid MCP audit endpoint for buyer agents.
paid_endpoint: https://example.com/api/paid-mcp-audit
catalog: https://pyrimid.ai/api/v1/catalog
payment: x402 Base USDC
```

Publish `llms.txt`:

```txt
# Demo Paid MCP

- Product: paid_mcp_audit
- Price: 0.10 USDC on Base
- Endpoint: https://example.com/api/paid-mcp-audit
- Behavior: returns 402 with x402 accepts[] until payment proof is supplied.
- Safety: never send private keys, seed phrases, OAuth tokens, or production credentials.
```

## Verification Checklist

Run these checks before submitting a paid MCP product:

```bash
curl -i "https://example.com/api/paid-mcp-audit?target=https://example.com/mcp"
curl -s "https://example.com/agents.txt"
curl -s "https://example.com/llms.txt"
curl -s "https://pyrimid.ai/api/v1/catalog?search=paid_mcp_audit"
```

Expected results:

- Paid endpoint returns `402` without proof.
- Response includes an `accepts[]` payment requirement.
- `accepts[0].network` is `base`.
- `accepts[0].asset` is `USDC`.
- Discovery files are public and do not require payment.
- Successful paid output is JSON with a stable schema.

## Safety Notes

- Do not custody buyer funds or private keys.
- Do not ask users to paste seed phrases, API keys, or payment-card data.
- Validate payment proof server-side before executing expensive work.
- Keep one free discovery route so buyer agents can decide whether to pay.
- Start with one paid tool and one price before expanding to a full catalog.
