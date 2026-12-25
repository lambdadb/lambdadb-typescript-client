/*
 * Maintained manually following docs/OPENAPI_UPDATE.md.
 */

import * as z from "zod/v3";
import { remap as remap$ } from "../../lib/primitives.js";
import { nullToUndefined, safeParse } from "../../lib/schemas.js";
import { Result as SafeParseResult } from "../../types/fp.js";
import { SDKValidationError } from "../errors/sdkvalidationerror.js";
import * as models from "../index.js";
import { hasRerankScoringQuery } from "../rerank.js";

export type FacetRequest = {
  /** Maximum buckets to return (1–100). Omitted or null uses the server default of 10. */
  size?: number | null | undefined;
};
export type FacetBucket = { value: string; count: number };
export type FacetResult = { buckets: Array<FacetBucket> };

export type QueryCollectionRequestBody = {
  /**
   * Number of documents to return. The server supports up to 1000 documents.
   */
  size?: number | undefined;
  /** Explicit Bayesian candidate budget without rerank: size <= candidateSize <= 1000. Use rerank.candidateSize with rerank instead. */
  candidateSize?: number | undefined;
  /**
   * Return `subqueryScores`, the retrieval score of each hybrid subquery, with every document. Requires a top-level hybrid query (rrf, bayesian, mm, or l2); the server rejects true for other queries with HTTP 400. Omitted, null, or false returns no subquery scores. Does not change which documents are returned, their order, or their other scores.
   */
  includeSubqueryScores?: boolean | null | undefined;
  /**
   * Query object. BayesianQuery provides an optional typed top-level hybrid query.
   * For native embedding vector fields, use knn.queryText or ordered knn.queryInputs parts ({ type: "text" | "image", value }); knn.queryVector skips inference. For caller-provided vector fields, use knn.queryVector. Each KNN query requires exactly one non-null queryText, queryInputs or queryVector.
   * A `substring` clause, `{ substring: { field, value, ignoreCase } }`, matches documents whose text field (created with `substringIndex: true`) contains `value` exactly; it is accepted in any clause position and never contributes to the score.
   */
  query?: { [k: string]: any } | undefined;
  facets?: Record<string, FacetRequest> | undefined;
  /** Optional per-query native reranking. Omitted or null preserves retrieval behavior. */
  rerank?: models.RerankConfig | null | undefined;
  /**
   * Overlay eligible inherited and own pending writes on the selected Branch's committed snapshot; ordinary Branch reads use only the snapshot. Allowed when ref selects a Branch directly or an Alias that currently targets a Branch; the server resolves the Alias when the request is admitted. Tag reads and reads through an Alias that targets a Tag already include eligible fixed inherited writes, but reject true with HTTP 400. Pending bulk imports are excluded until a background build materializes them, and an oversized eligible pending overlay can return HTTP 429.
   */
  consistentRead?: boolean | undefined;
  /**
   * If your application need to include vector values in the response, set includeVectors to true.
   */
  includeVectors?: boolean | undefined;
  /**
   * List of field name, sort direction pairs.
   */
  sort?: Array<{ [k: string]: any }> | undefined;
  /**
   * An object to specify a list of field names to include and/or exclude in the result.
   */
  fields?: models.FieldsSelectorUnion | undefined;
  partitionFilter?: models.PartitionFilter | undefined;
  /** Read target. Omitting it reads from main. */
  ref?: models.ReadRef | undefined;
};

export type QueryCollectionRequest = {
  /**
   * Collection name.
   */
  collectionName: string;
  requestBody: QueryCollectionRequestBody;
};

export type QueryCollectionDoc = {
  /**
   * Collection name.
   */
  collection: string;
  /**
   * Final ranking score: evaluation score in [0,1] when rerank is applied, otherwise retrieval score.
   */
  score?: number | undefined;
  /** Original retrieval/fusion score, outside doc; present only when rerank is applied. */
  retrievalScore?: number | undefined;
  /**
   * Score that each hybrid subquery gave the document before fusion, in request order; present only when includeSubqueryScores is true.
   * Null means the document is outside the candidates retrieved for that subquery, not that it does not match; zero is a computed score. Scales differ between subqueries.
   */
  subqueryScores?: Array<number | null> | undefined;
  doc: { [k: string]: any };
};

/**
 * Documents selected by query.
 */
export type QueryCollectionResponse = {
  /** Present only for requests using reranking. */
  rerank?: models.RerankResponse | undefined;
  facets?: Record<string, FacetResult> | undefined;
  /**
   * Elapsed time in milliseconds.
   */
  took: number;
  /**
   * Maximum final returned score, including zero; omitted for empty rerank results.
   */
  maxScore?: number | undefined;
  /**
   * Total number of documents returned.
   */
  total: number;
  /**
   * List of documents.
   */
  docs: Array<QueryCollectionDoc>;
  /**
   * Whether the list of documents is included.
   */
  isDocsInline: boolean;
  /**
   * Optional download URL for the list of documents.
   */
  docsUrl?: string | undefined;
};

/** @internal */
export type QueryCollectionRequestBody$Outbound = {
  size?: number | undefined;
  candidateSize?: number | undefined;
  includeSubqueryScores?: boolean | null | undefined;
  query?: { [k: string]: any } | undefined;
  facets?: Record<string, FacetRequest> | undefined;
  /** Optional per-query native reranking. Omitted or null preserves retrieval behavior. */
  rerank?: models.RerankConfig | null | undefined;
  consistentRead: boolean;
  includeVectors: boolean;
  sort?: Array<{ [k: string]: any }> | undefined;
  fields?: models.FieldsSelectorUnion$Outbound | undefined;
  partitionFilter?: models.PartitionFilter$Outbound | undefined;
  ref?: models.ReadRef | undefined;
};

