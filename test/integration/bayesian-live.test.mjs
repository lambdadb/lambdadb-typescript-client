import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { BadRequestError, HTTPClient, LambdaDBClient, ResourceNotFoundError } from "../../dist/esm/index.js";
import { rerankQuery } from "./rerank-retry.mjs";

const padVector = (values) => [...values, ...Array(64 - values.length).fill(0)];
const options = { timeoutMs: 30_000, retries: { strategy: "none" } };
// Never expose SDK request/response objects, credentials, or signed URLs in failures.
function safeError(error, stage) {
  const message = typeof error?.data$?.message === "string"
    ? error.data$.message.replaceAll(process.env.LAMBDADB_PROJECT_API_KEY, "[redacted]")
      .replace(/https?:\/\/\S+/g, "[URL redacted]") : "";
  return new Error(`${stage}: ${error?.name ?? "Error"}; HTTP ${error?.statusCode ?? "unavailable"}${message ? `; ${message}` : ""}`);
}
const lexical = { queryString: { query: "body:restore AND status:active" } };
const vector = { knn: { field: "embedding", queryVector: padVector([1, 0]), k: 30,
  filter: { queryString: { query: "status:active" } } } };
const query = { bayesian: [lexical, vector] };
const ids = (response) => response.docs.map((hit) => hit.doc.id);

