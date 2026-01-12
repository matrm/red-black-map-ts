import {
	RedBlackMap,
	CompareNumbers,
	CompareStrings,
	CompareStringsLocale,
	CompareDates,
	CompareBooleans,
	CompareBigInts,
} from '../src/index.js';

/**
 * Ensure internal classes/enums are NOT exported
 */
// @ts-expect-error: Color is not exported
import { Color } from '../src/index.js';
// @ts-expect-error: RedBlackNode is not exported
import { RedBlackNode } from '../src/index.js';
// @ts-expect-error: MinBound is not exported
import type { MinBound } from '../src/index.js';
// @ts-expect-error: MaxBound is not exported
import type { MaxBound } from '../src/index.js';
// @ts-expect-error: RangeOptions is not exported
import type { RangeOptions } from '../src/index.js';

/**
 * RangeOptions Constraints
 */
{
	const redBlackMap = new RedBlackMap<number, string>(CompareNumbers);
	const redBlackMapUndefinedKeys = new RedBlackMap<number | undefined, string>(CompareNumbers as any);

	// --- Positive Tests (Should compile) ---

	// 1. No options
	redBlackMap.entries();
	redBlackMap.entries({});
	redBlackMap.entries(undefined);

	// 2. Single bounds (all 4 types)
	redBlackMap.entries({ gte: 1 });
	redBlackMap.entries({ gt: 1 });
	redBlackMap.entries({ lte: 10 });
	redBlackMap.entries({ lt: 10 });

	// 3. Lower + Upper bound combinations (all 4 combinations)
	redBlackMap.entries({ gte: 1, lte: 10 });
	redBlackMap.entries({ gte: 1, lt: 10 });
	redBlackMap.entries({ gt: 1, lte: 10 });
	redBlackMap.entries({ gt: 1, lt: 10 });

	// 4. Undefined K with undefined bounds
	redBlackMapUndefinedKeys.entries({ gte: undefined });
	redBlackMapUndefinedKeys.entries({ gt: undefined });
	redBlackMapUndefinedKeys.entries({ lte: undefined });
	redBlackMapUndefinedKeys.entries({ lt: undefined });
	redBlackMapUndefinedKeys.entries({ gte: undefined, lte: undefined });
	redBlackMapUndefinedKeys.entries({ gte: 1, lte: undefined });
	redBlackMapUndefinedKeys.entries({ gte: undefined, lte: 1 });

	// --- Negative Tests (Should NOT compile) ---

	// 1. Explicit undefined for bounds (non-undefined K)
	// @ts-expect-error: undefined is not a valid bound for number type
	redBlackMap.entries({ gte: undefined });
	// @ts-expect-error: undefined is not a valid bound for number type
	redBlackMap.entries({ gt: undefined });
	// @ts-expect-error: undefined is not a valid bound for number type
	redBlackMap.entries({ lte: undefined });
	// @ts-expect-error: undefined is not a valid bound for number type
	redBlackMap.entries({ lt: undefined });

	// 2. Explicit undefined for inactive bounds (non-undefined K)
	// @ts-expect-error: undefined is not a valid bound for number type
	redBlackMap.entries({ gte: 1, lte: undefined });
	// @ts-expect-error: undefined is not a valid bound for number type
	redBlackMap.entries({ gt: 1, lt: undefined });
	// @ts-expect-error: undefined is not a valid bound for number type
	redBlackMap.entries({ lte: 10, gte: undefined });
	// @ts-expect-error: undefined is not a valid bound for number type
	redBlackMap.entries({ lt: 10, gt: undefined });

	// 3. Null is never allowed unless K allows it
	// @ts-expect-error: null is not a valid bound for number type
	redBlackMap.entries({ gte: null });

	// 4. Conflicting lower bounds
	// @ts-expect-error: Cannot define both gte and gt
	redBlackMap.entries({ gte: 1, gt: 2 });
	// @ts-expect-error: Cannot define both gte and gt
	redBlackMap.entries({ gte: 1, gt: 2, lte: 10 });

	// 5. Conflicting upper bounds
	// @ts-expect-error: Cannot define both lte and lt
	redBlackMap.entries({ lte: 1, lt: 2 });
	// @ts-expect-error: Cannot define both lte and lt
	redBlackMap.entries({ gte: 1, lte: 10, lt: 11 });

	// 6. Invalid key type
	// @ts-expect-error: Invalid key type (string instead of number)
	redBlackMap.entries({ gte: 'string' });
	// @ts-expect-error: Invalid key type (string instead of number)
	redBlackMap.entries({ gte: 1, lte: 'string' });

	// 7. Excess properties
	// @ts-expect-error: Excess property 'foo'
	redBlackMap.entries({ gte: 1, foo: 'bar' });

	const extra = { gte: 1, foo: 'bar' };
	// @ts-expect-error: Excess property 'foo' via variable
	redBlackMap.entries(extra);

	// 8. RangeOptions on all iterator methods
	const options = { gte: 1, lte: 10 };
	redBlackMap.entries(options);
	redBlackMap.entriesReversed(options);
	redBlackMap.keys(options);
	redBlackMap.keysReversed(options);
	redBlackMap.values(options);
	redBlackMap.valuesReversed(options);
}

