import {
  parse,
  type Filter,
  type ParseOptions,
  type QueryCstNode,
  SearchSyntaxCstVisitor,
  SearchSyntaxParser,
  searchSyntaxLexer,
} from "search-syntax";

const options: ParseOptions = { fields: { id: { type: "number" } } };
const filter: Filter<{ id: number }> | null = parse("id:1", options);
const parser = new SearchSyntaxParser();
parser.input = searchSyntaxLexer.tokenize("id:1").tokens;
const cst: QueryCstNode = parser.query();
new SearchSyntaxCstVisitor(options).visit(cst);
void filter;

const deadlines: Filter<{ due: string; created: Date }> | null = parse(
  "due:>=-1d created:2028-02",
  { fields: { due: { type: "date" }, created: { type: "datetime" } } },
);
void deadlines;

const relative: Filter<{ created: Date }> = { created: { $gte: "-7d" } };
void relative;

const timestamp: Filter<{ created: Date }> = { created: "2028-02-29" };
void timestamp;

// @ts-expect-error Timezone selection belongs to the executor.
parse("created:2028-02", { timezone: "UTC" });
