#!/usr/bin/env node
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";

const APIFY_BASE = "https://api.apify.com/v2";

const ACTOR_TOOLS = [
  {
    "name": "search_us_h1b_sponsors",
    "actor": "kdata-works~us-h1b-visa-sponsors-salaries-lca",
    "description": "Search public US DOL LCA disclosures for sponsoring employers, salaries or individual cases by filing period, employer, occupation or worksite.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "outputMode": {
          "title": "Output",
          "description": "employers = one row per sponsor company with filing counts, job titles, worksites and salary range. cases = one row per LCA filing.",
          "type": "string",
          "enum": [
            "employers",
            "cases"
          ],
          "default": "employers"
        },
        "fiscalYear": {
          "title": "Fiscal year",
          "description": "US federal fiscal year (FY2026 = Oct 2025 to Sep 2026). Empty = the latest year published.",
          "type": "integer",
          "minimum": 2020,
          "maximum": 2100
        },
        "quarters": {
          "title": "Quarters",
          "description": "Quarter files to read, e.g. [1,2,3,4] for the whole year. Empty = the latest quarter published. Cases in several files are counted once (newest file wins).",
          "type": "array",
          "items": {
            "type": "integer",
            "minimum": 1,
            "maximum": 4
          }
        },
        "employerKeywords": {
          "title": "Employer name contains",
          "description": "Any keyword is enough, e.g. google, hospital, university. Also checks the trade name.",
          "type": "array",
          "items": {
            "type": "string"
          }
        },
        "jobTitleKeywords": {
          "title": "Job title contains",
          "description": "Any keyword is enough, e.g. data scientist, architect, nurse.",
          "type": "array",
          "items": {
            "type": "string"
          }
        },
        "socCodes": {
          "title": "SOC occupation codes",
          "description": "Code or prefix, e.g. 15-1252 (software developers) or 15-12 (all computer occupations).",
          "type": "array",
          "items": {
            "type": "string"
          }
        },
        "naicsPrefixes": {
          "title": "NAICS industry prefixes",
          "description": "2 to 6 digits, e.g. 5415 (computer systems design), 6221 (hospitals).",
          "type": "array",
          "items": {
            "type": "string"
          }
        },
        "worksiteStates": {
          "title": "Worksite states",
          "description": "2-letter codes, e.g. CA, NY, TX.",
          "type": "array",
          "items": {
            "type": "string"
          }
        },
        "worksiteCities": {
          "title": "Worksite cities",
          "description": "Exact city names, case-insensitive, e.g. Seattle.",
          "type": "array",
          "items": {
            "type": "string"
          }
        },
        "visaClasses": {
          "title": "Visa classes",
          "description": "H-1B, H-1B1 Chile, H-1B1 Singapore, E-3 Australian. Empty = all.",
          "type": "array",
          "items": {
            "type": "string"
          }
        },
        "caseStatuses": {
          "title": "Case statuses",
          "description": "Certified, Certified - Withdrawn, Withdrawn, Denied. Default Certified. An empty list means every status.",
          "type": "array",
          "items": {
            "type": "string"
          }
        },
        "minAnnualWage": {
          "title": "Minimum annual wage (USD)",
          "description": "Keep filings whose offered wage (lower end, annualised) is at least this.",
          "type": "integer",
          "minimum": 0
        },
        "fullTimeOnly": {
          "title": "Full-time positions only",
          "type": "boolean",
          "default": false,
          "description": "Keep only filings for full-time positions."
        },
        "minFilings": {
          "title": "Minimum filings per employer",
          "description": "Employers mode: skip sponsors with fewer matching filings.",
          "type": "integer",
          "default": 1,
          "minimum": 1
        },
        "maxItems": {
          "title": "Max results",
          "description": "Stop after this many rows (you pay per row).",
          "type": "integer",
          "default": 1000,
          "minimum": 1,
          "maximum": 1000000
        }
      }
    }
  },
  {
    "name": "check_visa_processing_times",
    "actor": "kdata-works~visa-processing-times-canada-us-uk",
    "description": "Get published processing times from Canada IRCC, US Department of Labor and UK Visas and Immigration, with source and category filters.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "sources": {
          "title": "Sources",
          "description": "canada = IRCC (Canada), us_dol = US Department of Labor (PERM, prevailing wage, H-2A), uk = UK Visas and Immigration. Empty = all three.",
          "type": "array",
          "items": {
            "type": "string"
          }
        },
        "applicantCountries": {
          "title": "Applicant countries (Canada)",
          "description": "2-letter codes or names, e.g. IN, Philippines. Canada publishes visitor, study and work permit times per country of residence.",
          "type": "array",
          "items": {
            "type": "string"
          }
        },
        "includeGeneral": {
          "title": "Keep rows that do not depend on country",
          "description": "With applicant countries set: also keep times that apply to everyone (Express Entry, extensions, US and UK rows).",
          "type": "boolean",
          "default": true
        },
        "categoryKeywords": {
          "title": "Category contains",
          "description": "Any keyword, e.g. study permit, express entry, PERM, skilled worker.",
          "type": "array",
          "items": {
            "type": "string"
          }
        },
        "includeUnavailable": {
          "title": "Include rows without a time",
          "description": "Canada marks many country rows 'No processing time available' or 'Not enough data'. They are skipped unless this is on.",
          "type": "boolean",
          "default": false
        },
        "includePending": {
          "title": "Include US pending-request counts",
          "description": "Prevailing wage requests still pending, by filing month.",
          "type": "boolean",
          "default": true
        },
        "onlyChanged": {
          "title": "Only changes since last run",
          "description": "Output only times that changed (and rows that appeared) since the previous run. The first run saves the baseline and returns nothing.",
          "type": "boolean",
          "default": false
        },
        "trackChanges": {
          "title": "Track changes between runs",
          "description": "Adds changeType new / changed / unchanged and the previous value.",
          "type": "boolean",
          "default": true
        },
        "maxItems": {
          "title": "Max rows",
          "description": "Stop after this many rows (you pay per row).",
          "type": "integer",
          "default": 5000,
          "minimum": 1,
          "maximum": 100000
        }
      }
    }
  }
];
const TOOL_MAP = new Map(ACTOR_TOOLS.map((t) => [t.name, t]));
const PAUSED = new Set([
  "search_uk_visa_sponsors"
]);
const PUBLIC_LINKS = {
  "search_uk_visa_sponsors": {
    "name": "UK visa sponsors",
    "url": "https://minjuuuun.github.io/uk-visa-sponsors-directory/"
  }
};
const NOTICE = "UK visa sponsor register searches are paused. Use only the searches in this catalog.";