/**
 * RangeOptions with Union, Literal, and Null Types
 */
{
	// Union Types
	const redBlackMapUnion = new RedBlackMap<number | string, string>((a, b) => 0);
	redBlackMapUnion.entries({ gte: 1 });
	redBlackMapUnion.entries({ gte: 'a' });
	redBlackMapUnion.entries({ gte: 1, lte: 'z' });
	// @ts-expect-error: boolean is not number | string
	redBlackMapUnion.entries({ gte: true });

	// Literal Types
	const redBlackMapLiteral = new RedBlackMap<'a' | 'b', string>(CompareStrings);
	redBlackMapLiteral.entries({ gte: 'a' });
	redBlackMapLiteral.entries({ lte: 'b' });
	// @ts-expect-error: 'c' is not 'a' | 'b'
	redBlackMapLiteral.entries({ gte: 'c' });

	// Nullable Keys
	const redBlackMapNull = new RedBlackMap<number | null, string>((a, b) => 0);
	redBlackMapNull.entries({ gte: null });
	redBlackMapNull.entries({ gte: 1, lte: null });
	// @ts-expect-error: undefined is not number | null
	redBlackMapNull.entries({ gte: undefined });

	// BigInt
	const redBlackMapBigInt = new RedBlackMap<bigint, string>(CompareBigInts);
	redBlackMapBigInt.entries({ gte: 1n, lte: 10n });
	// @ts-expect-error: number is not bigint
	redBlackMapBigInt.entries({ gte: 1 });

	// Object Keys
	type MyKey = { id: number };
	const redBlackMapObject = new RedBlackMap<MyKey, string>((a, b) => a.id - b.id);
	redBlackMapObject.entries({ gte: { id: 1 } });
	// @ts-expect-error: Property 'id' is missing
	redBlackMapObject.entries({ gte: {} });
}

/**
 * RedBlackMap Initialization & Generics
 */
{
	// Correct usage
	const redBlackMap = new RedBlackMap<number, string>(CompareNumbers);
	const redBlackMapFromEntries = new RedBlackMap<number, string>(CompareNumbers, [[1, 'one'], [2, 'two']]);
	const redBlackMapFromIterable = new RedBlackMap<number, string>(CompareNumbers, new Map([[1, 'one']]));
	// @ts-expect-error: null is not a valid entries type
	const redBlackMapWithNullEntries = new RedBlackMap<number, string>(CompareNumbers, null);
	const redBlackMapWithUndefinedValues = new RedBlackMap<number, string | undefined>(CompareNumbers, [[1, undefined], [2, 'two']]);
	const redBlackMapWithNullValues = new RedBlackMap<number, string | null>(CompareNumbers, [[1, null], [2, 'two']]);

	// @ts-expect-error: Comparator must match key type
	new RedBlackMap<number, string>(CompareStrings);

	// @ts-expect-error: Custom comparator must match key type
	new RedBlackMap<number, string>((a: string, b: string) => 0);

	// @ts-expect-error: Entries must match K, V types
	new RedBlackMap<number, string>(CompareNumbers, [['string', 1]]);

	// @ts-expect-error: Comparator missing
	new RedBlackMap<number, string>();

	// Strict Null/Undefined Checks
	// @ts-expect-error: null is not allowed for entries
	new RedBlackMap<number, string>(CompareNumbers, null);
	new RedBlackMap<number, string>(CompareNumbers, undefined);// Should work
}

