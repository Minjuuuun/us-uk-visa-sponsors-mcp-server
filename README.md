# us-uk-visa-sponsors-mcp-server

An open-source **Model Context Protocol (MCP)** server with **2 data tools** powered by [kdata-works on Apify](https://apify.com/kdata-works).

Search US H-1B filings and look up published processing times in the US, UK and Canada.

**Limited availability.** UK visa sponsor register searches are paused. Use only the searches in this catalog.

Data queries may incur Apify charges. [Apify pricing](https://apify.com/pricing)

## Included MCP Tools

| MCP Tool | Apify Actor | What It Does |
|---|---|---|
| `search_us_h1b_sponsors` | `kdata-works/us-h1b-visa-sponsors-salaries-lca` | Search public US DOL LCA disclosures for sponsoring employers, salaries or individual cases by filing period, employer, occupation or worksite. |
| `check_visa_processing_times` | `kdata-works/visa-processing-times-canada-us-uk` | Get published processing times from Canada IRCC, US Department of Labor and UK Visas and Immigration, with source and category filters. |
| `list_visa_tools` | — | Lists tools, Actor store URLs and setup instructions without an API token. |

The Actor's `maxItems` sets the run's result limit. The MCP response includes the returned record count and up to the first 100 records.

For a quick trial, pass the following arguments to `search_us_h1b_sponsors`.

```json
{
  "outputMode": "cases",
  "fiscalYear": 2026,
  "quarters": [
    1,
    2
  ],
  "maxItems": 5
}
```

## Quick Start

### 1. Configure Apify for data queries
Sign up or log in at [Apify Console → Integrations](https://console.apify.com/settings/integrations).

### 2. Add to Claude Desktop / Cursor / Claude Code

Use a local copy by setting the server command to `node` and its first argument to the absolute path to `index.js`. Run `npm install` in that copy first and set `APIFY_TOKEN` in the client configuration.

Use the latest repository version and refresh the MCP tool list after upgrading.

```json
{
  "mcpServers": {
    "us-uk-visa-sponsors": {
      "command": "npx",
      "args": ["-y", "github:Minjuuuun/us-uk-visa-sponsors-mcp-server"],
      "env": {
        "APIFY_TOKEN": "YOUR_APIFY_TOKEN"
      }
    }
  }
}
```

You can also clone the repository and run it locally.

```bash
git clone https://github.com/Minjuuuun/us-uk-visa-sponsors-mcp-server.git
cd us-uk-visa-sponsors-mcp-server
npm install
APIFY_TOKEN=your_token npm start
```

### Alternative using Apify's remote MCP

```json
{
  "mcpServers": {
    "us-uk-visa-sponsors-remote": {
      "url": "https://mcp.apify.com?actors=kdata-works/us-h1b-visa-sponsors-salaries-lca,kdata-works/visa-processing-times-canada-us-uk",
      "headers": {
        "Authorization": "Bearer ${APIFY_TOKEN}"
      }
    }
  }
}
```

## Glama MCP Server Listing

The badge links to the server's Glama listing when it becomes available. Use [MCP Inspector](https://glama.ai/mcp/inspector) to inspect the exposed tools.

<a href="https://glama.ai/mcp/servers/@Minjuuuun/us-uk-visa-sponsors-mcp-server">
  <img width="380" height="200" src="https://glama.ai/mcp/servers/@Minjuuuun/us-uk-visa-sponsors-mcp-server/badge" alt="us-uk-visa-sponsors-mcp-server MCP server" />
</a>

## Related Free & Pro Developer Resources
- Free MIT Claude Code Guard Hooks & Skills: [Minjuuuun/claude-code-starter-kit](https://github.com/Minjuuuun/claude-code-starter-kit)
- Free Zip Download ($0+): [Claude Code Starter Sampler on Gumroad](https://kdataworks.gumroad.com/l/ijjug)
- More downloads on [Gumroad](https://kdataworks.gumroad.com)
- Full Apify Storefront: [apify.com/kdata-works](https://apify.com/kdata-works)

## Smoke test

Run `npm install` and `node test_smoke.js`. The test starts a local MCP process over stdio and checks initialization, tool schemas, the catalog, and request forwarding with a simulated Apify response. It uses no Apify credentials or credits.

Run `npm run test:public` to check each listed Actor against the public, unauthenticated Apify metadata endpoint. This check does not run any Actor.

## License
MIT

## Public references during the pause

These links open public directories or official registers for manual checks. Coverage and dates vary. The status command returns the same links without sending your search to a third party.

- [UK visa sponsors](https://minjuuuun.github.io/uk-visa-sponsors-directory/)
