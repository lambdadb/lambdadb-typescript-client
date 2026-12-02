# IndexConfigsObject

## Example Usage

```typescript
import { IndexConfigsObject } from "@functional-systems/lambdadb/models";

let value: IndexConfigsObject = {
  type: "object",
  objectIndexConfigs: {
    "key": "<value>",
  },
};
```

## Fields

| Field                 | Type                  | Required              | Description           |
| --------------------- | --------------------- | --------------------- | --------------------- |
| `type`                | *"object"*            | :heavy_check_mark:    | N/A                   |
| `description`         | *string* \| `null`   | :heavy_minus_sign:    | Optional explanation of the field, up to 255 characters. See [FieldDescription](../models/indexconfigsunion.md#fielddescription). |
| `objectIndexConfigs`  | Record<string, *any*> | :heavy_check_mark:    | Nested field configurations, keyed by field name; may be empty. Each child takes the settings of its own type and may carry its own `description`. |

The SDK sends nested field configurations unchanged; the server validates each
child by the rules of its type at every depth. It returns HTTP 400 for
`analyzers` on a vector or object child and for `objectIndexConfigs` on a
vector child.