const server = new Server(
  {
    name: "us-uk-visa-sponsors-mcp-server",
    version: "1.0.2",
  },
  {
    capabilities: {
      tools: {},
    },
  }
);

server.setRequestHandler(ListToolsRequestSchema, async () => {
  return {
    tools: [
      {
        name: "list_visa_tools",
        description:
          "Show this release’s available data tools and service status. " + NOTICE,
        inputSchema: { type: "object", properties: {} },
      },
      ...ACTOR_TOOLS.map(({ name, description, inputSchema }) => ({
        name,
        description,
        inputSchema,
      })),
    ],
  };
});

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args = {} } = request.params;

  if (name === "list_visa_tools") {
    const catalog = ACTOR_TOOLS.map((t) => ({
      tool: t.name,
      actor: t.actor.replace("~", "/"),
      storeUrl: `https://apify.com/${t.actor.replace("~", "/")}`,
      description: t.description,
    }));
    return {
      content: [
        {
          type: "text",
          text: JSON.stringify(
            {
              provider: "kdata-works",
              storefront: "https://apify.com/kdata-works",
              status: "partial",
              notice: NOTICE,
              publicReferences: PUBLIC_LINKS,
              requiresEnv: "APIFY_TOKEN for data queries only",
              tools: catalog,
            },
            null,
            2
          ),
        },
      ],
    };
  }

  if (PAUSED.has(name)) {
    return {
      isError: true,
      content: [{ type: "text", text: `This search is paused. Public reference for manual lookup (coverage may vary): ${PUBLIC_LINKS[name].url} . Refresh your tool list or call list_visa_tools.` }],
    };
  }

  const def = TOOL_MAP.get(name);
  if (!def) {
    return {
      isError: true,
      content: [{ type: "text", text: `Unknown tool: ${name}` }],
    };
  }

  const token = process.env.APIFY_TOKEN;
  if (!token) {
    return {
      isError: true,
      content: [
        {
          type: "text",
          text:
            `Missing APIFY_TOKEN environment variable.\n` +
            `1. Get an Apify API token at https://console.apify.com/settings/integrations\n` +
            `2. Set APIFY_TOKEN in your MCP client config.\n` +
            `Actor page: https://apify.com/${def.actor.replace("~", "/")}`,
        },
      ],
    };
  }

  const endpoint = `${APIFY_BASE}/acts/${def.actor}/run-sync-get-dataset-items?format=json&clean=true`;
  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(args),
      signal: AbortSignal.timeout(120000),
    });

    const text = await res.text();
    if (!res.ok) {
      return {
        isError: true,
        content: [
          {
            type: "text",
            text: `Apify API error (${res.status}): ${text.slice(0, 1000)}`,
          },
        ],
      };
    }

    let parsed;
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = text;
    }

    const summary = Array.isArray(parsed)
      ? { count: parsed.length, items: parsed.slice(0, 100) }
      : parsed;

    return {
      content: [
        {
          type: "text",
          text: JSON.stringify(summary, null, 2),
        },
      ],
    };
  } catch (err) {
    return {
      isError: true,
      content: [
        {
          type: "text",
          text: `Request failed for ${def.actor}: ${err instanceof Error ? err.message : String(err)}`,
        },
      ],
    };
  }
});

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((err) => {
  console.error("Fatal MCP server error:", err);
  process.exit(1);
});