test("live Bayesian fusion, legacy methods, validation and applied native reranking", { timeout: 420_000 }, async (t) => {
  for (const name of ["LAMBDADB_BASE_URL", "LAMBDADB_PROJECT_NAME", "LAMBDADB_PROJECT_API_KEY"]) {
    assert.ok(process.env[name], `Missing ${name}; load the intended test environment`);
  }
  const url = new URL(process.env.LAMBDADB_BASE_URL);
  const projectName = process.env.LAMBDADB_PROJECT_NAME;
  const server = url.pathname.replace(/\/+$/, "") === `/projects/${encodeURIComponent(projectName)}`
    ? { serverURL: url.toString() } : { baseUrl: url.toString(), projectName };
  const collectionName = `ts-bayesian-${randomUUID()}`;
  let creating = false;
  let created = false;
  const httpClient = new HTTPClient();
  httpClient.addHook("response", (response) => {
    if (creating && response.status === 201) created = true;
  });
  const client = new LambdaDBClient({ ...server, projectApiKey: process.env.LAMBDADB_PROJECT_API_KEY, httpClient });
  const collection = client.collection(collectionName);
  console.info(`[live] Environment ${url.origin}; project ${projectName}; collection ${collectionName}`);
  t.after(async () => {
    if (!created) return;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const removed = await collection.deleteSafe(options);
        if (!removed.ok && !(removed.error instanceof ResourceNotFoundError)) throw removed.error;
        const result = await collection.getSafe(options);
        if (!result.ok && !(result.error instanceof ResourceNotFoundError)) throw result.error;
        assert.equal(result.ok, false);
        console.info(`[live] Deleted ${collectionName}; absence verified (404)`);
        return;
      } catch (error) {
        if (attempt === 2 || ![429, 503].includes(error?.statusCode)) throw safeError(error, "Collection cleanup");
        await new Promise((resolve) => setTimeout(resolve, 2_000));
      }
    }
  });
  let stage = "create Collection";
  try {
    creating = true;
    await client.createCollection({ collectionName, tags: { purpose: "sdk-bayesian-smoke" }, indexConfigs: {
      body: { type: "text" }, status: { type: "keyword" },
      embedding: { type: "vector", dimensions: 64, similarity: "cosine" },
    } }, options);
    creating = false;
    stage = "write documents";
    await collection.docs.upsert({ docs: [
      { id: "both", body: "Restore a previous collection version using a branch.", status: "active", embedding: padVector([1, 0]) },
      { id: "lexical", body: "Restore collection data from a saved snapshot.", status: "active" },
      { id: "vector", body: "Keep backups with tags for future recovery.", status: "active", embedding: padVector([0.8, 0.2]) },
      { id: "inactive", body: "Restore old collection data.", status: "inactive", embedding: padVector([1, 0]) },
      { id: "unrelated", body: "Bake bread with flour and water.", status: "active" },
    ] }, options);
    const input = { query, size: 5, candidateSize: 30, consistentRead: true };
    stage = "consistent read and Collection placement";
    const waitFor = async (request, expected, milliseconds) => {
      const deadline = Date.now() + milliseconds;
      while (true) {
        const result = await collection.querySafe(request, options);
        if (result.ok && result.value.docs.length === expected) return result.value;
        if (!result.ok && ![404, 503].includes(result.error?.statusCode)) throw result.error;
        assert.ok(Date.now() < deadline, "Timed out waiting for expected visible documents");
        await new Promise((resolve) => setTimeout(resolve, 2_000));
      }
    };
    const baseline = await waitFor(input, 3, 90_000);
    assert.deepEqual(new Set(ids(baseline)), new Set(["both", "lexical", "vector"]));
    assert.equal(ids(baseline)[0], "both");
    assert.ok(baseline.docs.every((hit) => Number.isFinite(hit.score) && hit.retrievalScore === undefined));
    assert.equal(baseline.rerank, undefined);
    console.info("[live] Bayesian lexical/vector signals and filters passed");

    stage = "default read snapshot";
    const defaultRead = await waitFor({ query, size: 5, candidateSize: 30 }, 3, 180_000);
    assert.deepEqual(defaultRead.docs, baseline.docs);
    console.info("[live] Default read and consistent read match");

    stage = "budgets and Boolean child";
    const limited = await collection.query({ ...input, size: 1 }, options);
    assert.deepEqual(ids(limited), ids(baseline).slice(0, 1));
    const bool = await collection.query({ ...input, query: { bayesian: [{ bool: [lexical] }, vector] } }, options);
    assert.deepEqual(bool.docs, baseline.docs);
    const capped = await collection.query({ ...input, query: { bayesian: [lexical, { knn: { ...vector.knn, k: 1 } }] } }, options);
    assert.deepEqual(new Set(ids(capped)), new Set(["both", "lexical"]));
    console.info("[live] Result size, knn.k and Boolean signal passed");

    stage = "expanded query and candidate limits";
    for (const budget of [101, 1000]) {
      const expanded = await collection.query({ ...input, size: budget, candidateSize: budget,
        query: { bayesian: [lexical, { knn: { ...vector.knn, k: budget } }] } }, options);
      assert.deepEqual(expanded.docs, baseline.docs);
    }
    console.info("[live] Query size, knn.k and Bayesian candidateSize accepted 101 and 1000 with the small fixture");

    stage = "empty signals";
    const emptyLexical = { queryString: { query: "body:zzzxqv" } };
    const emptyVector = { knn: { ...vector.knn, filter: { queryString: { query: "status:missing" } } } };
    const oneSided = await collection.query({ ...input, query: { bayesian: [emptyLexical, vector] } }, options);
    assert.deepEqual(new Set(ids(oneSided)), new Set(["both", "vector"]));
    assert.ok(oneSided.docs.every((hit) => Number.isFinite(hit.score)));
    const empty = await collection.query({ ...input, query: { bayesian: [emptyLexical, emptyVector] } }, options);
    assert.deepEqual(empty.docs, []);

    stage = "server contract validation";
    const invalid = [
      { bayesian: [] }, { bayesian: [lexical] }, { bayesian: [lexical, vector, lexical] },
      { bayesian: [{ ...lexical, boost: 1 }, vector] },
      { bayesian: [lexical, { ...vector, boost: 0.7 }] },
      { bayesian: [{ bool: [{ bool: [{ ...lexical, boost: 1 }] }] }, vector] },
      { bool: [query] },
    ];
    for (const invalidQuery of invalid) {
      await new Promise((resolve) => setTimeout(resolve, 250));
      const result = await collection.querySafe({ ...input, query: invalidQuery }, options);
      assert.equal(result.ok, false);
      assert.ok(result.error instanceof BadRequestError);
      assert.equal(result.error.statusCode, 400);
    }
    console.info("[live] Empty signals and seven server-side contract rejections passed");

    stage = "candidate budget validation";
    for (const request of [
      { ...input, candidateSize: undefined }, { ...input, candidateSize: 4 },
      { ...input, candidateSize: 1001 }, { ...input, candidateSize: 0 },
      { ...input, query: { rrf: [lexical, vector] } },
      { ...input, rerank: { provider: "typesafe", model: "jev-1.13.0", queryText: "restore", fields: ["body"] } },
    ]) {
      await new Promise((resolve) => setTimeout(resolve, 250));
      const result = await collection.querySafe(request, options);
      assert.equal(result.ok, false);
      assert.ok(result.error instanceof BadRequestError, `Expected server budget error; got ${result.error?.name} HTTP ${result.error?.statusCode}`);
      assert.equal(result.error.statusCode, 400);
    }
    console.info("[live] Missing, invalid and conflicting candidate budgets rejected by the server");

    stage = "existing hybrid methods";
    for (const method of ["rrf", "mm", "l2"]) {
      const legacy = await collection.query({ ...input, candidateSize: undefined, query: { [method]: [lexical, vector] } }, options);
      assert.deepEqual(new Set(ids(legacy)), new Set(ids(baseline)));
      assert.ok(legacy.docs.every((hit) => Number.isFinite(hit.score)));
    }
    console.info("[live] Existing RRF, Min-Max and L2 accepted without changed inputs");

    stage = "subquery scores";
    let fused;
    for (const method of ["rrf", "mm", "l2", "bayesian"]) {
      const response = await collection.query({ ...input, query: { [method]: [lexical, vector] }, includeSubqueryScores: true,
        candidateSize: method === "bayesian" ? 30 : undefined }, options);
      fused = new Map(response.docs.map((hit) => [hit.doc.id, hit.subqueryScores]));
      // Request order; null marks the subquery whose candidates lack the document.
      const present = Object.fromEntries([...fused].map(([id, values]) => [id, values?.map((value) => value === null ? null : Number.isFinite(value))]));
      assert.deepEqual(present, { both: [true, true], lexical: [true, null], vector: [null, true] });
    }
    assert.ok(baseline.docs.every((hit) => !("subqueryScores" in hit)));
    const notHybrid = await collection.querySafe({ query: lexical, size: 5, consistentRead: true, includeSubqueryScores: true }, options);
    assert.equal(notHybrid.ok, false);
    assert.ok(notHybrid.error instanceof BadRequestError);
    console.info("[live] Subquery scores returned for every hybrid method; non-hybrid query rejected by the server");

    stage = "Bayesian + native reranking";
    const scores = new Map(baseline.docs.map((hit) => [hit.doc.id, hit.score]));
    const rerank = { provider: "typesafe", model: "jev-1.13.0",
      queryText: "How do I restore a previous collection version?", fields: ["body"] };
    // Only transient provider fallbacks are retried; no fallback can masquerade as applied reranking.
    for (const safe of [false, true]) {
      const request = { ...input, candidateSize: undefined, size: 2, includeSubqueryScores: true, rerank };
      const response = await rerankQuery(async (r) => {
        if (!safe) return collection.query(r, options);
        const result = await collection.querySafe(r, options);
        if (!result.ok) throw result.error;
        return result.value;
      }, request, `Bayesian + Typesafe safe=${safe}`);
      assert.equal(response.rerank?.status, "applied");
      assert.equal(response.rerank.provider, "typesafe");
      assert.equal(response.rerank.model, "jev-1.13.0");
      assert.equal(response.rerank.candidateCount, 3);
      assert.equal(response.rerank.scoredCount, 3);
      assert.equal(response.docs.length, 2);
      assert.equal(response.total, 2);
      for (const [index, hit] of response.docs.entries()) {
        assert.ok(Number.isFinite(hit.score) && hit.score >= 0 && hit.score <= 1);
        assert.equal(hit.retrievalScore, scores.get(hit.doc.id));
        assert.deepEqual(hit.subqueryScores, fused.get(hit.doc.id));
        if (index > 0) assert.ok(response.docs[index - 1].score >= hit.score);
      }
      console.info(`[live] Bayesian + rerank applied, safe=${safe}; candidate/scored=3/3; final size=2; retrieval and subquery scores preserved`);
    }
    stage = "empty Bayesian + rerank";
    const skipped = await collection.query({ ...input, candidateSize: undefined, query: { bayesian: [emptyLexical, emptyVector] }, rerank }, options);
    assert.equal(skipped.rerank?.status, "skipped");
    assert.equal(skipped.rerank.reason, "noCandidates");
    assert.equal(skipped.rerank.candidateCount, 0);
    assert.deepEqual(skipped.docs, []);
    const nullRerank = await collection.query({ ...input, rerank: null }, options);
    assert.deepEqual(nullRerank.docs, baseline.docs);
    assert.equal(nullRerank.rerank, undefined);
    console.info("[live] Empty Bayesian skips reranking; null rerank preserves fusion");
  } catch (error) {
    if (error instanceof assert.AssertionError) {
      throw new Error(`${stage}: ${error.message.split("\n")[0]}`);
    }
    throw safeError(error, stage);
  } finally { creating = false; }
});
