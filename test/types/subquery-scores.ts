import type { CollectionHandle, QueryCollectionDoc, QueryCollectionInput } from "@functional-systems/lambdadb";

const query = { rrf: [{ queryString: { query: "body:refund" } }, { knn: { field: "embedding", queryVector: [1, 0], k: 10 } }] };
const requested: QueryCollectionInput = { query, includeSubqueryScores: true };
const unset: QueryCollectionInput = { query, includeSubqueryScores: null };

export async function subqueryScores(collection: CollectionHandle): Promise<Array<number | null> | undefined> {
  const response = await collection.query(requested);
  return response.docs[0]?.subqueryScores;
}

// @ts-expect-error includeSubqueryScores is a boolean.
const text: QueryCollectionInput = { query, includeSubqueryScores: "true" };
declare const hit: QueryCollectionDoc;
// @ts-expect-error An entry is null when the document is outside that subquery's candidates.
const scores: number[] = hit.subqueryScores ?? [];
void [unset, text, scores];
