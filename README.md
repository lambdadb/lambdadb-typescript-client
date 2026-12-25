# lambdadb

Developer-friendly & type-safe Typescript SDK specifically catered to leverage *LambdaDB* API.

<div align="left">
    <a href="https://opensource.org/licenses/Apache-2.0">
        <img src="https://img.shields.io/badge/License-Apache--2.0-blue.svg" style="width: 100px; height: 28px;" />
    </a>
</div>



<!-- Start Summary [summary] -->
## Summary

LambdaDB API: LambdaDB Open API Spec
<!-- End Summary [summary] -->

<!-- Start Table of Contents [toc] -->
## Table of Contents
<!-- $toc-max-depth=2 -->
* [lambdadb](#lambdadb)
  * [SDK Installation](#sdk-installation)
  * [Requirements](#requirements)
  * [SDK Example Usage](#sdk-example-usage)
  * [Data Versioning](#data-versioning)
  * [Qdrant Compatibility](#qdrant-compatibility)
  * [Authentication](#authentication)
  * [Available Resources and Operations](#available-resources-and-operations)
  * [Standalone functions](#standalone-functions)
  * [Retries](#retries)
  * [Error Handling](#error-handling)
  * [Server Selection](#server-selection)
  * [Custom HTTP Client](#custom-http-client)
  * [Debugging](#debugging)
* [Development](#development)
  * [Maturity](#maturity)
  * [Contributions](#contributions)

<!-- End Table of Contents [toc] -->

<!-- Start SDK Installation [installation] -->
## SDK Installation

The SDK can be installed with either [npm](https://www.npmjs.com/), [pnpm](https://pnpm.io/), [bun](https://bun.sh/) or [yarn](https://classic.yarnpkg.com/en/) package managers.

### NPM

```bash
npm add @functional-systems/lambdadb
```

### PNPM

```bash
pnpm add @functional-systems/lambdadb
```

### Bun

```bash
bun add @functional-systems/lambdadb
```

### Yarn

```bash
yarn add @functional-systems/lambdadb
```

> [!NOTE]
> This package is published with CommonJS and ES Modules (ESM) support.
<!-- End SDK Installation [installation] -->

<!-- Start Requirements [requirements] -->
## Requirements

For supported JavaScript runtimes, please consult [RUNTIMES.md](RUNTIMES.md).
<!-- End Requirements [requirements] -->

<!-- Start SDK Example Usage [usage] -->
## SDK Example Usage

We recommend the **collection-scoped client** (`LambdaDBClient`): you get a handle for a collection once and then call methods without passing `collectionName` on every request.

### Recommended: LambdaDBClient (collection-scoped)

The client connects to `{baseUrl}/projects/{projectName}`. Defaults: **baseUrl** `https://api.lambdadb.ai`, **projectName** `playground`. Override with `baseUrl` and `projectName` when creating the client.

```typescript
import { LambdaDBClient } from "@functional-systems/lambdadb";

const client = new LambdaDBClient({
  projectApiKey: "<YOUR_PROJECT_API_KEY>",
  // Optional: baseUrl (default "https://api.lambdadb.ai"), projectName (default "playground")
});

async function run() {
  // List all collections in the project (optional: pass { size, pageToken } for pagination)
  const list = await client.listCollections();
  console.log(list); // list.collections[].createdAt etc. are Date

  // Work with a specific collection — no collectionName in every call
  const collection = client.collection("my-collection");
  await collection.get();
  await collection.docs.list({ size: 20 });
  await collection.docs.upsert({ docs: [{ id: "1", text: "hello" }] });
  // For large document sets (up to 200MB), use bulkUpsertDocs for a single-call flow.
  // Native embedding fields require caller-supplied vectors; bulk upsert never generates embeddings.
  // await collection.docs.bulkUpsertDocs({ docs: largeDocArray });
}

run();
```

### TypeScript types

Import request and response types from the package for type-safe usage. Use the **input** types for method arguments and the **response** types for return values.

```typescript
import {
  LambdaDBClient,
  type CreateCollectionInput,
  type QueryCollectionInput,
  type QueryCollectionResponse,
  type ListDocsInput,
  type ListDocsResponse,
} from "@functional-systems/lambdadb";

const client = new LambdaDBClient({ projectApiKey: "..." });
const collection = client.collection("my-collection");

// Typed list params
const params: ListDocsInput = { size: 20, pageToken: undefined };
const listResult: ListDocsResponse = await collection.docs.list(params);

// Typed query body and response (or use createQueryInput helper)
const queryBody: QueryCollectionInput = {
  query: { text: "hello" },
  size: 10,
};
const queryResult: QueryCollectionResponse = await collection.query(queryBody);
```

Common types: `CreateCollectionInput`, `UpdateCollectionInput`, `QueryCollectionInput`, `ListDocsInput`, `ListCollectionsInput`, `UpsertDocsInput`, `DeleteDocsInput`, `FetchDocsInput`, `BulkUpsertInput`; response types such as `QueryCollectionResponse`, `ListDocsResponse`, `ListCollectionsResponseWithDates`, `GetCollectionResponseWithDates`, `FetchDocsResponse`, `MessageResponse`; Data Versioning types such as `ReadRef`, `BranchSource`, `RefSource`, `AliasTarget`, `SnapshotDetails`, `ParentBranchDetails`, `BranchDetails`, and `TagDetails`; and model types like `CollectionResponseWithDates`, `IndexConfigsUnion`, `IndexConfigsManagedEmbeddingVector`, `EmbeddingConfig`, `PartitionConfig`, `FieldsSelectorUnion`. Collection create/list/get/update and ref lifecycle responses expose timestamps as `Date`. All are exported from the main package.

## Data Versioning

Create Collection-scoped Branches, Tags, and Aliases, then select a ref for
reads or a Branch for writes:

```typescript
import {
  LambdaDBClient,
  aliasRef,
  branchSource,
  tagTarget,
} from "@functional-systems/lambdadb";

const client = new LambdaDBClient({ projectApiKey: "..." });
const collection = client.collection("knowledge-base");

await collection.branches.create({
  branchName: "candidate",
  source: branchSource("main"),
});
await collection.tags.create({
  tagName: "release-001",
  source: branchSource("candidate"),
});
await collection.aliases.create({
  aliasName: "production",
  target: tagTarget("release-001"),
});

await collection.docs.upsert({
  branch: "candidate",
  docs: [{ id: "doc-1", text: "candidate content" }],
});

for await (const page of collection.docs.listPages({
  size: 50,
  ref: aliasRef("production"),
})) {
  console.log(page.docs);
}
```

Omitting a read ref or write Branch preserves the existing `main` behavior.
Branch and Tag creation accept Branch or Tag sources; omitting `source` selects
`main`, and `branchSource(name, asOf)` supports point-in-time creation from a
Branch. Branch responses include required nullable
`parentBranch: { branchId, name }`, even for an empty head; `main`, Branches
created from Tags, and Branches without recorded parents return `null`.

Every Branch, Tag, and Alias response carries `indexConfigs`; Branches and Tags
also carry `numDocs` and `dataUpdatedAt`. Read one ref with
`branches.get(name)`, `tags.get(name)`, or `aliases.get(name)`, and update one
Branch's schema with `branches.update(name, { indexConfigs })`. `list()` still
returns every Branch, Tag, or Alias and now makes one request per server page.
`listPage({ size, pageToken })` returns one page (10 entries by default) with
`nextPageToken`, and `listPages` iterates over the pages.

```typescript
const { branch: current } = await collection.branches.get("candidate");
await collection.branches.update("candidate", {
  indexConfigs: { ...current.indexConfigs, author: { type: "keyword" } },
});
const { aliases } = await collection.aliases.list();
const page = await collection.tags.listPage({ size: 50 });
```

See [Data Versioning](docs/data-versioning.md) for lifecycle methods, safe
errors, point-in-time Branch sources, signed bulk uploads, and transfer-client
configuration. The Data Versioning contract is pinned at lambdadb/docs commit
[`0feec1bab1c86c4a895f08bc92748a3053d91937`](https://github.com/lambdadb/docs/blob/0feec1bab1c86c4a895f08bc92748a3053d91937/reference/api/openapi.json) (API 1.3.0). Use
`branches.rollback(name, { tag })` to restore a Branch from a Tag. When the Tag
has no published snapshot yet, the response's `headSnapshot` is `null` and the
Branch inherits the Tag's captured writes. Tags created before their first
snapshot have `null` snapshot fields.
You can use `consistentRead: true` through an Alias that targets a Branch.
Deleting a Branch or Tag referenced
by an Alias fails with `CatalogConflictError` (HTTP `409`); delete or retarget
all referencing Aliases first. Reads through an Alias whose
target is dangling fail with `BadRequestError` (HTTP `400`), while selecting a
ref that does not exist fails with `ResourceNotFoundError` (HTTP `404`).

The 49 fixed text analyzer presets are documented in [Analyzer](docs/models/analyzer.md)
and use a separate [pinned source contract](docs/OPENAPI_UPDATE.md#openapi-spec).

### Index field descriptions

Every index field, including nested object children, accepts an optional
`description` of up to 255 characters. It never affects indexing and is returned
by Collection reads only when set. On `update`, omitting it keeps the stored
description, `""` clears it, and a new value replaces it; it is the only setting
of an existing field that an update may change. The server-managed `id` field
does not accept one. See [IndexConfigsUnion](docs/models/indexconfigsunion.md).

```typescript
await client.createCollection({
  collectionName: "books",
  indexConfigs: {
    title: { type: "text", analyzers: ["english"], description: "Book title as printed on the cover" },
    details: {
      type: "object",
      objectIndexConfigs: { pages: { type: "long", description: "Page count" } },
    },
  },
});
```

### Query limits

Query `size`, dense `knn.k`, Bayesian `candidateSize`, and
`rerank.candidateSize` support up to 1000 on the
[pinned backend contract](docs/OPENAPI_UPDATE.md#updating-query-limits).
Query results and hydrated candidate bodies no longer have an aggregate 64 MiB
limit. Large results use the existing `docsUrl` download format; exhaustion of
the server's shared temporary storage budget returns HTTP 503 without partial results.
See [query size and byte limits](docs/native-reranking.md#query-size-and-byte-limits).
Facet buckets retain their 100-item limit. Fetch and GET/POST List support up to
1000 IDs/documents; List defaults to 100. Fetch retains a 64 MiB per-node JSON
budget. See the [read contract](docs/OPENAPI_UPDATE.md#updating-fetch-and-list).
Source alignment does not establish deployment to your endpoint.

### Native reranking

Pass an optional per-query `rerank` object to `query` or `querySafe` with
`provider: "typesafe"` and `model: "jev-1.13.0"`, or `provider: "cohere"` and
`model: "rerank-v5.0-pro"` / `"rerank-v5.0-fast"`, plus nonblank `queryText`
and stored scalar text `fields`. The server manages credentials. For TypeSafe,
optional `criteria` selects 2–10 ordered custom descriptions; omission/null uses
the default criteria. Cohere does not accept criteria.
See [Native reranking](docs/native-reranking.md) for default/custom/Cohere examples,
candidate limits, response fields and eligible fallback behavior. An applied
`score` is the final evaluation score in [0,1], not a relevance probability;
`retrievalScore` retains the original search score outside `doc`. Inspect
`rerank.status` because fallback retains search scores. Omitted/null `rerank`
keeps existing query behavior.

### Hybrid subquery scores

Set `includeSubqueryScores: true` on a query with a top-level `rrf`, `bayesian`,
`mm`, or `l2` clause to see how each subquery scored every returned document.

```typescript
const hybrid = await client.collection("articles").query({
  size: 3,
  includeSubqueryScores: true,
  query: {
    rrf: [
      { queryString: { query: "refund policy", defaultField: "body" } },
      { knn: { field: "bodyEmbedding", queryText: "What is the refund policy?", k: 30 } },
    ],
  },
});
for (const hit of hybrid.docs) {
  const [textScore, vectorScore] = hit.subqueryScores ?? [];
  console.log(hit.score, textScore, vectorScore);
}
```

`subqueryScores` is alongside `score`, outside `doc`, with one entry per subquery
in request order. Each entry is the subquery's score before fusion normalized,
weighted, or ranked it, so the subquery's own `boost` is not applied. `null`
means the document is outside the candidates retrieved for that subquery, not
that it does not match; `0` is a computed score, so compare with `null` instead
of testing truthiness. Scales differ between subqueries: `knn` scores are from 0
to 1, while text and sparse vector scores have no fixed upper bound and are not
comparable between queries.

The option does not change which documents are returned, their order, or their
other scores. The scores are also present when reranking is applied, skipped, or
falls back, and in results downloaded through `docsUrl`. Other query types, and a
subquery score that is not a finite number, fail with `BadRequestError` (HTTP
`400`).

### Keyword facets

Count matching documents by indexed keyword values, including arrays and dotted
field paths. Query-level `size: 0` returns counts without documents; omit `query`
to count all documents in the selected read scope.

```typescript
const result = await client.collection("items").query({
  size: 0,
  facets: { tags: { size: 5 } },
});
for (const bucket of result.facets?.tags?.buckets ?? []) {
  console.log(bucket.value, bucket.count);
}
```

`querySafe` accepts the same input. Request up to five keyword fields, with
1–100 buckets per field (default 10 when omitted or null). Counts cover all
matching documents, independent of the number of documents returned, and survive
`docsUrl` downloads. Public types include `FacetRequest`, `FacetBucket`, and
`FacetResult`.

Use a server deployment containing the facet feature and newly built keyword
indexes. Existing data must be reinserted into a new Collection; old Tags and
partial index updates do not migrate the format. See [keyword facets](docs/keyword-facets.md)
for supported queries, limits, and validation evidence.

### Substring filters

A `substring` clause matches documents whose text field contains a literal
value exactly, including spaces, punctuation, and line breaks. The field needs
`substringIndex: true`, which can be set only when the collection is created;
`analyzers: []` with it indexes the field for substring filters alone.

```typescript
await client.createCollection({
  collectionName: "tickets",
  indexConfigs: {
    body: { type: "text", analyzers: ["english"], substringIndex: true },
    sku: { type: "text", analyzers: [], substringIndex: true },
    status: { type: "keyword" },
  },
});

const tickets = client.collection("tickets");
const refund = { substring: { field: "body", value: "refund", ignoreCase: true } };
const result = await tickets.query({
  query: { bool: [{ queryString: { query: "status:open" }, occur: "must" }, { ...refund, occur: "filter" }] },
});
for await (const page of tickets.docs.listPages({ filter: refund })) {
  console.log(page.docs.length);
}
```

The clause is accepted in any query or filter position, including `bool`
clauses, `knn` filters, fusion subqueries, queries with facets, document list
filters, and filter deletes, and it never contributes to the score. `value` is a
nonempty string of at most 8192 UTF-8 bytes. `ignoreCase: true` compares both
sides after Unicode 16.0.0 simple case folding, without normalization; omitted
or `null` compares code points as they are. Nested fields use a dotted path.

A read that would expand too many index terms or verify too many documents
returns `BadRequestError` (HTTP `400`) without partial results; add more
selective filters or use a longer value. A document list ends the page early
instead of failing when document verification reaches the server's limit, so a
page can hold fewer than `size` documents, or none, while `nextPageToken` is
present. A list still returns HTTP 400 for the index-term limit and for
verifying a pending delete that used a substring filter.
`listPages()` and `listAll()` follow the token until it is absent.

### Pagination

**Documents:** Use `listPages()` to iterate over all pages without loading everything into memory, or `listAll()` to fetch all docs into a single list. Each page is one API response; the API limits response size by **payload**, not by document count, so the number of docs per page may be less than the requested `size` and can vary from page to page. With a [substring filter](#substring-filters), a page can also be empty while `nextPageToken` is present. The methods `list()`, `query()`, and `fetch()` automatically resolve documents from the presigned URL when the API returns them via `docsUrl` (`isDocsInline: false`), so you always receive `docs` in the response.

Documents are listed in ascending document ID order unless `sort` orders them
by up to four keyword, long, double, or datetime fields, for example
`{ sort: [{ category: "asc" }] }`. Set `consistentRead: true` to include a
Branch's pending ordinary writes; a Tag, or an Alias that targets a Tag,
rejects it and already includes the writes the Tag captured. Either option
sends the extended list request.

Page tokens are opaque positions in the requested order, not snapshots: each
page reads the data currently visible to the ref, and a changed request
condition returns HTTP 400. `listPages()` and `listAll()` repeat the original
options on every page. For a stable multi-page export, use the same Tag created
with `asOf` on every page.

```typescript
import { LambdaDBClient } from "@functional-systems/lambdadb";

const client = new LambdaDBClient({ projectApiKey: "..." });
const collection = client.collection("my-collection");

// Page-by-page (memory efficient)
for await (const page of collection.docs.listPages({ size: 50 })) {
  console.log(page.docs.length, page.nextPageToken ?? "last page");
}

// Or load all docs (for small/medium collections)
const { docs, total } = await collection.docs.listAll({ size: 100 });
console.log(docs.length, total);
```

**Collections:** Use `listCollections(params?)` with optional `size` and `pageToken`, or `listCollectionsPages(params?)` / `listAllCollections(params?)` to iterate or fetch all collections across pages.

```typescript
// One page
const page = await client.listCollections({ size: 20 });

// Page-by-page
for await (const page of client.listCollectionsPages({ size: 20 })) {
  console.log(page.collections.length, page.nextPageToken ?? "last");
}

// All collections
const { collections } = await client.listAllCollections({ size: 50 });
```

### Query helper

Use `createQueryInput()` to build query parameters for `collection.query()` or `collection.querySafe()`:

```typescript
import { LambdaDBClient, createQueryInput } from "@functional-systems/lambdadb";

const client = new LambdaDBClient({ projectApiKey: "..." });
const collection = client.collection("my-collection");

const input = createQueryInput({ text: "hello" }, { size: 10 });
const result = await collection.query(input);
```

### Qdrant Compatibility

For common Qdrant JavaScript client migration paths, use the explicit
Qdrant-style compatibility adapter:

```typescript
import { QdrantCompatClient, models } from "@functional-systems/lambdadb/compat/qdrant";

const client = new QdrantCompatClient({
  projectApiKey: "<YOUR_PROJECT_API_KEY>",
  projectName: "playground",
});

await client.createCollection("docs", {
  vectorsConfig: new models.VectorParams({
    size: 64,
    distance: models.Distance.COSINE,
  }),
});
```

The adapter covers common dense-vector RAG workflows. Query, scroll, and delete
share the supported filter types. Use `filter` in Qdrant JS-style query and
scroll calls. Unsupported conditions such as `MatchExcept` fail before dispatch.
See the [Qdrant compatibility guide](docs/compatibility/qdrant.md) for supported
methods and data mapping.

Live Qdrant compatibility smoke tests can load credentials from a local `.env`
file:

```bash
cp .env.example .env
# Fill in LAMBDADB_PROJECT_API_KEY and set LAMBDADB_RUN_LIVE_TESTS=1.
npm run test:live:qdrant
```

External integration smoke tests for LangChain JS and LlamaIndex TS use an
in-process fake LambdaDB transport and do not require credentials:

```bash
npm run test:external:qdrant
```

### Native embeddings

Native embedding vector fields generate vectors from configured stored JSON
paths. The sources and their object ancestors need no index declarations. Declare
the vector field, write the original JSON, and query with `knn.queryText`:

```typescript
import { LambdaDBClient } from "@functional-systems/lambdadb";

const client = new LambdaDBClient({ projectApiKey: "..." });

await client.createCollection({
  collectionName: "semantic-items",
  indexConfigs: {
    bodyEmbedding: {
      type: "vector",
      embedding: {
        provider: "openai",
        model: "text-embedding-3-small",
        sources: [{ field: "article.body", type: "text" }],
      },
    },
  },
});

const collection = client.collection("semantic-items");
await collection.docs.upsert({
  docs: [{ id: "policy-1", article: { body: "Refunds are available within 30 days." } }],
});

const result = await collection.query({
  size: 10,
  query: {
    knn: {
      field: "bodyEmbedding",
      queryText: "refund policy",
      k: 10,
    },
  },
});
```

The legacy `sourceField: "article.body"` form remains supported. Cohere
(`embed-v5.0-pro` / `embed-v5.0-fast`) also accepts ordered text and image
`sources` and mixed `knn.queryInputs`; see
[ordered and image sources](docs/native-embeddings.md#ordered-and-image-sources).
`rerank.fields` can select the same unindexed string path. Add appropriate source
indexes when you also need lexical search, filtering, or sorting on those fields.
This requires the [pinned native embedding contract](docs/native-embeddings.md)
at the deployed endpoint; a legacy flag alone does not enable unindexed sources.

<!-- End SDK Example Usage [usage] -->

<!-- Start Authentication [security] -->
## Authentication

### Per-Client Security Schemes

This SDK supports the following security scheme globally:

| Name            | Type   | Scheme  | Environment Variable       |
| --------------- | ------ | ------- | -------------------------- |
| `projectApiKey` | apiKey | API key | `LAMBDADB_PROJECT_API_KEY` |

To authenticate with the API the `projectApiKey` parameter must be set when initializing the SDK client instance. For example:
```typescript
import { LambdaDBClient } from "@functional-systems/lambdadb";

const client = new LambdaDBClient({
  projectApiKey: "<YOUR_PROJECT_API_KEY>",
});

async function run() {
  const result = await client.listCollections();
  console.log(result);
}

run();
```
<!-- End Authentication [security] -->

<!-- Start Available Resources and Operations [operations] -->
## Available Resources and Operations

<details open>
<summary>Available methods</summary>

### [Collections](docs/sdks/collections/README.md)

* [list](docs/sdks/collections/README.md#list) - List all collections in an existing project (supports pagination: `size`, `pageToken`). On **LambdaDBClient** use `listCollections(params?)`, `listCollectionsPages(params?)`, or `listAllCollections(params?)` for iteration; collection responses include `createdAt`/`updatedAt`/`dataUpdatedAt` as `Date`.
* [create](docs/sdks/collections/README.md#create) - Create a collection.
* [delete](docs/sdks/collections/README.md#delete) - Delete an existing collection.
* [get](docs/sdks/collections/README.md#get) - Get metadata of an existing collection.
* [update](docs/sdks/collections/README.md#update) - Configure a collection.
* [query](docs/sdks/collections/README.md#query) - Search a collection with a query and return the most similar documents.

#### [Collections.Docs](docs/sdks/docs/README.md)

* [listDocs](docs/sdks/docs/README.md#listdocs) - List documents in a collection.
* [upsert](docs/sdks/docs/README.md#upsert) - Upsert documents into a collection. Note that the maximum supported payload size is 6MB.
* [bulkUpsertDocs](docs/sdks/docs/README.md#bulkupsertdocs) - Bulk upsert documents in one call (up to 200MB); use this for best DX when you have a document list. Native embedding fields require caller-supplied vectors; bulk upsert never generates embeddings.
* [getBulkUpsert](docs/sdks/docs/README.md#getbulkupsert) - Request required info to upload documents. Native embedding fields require caller-supplied vectors; bulk upsert never generates embeddings.
* [bulkUpsert](docs/sdks/docs/README.md#bulkupsert) - Bulk upsert documents into a collection. Note that the maximum supported object size is 200MB. Native embedding fields require caller-supplied vectors; bulk upsert never generates embeddings.
* [update](docs/sdks/docs/README.md#update) - Update documents in a collection. Note that the maximum supported payload size is 6MB.
* [delete](docs/sdks/docs/README.md#delete) - Delete documents by exactly one of document IDs or query filter.
* [fetch](docs/sdks/docs/README.md#fetch) - Lookup and return documents by document IDs from a collection.

</details>
<!-- End Available Resources and Operations [operations] -->

### Legacy API (`LambdaDB`)

The classic client `LambdaDB` is still supported for compatibility. New code should prefer `LambdaDBClient` and `client.collection(name)`.

```typescript
import { LambdaDB } from "@functional-systems/lambdadb";

const lambdaDB = new LambdaDB({ projectApiKey: "<YOUR_PROJECT_API_KEY>" });
const result = await lambdaDB.collections.list();
await lambdaDB.collections.docs.listDocs({ collectionName: "my-collection", size: 20 });
```

See [docs/sdks/collections/README.md](docs/sdks/collections/README.md) and [docs/sdks/docs/README.md](docs/sdks/docs/README.md) for the full legacy API reference.

<!-- Start Standalone functions [standalone-funcs] -->
## Standalone functions

All the methods listed above are available as standalone functions. These
functions are ideal for use in applications running in the browser, serverless
runtimes or other environments where application bundle size is a primary
concern. When using a bundler to build your application, all unused
functionality will be either excluded from the final bundle or tree-shaken away.

To read more about standalone functions, check [FUNCTIONS.md](./FUNCTIONS.md).

<details>

<summary>Available standalone functions</summary>

- [`collectionsCreate`](docs/sdks/collections/README.md#create) - Create a collection.
- [`collectionsDelete`](docs/sdks/collections/README.md#delete) - Delete an existing collection.
- [`collectionsDocsBulkUpsert`](docs/sdks/docs/README.md#bulkupsert) - Bulk upsert documents into a collection. Note that the maximum supported object size is 200MB. Native embedding fields require caller-supplied vectors; bulk upsert never generates embeddings.
- [`collectionsDocsDelete`](docs/sdks/docs/README.md#delete) - Delete documents by exactly one of document IDs or query filter.
- [`collectionsDocsFetch`](docs/sdks/docs/README.md#fetch) - Lookup and return documents by document IDs from a collection.
- [`collectionsDocsGetBulkUpsert`](docs/sdks/docs/README.md#getbulkupsert) - Request required info to upload documents. Native embedding fields require caller-supplied vectors; bulk upsert never generates embeddings.
- [`collectionsDocsListDocs`](docs/sdks/docs/README.md#listdocs) - List documents in a collection.
- [`collectionsDocsUpdate`](docs/sdks/docs/README.md#update) - Update documents in a collection. Note that the maximum supported payload size is 6MB.
- [`collectionsDocsUpsert`](docs/sdks/docs/README.md#upsert) - Upsert documents into a collection. Note that the maximum supported payload size is 6MB.
- [`collectionsGet`](docs/sdks/collections/README.md#get) - Get metadata of an existing collection.
- [`collectionsList`](docs/sdks/collections/README.md#list) - List all collections in an existing project.
- [`collectionsQuery`](docs/sdks/collections/README.md#query) - Search a collection with a query and return the most similar documents.
- [`collectionsUpdate`](docs/sdks/collections/README.md#update) - Configure a collection.

</details>
<!-- End Standalone functions [standalone-funcs] -->

<!-- Start Retries [retries] -->
## Retries

Retry behavior is configured by the SDK. Document write API requests use backoff
retries by default for HTTP `429`, all `5xx` responses (including `500`, `502`, `503`, and
`504`), and connection errors or transport timeouts. Per-call `retries` overrides
the client's `retryConfig`. The same retry settings apply to `*Safe` methods;
returning a Result does not disable retries.

For retryable `429` responses, the backoff implementation honors a valid
`Retry-After` header when present. The API does not guarantee that every `429`
contains this header.

For writes, an error does not prove that the mutation was not committed. The
response can be lost after a successful commit, and automatic retries can
reapply the write before the SDK returns an error or a successful response.
Retries do not provide exactly-once execution.

To inspect state before deciding whether to retry a write, disable automatic
retries on the initial call:

```typescript
import { LambdaDBClient } from "@functional-systems/lambdadb";

const client = new LambdaDBClient({
  projectApiKey: "<YOUR_PROJECT_API_KEY>",
});
const collection = client.collection("my-collection");

await collection.docs.upsert(
  { docs: [{ id: "doc-1", title: "Updated title" }] },
  { retries: { strategy: "none" } },
);
```

This disables both HTTP-status and connection-error retries for that call.
Setting only `retryConnectionErrors: false` still allows retryable HTTP
responses, including `502` and `504`, to be retried. Disabling retries does not
cancel a server-side write or establish its outcome. After a failure, inspect
the target Branch state and consider the operation's semantics before issuing
another write. The SDK does not perform that reconciliation automatically.

To change the retry strategy for a single API call, pass `retries` in its request options:
```typescript
import { LambdaDBClient } from "@functional-systems/lambdadb";

const client = new LambdaDBClient({
  projectApiKey: "<YOUR_PROJECT_API_KEY>",
});

async function run() {
  const result = await client.listCollections(undefined, {
    retries: {
      strategy: "backoff",
      backoff: {
        initialInterval: 1,
        maxInterval: 50,
        exponent: 1.1,
        maxElapsedTime: 100,
      },
      retryConnectionErrors: false,
    },
  });
  console.log(result);
}

run();
```

If you'd like to override the default retry strategy for all operations that support retries, you can provide a retryConfig at SDK initialization:
```typescript
import { LambdaDBClient } from "@functional-systems/lambdadb";

const client = new LambdaDBClient({
  retryConfig: {
    strategy: "backoff",
    backoff: {
      initialInterval: 1,
      maxInterval: 50,
      exponent: 1.1,
      maxElapsedTime: 100,
    },
    retryConnectionErrors: false,
  },
  projectApiKey: "<YOUR_PROJECT_API_KEY>",
});

async function run() {
  const result = await client.listCollections();
  console.log(result);
}

run();

```

**Timeout and request-level options:** You can set a request timeout (ms) and retry behavior when creating the client or per call. If not set, there is no request timeout. The `RetryConfig` type is exported from the package for typing your options.

```typescript
import { LambdaDBClient, type RetryConfig } from "@functional-systems/lambdadb";

const client = new LambdaDBClient({
  projectApiKey: "...",
  timeoutMs: 30_000,       // 30s timeout for all requests
  retryConfig: { strategy: "backoff", retryConnectionErrors: true },
});

// Override per request
await client.listCollections(undefined, { timeoutMs: 10_000, retries: { strategy: "none" } });
```

<!-- End Retries [retries] -->

<!-- Start Error Handling [errors] -->
## Error Handling

[`LambdaDBError`](./src/models/errors/lambdadberror.ts) is the base class for all HTTP error responses. It has the following properties:

| Property            | Type       | Description                                                                             |
| ------------------- | ---------- | --------------------------------------------------------------------------------------- |
| `error.message`     | `string`   | Error message                                                                           |
| `error.statusCode`  | `number`   | HTTP response status code eg `404`                                                      |
| `error.headers`     | `Headers`  | HTTP response headers                                                                   |
| `error.body`        | `string`   | HTTP body. Can be empty string if no body is returned.                                  |
| `error.rawResponse` | `Response` | Raw HTTP response                                                                       |
| `error.retryAfter`  | `string \| undefined` | Optional `Retry-After` response header.                                      |
| `error.data$`       |            | Optional. Some errors may contain structured data. [See Error Classes](#error-classes). |

### Default methods (throw on error)

Regular methods throw on failure. Catch errors and use `instanceof` to narrow types. Error classes are exported from the main package:

```typescript
import {
  LambdaDBClient,
  LambdaDBError,
  UnauthenticatedError,
  ResourceNotFoundError,
} from "@functional-systems/lambdadb";

const client = new LambdaDBClient({
  projectApiKey: "<YOUR_PROJECT_API_KEY>",
});

async function run() {
  try {
    const result = await client.listCollections();
    console.log(result);
  } catch (error) {
    if (error instanceof LambdaDBError) {
      console.log(error.message, error.statusCode, error.body);
      if (error instanceof UnauthenticatedError) {
        console.log(error.data$.message);
      }
      if (error instanceof ResourceNotFoundError) {
        console.log("Not found:", error.data$);
      }
    }
  }
}

run();
```

### Safe methods (return Result)

Use `*Safe` methods to get a `Result<T, E>` instead of throwing. You can handle errors without try/catch and narrow with type guards:

```typescript
import {
  LambdaDBClient,
  Result,
  ResourceNotFoundError,
} from "@functional-systems/lambdadb";

const client = new LambdaDBClient({ projectApiKey: "..." });

const result = await client.listCollectionsSafe();
if (result.ok) {
  console.log(result.value.collections);
} else {
  const err = result.error;
  if (err instanceof ResourceNotFoundError) {
    console.log("Not found:", err.data$);
  } else {
    console.error(err);
  }
}
```

Available Safe methods: `listCollectionsSafe`, `createCollectionSafe`, `collection.getSafe`, `collection.updateSafe`, `collection.deleteSafe`, `collection.querySafe`, `collection.docs.listSafe`, `collection.docs.upsertSafe`, `collection.docs.updateSafe`, `collection.docs.deleteSafe`, `collection.docs.fetchSafe`, `collection.docs.getBulkUpsertSafe`, `collection.docs.bulkUpsertSafe`, `collection.docs.bulkUpsertDocsSafe`. The `Result` type and `OK` / `ERR` helpers are exported from the package.

Data Versioning lifecycle handles also provide `createSafe`, `getSafe`,
`listSafe`, `listPageSafe`, `deleteSafe`, `branches.updateSafe`, and
`aliases.retargetSafe`.

### Error Classes
**Primary errors:**
* [`LambdaDBError`](./src/models/errors/lambdadberror.ts): The base class for HTTP error responses.
  * [`UnauthenticatedError`](./src/models/errors/unauthenticatederror.ts): Unauthenticated. Status code `401`.
  * [`TooManyRequestsError`](./src/models/errors/toomanyrequestserror.ts): Too many requests. Status code `429`.
  * [`InternalServerError`](./src/models/errors/internalservererror.ts): Internal server error. Status code `500`.
  * [`ResourceNotFoundError`](./src/models/errors/resourcenotfounderror.ts): Resource not found. Status code `404`. *
  * [`CatalogConflictError`](./src/models/errors/gatewayerrors.ts): Conditional catalog conflict. Status code `409`.
  * [`PayloadTooLargeError`](./src/models/errors/gatewayerrors.ts): Gateway request limit exceeded. Status code `413`.
  * [`BadGatewayError`](./src/models/errors/gatewayerrors.ts): Unexpected downstream failure. Status code `502`.
  * [`ServiceUnavailableError`](./src/models/errors/gatewayerrors.ts): Transient dependency failure. Status code `503`.
  * [`GatewayTimeoutError`](./src/models/errors/gatewayerrors.ts): Gateway deadline exceeded. Status code `504`.

<details><summary>Less common errors (8)</summary>

<br />

**Network errors:**
* [`ConnectionError`](./src/models/errors/httpclienterrors.ts): HTTP client was unable to make a request to a server.
* [`RequestTimeoutError`](./src/models/errors/httpclienterrors.ts): HTTP request timed out due to an AbortSignal signal.
* [`RequestAbortedError`](./src/models/errors/httpclienterrors.ts): HTTP request was aborted by the client.
* [`InvalidRequestError`](./src/models/errors/httpclienterrors.ts): Any input used to create a request is invalid.
* [`UnexpectedClientError`](./src/models/errors/httpclienterrors.ts): Unrecognised or unexpected error.


**Inherit from [`LambdaDBError`](./src/models/errors/lambdadberror.ts)**:
* [`BadRequestError`](./src/models/errors/badrequesterror.ts): Bad request. Status code `400`. Applicable to 11 of 13 methods.*
* [`ResourceAlreadyExistsError`](./src/models/errors/resourcealreadyexistserror.ts): Resource already exists. Status code `409`. Applicable to 1 of 13 methods.*
* [`ResponseValidationError`](./src/models/errors/responsevalidationerror.ts): Type mismatch between the data returned from the server and the structure expected by the SDK. See `error.rawValue` for the raw value and `error.pretty()` for a nicely formatted multi-line string.

</details>

\* Check [the method documentation](#available-resources-and-operations) to see if the error is applicable.
<!-- End Error Handling [errors] -->

<!-- Start Server Selection [server] -->
## Server Selection (API base URL)

`LambdaDBClient` builds the API base as **`{baseUrl}/projects/{projectName}`**. You can override the defaults when creating the client.

| Option         | Type     | Default                     | Description                          |
| -------------- | -------- | --------------------------- | ------------------------------------ |
| `baseUrl`      | `string` | `"https://api.lambdadb.ai"` | API base URL (no trailing slash).    |
| `projectName`  | `string` | `"playground"`              | Project name (path segment).         |
| `serverURL`    | `string` | —                           | Full base URL (overrides baseUrl + projectName). |
| `projectHost`  | `string` | —                           | Legacy: host path for URL (e.g. `api.lambdadb.ai/projects/my-project`). |

### Using baseUrl and projectName (recommended)

```typescript
import { LambdaDBClient } from "@functional-systems/lambdadb";

const client = new LambdaDBClient({
  projectApiKey: "<YOUR_PROJECT_API_KEY>",
  baseUrl: "https://api.lambdadb.ai",
  projectName: "my-project",
});

const result = await client.listCollections();
```

### Override with full server URL

To set the base URL in one go, use `serverURL`:

```typescript
import { LambdaDBClient } from "@functional-systems/lambdadb";

const client = new LambdaDBClient({
  serverURL: "https://api.lambdadb.ai/projects/my-project",
  projectApiKey: "<YOUR_PROJECT_API_KEY>",
});

const result = await client.listCollections();
```
<!-- End Server Selection [server] -->

<!-- Start Custom HTTP Client [http-client] -->
## Custom HTTP Client

The TypeScript SDK makes API calls using an `HTTPClient` that wraps the native
[Fetch API](https://developer.mozilla.org/en-US/docs/Web/API/Fetch_API). This
client is a thin wrapper around `fetch` and provides the ability to attach hooks
around the request lifecycle that can be used to modify the request or handle
errors and response.

The `HTTPClient` constructor takes an optional `fetcher` argument that can be
used to integrate a third-party HTTP client or when writing tests to mock out
the HTTP client and feed in fixtures.

The following example shows how to use the `"beforeRequest"` hook to add a
custom header and a timeout to requests and how to use the `"requestError"` hook
to log errors:

```typescript
import { LambdaDBClient } from "@functional-systems/lambdadb";
import { HTTPClient } from "@functional-systems/lambdadb/lib/http";

const httpClient = new HTTPClient({
  // fetcher takes a function that has the same signature as native `fetch`.
  fetcher: (request) => {
    return fetch(request);
  }
});

httpClient.addHook("beforeRequest", (request) => {
  const nextRequest = new Request(request, {
    signal: request.signal || AbortSignal.timeout(5000)
  });

  nextRequest.headers.set("x-custom-header", "custom value");

  return nextRequest;
});

httpClient.addHook("requestError", (error, request) => {
  console.group("Request Error");
  console.log("Reason:", `${error}`);
  console.log("Endpoint:", `${request.method} ${request.url}`);
  console.groupEnd();
});

const client = new LambdaDBClient({ httpClient, projectApiKey: "<YOUR_PROJECT_API_KEY>" });
```

Pass a separate `transferClient` for presigned uploads and out-of-line result
downloads. API authentication and API-only headers are never copied to this
transport. Per-call `signal` and `timeoutMs` still apply to transfer requests.
<!-- End Custom HTTP Client [http-client] -->

<!-- Start Debugging [debug] -->
## Debugging

You can setup your SDK to emit debug logs for SDK requests and responses.

You can pass a logger that matches `console`'s interface as an SDK option.

> [!WARNING]
> Beware that debug logging will reveal secrets, like API tokens in headers, in log messages printed to a console or files. It's recommended to use this feature only during local development and not in production.

```typescript
import { LambdaDBClient } from "@functional-systems/lambdadb";

const client = new LambdaDBClient({ debugLogger: console, projectApiKey: "<YOUR_PROJECT_API_KEY>" });
```

You can also enable a default debug logger by setting an environment variable `LAMBDADB_DEBUG` to `true` or `1` (case-insensitive). Any other value, including `false` and `0`, leaves it disabled.
<!-- End Debugging [debug] -->

# Development

## Maturity

This SDK is in beta, and there may be breaking changes between versions without a major version update. Therefore, we recommend pinning usage to a specific package version unless you are intentionally looking for the latest version.

## Contributions

We welcome contributions. The recommended API is implemented in `src/client.ts` (LambdaDBClient, collection-scoped). The rest of `src/` (funcs, models, lib) is maintained manually; see [docs/OPENAPI_UPDATE.md](docs/OPENAPI_UPDATE.md) for how API changes are applied. Feel free to open a PR or an issue. 