/**
 * RedBlackMap Methods Return Types & Parameters
 */
{
	const redBlackMap = new RedBlackMap<number, string>(CompareNumbers);

	// size getter
	const size: number = redBlackMap.size;

	// set() returns 'this' for chaining
	const sameMap: RedBlackMap<number, string> = redBlackMap.set(1, 'one');

	// @ts-expect-error: set() requires both key and value
	redBlackMap.set(1);

	// Strict Null/Undefined Checks for Keys/Values
	// @ts-expect-error: null key not allowed for number map
	redBlackMap.set(null, 'val');
	// @ts-expect-error: undefined key not allowed for number map
	redBlackMap.set(undefined, 'val');
	// @ts-expect-error: null value not allowed for string map
	redBlackMap.set(1, null);
	// @ts-expect-error: undefined value not allowed for string map
	redBlackMap.set(1, undefined);

	// get() return type should be V | undefined
	const val: string | undefined = redBlackMap.get(1);
	// @ts-expect-error: get() return type is not just V
	const valStrict: string = redBlackMap.get(1);

	// @ts-expect-error: null key not allowed for get
	redBlackMap.get(null);

	// has() returns boolean
	const hasKey: boolean = redBlackMap.has(1);
	// @ts-expect-error: null key not allowed for has
	redBlackMap.has(null);

	// delete() returns boolean
	const deleted: boolean = redBlackMap.delete(1);
	// @ts-expect-error: null key not allowed for delete
	redBlackMap.delete(null);

	// shift() returns [K, V] | undefined
	const shifted: [number, string] | undefined = redBlackMap.shift();

	// pop() returns [K, V] | undefined
	const popped: [number, string] | undefined = redBlackMap.pop();

	// clear() returns void
	const cleared: void = redBlackMap.clear();

	// forEach signature
	redBlackMap.forEach((value: string, key: number, m: RedBlackMap<number, string>) => {
		// Valid
	});

	// @ts-expect-error: null callback not allowed
	redBlackMap.forEach(null);

	// @ts-expect-error: forEach callback types must match
	redBlackMap.forEach((value: number, key: string) => { });

	// forEachReversed signature
	redBlackMap.forEachReversed((value: string, key: number, m: RedBlackMap<number, string>) => {
		// Valid
	});

	// @ts-expect-error: null callback not allowed
	redBlackMap.forEachReversed(null);

	// @ts-expect-error: forEachReversed callback types must match
	redBlackMap.forEachReversed((value: number, key: string) => { });
}

/**
 * Iterators
 */
{
	const redBlackMap = new RedBlackMap<number, string>(CompareNumbers);

	// entries()
	const entriesGen: Generator<[number, string], undefined, unknown> = redBlackMap.entries();
	const entriesGenFiltered: Generator<[number, string], undefined, unknown> = redBlackMap.entries({ gte: 1 });
	redBlackMap.entries(undefined);// Should work
	// @ts-expect-error: null options not allowed
	redBlackMap.entries(null);

	// entriesReversed()
	const entriesRevGen: Generator<[number, string], undefined, unknown> = redBlackMap.entriesReversed();
	// @ts-expect-error: null options not allowed
	redBlackMap.entriesReversed(null);

	// keys()
	const keysGen: Generator<number, undefined, unknown> = redBlackMap.keys();
	const keysGenFiltered: Generator<number, undefined, unknown> = redBlackMap.keys({ lt: 10 });
	// @ts-expect-error: null options not allowed
	redBlackMap.keys(null);

	// keysReversed()
	const keysRevGen: Generator<number, undefined, unknown> = redBlackMap.keysReversed();
	// @ts-expect-error: null options not allowed
	redBlackMap.keysReversed(null);

	// values()
	const valuesGen: Generator<string, undefined, unknown> = redBlackMap.values();
	const valuesGenFiltered: Generator<string, undefined, unknown> = redBlackMap.values({ gt: 5 });
	// @ts-expect-error: null options not allowed
	redBlackMap.values(null);

	// valuesReversed()
	const valuesRevGen: Generator<string, undefined, unknown> = redBlackMap.valuesReversed();
	// @ts-expect-error: null options not allowed
	redBlackMap.valuesReversed(null);

	// Symbol.iterator
	const defaultIter: Generator<[number, string], undefined, unknown> = redBlackMap[Symbol.iterator]();
	for (const [key, value] of redBlackMap) {
		const k: number = key;
		const v: string = value;
	}

	// Generator method constraints
	const it = redBlackMap.entries();
	it.next();// OK
	it.next(undefined);// OK
	it.next(123);// OK because TNext is unknown

	it.return(undefined);// OK
	// @ts-expect-error: return() expects undefined (TReturn)
	it.return(123);
}

/**
 * Iterators with Complex Types
 */
{
	type MyKey = { id: number };
	type MyValue = { name: string };
	const redBlackMapComplex = new RedBlackMap<MyKey, MyValue>((a, b) => a.id - b.id);

	// for...of
	for (const [key, value] of redBlackMapComplex) {
		const k: MyKey = key;
		const v: MyValue = value;
	}

	// entries()
	for (const [key, value] of redBlackMapComplex.entries()) {
		const k: MyKey = key;
		const v: MyValue = value;
	}

	// keys()
	for (const key of redBlackMapComplex.keys()) {
		const k: MyKey = key;
	}

	// values()
	for (const value of redBlackMapComplex.values()) {
		const v: MyValue = value;
	}

	// Reversed
	const entry: [MyKey, MyValue] | undefined = redBlackMapComplex.entriesReversed().next().value;
	const key: MyKey | undefined = redBlackMapComplex.keysReversed().next().value;
	const value: MyValue | undefined = redBlackMapComplex.valuesReversed().next().value;
}

