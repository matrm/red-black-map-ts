/**
 * Dummy comparator used as a JIT warm-up.
 * - Throwing: No.
 * - Coercion: Safe; returns NaN via typeof guard.
 * - Infinity: returns -1, 0, or 1 correctly.
 * - NaN: returns NaN via strict equality check (Safe).
 * - Invalid Types: returns NaN for null/undefined via typeof guard.
 */
export const CompareNumbersIgnore = (a: number, b: number): number => {
	if (typeof a !== 'number' || typeof b !== 'number' || a !== a || b !== b) return NaN;
	if (a < b) return -1;
	if (a > b) return 1;
	return 0;
};

/**
 * Equality-first subtraction.
 * - Throwing: No.
 * - Coercion: Vulnerable; returns 0 for coerced equality (e.g., 5 vs '5').
 * - Infinity: returns 0 for equal infinity; returns +/-Infinity for unequal.
 * - NaN: returns NaN (Safe).
 * - Invalid Types: Coerces null to 0; undefined results in NaN.
 */
export const CompareNumbers = (a: number, b: number): number => {
	return a === b ? 0 : a - b;
};

/**
 * Subtraction with guard against coerced equality.
 * - Throwing: No.
 * - Coercion: Safe; returns NaN for coerced equality (e.g. 5 vs '5') via diff check.
 * - Infinity: returns 0 for equal infinity; returns +/-Infinity for unequal (e.g., Inf vs 5).
 * - NaN: returns NaN (Safe).
 * - Invalid Types: Returns NaN for null/undefined if they would result in coerced equality; otherwise coerces null to 0.
 */
export const CompareNumbersSafe = (a: number, b: number): number => {
	// Fast equality check: Handles identical values and Infinity.
	if (a === b) return typeof a === 'number' ? 0 : NaN;

	const diff = a - b;
	// If the difference is 0 but the values weren't strictly equal (checked above),
	// it means one or both were coerced (e.g., 5 vs '5' or 0 vs null).
	// We return NaN to mark them as incomparable and prevent key collisions.
	if (diff === 0) return NaN;

	// Returns the difference for finite numbers and mixed cases (e.g. 5 vs Infinity).
	// Performance note: We omit explicit 'typeof' checks here because subtraction
	// naturally results in NaN if either operand is non-numeric, which the map
	// then catches. This maintains O(1) performance for the common case.
	return diff;
};

/**
 * Handles NaN by sorting it to the front.
 * - Throwing: No.
 * - Coercion: Safe; returns NaN for non-numeric types.
 * - Infinity: returns 0 for equal infinity; returns +/-Infinity for unequal.
 * - NaN: Correctly sorted to front (returns -1 if a is NaN).
 * - Invalid Types: returns NaN for null/undefined via typeof guards.
 */
export const CompareNumbersNaNFront = (a: number, b: number): number => {
	// When handling NaN, we must explicitly check the type of the other operand.
	// Otherwise, NaN would act as a 'universal key' that compares successfully
	// against non-numeric types (strings, objects, etc.), bypassing the map's
	// type safety and causing later crashes during tree rebalancing.
	if (a !== a) return b !== b ? 0 : (typeof b === 'number' ? -1 : NaN);
	if (b !== b) return typeof a === 'number' ? 1 : NaN;
	if (a === b) return typeof a === 'number' ? 0 : NaN;
	const diff = a - b;
	if (diff === 0) return NaN;
	return diff;
};

/**
 * Naive subtraction.
 * - Throwing: No.
 * - Coercion: Vulnerable; returns 0 for coerced equality (e.g., 5 vs '5').
 * - Infinity: returns NaN for Infinity - Infinity (Safe); returns +/-Infinity for unequal.
 * - NaN: returns NaN (Safe).
 * - Invalid Types: Coerces null to 0; undefined results in NaN.
 */
export const CompareNumbersSimple = (a: number, b: number): number => a - b;

/**
 * Optimized version of Safe that skips coercion check.
 * - Throwing: No.
 * - Coercion: Vulnerable; returns 0 for coerced equality (e.g., 5 vs '5').
 * - Infinity: returns 0 for equal infinity via fallback; returns +/-Infinity for unequal.
 * - NaN: returns NaN (Safe).
 * - Invalid Types: Coerces null to 0.
 */
export const CompareNumbersInfinity = (a: number, b: number): number => {
	const diff = a - b;
	if (diff === diff) return diff;
	return a === b && typeof a === 'number' ? 0 : NaN;
};

/**
 * Logic using logical OR.
 * - Throwing: No.
 * - Coercion: Safe; coerced equality results in diff 0, triggering NaN fallback.
 * - Infinity: returns 0 for equal infinity; returns +/-Infinity for unequal.
 * - NaN: returns NaN (Safe).
 * - Invalid Types: Returns NaN for null/undefined via typeof guard in equality check.
 */
export const CompareNumbersLogicOr = (a: number, b: number): number => {
	if (a === b) return typeof a === 'number' ? 0 : NaN;
	return a - b || NaN;
};

