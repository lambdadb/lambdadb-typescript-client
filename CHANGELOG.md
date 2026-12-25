# Changelog

## 0.17.0 - 2026-12-25

Aligned with the public OpenAPI contract (API 1.3.0) at docs commit
[`0feec1bab1c86c4a895f08bc92748a3053d91937`](https://github.com/lambdadb/docs/blob/0feec1bab1c86c4a895f08bc92748a3053d91937/reference/api/openapi.json)
(SHA-256 `c3eac831b42bd6c82025145322c6cd3d8a3bf203ef5cbd2b5ca5445358fd9790`), synced from
LambdaDB server commit `328491388618b8635c2abe5f2dadba67ecf45cbe`.
All changes below are from [#88](https://github.com/lambdadb/lambdadb-typescript-client/pull/88).

- Add `includeSubqueryScores?: boolean | null` to query requests and
  `subqueryScores?: Array<number | null>` to query results. With `true` on a
  top-level hybrid query (`rrf`, `bayesian`, `mm`, or `l2`), every document
  carries the score of each subquery in request order, including with reranking
  and in results downloaded through `docsUrl`. `null` means the document is
  outside that subquery's candidates; `0` is a computed score. Previously the
  SDK rejected the option and dropped the field from inline results. Requests
  that omit the option are unchanged.

## 0.16.0 - 2026-12-02

Aligned with the public OpenAPI contract (API 1.3.0) at docs commit
[`a94d851ce9842551dc82a875ad662137b0069884`](https://github.com/lambdadb/docs/blob/a94d851ce9842551dc82a875ad662137b0069884/reference/api/openapi.json)
(SHA-256 `1b7956ef580757a5d1a69e8d8dcd5cbfb756524814449811062c8fa9b714e469`), synced from
LambdaDB server commit `5a95f52378b18108e81f95829d7d36ec7694af00`.
All changes below are from [#85](https://github.com/lambdadb/lambdadb-typescript-client/pull/85).

- Add `substringIndex?: boolean | null` to `IndexConfigsText`. Collection
  create sends it as supplied, and Collection, Branch, Tag, and Alias reads
  return it, so a schema update built from a read keeps it. Previously the SDK
  dropped the key in both directions. `analyzers: []` with `substringIndex:
  true` indexes a text field for substring filters alone.
- Document the `substring` clause for queries, list filters, and filter
  deletes. Queries and filters remain free-form objects, so the clause needs no
  new type. A document list with a substring filter can return a short or empty
  page while `nextPageToken` is present; `listPages` and `listAll` keep
  following the token.
- Document that the server validates nested `objectIndexConfigs` children by
  the rules of their type and rejects `analyzers` on vector and object fields
  and `objectIndexConfigs` on vector fields. The SDK still sends nested
  configurations unchanged.

## 0.15.1 - 2026-11-27

Uses the [LambdaDB API 1.3.0 contract](https://github.com/lambdadb/docs/blob/9a1f563b9b53bc29e5278105f8fc8c25a17e0cb8/reference/api/openapi.json)
(SHA-256 `269590b8addc8e25785c222938b84e737a9f9dee0a5e8b45c0dde4779bde1b6d`),
synced from LambdaDB server commit `16c6e46854b13cebd20c501e541bb030b33ca805`.

- `list`, `listSafe`, `listPages`, and `listAll` treat `consistentRead: false`
  as omitted. It no longer selects the POST endpoint on its own, so a listing
  that passes `false` on one page and nothing on another stays on the same
  endpoint. The server binds a page token to the HTTP method and rejects the
  other one with HTTP 400. [#82](https://github.com/lambdadb/lambdadb-typescript-client/pull/82)
- Qdrant compatibility filters preserve exclusions and require a `should`
  match alongside `must` in queries, scrolls, and deletes. `MatchAny` and
  `HasIdCondition` match any supplied value or ID. `MatchText` requires every
  whitespace-separated word or number on a scalar indexed `text` field with
  a corresponding analyzer. Use `filter` for Qdrant JS-style scroll requests.
  [#83](https://github.com/lambdadb/lambdadb-typescript-client/pull/83)
- Filters with `MatchExcept`, geo, nested, `min_should`, or mixed field
  predicates fail before dispatch. Deletes reject empty filters, combined ID
  and filter selectors, and shard-key selectors. See the
  [Qdrant filter support guide](https://github.com/lambdadb/lambdadb-typescript-client/blob/e2465a1eed9c1f1745e2a6a1e38c1bac19c0bba2/docs/compatibility/qdrant.md#filter-support).

## 0.15.0 - 2026-11-26

Aligned with the public OpenAPI contract (API 1.3.0) at docs commit
[`9a1f563b9b53bc29e5278105f8fc8c25a17e0cb8`](https://github.com/lambdadb/docs/blob/9a1f563b9b53bc29e5278105f8fc8c25a17e0cb8/reference/api/openapi.json)
(SHA-256 `269590b8addc8e25785c222938b84e737a9f9dee0a5e8b45c0dde4779bde1b6d`), synced from
LambdaDB server commit `16c6e46854b13cebd20c501e541bb030b33ca805`.

- **Breaking:** `RollbackBranchResponse.headSnapshot` is now
  `SnapshotDetails | null`. `branches.rollback` and `rollbackSafe` accept a Tag
  that has no published snapshot yet; the server then returns
  `headSnapshot: null`, leaves the Branch head empty, and the Branch inherits
  the Tag's captured writes. Previously the SDK rejected that response with
  `ResponseValidationError`. Check for `null` before reading
  `headSnapshot.snapshotId`.
- Add `sort` and `consistentRead` to `ListDocsInput` and
  `ListDocsExtendedRequestBody`. `sort` takes 1 to 4 `ListDocsSortField`
  objects such as `{ category: "asc" }`, or `null` for ascending document ID
  order. `consistentRead: true` includes a Branch's pending ordinary writes; a
  Tag ref rejects it at compile time and with `SDKValidationError`. Either
  option sends the POST list request, and `listPages`/`listAll` repeat them on
  every page. A sort direction other than `"asc"` or `"desc"` fails locally;
  the server validates the remaining sort constraints.
- Documentation follows the contract's listing semantics: GET List returns
  ascending document ID order, a Tag listing includes the Tag's pending
  ordinary writes, and a page token is a position in the requested order that
  returns HTTP 400 when a request condition changes.
  `DATA_VERSIONING_CONTRACT_REVISION` moves from
  `054c799c7fac3f1220e675dddf599d4c48512c24` to the new docs commit.

## 0.14.0 - 2026-11-24

Aligned with the public OpenAPI contract (API 1.3.0) at docs commit
[`054c799c7fac3f1220e675dddf599d4c48512c24`](https://github.com/lambdadb/docs/blob/054c799c7fac3f1220e675dddf599d4c48512c24/reference/api/openapi.json)
(SHA-256 `146e722e67b4591081e67bd5c8ba478f6bb6486b0171f5d6adb73ca6eef2f11b`), synced from
LambdaDB server commit `b32acec40f844067ef3845453f94d9e674bc1a86`.

- Add `collection.branches.rollback(name, { tag })` and `rollbackSafe` to
  restore Branch data and schema from a Tag with a published snapshot. The
  SDK disables automatic retries because a repeat can undo intervening writes.
- **Breaking:** `TagDetails.snapshotId`, `snapshotCommittedAt`, and
  `dataUpdatedAt` are now nullable in tag creation, lookup, and listing
  responses before the first snapshot. Handle `null` before using these fields,
  for example with `tag.snapshotCommittedAt?.toISOString()`. Published snapshot
  timestamps still use `Date` on the collection-scoped client.

## 0.13.0 - 2026-11-18

Aligned with the public OpenAPI contract `reference/api/openapi.json`
(`info.version` 1.3.0) in lambdadb/docs at commit
`7be299af9cac4195b75feb6e38b5cd7f8989f5a0` (SHA-256
`ec499bb6ad4fd7359c1854359e9ecfd4cd8609420f440f7dcbf75566ccda8f32`), synced from
lambdadb/lambdadb commit `f9aa63c79cbac2ac477a76ec45e5015ce665afd1`. The docs
copy records its publication to production (Deploy Prod run 44291949608,
2026-11-18); the SDK change itself was validated with mocked HTTP only.

- Add single ref reads: `collection.branches.get(name)`,
  `collection.tags.get(name)`, and `collection.aliases.get(name)`, each with a
  `getSafe` form. A dangling Alias is still returned, with `dangling: true` and
  `indexConfigs: null`.
- Add `collection.branches.update(name, { indexConfigs })` and `updateSafe`.
  A Branch owns its index schema; the strict body carries a nonempty
  `indexConfigs` only. Updating `main` also updates the Collection's
  `indexConfigs`.
- `BranchDetails` gains required `indexConfigs`, `numDocs`, and nullable
  `dataUpdatedAt` (null for an empty Branch); `TagDetails` gains `indexConfigs`,
  `numDocs`, and `dataUpdatedAt`; `AliasDetails` gains required nullable
  `indexConfigs` (null for a dangling Alias). They appear in create, retarget,
  get, update, and list responses, and a response without them now fails with
  `ResponseValidationError`. The facade returns `dataUpdatedAt` as `Date`.
- Branch, Tag, and Alias listings follow the server's pagination (10 entries
  per page by default). `list`/`listSafe` on `branches`, `tags`, and `aliases`
  keep their signatures and response types and still return every entry; they
  now make one request per page, and a failure on any page returns that error
  with no partial list.
- Add `listPage(params?, options?)` and `listPageSafe` for one page
  (`ListRefsInput`: `{ size, pageToken }`; the response carries `nextPageToken`
  only when more entries follow), and `listPages(params?, options?)` to iterate
  over pages. `size` and `pageToken` are sent only when set, an empty
  `pageToken` is never sent, and an out-of-range `size` or an unknown key fails
  locally with `SDKValidationError`.
- `listCollections` no longer sends an empty `pageToken` (the server now rejects
  it) and maps HTTP `400` to `BadRequestError`; `ListCollectionsError` includes
  it.
- Branch creation accepts a Tag source (`tagSource(name)`); `CreateBranchInput`
  `source` is now `RefSource`. `asOf` remains valid only for a Branch source,
  and `parentBranch` is null for a Branch created from a Tag.
- `createCollection` returns the full Collection shape, the same as
  `collection.get()` (`CreateCollectionResponse.collection` is a
  `CollectionResponse`; `CreatedCollection` is a deprecated alias). A reduced
  create response from an older server fails with `ResponseValidationError`.
- Deprecate `indexConfigs` on `collection.update`. It still works and updates
  the default `main` Branch only; use `branches.update("main", ...)`.
- Documentation and doc comments follow the contract's wording on what Branch
  and Tag creation capture, Tag reads, document listing, and consistent reads.
  `DATA_VERSIONING_CONTRACT_REVISION` moves from
  `1714009a2659a18b26cb68193dd7a071fd6efb42` to the new docs commit.

## 0.12.0 - 2026-11-06

Aligned with the public OpenAPI contract `reference/api/openapi.json` in
lambdadb/docs at commit `1714009a2659a18b26cb68193dd7a071fd6efb42` (SHA-256
`604e6fdcf0e0a5af2c9ac8714e60d282d0ebfb9847a49371ff0452fac48be070`). This pins the
source contract and does not establish deployment to any endpoint.

- Add an optional `description` (`FieldDescription`: string or null, up to 255
  characters) to every index field configuration, including nested
  `objectIndexConfigs` children. Omitted descriptions stay off the wire; `null`
  and `""` are sent as supplied so a Collection update can keep or clear the
  stored description, and longer values fail locally with `SDKValidationError`.
  Collection reads return `description` only when set. A description is the only
  setting of an existing field that an update may change; the server-managed
  `id` field rejects one.
- Allow `consistentRead: true` through an Alias ref. The server resolves an
  Alias that currently targets a Branch; an Alias that targets a Tag fails with
  `BadRequestError` (`400`). `QueryCollectionInput`/`FetchDocsInput` and the
  Query/Fetch request validation now reject only Tag refs, with the message
  "consistentRead is supported only for Branch reads or an Alias that targets a
  Branch". `DATA_VERSIONING_CONTRACT_REVISION` moves from
  `c44180406c05b1a9043d8516e7c7f60df91fc9a7` to the new docs commit.
- Documentation now cites the public contract copy in lambdadb/docs, pinned by
  commit and SHA-256, instead of backend repository links.

## 0.11.1

- `LAMBDADB_DEBUG` enables the default debug logger only when it is `true` or `1`
  (case-insensitive, surrounding whitespace ignored). Previously every non-empty
  value, including `false` and `0`, enabled it, and the logger prints request
  headers, including the API key, to stdout.

- Development versions are derived from tags instead of a committed placeholder.
  The committed version always holds the last released RC or stable version (or
  the next one set by a release pull request), and `scripts/version.mjs set`
  rejects development forms. A `main` push whose committed version is already
  tagged on `origin` publishes `X.Y.(Z+1)-dev.N` after a stable release or
  `X.Y.Z-dev.N` after an RC, with N counting first-parent commits since the
  newest stable tag; a push whose version is not tagged yet is verified against
  production without publishing. A dev build lower than the current `dev`
  dist-tag is skipped instead of moving the dist-tag backwards, and a rerun of
  a tagged stable release commit's `main` push skips dev publication with a
  notice. The "Open next
  development version" workflow and its pull requests are removed.

## 0.11.0

Stable release of `0.11.0-rc.1` with no SDK changes. The release candidate
passed the deployed live suite against production, which runs backend
`1c3e7d453cca296a7b2af85a375b4c5016504101` including lambdadb/lambdadb#515.

## 0.11.0-rc.1

- Align native embeddings and reranking with backend OpenAPI
  `1c3e7d453cca296a7b2af85a375b4c5016504101` (PR #483). Add the `cohere`
  embedding provider and ordered text/image `embedding.sources` (new
  `EmbeddingSource` type); `sourceField` remains supported, and requests must
  use exactly one of the two. `EmbeddingConfig.sourceField` is now optional and
  nullable because stored configurations may use `sources`.
- Add Cohere reranking (`rerank-v5.0-pro`, `rerank-v5.0-fast`) without criteria.
  `RerankConfig` is now a union of `TypesafeRerankConfig` and `CohereRerankConfig`,
  and `criteriaVersion` includes `cohere-relevance-v1`.
- Document `knn.queryInputs`, direct vectors on native fields, and bulk imports
  of precomputed vectors into native Collections. Queries and documents remain
  free-form; provider availability depends on the deployed endpoint.
- Document that Collection responses include the server-managed `id` field as
  `{ type: "keyword" }` in `indexConfigs`, and that create/update requests may
  send it back unchanged or omit it (backend PR #515). An `id`-only schema is
  accepted. Other `id` configurations remain server-rejected.
- Releases are trunk-based on `main`; `develop` is retired. `main` carries the
  next version as `X.Y.Z-dev.0` (now `0.11.0-dev.0`), and each merge publishes
  `X.Y.Z-dev.N`, where N counts first-parent commits since the newest stable tag
  and restarts after each stable release. A merge that sets an RC or stable
  version is verified against production, and its GitHub Release publishes it.
  After publication, a workflow opens the next development version pull request.
  `scripts/version.mjs` updates every version source. Explicit dev GitHub
  Releases and the separate Release verification workflow are removed.
- Release workflows now run every deployed live test file sequentially
  (`npm run test:live`) instead of only the docsUrl smoke. Dev packages are
  verified against the dev environment; every `main` push and RC/stable Release
  is verified against production. Dev smoke Variables are renamed with a
  `LAMBDADB_DEV_` prefix, and production Variables use `LAMBDADB_PROD_`; a
  missing Variable fails the run instead of falling back to another environment.
- The Data Versioning live test derives branch source timestamps from server
  snapshot times, so local clock skew no longer causes false failures.

## 0.10.0

- Align vector configuration with OpenAPI `94a7b71613a3bf217a370d5117b3ff6ddfbae851`:
  require integer dimensions from 64 to 4096 and allow only cosine/euclidean
  similarity in request and response schemas. Remove the unsupported DotProduct
  and MaxInnerProduct enum members. Qdrant Dot distance is now explicitly rejected.
  Invalid configurations previously passed through now fail locally; existing
  out-of-contract Collection responses fail validation. Model-specific native
  maxima remain server-validated, and defaults and optional-null handling are unchanged.

## 0.9.0

- Raised native reranking output and candidate limits to 1000, matching the
  server's Query size, dense KNN k, and Bayesian candidate limits. Fetch and List
  also support 1000 on the pinned server contract; List's default remains 100.
- Added explicit null support for POST List size, pageToken, and filter, including
  public list/listSafe routing and pagination. Existing GET inputs, defaults,
  server-side validation, and error classification retain their behavior.
- Updated native embedding and reranking examples for unindexed stored string
  paths, with coverage for nested JSON, partial updates, projection, and source
  validation. Legacy indexed sources and managedEmbedding inputs remain supported.
- Documented query result spooling without an aggregate 64 MiB result limit,
  Fetch's retained 64 MiB per-node JSON budget, and HTTP 503 on shared temporary
  storage admission failure. Rerank text budgets and facet limits are unchanged.
- Updated contribution guidance for manual SDK maintenance and aligned CI with
  the Node 24 publication runtime.
- Clarified that native embedding KNN fields require queryText and reject
  queryVector, matching the corrected OpenAPI description and server behavior.
- Clarified write retries and uncertain outcomes. Default retries include all
  HTTP 5xx responses, including 502/504. Callers that need to reconcile an
  uncertain write before replay must explicitly disable retries.
- Pinned the current OpenAPI to docs `94a7b71613a3bf217a370d5117b3ff6ddfbae851`
  and the read contract to backend `0a54b6ecb483ce7df9677ba2071a491f9f9879c9`.
  Native stored string paths use backend `ff13daf3f4ed40487b2b13522a141265c2f459ab`.
  Server-dependent capabilities require a supporting deployment; source pins and
  SDK publication alone do not establish production rollout.

## 0.8.1

- Standardized feature terminology as native embedding and native reranking in
  documentation, examples, SDK comments, and internal test names.
- Moved the reranking guide to `docs/native-reranking.md`, retaining the old URL
  and section anchors as compatibility links.
- Preserved public symbols, wire fields, configuration keys, legacy error strings,
  and runtime behavior. No API, dependency, default, or limit changes.

## 0.8.0

- Added opt-in Bayesian hybrid search with two unboosted subqueries, optional
  public helper types, and Bayesian scoring support for native reranking.
  Typed subqueries reject nested Bayesian/RRF/Min-Max/L2 fusion and explicit
  boosts, including on Boolean descendants. Free-form queries and server error
  classification remain unchanged.
- Added top-level `candidateSize` serialization. Bayesian without rerank requires
  `1 <= size <= candidateSize <= 100` on the pinned server contract. With rerank,
  omit the top-level field and use `rerank.candidateSize`; its default is unchanged.
  Existing text/KNN/RRF/Min-Max/L2 requests retain their behavior and do not use
  this top-level field. No fusion weights or new defaults are inserted.
  See [Bayesian hybrid search](docs/bayesian-search.md).
- Added native embedding-only vector configuration for Collection creation and
  updates. New code can omit `managedEmbedding` when supplying `embedding`.
  Existing explicit `managedEmbedding: true` inputs, legacy named types/helpers,
  and normalized response metadata remain supported. Dimensions/similarity stay
  inside `embedding`, and explicit false with embedding remains invalid.
  Older servers require the legacy true flag. See [Native embeddings](docs/native-embeddings.md).
- Public vector types reject mixed native/unmanaged settings at compile time,
  matching existing runtime validation for create/update and legacy true inputs.
- Pinned these API additions to backend
  `9072a1bc8925954369a887f558f1eaf387b7ea0e`. Live validation targets
  `dev-aws-apne2-v3`; this pin and validation do not establish production rollout.
- Added automatic `develop` preview publication with unique dev versions,
  source-commit metadata, AWS OIDC smoke authentication, and required deployed
  docsUrl checks. Stable publication still requires a reviewed `main` commit,
  matching tag, and non-prerelease GitHub Release. See [Releasing](RELEASING.md).

## 0.7.0

- Added optional per-query native reranking for `typesafe` / `jev-1.13.0`,
  including nullable defaults, custom criteria, strict option/bounds validation,
  envelope `retrievalScore`, and rerank status metadata. Existing requests,
  search scores, candidate `knn.k`, facets and downloads retain their behavior.
  Applied scores preserve zero and double precision without client reordering.
  Contract pinned to backend `a5e06d49be06d95dc5f4046aeecaf51f8a7733c0`;
  see [Native reranking](docs/native-reranking.md). Source support does not
  establish deployment or a package release.
  Undefined optional composite query members are omitted during scoring-query
  validation consistently with JSON serialization; present composites retain
  the server's precedence.

- Expanded fixed text analyzer presets from 16 to 49, pinned to backend PR #437
  merge `55d888299fee44466326a9db8016af9811ade13b`. The shared closed enum
  covers types and request/response validation. Existing names, lowercase
  selection, omitted server default, empty lists, ordering, and serialization
  remain unchanged. See [Analyzer](docs/models/analyzer.md) for the full list,
  text/keyword distinction, and Lucene-only language extensions.
- Qdrant payload schema objects now reject unsupported field options instead
  of silently dropping them. Type-only text mapping retains the server default;
  use the native SDK for LambdaDB analyzer presets.
- Source alignment does not establish dev/production deployment or publication.

## 0.6.0

Keyword facets and expanded text analyzers. Intended npm channel: `latest`.

- Added keyword facets to `query` and `querySafe`, including public
  `FacetRequest`, `FacetBucket`, and `FacetResult` types. Omit `query` to match
  all documents; use query-level `size: 0` for counts without document hits.
  Facet buckets remain available after automatic `docsUrl` downloads.
- Facet bucket `size` accepts 1–100; omission or null uses the server default
  of 10. Requests with more than five fields or `size: 0` without a facet fail
  locally before network I/O. Facet counts use JavaScript Number and cannot
  represent every integer above `Number.MAX_SAFE_INTEGER` exactly.
- Facets require a server deployment containing the feature and newly built
  keyword indexes. Reinsert existing data into a new Collection; partial
  updates, segment merging, and old Tags do not migrate the index format.
- Pinned the facet source contract to docs
  `899092420ff801cfcb3b693b1ba273be7ac1f1ef` and backend
  `8da50bcd0b5a3c781ffccd7f01fb07ed0510dd30`. See
  [keyword facets](docs/keyword-facets.md) for semantics and live validation.
- Expanded the closed text analyzer enum from four to sixteen names, adding
  `chinese`, `cjk`, `arabic`, `french`, `german`, `hindi`, `indonesian`,
  `italian`, `portuguese`, `russian`, `spanish`, and `turkish`. TypeScript inputs
  and Zod request/response validation share the expanded list. Omission, empty
  arrays, ordering, and existing names retain their behavior. Use unique analyzer
  names: the current server rejects duplicates with HTTP 400. The SDK preserves
  the caller's list without silently deduplicating it.
- Pinned the analyzer-only [source contract](docs/OPENAPI_UPDATE.md#openapi-spec)
  to docs `3bda642f2e7f4f26432f1dfdcb076f656d50f873` and backend PR #417.
  This does not establish deployment or a published SDK version.
- Verified duplicate-analyzer rejection against backend source
  `335cb16fcef5d7b8d60f88c84f2ce2cf87f96939` and the development endpoint.

## 0.5.1

- Fixed large Query, Fetch, and List results failing with
  `Unexpected document payload shape from URL`. The shared downloader now
  accepts the JSON arrays returned by the server, including ordinary and Safe
  methods, GET/POST List, and document pagination. Existing `{ docs: [...] }`
  payloads, request options, error handling, and authentication isolation are
  preserved; API credentials are not forwarded to signed download URLs.
- Added regression coverage and a required live release smoke test that verifies
  actual large-result downloads, full document contents, and temporary
  Collection cleanup.

The download payload was verified against [server revision
`d1a76659884a9ed09283a0b2e2989897dc799247`](https://github.com/lambdadb/lambdadb/blob/d1a76659884a9ed09283a0b2e2989897dc799247/runtime-aws/src/main/java/ai/lambdadb/service/queryexecutor/QueryCoordinatorService.java#L280-L301).
The pinned OpenAPI contract remains
`c44180406c05b1a9043d8516e7c7f60df91fc9a7`.

## 0.5.0

Aligned with [docs c441804](https://github.com/lambdadb/docs/blob/c44180406c05b1a9043d8516e7c7f60df91fc9a7/reference/api/openapi.json)
and [server PR #405](https://github.com/lambdadb/lambdadb/pull/405), merged as
`d1a76659884a9ed09283a0b2e2989897dc799247`. The pinned contract is
`c44180406c05b1a9043d8516e7c7f60df91fc9a7`, reviewing `c8495bf..c441804`.
These source revisions do not establish deployment in a target environment.

- **Breaking:** Branch creation accepts only `BranchSource`, in both TypeScript
  inputs and runtime validation (`create` / `createSafe`). Replace Tag sources
  with the intended source Branch. Omitting source still selects `main`, and
  Branch `asOf` support is unchanged. Tag creation continues to accept Branch
  or Tag sources; Alias sources and Tag `asOf` remain invalid.
- Branch create/list responses now require nullable `parentBranch`, with
  exported `ParentBranchDetails` containing `branchId` and `name`. Update mocks
  to include this field. It records the direct source even for empty Branches
  or ancestor snapshots selected by `asOf`; `main` and records without a parent
  return `null`. Parent deletion or name reuse does not alter this metadata.
- Existing nullable snapshot fields, Date conversion, synchronous ref/source
  helpers, and Promise-based ordinary / Safe lifecycle paths are preserved.
  There is no synchronous network API.
- Promotes the RC1–RC3 Data Versioning work to the stable `0.5.0` package:
  ref lifecycle, ref-scoped reads, Branch writes, retention, signed bulk uploads,
  collection metadata, and typed HTTP errors. See the RC entries below for the
  cumulative changes from stable `0.4.3`.
- Updated the Qdrant live smoke test to exercise supported filtered scrolling
  after data commits; numeric point offsets remain unsupported.

## 0.5.0-rc.3 - 2026-09-15

Aligned with [the pinned OpenAPI contract](https://github.com/lambdadb/docs/blob/c8495bf47cd8918cfd546b4742823fd4cf3d0814/reference/api/openapi.json)
at `c8495bf47cd8918cfd546b4742823fd4cf3d0814`, reviewing `b171ff0..c8495bf`.
This records the source contract, not deployment evidence.

- Replaced `RefDetails` with separate `BranchDetails`, `TagDetails`, and
  `SnapshotDetails`. Branches expose required nullable `headSnapshot` and
  `parentSnapshot`; migrate `branch.snapshotId` to
  `branch.headSnapshot?.snapshotId`. The parent is fixed fork metadata. Tags
  retain a non-null `snapshotId` and add `snapshotCommittedAt`. All facade
  timestamps are `Date`, including nested snapshot commit times; wire model
  timestamps remain numeric milliseconds. Update response mocks accordingly.
- Bulk completion `type` is now an optional string and stays omitted when not
  supplied. Automatic uploads retain the required JSON Content-Type header,
  signed headers, and completion type from the upload-info response.
- Corrected schema-update guidance to allow nested additions at any depth while
  preserving existing fields and settings. Existing serialization is unchanged.
- Corrected Alias deletion guidance and live tests: referenced Branch/Tag
  deletion returns `CatalogConflictError` (409); delete or retarget all Aliases
  first. Existing error mapping and no automatic 409 retry remain unchanged.
- Verified existing Query/Fetch validation: `consistentRead: true` accepts
  direct Branch refs and implicit main, and rejects Tag/Alias refs.
- Updated development-only dependency resolutions through PR #21; runtime
  dependency requirements are unchanged.

## 0.5.0-rc.2 - 2026-09-09

Aligned with LambdaDB docs PR #56 at contract revision
`b171ff0a408bbeb024535941b83b861d205a829f`
(`reference/api/openapi.json`), reviewing `a52ce19..b171ff0`. This pins the
source contract and does not establish deployment or general availability.

### Added

- Added `CatalogConflictError`, `PayloadTooLargeError`, `BadGatewayError`,
  `ServiceUnavailableError`, and `GatewayTimeoutError` for the newly documented
  `409`, `413`, `502`, `503`, and `504` responses. Every `LambdaDBError` exposes
  the optional `retryAfter` response header; the existing retry engine honors
  it when retrying `429` responses.

### Changed

- Public operation error unions and standalone function return types now
  explicitly include the mapped Gateway error classes. Collection update/delete
  declare `CatalogConflictError`; create retains `ResourceAlreadyExistsError`.
- Collection create/update now reject empty `indexConfigs`. Metadata tag values
  reject Unicode whitespace-only strings using the server's Java
  `String.isBlank` character set.
- Collection PATCH inputs may include `null` as an unchanged field only when at
  least one other supported field is non-null. Supplied tags replace the map,
  `{}` clears it, and `""` clears the description.
- `DeleteDocsInput` now requires exactly one of `ids` or `filter`;
  `partitionFilter` can only narrow one of those selectors. Unknown JSON body
  fields are rejected before sending rather than silently discarded.
- Clarified that Collection statistics describe the default `main` Branch,
  consistent reads overlay eligible non-bulk pending writes, page tokens are
  positions rather than Snapshot pins, and presigned create-only PUT failures
  require a fresh upload URL instead of an automatic retry.
- Documented the pinned server restriction that rejects additions below an
  existing object schema field; the SDK leaves this state-dependent check to
  the API while requiring a nonempty complete schema map.

### Migration from 0.5.0-rc.1

- Empty `indexConfigs` now fails validation on Collection create/update and
  full Collection responses. Supply at least one indexed field; update mocks
  returning an empty schema. On PATCH, omit `indexConfigs` to retain the schema.
- Metadata tag values must not be blank under Java `String.isBlank` semantics.
  Replace whitespace-only values with meaningful text or remove the tag.
- PATCH fields now accept `null` as a no-op, but an empty or all-null PATCH is
  invalid. Send at least one non-null field. Use `tags: {}` to clear tags and
  `description: ""` to clear the description; `null` does not clear either.
- Document delete types and runtime validation now require exactly one of
  `ids` or `filter`. Split requests that supply both, and provide one selector
  when using `partitionFilter`. An empty filter is an intentional broad delete.
- Unknown top-level JSON request fields now fail validation instead of being
  silently stripped. Remove unsupported fields from request envelopes; custom
  document fields inside `docs` remain supported.
- A bulk-upsert completion request that omits `type` now explicitly sends
  `application/json`. For JSON Lines uploads, preserve the upload-info `type`.
- Collection update/delete HTTP `409` now maps to `CatalogConflictError`.
  Gateway `413`, `502`, `503`, and `504` map to the new concrete classes rather
  than a generic fallback. Update exact-class or `error.name` checks;
  `instanceof LambdaDBError` remains supported. Operation error unions now
  explicitly include these alternatives; create `409` remains
  `ResourceAlreadyExistsError`.

No public method, model field, or package export path is removed in RC2.
Timestamp types and successful HTTP statuses are unchanged from RC1.
For migration from stable `0.4.3`, also apply the breaking changes below;
RC2's nonempty-schema requirement supersedes RC1's allowance for `{}`.
Branches and Tags remain Collection-scoped and do not replace cross-Collection
source cloning.

## 0.5.0-rc.1 - 2026-09-04

Implemented against LambdaDB docs PR #56 at contract revision
`a52ce19f5a1ce5ad3a30a55a5560e4591f0be9fa` (OpenAPI `1.1.1`). This source
revision is implementation evidence, not deployment evidence.

### Added

- Collection-scoped Branch, Tag, and Alias create/list/delete lifecycle APIs,
  plus Alias retargeting and `*Safe` variants.
- Discriminated `ReadRef`, `RefSource`, and `AliasTarget` unions and validated
  `branchRef`, `tagRef`, `aliasRef`, `branchSource`, `tagSource`,
  `branchTarget`, and `tagTarget` helpers.
- Ref-scoped Query, Fetch, GET List, and extended List behavior. Document page
  iterators and list-all helpers preserve the selected ref on every page.
- Branch-scoped Upsert, Update, Delete, and Bulk Upsert writes.
- Collection description, metadata tags, default Branch, and snapshot
  retention fields.
- Server-signed bulk-upload header forwarding and a separate `transferClient`
  for unauthenticated presigned uploads and out-of-line result downloads. Safe
  bulk uploads return payload serialization failures through `Result`.
- Package-root exports for Data Versioning types, helpers, lifecycle clients,
  and the pinned `DATA_VERSIONING_CONTRACT_REVISION`.
- Concrete read-ref error mapping: a dangling Alias target returns
  `BadRequestError` (HTTP `400`), while a ref that does not exist returns
  `ResourceNotFoundError` (HTTP `404`).

### Breaking changes from 0.4.3

- `CreateCollectionInput.indexConfigs` is now required, matching the current
  contract. Pass an explicit index configuration record, including `{}` when
  an empty configuration is valid for the target API.
- Removed `sourceProjectName`, `sourceCollectionName`, `sourceDatetime`, and
  `sourceProjectApiKey` from `CreateCollectionInput`. There are no direct
  replacements in the current Collection create contract. Data Versioning
  Branches and Tags operate within one existing Collection and are not a direct
  replacement for cross-collection source creation.
- Removed `sourceProjectName`, `sourceCollectionName`,
  `sourceCollectionVersionId`, and `collectionStatus` from
  `CollectionResponse`. Read `description`, `tags`, `defaultBranchName`, and
  `snapshotRetentionInDays` from the current response instead where relevant.
- `CollectionResponse.createdAt`, `updatedAt`, and `dataUpdatedAt` wire values
  changed from Unix seconds to Unix milliseconds. The collection-scoped facade
  continues to return `Date`, but now constructs it directly from the
  millisecond value. `dataUpdatedAt` is optional when no data update exists;
  `CollectionResponseWithDates.createdAt` and `updatedAt` are now required.
- `LambdaDBClient.createCollection()` now returns the current create response
  shape (`collectionName`, `description`, `tags`, `defaultBranchName`,
  `snapshotRetentionInDays`, and `createdAt`) rather than a full
  `CollectionResponse`; `createdAt` is a `Date` in the facade result.
- `CollectionHandle.update()` and `updateSafe()` now return collection
  timestamps as `Date`, consistent with Get and List. The Update input no
  longer requires `indexConfigs`; it requires at least one of `indexConfigs`,
  `description`, `tags`, or `snapshotRetentionInDays`.
- Collection create accepts only HTTP `201` as success instead of `202`.
  Collection delete accepts only HTTP `200` instead of `202`. Update mock
  servers and custom transports accordingly.
- `GetBulkUpsertDocsResponse.headers` is now required and must be forwarded to
  the presigned PUT. Its `type`, `httpMethod`, and `sizeLimitBytes` fields must
  also be present in the server response instead of being filled by SDK-side
  defaults. `BulkUpsertInput` adds the server-returned `type` and the optional
  write `branch`; low-level callers should preserve both values from the
  upload-info flow.

No package export path was removed or renamed. Existing package-root and
document operation methods remain available; Data Versioning extends their
inputs with optional ref or Branch selectors.
