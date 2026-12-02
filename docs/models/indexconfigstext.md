# IndexConfigsText

Use unique analyzer names. The server rejects duplicates with HTTP 400; the SDK
preserves the supplied list without silently deduplicating it.

## Example Usage

```typescript
import { IndexConfigsText } from "@functional-systems/lambdadb/models";

let value: IndexConfigsText = {
  type: "text",
  analyzers: ["chinese", "cjk"],
};
```

## Fields

| Field                                      | Type                                       | Required                                   | Description                                |
| ------------------------------------------ | ------------------------------------------ | ------------------------------------------ | ------------------------------------------ |
| `type`                                     | *"text"*                                   | :heavy_check_mark:                         | N/A                                        |
| `analyzers`                                | [models.Analyzer](../models/analyzer.md)[] | :heavy_minus_sign:                         | Text analyzers applied independently. Omit for the server default `["standard"]`.                                 |
| `description`                              | *string* \| `null`                        | :heavy_minus_sign:                         | Optional explanation of the field, up to 255 characters. See [FieldDescription](../models/indexconfigsunion.md#fielddescription). |
| `substringIndex`                           | *boolean* \| `null`                       | :heavy_minus_sign:                         | Builds an exact substring index for `substring` filter clauses. Set it when the collection is created. |

The SDK leaves omitted `analyzers` out of the request. An empty array does not
select the default. The SDK preserves array order and contents; use unique
lowercase names so the server accepts the configuration. Selecting multiple
analyzers does not enable automatic language detection.

## Substring index

`substringIndex: true` lets `substring` filter clauses name the field; see
[Substring filters](../../README.md#substring-filters). It is allowed on text
fields only, at the top level or inside an object field, and can be enabled
only when the collection is created. The server returns HTTP 400 when an update
adds a new field with `substringIndex: true` or changes it on an existing field. `false` and `null`
mean the same as omitting it, and the SDK sends the value as supplied.

A new text field needs at least one index. `analyzers: []` with
`substringIndex: true` is the filter-only form; `analyzers: []` without it
returns HTTP 400 on collection creation and for fields an update adds. Fields
stored earlier with an empty list stay valid.

```typescript
let filterOnly: IndexConfigsText = {
  type: "text",
  analyzers: [],
  substringIndex: true,
};
```

See [Choose text analyzers](https://docs.lambdadb.ai/guides/collections/choose-text-analyzers)
for Chinese word segmentation, CJK character pairs, and selection tradeoffs.
