import type { CreateCollectionInput, IndexConfigsUnion } from "@functional-systems/lambdadb";
import type { IndexConfigs, IndexConfigsText } from "@functional-systems/lambdadb/models";

// substringIndex is a text field setting that accepts true, false, or null.
const filterOnly: IndexConfigsText = { type: "text", analyzers: [], substringIndex: true };
const both: IndexConfigsText = { type: "text", analyzers: ["english"], substringIndex: false };
const unset: IndexConfigsText = { type: "text", substringIndex: null };
const create: CreateCollectionInput = {
  collectionName: "tickets",
  indexConfigs: {
    body: filterOnly,
    meta: { type: "object", objectIndexConfigs: { note: { type: "text", substringIndex: true } } },
  },
};
const body = create.indexConfigs["body"];
const read: boolean | null | undefined = body?.type === "text" ? body.substringIndex : undefined;
// @ts-expect-error substringIndex is a boolean.
const numeric: IndexConfigsText = { type: "text", substringIndex: 1 };
// @ts-expect-error Only text fields take substringIndex.
const keyword: IndexConfigs = { type: "keyword", substringIndex: true };
const union: IndexConfigsUnion = both;
void [unset, read, numeric, keyword, union];