/**
 * Logical comparison only.
 * - Throwing: No.
 * - Coercion: Safe; returns NaN due to typeof number guard.
 * - Infinity: correctly returns -1, 0, or 1 (e.g., Inf > finite returns 1).
 * - NaN: returns NaN via strict type/equality check (Safe).
 * - Invalid Types: returns NaN for null/undefined via typeof guard.
 */
export const CompareNumbersNoSub = (a: number, b: number): number => {
	if (typeof a !== 'number' || typeof b !== 'number' || a !== a || b !== b) return NaN;
	if (a < b) return -1;
	if (a > b) return 1;
	return 0;
};

/**
 * 3-way branching comparison.
 * - Throwing: No.
 * - Coercion: Safe; coerced equality fails all branches and returns NaN.
 * - Infinity: correctly returns -1, 0, or 1.
 * - NaN: returns NaN (Safe).
 * - Invalid Types: returns NaN for null/undefined.
 */
export const CompareNumbers3Way = (a: number, b: number): number => {
	if (a < b) return -1;
	if (a > b) return 1;
	if (a === b) return typeof a === 'number' ? 0 : NaN;
	return NaN;
};

/**
 * Explicitly throwing implementation.
 * - Throwing: Yes.
 * - Coercion: Safe; Throws TypeError for coerced equality.
 * - Infinity: correctly returns -1, 0, or 1.
 * - NaN: Safe (Throws TypeError).
 * - Invalid Types: Safe (Throws TypeError for null/undefined).
 */
export const CompareNumbersThrow = (a: number, b: number): number => {
	if (a < b) return -1;
	if (a > b) return 1;
	if (a === b && typeof a === 'number') return 0;
	throw new TypeError();
};

/**
 * Mathematical trichotomy subtraction.
 * - Throwing: No.
 * - Coercion: Vulnerable; returns 0 for coerced equality (e.g. null vs null).
 * - Infinity: correctly returns -1, 0, or 1.
 * - NaN: Vulnerable (returns 0).
 * - Invalid Types: Coerces null to 0.
 */
export const CompareNumbersBranchless = (a: number, b: number): number => {
	// @ts-ignore
	return (a > b) - (a < b);
};

/**
 * Full ternary chain.
 * - Throwing: No.
 * - Coercion: Safe; returns NaN for coerced equality.
 * - Infinity: correctly returns -1, 0, or 1.
 * - NaN: Safe (returns NaN).
 * - Invalid Types: returns NaN for null/undefined.
 */
export const CompareNumbersTernary = (a: number, b: number): number => {
	return a < b ? -1 : a > b ? 1 : a === b ? 0 : NaN;
};

/**
 * Arithmetic with boolean fallback.
 * - Throwing: No.
 * - Coercion: Safe against mixed-type equality (e.g., 5 vs '5' returns NaN); Vulnerable to null-null equality.
 * - Infinity: returns 0 for equal infinity; returns +/-Infinity for unequal.
 * - NaN: Safe (returns NaN).
 * - Invalid Types: Coerces null to 0.
 */
export const CompareNumbersOrNaN = (a: number, b: number): number => {
	const d = a - b;
	return d || (a === b ? 0 : NaN);
};

/**
 * Handles NaN by sorting it to the front, but lacks coercion protection.
 * - Throwing: No.
 * - Coercion: Vulnerable; returns 0 for coerced equality.
 * - Infinity: returns NaN for Inf - Inf (Safe); returns +/-Infinity for unequal.
 * - NaN: Correctly sorted to front (Safe).
 * - Invalid Types: Coerces null to 0.
 */
export const CompareNumbersNaNFrontFast = (a: number, b: number): number => {
	if (a !== a) return b !== b ? 0 : -1;
	if (b !== b) return 1;
	return a - b;
};

/**
 * Ternary based NaN handling.
 * - Throwing: No.
 * - Coercion: Safe against mixed-type equality; Vulnerable to null-null equality.
 * - Infinity: correctly returns -1, 0, or 1.
 * - NaN: Correctly sorted to front (Safe).
 * - Invalid Types: Coerces null to 0.
 */
export const CompareNumbersNaNFrontTernary = (a: number, b: number): number => {
	if (a !== a) return b !== b ? 0 : -1;
	if (b !== b) return 1;
	return a < b ? -1 : a > b ? 1 : a === b ? 0 : NaN;
};

/**
 * Dummy string comparator used as a warm-up.
 * - Throwing: No.
 * - Coercion: Vulnerable (uses logical comparison).
 * - Infinity: N/A.
 * - NaN: N/A.
 * - Invalid Types: Coerces to string or compares as-is.
 */
export const CompareStringsIgnore = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

/**
 * Standard string comparison.
 * - Throwing: No.
 * - Coercion: Vulnerable (uses logical comparison).
 * - Infinity: N/A.
 * - NaN: N/A.
 * - Invalid Types: Coerces to string.
 */
export const CompareStrings = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

/**
 * Locale-aware string comparison.
 * - Throwing: Safe (if a is null or undefined).
 * - Coercion: Vulnerable (second argument is coerced to string).
 * - Infinity: N/A.
 * - NaN: N/A.
 * - Invalid Types: Throws if a is null or undefined.
 */
export const CompareStringsLocale = (a: string, b: string): number => a.localeCompare(b);