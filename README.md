# search-syntax

[![npm version](https://badge.fury.io/js/search-syntax.svg)](https://www.npmjs.com/package/search-syntax)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

A search syntax parser similar to GitHub, Shopify, and Gmail. Converts human-readable search queries into filter objects compatible with database query builders.

## Installation

Requires Node.js 24 or later. This package is ESM-only.

```bash
npm install search-syntax
# or
pnpm add search-syntax
# or
yarn add search-syntax
```

## Migrating to v5

Use Node.js 24 or later. CI covers Node.js 24 and 26. The package continues
to expose only the native ESM entry point.

Change existing timestamp fields from `type: "date"` to `type: "datetime"` to keep
receiving JavaScript `Date` values and time ranges. Use `type: "date"` for
calendar dates such as due dates. They now produce `YYYY-MM-DD` strings.

## Migrating to v4

Version 4 upgrades Chevrotain to version 13 and
publishes native ESM JavaScript and TypeScript declarations without bundling.
Chevrotain no longer depends on Lodash, and search-syntax's own `lodash-es`
dependency now requires version 4.18.1 or later to include the security fixes.

Replace `require("search-syntax")` with `import { parse } from "search-syntax"`.
CommonJS applications can use asynchronous `import("search-syntax")` instead.
TypeScript applications should use ESM with `NodeNext` module resolution, or
`Bundler` resolution when using a bundler.

The `parse(query, options)` calling convention and search syntax are unchanged.
Its default result type now uses `unknown` instead of `any`; supply a document
type (for example, `parse<{ id: number }>(query)`) or narrow untyped field values
before using them. Applications using the exported `SearchSyntaxParser`,
`searchSyntaxParser`, or CST types should also account for these upstream changes:

- The inherited `computeContentAssist()` and `getNextPossibleTokenTypes()` methods
  have been removed.
- Unavailable token and CST locations now use `-1` instead of `NaN`. Update direct
  location checks such as `Number.isNaN(token.startOffset)` to
  `token.startOffset === -1`.
- Parser DSL types are stricter; custom parser extensions may need type updates.

See the [Chevrotain migration notes](https://chevrotain.io/docs/changes/BREAKING_CHANGES.html)
and [changelog](https://chevrotain.io/docs/changes/CHANGELOG.html) for details.

## Development

Use Node.js 24.21.0 or later and the pnpm version pinned in `package.json` for
development.

`pnpm build` compiles with TypeScript 7 and generates the CST declarations.
`pnpm lint`, `pnpm test:coverage`, and `pnpm test:package` check the source and
published entry point.

TypeScript 7 currently has no JavaScript compiler API. Following the
[official side-by-side setup](https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/#running-side-by-side-with-typescript-6-0),
`@typescript/native` provides TypeScript 7's `tsc`, while the `typescript` alias
provides the TypeScript 6 API required by typescript-eslint, ts-jest, and TypeDoc.
The compatibility package is only a development dependency.

## Quick Start

```typescript
import { parse } from "search-syntax";

// Simple field search
parse("status:active");
// => { status: "active" }

// Comparison operators
parse("count:>5");
// => { count: { $gt: 5 } }

// Multiple values (comma-separated)
parse("id:1,2,3", { fields: { id: { type: "number" } } });
// => { id: { $in: [1, 2, 3] } }

// Logical operators
parse("status:active OR status:pending");
// => { $or: [{ status: "active" }, { status: "pending" }] }
```

## Syntax Reference

### Field Search

Search for specific field values using `field:value` syntax:

```typescript
parse("name:john");           // { name: "john" }
parse('author:"John Doe"');   // { author: "John Doe" }
parse("count:42");            // { count: 42 }
parse("active:true");         // { active: true }
parse("date:2024-01-01");     // { date: Date }
parse("created:2024", { fields: { created: { type: "datetime" } } });
// { created: { $gte: Date, $lte: Date } } for the full year
parse("image:null");          // { image: null }
```

### Comparison Operators

| Operator | Description | Example |
|----------|-------------|---------|
| `:` | Equal | `count:5` |
| `:>` | Greater than | `count:>5` |
| `:>=` | Greater than or equal | `count:>=5` |
| `:<` | Less than | `count:<5` |
| `:<=` | Less than or equal | `count:<=5` |

```typescript
parse("price:>100");   // { price: { $gt: 100 } }
parse("age:>=18");     // { age: { $gte: 18 } }
parse("stock:<10");    // { stock: { $lt: 10 } }
parse("rating:<=5");   // { rating: { $lte: 5 } }
```

### Calendar dates

Fields with `type: "date"` accept valid `YYYY-MM-DD` dates. Literal dates stay
unchanged in every timezone. Comparisons also accept relative days, weeks,
months and years (`d`, `w`, `M`, `y`) as strings. Hours, timestamps and partial dates are rejected.

```typescript
const options = { fields: { due: { type: "date" } }, timezone: "+05:45" } as const;
parse("due:2028-02-29", options);
// => { due: "2028-02-29" }
parse("due:>=-1d", options);
// => { due: { $gte: "-1d" } }
```

### Timestamps

Fields configured with `type: "datetime"` accept `YYYY`, `YYYY-MM`, `YYYY-MM-DD`, and ISO datetimes. Date values without an explicit offset are parsed in the system timezone by default, or in the configured user `timezone`. Comparisons also accept relative offsets. The parser preserves these strings so the query executor can choose a consistent reference time.

```typescript
parse("created:>=-7d", {
  fields: { created: { type: "datetime" } },
});
// => { created: { $gte: "-7d" } }

parse("created:2024-01,2024-02", {
  fields: { created: { type: "datetime" } },
});
// => { $or: [
//   { created: { $gte: Date, $lte: Date } },
//   { created: { $gte: Date, $lte: Date } }
// ] }

parse("created:2024-01-15", {
  fields: { created: { type: "datetime" } },
  timezone: "Asia/Shanghai",
});
// => { created: {
//   $gte: Date("2024-01-14T16:00:00.000Z"),
//   $lte: Date("2024-01-15T15:59:59.999Z")
// } }
```

Offsets have a maximum magnitude of 2,147,483,647. Relative offsets use `[+|-]number + unit` in comparison expressions. Omitting the sign adds the offset to the current time, so `created:>=1h` means one hour from now. Supported units are `s`, `m`, `h`, `d`, `w`, `M`, and `y`; `m` means minute and `M` means month. Long units such as `seconds`, `minutes`, or `weeks` are not supported. Direct field searches such as `created:-1w` are not supported.

Direct field searches for date precision values use inclusive ranges: `created:2024-01-15` matches that day, `created:2024-01` matches that month, and `created:2024` matches that year.

Absolute dates in comparisons are aligned to range boundaries. `>=` and `<` use the start boundary, while `>` and `<=` use the end boundary.

**Migration from 5.1** — Resolve relative comparison strings before executing the filter. The parser no longer reads the clock or rounds offsets to unit boundaries. The `timezone` option still applies to absolute dates and local timestamps.

### Multiple Values

Comma-separated values create an `$in` query for non-datetime fields. Array fields use `$contains`, and datetime fields use `$or` so date precision values can expand to ranges:

```typescript
parse("status:active,pending,draft");
// => { status: { $in: ["active", "pending", "draft"] } }

parse("tags:vue,react", {
  fields: { tags: { type: "string", array: true } }
});
// => { tags: { $contains: ["vue", "react"] } }

parse("created:2024-01,2024-02", {
  fields: { created: { type: "datetime" } }
});
// => { $or: [
//   { created: { $gte: Date, $lte: Date } },
//   { created: { $gte: Date, $lte: Date } }
// ] }
```

### Wildcard Search

Wildcard values are preserved as literal strings by default. For string fields configured with `prefix: true`, a trailing `*` becomes a `$prefix` search:

```typescript
parse("name:john*");
// => { name: "john*" }

parse("name:john*", {
  fields: { name: { type: "string", prefix: true } }
});
// => { name: { $prefix: "john" } }
```

### Logical Operators

| Operator | Description |
|----------|-------------|
| (space) or `AND` | Logical AND |
| `OR` | Logical OR |
| `-` or `NOT` | Negation |

```typescript
// AND (implicit)
parse("status:active featured:true");
// => { $and: [{ status: "active" }, { featured: true }] }

// AND (explicit)
parse("status:active AND featured:true");
// => { $and: [{ status: "active" }, { featured: true }] }

// OR
parse("status:active OR status:draft");
// => { $or: [{ status: "active" }, { status: "draft" }] }

// NOT
parse("-status:archived");
// => { $not: { status: "archived" } }

parse("NOT status:archived");
// => { $not: { status: "archived" } }
```

### Grouping with Parentheses

```typescript
parse("category:books AND (status:active OR status:featured)");
// => {
//   $and: [
//     { category: "books" },
//     { $or: [{ status: "active" }, { status: "featured" }] }
//   ]
// }
```

### Nested Fields

Use dot notation for nested field access:

```typescript
parse("user.profile.name:john");
// => { user: { profile: { name: "john" } } }
```

### Global Search

Terms without field names search across all fields marked as `searchable`:

```typescript
parse("hello", {
  fields: {
    title: { type: "string", searchable: true },
    description: { type: "string", searchable: true },
  }
});
// => { $or: [{ title: "hello" }, { description: "hello" }] }
```

### Errors

Empty input returns `null`. Invalid query structure throws `ParseError`, global search without a matching searchable field throws `NoSearchableFieldsError`, and unsupported explicit field values throw `UnsupportedSyntaxError`. `UnsupportedSyntaxError` includes the field and raw value when available:

```typescript
parse("");
// => null

parse("count:abc", {
  fields: { count: { type: "number" } }
});
// throws UnsupportedSyntaxError

parse("created:-1w", {
  fields: { created: { type: "datetime" } }
});
// throws UnsupportedSyntaxError
```

## Configuration

### ParseOptions

| Option | Type | Description |
|--------|------|-------------|
| `fields` | `Record<string, FieldOptions>` | Field definitions for type coercion |
| `aliases` | `Record<string, string>` | Field name aliases |
| `timezone` | `string` | IANA timezone or fixed offset, e.g. `Asia/Shanghai` or `+05:45`. Defaults to the system timezone |

### FieldOptions

| Option | Type | Description |
|--------|------|-------------|
| `type` | `"string" \| "number" \| "boolean" \| "date" \| "datetime"` | Data type for coercion |
| `array` | `boolean` | Whether the field contains an array |
| `searchable` | `boolean` | Include in global search |
| `fulltext` | `boolean` | Use `$fulltext` for string equality searches |
| `prefix` | `boolean` | Use `$prefix` for trailing `*` searches on string fields |

### Example with Full Configuration

```typescript
import { parse } from "search-syntax";

const filter = parse("john tag:typescript,react created:>2024-01-01", {
  fields: {
    name: { type: "string", searchable: true },
    tag: { type: "string", array: true },
    created: { type: "datetime" },
  },
  aliases: {
    author: "createdBy",
  },
});
```

## Output Format

The parser produces filter objects with the following operators:

### Comparator Operators

| Operator | Description |
|----------|-------------|
| `$eq` | Equal to |
| `$gt` | Greater than |
| `$gte` | Greater than or equal |
| `$lt` | Less than |
| `$lte` | Less than or equal |
| `$in` | Value in array |
| `$contains` | Array contains values |
| `$fulltext` | Full-text string search |
| `$prefix` | Prefix string search |

### Logical Operators

| Operator | Description |
|----------|-------------|
| `$and` | Logical AND |
| `$or` | Logical OR |
| `$not` | Logical NOT |

## Advanced Usage

### Custom CST Visitor

For advanced use cases, you can use the parser and visitor directly:

```typescript
import {
  searchSyntaxLexer,
  searchSyntaxParser,
  SearchSyntaxCstVisitor,
} from "search-syntax";

const tokens = searchSyntaxLexer.tokenize("status:active");
searchSyntaxParser.input = tokens.tokens;
const cst = searchSyntaxParser.query();

const visitor = new SearchSyntaxCstVisitor({
  fields: { status: { type: "string" } }
});
const filter = visitor.visit(cst);
```

## TypeScript Support

Full TypeScript support with generic types:

```typescript
interface User {
  name: string;
  age: number;
  active: boolean;
}

const filter = parse<User>("age:>18 active:true");
// filter is typed as Filter<User>
```

## License

MIT
