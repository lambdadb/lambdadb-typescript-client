import assert from "node:assert/strict";
import test from "node:test";
import { BadRequestError, HTTPClient, LambdaDBClient, SDKValidationError } from "../dist/esm/index.js";
import { LambdaDBCore } from "../dist/esm/core.js";
import { collectionsQuery } from "../dist/esm/funcs/collectionsQuery.js";
import {
  queryCollectionDocFromJSON,
  queryCollectionRequestBodyToJSON,
} from "../dist/esm/models/operations/querycollection.js";

const lexical = { queryString: { query: "body:refund" } };
const vector = { knn: { field: "embedding", queryVector: [1, 0], k: 10 } };
const query = { rrf: [lexical, vector] };
const docsUrl = "https://download.test/results?signature=test";
const docs = [
  { collection: "items", score: 0.03, subqueryScores: [7.25, 0.9], doc: { id: "both" } },
  { collection: "items", score: 0.02, subqueryScores: [null, 0], doc: { id: "vector-only" } },
  { collection: "items", score: 0, subqueryScores: [0, null], doc: { id: "lexical-only" } },
];
const inline = { took: 1, total: docs.length, maxScore: 0.03, docs, isDocsInline: true };
const offloaded = { ...inline, docs: [], isDocsInline: false, docsUrl };

function jsonResponse(value, status = 200) {
  return new Response(JSON.stringify(value), { status, headers: { "content-type": "application/json" } });
}

function createCollection(api, download) {
  return new LambdaDBClient({
    baseUrl: "https://api.test", projectName: "project", projectApiKey: "test-key",
    httpClient: new HTTPClient({ fetcher: api }),
    transferClient: new HTTPClient({ fetcher: download ?? (async () => assert.fail("unexpected download")) }),
  }).collection("items");
}

test("includeSubqueryScores is sent as supplied and omitted when unset", () => {
  const defaults = { consistentRead: false, includeVectors: false };
  for (const includeSubqueryScores of [true, false, null]) {
    assert.deepEqual(
      JSON.parse(queryCollectionRequestBodyToJSON({ query, includeSubqueryScores })),
      { query, includeSubqueryScores, ...defaults },
    );
  }
  assert.deepEqual(JSON.parse(queryCollectionRequestBodyToJSON({ query })), { query, ...defaults });
  assert.throws(() => queryCollectionRequestBodyToJSON({ query, includeSubqueryScores: "true" }));
});

for (const safe of [false, true]) {
  for (const [name, response] of [["inline", inline], ["docsUrl", offloaded]]) {
    test(`subquery scores keep nulls and zeros in ${name} results, safe=${safe}`, async () => {
      const bodies = [];
      const collection = createCollection(async (request) => {
        bodies.push(await request.json());
        return jsonResponse(response);
      }, async () => jsonResponse(docs));
      const input = { query, includeSubqueryScores: true };
      const result = safe ? await collection.querySafe(input) : await collection.query(input);
      if (safe) assert.equal(result.ok, true);
      assert.deepEqual((safe ? result.value : result).docs, docs);
      assert.equal(bodies.length, 1);
      assert.equal(bodies[0].includeSubqueryScores, true);
    });
  }
}

test("standalone query function sends the option and returns subquery scores", async () => {
  let body;
  const core = new LambdaDBCore({
    projectApiKey: "test-key",
    httpClient: new HTTPClient({ fetcher: async (request) => {
      body = await request.json();
      return jsonResponse(inline);
    } }),
  });
  const result = await collectionsQuery(core, {
    collectionName: "items", requestBody: { query, includeSubqueryScores: true },
  });
  assert.equal(result.ok, true);
  assert.deepEqual(result.value.docs, docs);
  assert.equal(body.includeSubqueryScores, true);
});

test("subquery scores accompany every rerank status", async () => {
  const rerank = { provider: "typesafe", model: "jev-1.13.0", queryText: "refund", fields: ["body"] };
  for (const [status, extra] of [["applied", { retrievalScore: 0.02 }], ["skipped", {}], ["fallback", {}]]) {
    const hits = [{ ...docs[1], ...extra }];
    const metadata = {
      status, provider: "typesafe", model: "jev-1.13.0",
      candidateCount: 1, scoredCount: status === "applied" ? 1 : 0, took: 1,
    };
    const collection = createCollection(async () => jsonResponse({ ...inline, total: 1, docs: hits, rerank: metadata }));
    const response = await collection.query({ query, rerank, includeSubqueryScores: true });
    assert.deepEqual(response.docs, hits);
    assert.equal(response.rerank.status, status);
  }
});

test("documents without subquery scores do not gain the field", () => {
  const { subqueryScores, ...hit } = docs[0];
  const result = queryCollectionDocFromJSON(JSON.stringify(hit));
  assert.equal(result.ok, true);
  assert.equal("subqueryScores" in result.value, false);
});

test("a query without hybrid fusion is rejected by the server, not locally", async () => {
  let calls = 0;
  const collection = createCollection(async () => {
    calls++;
    return jsonResponse({ message: "includeSubqueryScores requires a hybrid query" }, 400);
  });
  const result = await collection.querySafe({ query: vector, includeSubqueryScores: true });
  assert.equal(result.ok, false);
  assert.ok(result.error instanceof BadRequestError);
  assert.equal(result.error instanceof SDKValidationError, false);
  assert.equal(calls, 1);
});