/**
 * Floor & Ceil Patterns
 */
{
	const redBlackMap = new RedBlackMap<number, string>(CompareNumbers);

	// Floor: greatest key <= target
	const floor: [number, string] | undefined = redBlackMap.entriesReversed({ lte: 5 }).next().value;

	// Ceil: smallest key >= target
	const ceil: [number, string] | undefined = redBlackMap.entries({ gte: 5 }).next().value;

	// Higher: smallest key > target
	const higher: [number, string] | undefined = redBlackMap.entries({ gt: 5 }).next().value;

	// Lower: greatest key < target
	const lower: [number, string] | undefined = redBlackMap.entriesReversed({ lt: 5 }).next().value;

	// First: smallest key
	const first: [number, string] | undefined = redBlackMap.entries().next().value;

	// Last: greatest key
	const last: [number, string] | undefined = redBlackMap.entriesReversed().next().value;
}

/**
 * Comparators
 */
{
	// Verify comparator return types (must be number)
	const c1: number = CompareNumbers(1, 2);
	const c2: number = CompareStrings('a', 'b');
	const c3: number = CompareStringsLocale('a', 'b');
	const c4: number = CompareDates(new Date(), new Date());
	const c5: number = CompareBooleans(true, false);
	const c6: number = CompareBigInts(1n, 2n);

	// @ts-expect-error: CompareNumbers expects numbers
	CompareNumbers('1', '2');

	// @ts-expect-error: CompareStringsLocale expects strings
	CompareStringsLocale(1, 2);
}

/**
 * ReadonlyMap Compatibility
 */
{
	const redBlackMap = new RedBlackMap<number, string>(CompareNumbers);
	const readonlyMap: ReadonlyMap<number, string> = redBlackMap;

	readonlyMap.get(1);
	readonlyMap.has(1);
	readonlyMap.size;
	// @ts-expect-error: ReadonlyMap does not have set
	readonlyMap.set(1, 'one');
	// @ts-expect-error: ReadonlyMap does not have delete
	readonlyMap.delete(1);
}

/**
 * Spread & Iterable Integration
 */
{
	const redBlackMap = new RedBlackMap<number, string>(CompareNumbers, [[1, 'one']]);

	// Spread into array
	const arr: [number, string][] = [...redBlackMap];

	// Standard Map constructor
	const standardMap = new Map(redBlackMap);
	const val: string | undefined = standardMap.get(1);

	// RedBlackMap constructor with another RedBlackMap
	const redBlackMap2 = new RedBlackMap<number, string>(CompareNumbers, redBlackMap);

	// RedBlackMap from Map
	const redBlackMap3 = new RedBlackMap<number, string>(CompareNumbers, standardMap);

	// RedBlackMap from Set of entries
	const redBlackMap4 = new RedBlackMap<number, string>(CompareNumbers, new Set<[number, string]>([[1, 'one']]));

	// Compatibility with functions expecting Iterable
	function consumeIterable(iter: Iterable<[number, string]>) {
		for (const [k, v] of iter) {
			const _k: number = k;
			const _v: string = v;
		}
	}
	consumeIterable(redBlackMap);
}

/**
 * Type Inference
 */
{
	// Should infer from entries
	const inferred = new RedBlackMap(CompareNumbers, [[1, 'one'], [2, 'two']]);
	const k: number = inferred.keys().next().value!;
	const v: string = inferred.values().next().value!;

	// @ts-expect-error: Inferred key is number
	inferred.set('string', 'val');
}

/**
 * forEach with thisArg
 */
{
	const redBlackMap = new RedBlackMap<number, string>(CompareNumbers);
	const context = { foo: 'bar' };

	redBlackMap.forEach(function (this: typeof context, value, key) {
		const s: string = this.foo;
	}, context);

	redBlackMap.forEachReversed(function (this: typeof context, value, key) {
		const s: string = this.foo;
	}, context);
}

/**
 * Narrowing and Existence Checks
 */
{
	const redBlackMap = new RedBlackMap<number, string>(CompareNumbers);
	const key = 1;
	const val = redBlackMap.get(key);
	if (val !== undefined) {
		const s: string = val;
	}
}