import assert from "node:assert/strict";
import test from "node:test";

import {
  BadRequestError,
  HTTPClient,
  LambdaDBClient,
  SDKValidationError,
} from "../dist/esm/index.js";
import {
  IndexConfigsUnion$inboundSchema,
  IndexConfigsUnion$outboundSchema,
} from "../dist/esm/models/indexconfigsunion.js";

// Contract: lambdadb/docs reference/api/openapi.json (IndexConfigs text
// substringIndex, SubstringFilter, NestedIndexConfig, list nextPageToken).
const NO_RETRIES = { retries: { strategy: "none" } };
const SUBSTRING = { substring: { field: "body", value: "refund", ignoreCase: true } };
const STORED = {
  id: { type: "keyword" },
  body: { type: "text", analyzers: [], substringIndex: true },
  meta: {
    type: "object",
    objectIndexConfigs: { note: { type: "text", substringIndex: true } },
  },
};

function collectionFixture(indexConfigs) {
  return {
    projectName: "project-one",
    collectionName: "tickets",
    indexConfigs,
    description: "",
    tags: {},
    numPartitions: 1,
    numDocs: 0,
    defaultBranchName: "main",
    snapshotRetentionInDays: 30,
    createdAt: 1,
    updatedAt: 1,
  };
}

function createClient(handler) {
  const calls = [];
  const client = new LambdaDBClient({
    baseUrl: "https://api.test",
    projectName: "project-one",
    projectApiKey: "test-key",
    httpClient: new HTTPClient({
      fetcher: async (request) => {
        const call = {
          method: request.method,
          path: new URL(request.url).pathname,
          body: await request.clone().text(),
        };
        calls.push(call);
        return handler(call, calls.length - 1);
      },
    }),
  });
  return { client, calls };
}

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

test("substringIndex is sent as supplied on a text field and omitted when absent", () => {
  for (const substringIndex of [true, false, null]) {
    const wire = IndexConfigsUnion$outboundSchema.parse({ type: "text", analyzers: [], substringIndex });
    assert.deepEqual(wire, { type: "text", analyzers: [], substringIndex });
  }
  const omitted = IndexConfigsUnion$outboundSchema.parse({ type: "text" });
  assert.equal(Object.hasOwn(omitted, "substringIndex"), false);
});

test("substringIndex reads keep true and false and normalize null to undefined", () => {
  assert.equal(IndexConfigsUnion$inboundSchema.parse({ type: "text", substringIndex: true }).substringIndex, true);
  assert.equal(IndexConfigsUnion$inboundSchema.parse({ type: "text", substringIndex: false }).substringIndex, false);
  const fromNull = IndexConfigsUnion$inboundSchema.parse({ type: "text", substringIndex: null });
  assert.equal(fromNull.substringIndex, undefined);
});

test("Branch and Collection reads return substringIndex so a schema update sends it back unchanged", async () => {
  const branch = {
    name: "main",
    parentBranch: null,
    headSnapshot: null,
    parentSnapshot: null,
    numDocs: 0,
    dataUpdatedAt: null,
    indexConfigs: STORED,
    createdAt: 1,
  };
  const { calls, client } = createClient((call) => call.path.includes("/branches/")
    ? jsonResponse({ branch })
    : jsonResponse({ collection: collectionFixture(STORED) }));
  const collection = client.collection("tickets");
  const added = { author: { type: "keyword" } };

  const { branch: current } = await collection.branches.get("main", NO_RETRIES);
  assert.deepEqual(current.indexConfigs, STORED);
  await collection.branches.update("main", { indexConfigs: { ...current.indexConfigs, ...added } }, NO_RETRIES);
  const { collection: stored } = await collection.get(NO_RETRIES);
  assert.deepEqual(stored.indexConfigs, STORED);
  await collection.update({ indexConfigs: { ...stored.indexConfigs, ...added } }, NO_RETRIES);

  assert.deepEqual(calls.map((call) => call.method), ["GET", "PATCH", "GET", "PATCH"]);
  assert.deepEqual(JSON.parse(calls[1].body).indexConfigs, { ...STORED, ...added });
  assert.deepEqual(JSON.parse(calls[3].body).indexConfigs, { ...STORED, ...added });
});

test("nested field configs pass through unchanged and a server 400 surfaces as BadRequestError", async () => {
  const indexConfigs = {
    meta: {
      type: "object",
      objectIndexConfigs: {
        embedding: { type: "vector", dimensions: 128, analyzers: ["english"] },
      },
    },
  };
  const message = "Analyzers are not allowed for vector field type";
  const { calls, client } = createClient(() => jsonResponse({ message }, 400));

  const result = await client.createCollectionSafe({ collectionName: "tickets", indexConfigs }, NO_RETRIES);

  assert.deepEqual(JSON.parse(calls[0].body).indexConfigs, indexConfigs);
  assert.equal(result.ok, false);
  assert.ok(result.error instanceof BadRequestError);
  assert.match(result.error.message, new RegExp(message));
});

test("substring clauses reach query, list, and delete filters unchanged", async () => {
  const filter = { bool: [{ ...SUBSTRING, occur: "filter" }, { queryString: { query: "status:open" }, occur: "must" }] };
  const { calls, client } = createClient((call) => {
    if (call.path.endsWith("/query")) return jsonResponse({ took: 1, total: 0, docs: [], isDocsInline: true });
    if (call.path.endsWith("/docs/list")) return jsonResponse({ total: 0, docs: [], isDocsInline: true });
    return jsonResponse({ message: "accepted" }, 202);
  });
  const collection = client.collection("tickets");

  await collection.query({ query: filter }, NO_RETRIES);
  await collection.docs.list({ filter: SUBSTRING }, NO_RETRIES);
  await collection.docs.delete({ filter }, NO_RETRIES);

  assert.deepEqual(calls.map((call) => call.method), ["POST", "POST", "POST"]);
  assert.deepEqual(JSON.parse(calls[0].body).query, filter);
  assert.deepEqual(JSON.parse(calls[1].body).filter, SUBSTRING);
  assert.deepEqual(JSON.parse(calls[2].body).filter, filter);
});

test("listAll follows nextPageToken across short and empty pages that a substring filter ends early", async () => {
  const pages = [
    { total: 3, docs: [{ collection: "tickets", doc: { id: "a" } }], nextPageToken: "t1", isDocsInline: true },
    { total: 3, docs: [], nextPageToken: "t2", isDocsInline: true },
    { total: 3, docs: [{ collection: "tickets", doc: { id: "c" } }], isDocsInline: true },
  ];
  const { calls, client } = createClient((_call, index) => jsonResponse(pages[index]));

  const { docs } = await client.collection("tickets").docs.listAll({ size: 2, filter: SUBSTRING }, NO_RETRIES);

  assert.deepEqual(docs.map((doc) => doc.doc.id), ["a", "c"]);
  assert.deepEqual(calls.map((call) => JSON.parse(call.body).pageToken), [undefined, "t1", "t2"]);
  for (const call of calls) assert.deepEqual(JSON.parse(call.body).filter, SUBSTRING);
});

test("rerank with only a substring clause fails locally because the clause never scores", async () => {
  const { calls, client } = createClient(() => jsonResponse({}));
  const result = await client.collection("tickets").querySafe({
    query: SUBSTRING,
    rerank: { provider: "cohere", model: "rerank-v5.0-fast", queryText: "refund", fields: ["body"] },
  }, NO_RETRIES);

  assert.equal(result.ok, false);
  assert.ok(result.error instanceof SDKValidationError);
  assert.match(result.error.message, /rerank requires a scoring retrieval query/);
  assert.equal(calls.length, 0);
});