/** @internal */
export const QueryCollectionRequestBody$outboundSchema: z.ZodType<
  QueryCollectionRequestBody$Outbound,
  z.ZodTypeDef,
  QueryCollectionRequestBody
> = z.object({
  size: z.number().int().optional(),
  candidateSize: z.number().int().optional(),
  includeSubqueryScores: z.boolean().nullable().optional(),
  query: z.record(z.any()).optional(),
  facets: z.record(z.object({
    size: z.number().int().min(1).max(100).nullable().optional(),
  }).strict()).refine((facets) => Object.keys(facets).length <= 5, {
    message: "At most five facet fields may be requested",
  }).optional(),
  rerank: models.RerankConfig$outboundSchema.nullable().optional(),
  consistentRead: z.boolean().default(false),
  includeVectors: z.boolean().default(false),
  sort: z.array(z.record(z.any())).optional(),
  fields: models.FieldsSelectorUnion$outboundSchema.optional(),
  partitionFilter: models.PartitionFilter$outboundSchema.optional(),
  ref: models.ReadRef$schema.optional(),
}).strict().superRefine((value, context) => {
  if (value.rerank != null) {
    const size = value.size ?? 10;
    const candidateSize = value.rerank.candidateSize ?? Math.max(50, size);
    if (size < 1 || size > 1000 || candidateSize < size) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "rerank requires 1 <= size <= candidateSize <= 1000",
        path: ["rerank", "candidateSize"],
      });
    }
    if (value.sort !== undefined) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "rerank cannot be combined with sort",
        path: ["sort"],
      });
    }
    if (!hasRerankScoringQuery(value.query)) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "rerank requires a scoring retrieval query",
        path: ["query"],
      });
    }
  }
  if (value.size === 0 && Object.keys(value.facets ?? {}).length === 0) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      message: "size: 0 requires at least one facet",
      path: ["facets"],
    });
  }
  if (value.consistentRead && value.ref?.kind === "tag") {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      message: "consistentRead is supported only for Branch reads or an Alias that targets a Branch",
      path: ["consistentRead"],
    });
  }
});

export function queryCollectionRequestBodyToJSON(
  queryCollectionRequestBody: QueryCollectionRequestBody,
): string {
  return JSON.stringify(
    QueryCollectionRequestBody$outboundSchema.parse(queryCollectionRequestBody),
  );
}

/** @internal */
export type QueryCollectionRequest$Outbound = {
  collectionName: string;
  RequestBody: QueryCollectionRequestBody$Outbound;
};

/** @internal */
export const QueryCollectionRequest$outboundSchema: z.ZodType<
  QueryCollectionRequest$Outbound,
  z.ZodTypeDef,
  QueryCollectionRequest
> = z.object({
  collectionName: z.string(),
  requestBody: z.lazy(() => QueryCollectionRequestBody$outboundSchema),
}).transform((v) => {
  return remap$(v, {
    requestBody: "RequestBody",
  });
});

export function queryCollectionRequestToJSON(
  queryCollectionRequest: QueryCollectionRequest,
): string {
  return JSON.stringify(
    QueryCollectionRequest$outboundSchema.parse(queryCollectionRequest),
  );
}

/** @internal */
export const QueryCollectionDoc$inboundSchema: z.ZodType<
  QueryCollectionDoc,
  z.ZodTypeDef,
  unknown
> = z.object({
  collection: z.string(),
  score: nullToUndefined(z.number().optional()),
  retrievalScore: nullToUndefined(z.number().optional()),
  subqueryScores: nullToUndefined(z.array(z.number().nullable()).optional()),
  doc: z.record(z.any()),
});

export function queryCollectionDocFromJSON(
  jsonString: string,
): SafeParseResult<QueryCollectionDoc, SDKValidationError> {
  return safeParse(
    jsonString,
    (x) => QueryCollectionDoc$inboundSchema.parse(JSON.parse(x)),
    `Failed to parse 'QueryCollectionDoc' from JSON`,
  );
}

/** @internal */
export const QueryCollectionResponse$inboundSchema: z.ZodType<
  QueryCollectionResponse,
  z.ZodTypeDef,
  unknown
> = z.object({
  rerank: nullToUndefined(models.RerankResponse$inboundSchema.optional()),
  took: z.number().int(),
  maxScore: nullToUndefined(z.number().optional()),
  total: z.number().int(),
  docs: z.array(z.lazy(() => QueryCollectionDoc$inboundSchema)),
  isDocsInline: z.boolean(),
  docsUrl: nullToUndefined(z.string().optional()),
  facets: nullToUndefined(z.record(z.object({
    buckets: z.array(z.object({ value: z.string(), count: z.number().int() })),
  })).optional()),
});

export function queryCollectionResponseFromJSON(
  jsonString: string,
): SafeParseResult<QueryCollectionResponse, SDKValidationError> {
  return safeParse(
    jsonString,
    (x) => QueryCollectionResponse$inboundSchema.parse(JSON.parse(x)),
    `Failed to parse 'QueryCollectionResponse' from JSON`,
  );
}
