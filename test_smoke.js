import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

import { readFileSync } from "node:fs";

const serverName = "us-uk-visa-sponsors-mcp-server";
const catalogName = "list_visa_tools";
const cases = [
  {
    "name": "search_us_h1b_sponsors",
    "actor": "kdata-works~us-h1b-visa-sponsors-salaries-lca",
    "keys": [
      "outputMode",
      "fiscalYear",
      "quarters",
      "employerKeywords",
      "jobTitleKeywords",
      "socCodes",
      "naicsPrefixes",
      "worksiteStates",
      "worksiteCities",
      "visaClasses",
      "caseStatuses",
      "minAnnualWage",
      "fullTimeOnly",
      "minFilings",
      "maxItems"
    ],
    "args": {
      "outputMode": "cases",
      "fiscalYear": 2026,
      "quarters": [
        1,
        2
      ],
      "maxItems": 5
    }
  },
  {
    "name": "check_visa_processing_times",
    "actor": "kdata-works~visa-processing-times-canada-us-uk",
    "keys": [
      "sources",
      "applicantCountries",
      "includeGeneral",
      "categoryKeywords",
      "includeUnavailable",
      "includePending",
      "onlyChanged",
      "trackChanges",
      "maxItems"
    ],
    "args": {
      "sources": [
        "canada",
        "us_dol",
        "uk"
      ],
      "maxItems": 5
    }
  }
];
const pausedNames = [
  "search_uk_visa_sponsors"
];
const indexPath = fileURLToPath(new URL("./index.js", import.meta.url));

function connect(env, args = [indexPath]) {
  const client = new Client({ name: "smoke-test", version: "1.0.0" });
  const transport = new StdioClientTransport({
    command: process.execPath,
    args,
    env,
    stderr: "inherit",
  });
  return { client, transport };
}

function parseResult(result) {
  assert.notEqual(result.isError, true, result.content[0]?.text);
  assert.equal(result.content[0]?.type, "text");
  return JSON.parse(result.content[0].text);
}

const offline = connect({ APIFY_TOKEN: "" });
let toolCount;
try {
  await offline.client.connect(offline.transport, { timeout: 5000 });
  assert.equal(offline.client.getServerVersion()?.name, serverName);
  assert.equal(offline.client.getServerVersion()?.version, "1.0.2");

  const { tools } = await offline.client.listTools();
  toolCount = tools.length;
  assert.deepEqual(
    tools.map(({ name }) => name).sort(),
    [catalogName, ...cases.map(({ name }) => name)].sort(),
  );
  for (const { name, keys } of cases) {
    const { inputSchema } = tools.find((tool) => tool.name === name);
    assert.equal(inputSchema.type, "object");
    assert.deepEqual(Object.keys(inputSchema.properties).sort(), [...keys].sort(), name);
    assert.deepEqual(inputSchema.required ?? [], [], name);
  }

  const catalog = parseResult(await offline.client.callTool({ name: catalogName }));
  assert.deepEqual(
    catalog.tools.map(({ tool, actor, storeUrl }) => ({ tool, actor, storeUrl })),
    cases.map(({ name, actor }) => ({
      tool: name,
      actor: actor.replace("~", "/"),
      storeUrl: `https://apify.com/${actor.replace("~", "/")}`,
    })),
  );

  assert.equal(catalog.status, cases.length ? "partial" : "paused");
  const readme = readFileSync(new URL("./README.md", import.meta.url), "utf8");
  assert.match(catalog.notice, /paused/);
  assert.deepEqual(Object.keys(catalog.publicReferences).sort(), [...pausedNames].sort());
  for (const name of pausedNames) {
    const alt = catalog.publicReferences[name];
    assert.equal(new URL(alt.url).protocol, "https:");
    assert.ok(readme.includes(alt.url));
  }
  if (!cases.length) assert.equal(catalog.requiresEnv, null);
  for (const { name, actor } of cases) {
    assert.ok(readme.includes(name));
    assert.ok(readme.includes(actor.replace("~", "/")));
    const missingToken = await offline.client.callTool({ name });
    assert.equal(missingToken.isError, true);
    assert.match(missingToken.content[0].text, /Missing APIFY_TOKEN/);
  }
  for (const name of pausedNames) {
    assert.ok(!readme.includes(name));
    const cached = await offline.client.callTool({ name });
    assert.equal(cached.isError, true);
    assert.match(cached.content[0].text, /paused/);
    assert.ok(cached.content[0].text.includes(catalog.publicReferences[name].url));
  }
  const unknown = await offline.client.callTool({ name: "unregistered_search" });
  assert.equal(unknown.isError, true);
  assert.match(unknown.content[0].text, /Unknown tool/);
} finally {
  await offline.client.close();
}

const mockApify = `
  globalThis.fetch = async (url, { method, headers, body }) => {
    const row = { url, method, authorization: headers.Authorization, args: JSON.parse(body) };
    return new Response(JSON.stringify([row]));
  };
  await import(${JSON.stringify(new URL("./index.js", import.meta.url).href)});
`;
const mocked = connect({ APIFY_TOKEN: "smoke-test-placeholder" }, [
  "--input-type=module", "--eval", mockApify,
]);
try {
  await mocked.client.connect(mocked.transport, { timeout: 5000 });
  for (const name of pausedNames) {
    const cached = await mocked.client.callTool({ name });
    assert.equal(cached.isError, true);
    assert.match(cached.content[0].text, /paused/);
  }
  for (const { name, actor, args } of cases) {
    const result = parseResult(await mocked.client.callTool({ name, arguments: args }));
    assert.deepEqual(result, {
      count: 1,
      items: [{
        url: `https://api.apify.com/v2/acts/${actor}/run-sync-get-dataset-items?format=json&clean=true`,
        method: "POST",
        authorization: "Bearer smoke-test-placeholder",
        args,
      }],
    });
  }
} finally {
  await mocked.client.close();
}

if (process.argv.includes("--verify-public")) {
  for (const { actor } of cases) {
    const response = await fetch(`https://api.apify.com/v2/acts/${actor}`, {
      signal: AbortSignal.timeout(10000),
    });
    assert.equal(response.status, 200, `Metadata unavailable for ${actor}`);
    const { data } = await response.json();
    assert.equal(data.isPublic, true, actor);
    assert.equal(`${data.username}~${data.name}`, actor);
  }
  console.log(`Verified ${cases.length} public Actor endpoints`);
}

console.log(`SMOKE PASS: ${serverName} | tools=${toolCount} active=${cases.length} paused=${pausedNames.length}`);
