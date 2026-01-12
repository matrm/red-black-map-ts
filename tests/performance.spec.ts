import { describe, it, afterAll } from 'vitest';
import {
	RedBlackMap,
	CompareNumbers as CompareNumbers_Imported,
	CompareStrings as CompareStrings_Imported,
	CompareStringsLocale as CompareStringsLocale_Imported,
} from '../src/index';
import {
	CompareNumbersIgnore,
	CompareNumbers,
	CompareNumbersSafe,
	CompareNumbersNaNFront,
	CompareNumbersSimple,
	CompareNumbersInfinity,
	CompareNumbersLogicOr,
	CompareNumbersNoSub,
	CompareNumbers3Way,
	CompareNumbersThrow,
	CompareNumbersBranchless,
	CompareNumbersTernary,
	CompareNumbersOrNaN,
	CompareNumbersNaNFrontFast,
	CompareNumbersNaNFrontTernary,
	CompareStringsIgnore,
	CompareStrings,
	CompareStringsLocale
} from './custom-comparators';

type Complexity = 'O(1)' | 'O(N)' | 'O(log N)' | 'O(N log N)';

type PerformanceResult = {
	name: string;
	inputs: Record<string, number>;
	durationMs: number;
	complexity: Complexity;
	status: string;
};

const results: PerformanceResult[] = [];

const measure = (
	name: string,
	inputs: Record<string, number>,
	complexity: Complexity,
	fn: () => void
): number => {
	const start = performance.now();
	fn();
	const end = performance.now();
	const duration = end - start;

	results.push({
		name,
		inputs,
		durationMs: Number(duration.toFixed(3)),
		complexity,
		status: 'pending'
	});

	return duration;
};

describe('Performance Check', () => {
	const numberComparatorCandidates = new Map<string, (a: number, b: number) => number>([
		['CompareNumbersIgnore', CompareNumbersIgnore],// Must come first because the first test always runs faster.
		['CompareNumbers (Imported)', CompareNumbers_Imported],
		['CompareNumbers', CompareNumbers],
		['CompareNumbersSafe', CompareNumbersSafe],
		['CompareNumbersNaNFront', CompareNumbersNaNFront],
		['CompareNumbersSimple', CompareNumbersSimple],
		// ['CompareNumbersInfinity', CompareNumbersInfinity],
		// ['CompareNumbersLogicOr', CompareNumbersLogicOr],
		// ['CompareNumbersNoSub', CompareNumbersNoSub],
		// ['CompareNumbers3Way', CompareNumbers3Way],
		// ['CompareNumbersThrow', CompareNumbersThrow],
		// ['CompareNumbersBranchless', CompareNumbersBranchless],
		// ['CompareNumbersTernary', CompareNumbersTernary],
		// ['CompareNumbersOrNaN', CompareNumbersOrNaN],
		// ['CompareNumbersNaNFrontFast', CompareNumbersNaNFrontFast],
		// ['CompareNumbersNaNFrontTernary', CompareNumbersNaNFrontTernary],
	]);

	const stringComparatorCandidates = new Map<string, (a: string, b: string) => number>([
		['CompareStringsIgnore', CompareStringsIgnore],// Must come first for strings because the first test always runs faster.
		['CompareStrings (Imported)', CompareStrings_Imported],
		['CompareStrings', CompareStrings],
		['CompareStringsLocale (Imported)', CompareStringsLocale_Imported],
		['CompareStringsLocale', CompareStringsLocale],
	]);

	/**
	 * METHODOLOGY:
	 * We use a fixed number of operations (e.g., 100,000 lookups) across different map sizes.
	 * This allows us to measure the latency growth of the operations themselves.
	 * Even if the map only has 10,000 items, performing 100,000 random queries provides
	 * a stable, aggregated duration (ms) to verify if the implementation follows
	 * O(log N) or O(1) complexity as the underlying 'Size' increases.
	 */
	// Print summary table after all tests
	afterAll(() => {
		console.log('\n--- Performance Measurement Summary ---');

		const baselines = new Map<string, PerformanceResult>();

		// Find baselines (smallest sum of inputs for each test name)
		results.forEach(r => {
			const bn = r.name;
			const currentTotal = Object.values(r.inputs).reduce((a, b) => a + b, 0);
			const existingBaseline = baselines.get(bn);
			if (!existingBaseline) {
				baselines.set(bn, r);
			} else {
				const existingTotal = Object.values(existingBaseline.inputs).reduce((a, b) => a + b, 0);
				if (currentTotal < existingTotal) {
					baselines.set(bn, r);
				}
			}
		});

		// Calculate status
		results.forEach(r => {
			const bn = r.name;
			const baseline = baselines.get(bn)!;
			if (r === baseline) {
				r.status = 'baseline';
			} else {
				if (r.complexity === 'O(1)') {
					// For O(1), time should be roughly constant.
					const ratio = r.durationMs / (baseline.durationMs || 1);
					// Allow some overhead, but significant growth suggests O(N) or similar
					if (r.durationMs > 0.5 && ratio > 3) {
						r.status = `slow (${ratio.toFixed(2)}x growth)`;
					} else {
						r.status = 'normal';
					}
				} else if (r.complexity === 'O(log N)') {
					// O(log N) logic
					let maxLogRatio = 0;
					for (const key in r.inputs) {
						const val = r.inputs[key];
						const baseVal = baseline.inputs[key] || 1;
						// expected ratio ~ log(val) / log(baseVal)
						// If val=100k, base=10k, log10(100k)/log10(10k) = 5/4 = 1.25x
						// If linear, it would be 10x.
						const logRatio = Math.log2(val) / Math.log2(baseVal);
						if (logRatio > maxLogRatio) maxLogRatio = logRatio;
					}

					// We'll be lenient because log growth is small and overheads (GC, allocation) can mask it
					// If it grows linearly (like 10x for 10x input), it's definitely not O(log N).
					// If it grows 1.5x - 3x for 10x input, it fits log-ish or Overhead dominated.

					// Just checking it's not linear is usually enough for distinguishing O(log N) from O(N).
					// Linear check:
					let maxLinearRatio = 0;
					for (const key in r.inputs) {
						const val = r.inputs[key];
						const baseVal = baseline.inputs[key] || 1;
						const ratio = val / baseVal;
						if (ratio > maxLinearRatio) maxLinearRatio = ratio;
					}

					const actualRatio = r.durationMs / (baseline.durationMs || 1);

					// If actual ratio is closer to linear ratio than log ratio...
					// But log N is so efficient it often looks O(1) or O(K) with small constants.
					// Let's just flag if it explodes.
					if (actualRatio > maxLinearRatio * 0.5 && actualRatio > 2) {
						// If it grew more than half the linear rate, that's suspicious for Log N
						r.status = `suspicious (${actualRatio.toFixed(2)}x growth)`;
					} else {
						r.status = 'normal';
					}

				} else {
					// O(N) logic
					let maxRatio = 0;
					for (const key in r.inputs) {
						const val = r.inputs[key];
						const baseVal = baseline.inputs[key] || 1;
						const ratio = val / baseVal;
						if (ratio > maxRatio) maxRatio = ratio;
					}

					const expectedRatio = maxRatio;
					const actualRatio = r.durationMs / (baseline.durationMs || 1);
					const deviation = actualRatio / expectedRatio;

					if (baseline.durationMs === 0) {
						r.status = 'normal (N/A)';
					} else if (deviation <= 2.0 || r.durationMs < 5) {
						r.status = 'normal';
					} else {
						r.status = `slow (${deviation.toFixed(2)}x deviation)`;
					}
				}
			}
		});

		const nativeResults = results.filter(r => r.name.startsWith('Map.'));
		const rbResults = results.filter(r => r.name.startsWith('RBMap.'));
		const compNumRandomResults = results.filter(r => r.name.startsWith('Comparator raw (') && !r.name.includes('(String)') && !r.name.includes('% eq'));
		const compStrRandomResults = results.filter(r => r.name.startsWith('Comparator raw (String)') && !r.name.includes('% eq'));
		const compNum50Results = results.filter(r => r.name.includes('(50% eq)') && !r.name.includes('(String)'));
		const compStr50Results = results.filter(r => r.name.includes('(50% eq)') && r.name.includes('(String)'));
		const compNum100Results = results.filter(r => r.name.includes('(100% eq)') && !r.name.includes('(String)'));
		const compStr100Results = results.filter(r => r.name.includes('(100% eq)') && r.name.includes('(String)'));
		const impactResults = results.filter(r => r.name.includes('Impact'));

		const printTable = (title: string, data: PerformanceResult[]) => {
			if (data.length === 0) return;
			// Sort by method name (preserving first-appearance order) then by size
			const methodOrder = Array.from(new Set(data.map(r => r.name)));
			const sortedData = [...data].sort((a, b) => {
				const orderA = methodOrder.indexOf(a.name);
				const orderB = methodOrder.indexOf(b.name);
				if (orderA !== orderB) return orderA - orderB;

				const sizeA = Object.values(a.inputs)[0] || 0;
				const sizeB = Object.values(b.inputs)[0] || 0;
				return sizeA - sizeB;
			});

			console.log(`\n--- ${title} ---`);
			console.log(
				'Test Name'.padEnd(45) +
				'| ' + 'Inputs'.padEnd(15) +
				'| ' + 'Time (ms)'.padEnd(12) +
				'| ' + 'Complexity'.padEnd(12) +
				'| ' + 'Result'
			);
			console.log('-'.repeat(105));
			sortedData.forEach(r => {
				const inputStr = Object.entries(r.inputs)
					.filter(([k]) => k !== 'Ops')
					.map(([k, v]) => `${k}:${v}`)
					.join(', ');

				let displayName = r.name;
				if (displayName.startsWith('Comparator raw ')) {
					// Clean up names for the comparator tables:
					displayName = displayName
						.replace('Comparator raw ', '')
						.replace(/\(\d+%\seq\)\s/, '')
						.replace('(String) ', '')
						.replace(/^\((.*)\)$/, '$1');
				}

				console.log(
					displayName.padEnd(45) +
					'| ' + inputStr.padEnd(15) +
					'| ' + r.durationMs.toString().padEnd(12) +
					'| ' + r.complexity.padEnd(12) +
					'| ' + r.status
				);
			});
			console.log('-'.repeat(105));
		};

		printTable('Comparator Performance (Random Numbers)', compNumRandomResults);
		printTable('Comparator Performance (50% Equal Numbers)', compNum50Results);
		printTable('Comparator Performance (100% Equal Numbers)', compNum100Results);
		printTable('Comparator Performance (Random Strings)', compStrRandomResults);
		printTable('Comparator Performance (50% Equal Strings)', compStr50Results);
		printTable('Comparator Performance (100% Equal Strings)', compStr100Results);
		printTable('Native Map Performance', nativeResults);
		printTable('RedBlackMap Public Method Performance', rbResults);

		// Special table for impact analysis
		if (impactResults.length > 0) {
			console.log(`\n--- Comparator Impact Analysis (% of total latency) ---`);
			console.log(
				'Size'.padEnd(12) +
				'| ' + 'Avg Depth'.padEnd(12) +
				'| ' + 'Total (ms)'.padEnd(15) +
				'| ' + 'Comp. (ms)'.padEnd(15) +
				'| ' + 'Impact %'
			);
			console.log('-'.repeat(75));

			const sizes = Array.from(new Set(impactResults.map(r => r.inputs.Size!))).sort((a, b) => a - b);
			sizes.forEach(size => {
				const total = impactResults.find(r => r.name === 'Impact: Total get' && r.inputs.Size === size);
				const comp = impactResults.find(r => r.name === 'Impact: Raw Comp' && r.inputs.Size === size);
				if (total && comp) {
					const ops = comp.inputs.Ops!;
					const lookups = total.inputs.Ops || 1000000;// default in test
					const avgDepth = (ops / lookups).toFixed(2);
					const pct = (comp.durationMs / total.durationMs) * 100;
					console.log(
						size.toString().padEnd(12) +
						'| ' + avgDepth.toString().padEnd(12) +
						'| ' + total.durationMs.toString().padEnd(15) +
						'| ' + comp.durationMs.toString().padEnd(15) +
						'| ' + pct.toFixed(2) + '%'
					);
				}
			});
			console.log('-'.repeat(75));
		}
	});

	it('should compare CompareNumbers versions directly', () => {
		const ops = 10000000;
		const keysA = new Float64Array(ops);
		const keysB = new Float64Array(ops);
		for (let i = 0; i < ops; i++) {
			keysA[i] = Math.random();
			keysB[i] = Math.random();
		}

		for (let i = 0; i < ops; i++) {
			keysA[i] = Math.random();
			keysB[i] = Math.random();
		}

		for (const [name, fn] of numberComparatorCandidates) {
			measure(`Comparator raw (${name})`, { Ops: ops }, 'O(1)', () => {
				for (let i = 0; i < ops; i++) {
					fn(keysA[i], keysB[i]);
				}
			});
		}
	});

	it('should compare CompareNumbers versions directly (50% equal)', () => {
		const ops = 10000000;
		const keysA = new Float64Array(ops);
		const keysB = new Float64Array(ops);
		for (let i = 0; i < ops; i++) {
			keysA[i] = Math.random();
			// 50% chance of being equal
			keysB[i] = Math.random() < 0.5 ? keysA[i] : Math.random();
		}

		for (const [name, fn] of numberComparatorCandidates) {
			measure(`Comparator raw (50% eq) (${name})`, { Ops: ops }, 'O(1)', () => {
				for (let i = 0; i < ops; i++) {
					fn(keysA[i], keysB[i]);
				}
			});
		}
	});

	it('should compare CompareNumbers versions directly (100% equal)', () => {
		const ops = 10000000;
		const keysA = new Float64Array(ops);
		const keysB = new Float64Array(ops);
		for (let i = 0; i < ops; i++) {
			keysA[i] = Math.random();
			keysB[i] = keysA[i];
		}

		for (const [name, fn] of numberComparatorCandidates) {
			measure(`Comparator raw (100% eq) (${name})`, { Ops: ops }, 'O(1)', () => {
				for (let i = 0; i < ops; i++) {
					fn(keysA[i], keysB[i]);
				}
			});
		}
	});

	it('should compare CompareStrings versions directly', () => {
		const ops = 5000000;
		const keysA = new Array(ops);
		const keysB = new Array(ops);
		for (let i = 0; i < ops; i++) {
			keysA[i] = Math.random().toString(36);
			keysB[i] = Math.random().toString(36);
		}

		for (const [name, fn] of stringComparatorCandidates) {
			measure(`Comparator raw (String) (${name})`, { Ops: ops }, 'O(1)', () => {
				for (let i = 0; i < ops; i++) {
					fn(keysA[i], keysB[i]);
				}
			});
		}
	});

	it('should compare CompareStrings versions directly (50% equal)', () => {
		const ops = 5000000;
		const keysA = new Array(ops);
		const keysB = new Array(ops);
		for (let i = 0; i < ops; i++) {
			keysA[i] = Math.random().toString(36);
			// 50% chance of being equal
			keysB[i] = Math.random() < 0.5 ? keysA[i] : Math.random().toString(36);
		}

		for (const [name, fn] of stringComparatorCandidates) {
			measure(`Comparator raw (50% eq) (String) (${name})`, { Ops: ops }, 'O(1)', () => {
				for (let i = 0; i < ops; i++) {
					fn(keysA[i], keysB[i]);
				}
			});
		}
	});

	it('should compare CompareStrings versions directly (100% equal)', () => {
		const ops = 5000000;
		const keysA = new Array(ops);
		const keysB = new Array(ops);
		for (let i = 0; i < ops; i++) {
			keysA[i] = Math.random().toString(36);
			keysB[i] = keysA[i];
		}

		for (const [name, fn] of stringComparatorCandidates) {
			measure(`Comparator raw (100% eq) (String) (${name})`, { Ops: ops }, 'O(1)', () => {
				for (let i = 0; i < ops; i++) {
					fn(keysA[i], keysB[i]);
				}
			});
		}
	});

	it('should measure Insertion (set) performance', () => {
		const runTest = (baseSize: number, ops: number) => {
			const setup = () => {
				const redBlackMap = new RedBlackMap<number, number>(CompareNumbers);
				const map = new Map<number, number>();
				// Pre-fill with random keys to establish a balanced-ish starting tree
				for (let i = 0; i < baseSize; i++) {
					const k = Math.floor(Math.random() * 1000000000);
					redBlackMap.set(k, i);
					map.set(k, i);
				}
				return { redBlackMap, map };
			};

			const seqKeys = new Int32Array(ops);
			for (let i = 0; i < ops; i++) {
				seqKeys[i] = 2000000000 + i;// Out of range of pre-fill
			}

			const randKeys = new Int32Array(ops);
			for (let i = 0; i < ops; i++) {
				randKeys[i] = Math.floor(Math.random() * 1000000000);
			}

			// Sequential
			const { redBlackMap: rbSeq, map: mSeq } = setup();
			measure('RBMap.set (sequential)', { Size: baseSize }, 'O(log N)', () => {
				for (let i = 0; i < ops; i++) {
					rbSeq.set(seqKeys[i], i);
				}
			});

			measure('Map.set (sequential)', { Size: baseSize }, 'O(1)', () => {
				for (let i = 0; i < ops; i++) {
					mSeq.set(seqKeys[i], i);
				}
			});

			// Random
			const { redBlackMap: rbRand, map: mRand } = setup();
			measure('RBMap.set (random)', { Size: baseSize }, 'O(log N)', () => {
				for (let i = 0; i < ops; i++) {
					rbRand.set(randKeys[i], i);
				}
			});

			measure('Map.set (random)', { Size: baseSize }, 'O(1)', () => {
				for (let i = 0; i < ops; i++) {
					mRand.set(randKeys[i], i);
				}
			});
		};

		runTest(10000, 100000);
		runTest(100000, 100000);
		runTest(500000, 100000);
	}, 60000);

	it('should measure Retrieval (get) performance', () => {
		const runTest = (size: number, lookups: number) => {
			const redBlackMap = new RedBlackMap<number, number>(CompareNumbers);
			const map = new Map<number, number>();

			// Pre-fill
			for (let i = 0; i < size; i++) {
				redBlackMap.set(i, i);
				map.set(i, i);
			}

			// Generate random lookup keys
			const keys = new Int32Array(lookups);
			for (let i = 0; i < lookups; i++) {
				keys[i] = Math.floor(Math.random() * size);
			}

			// Measure RB Map
			measure('RBMap.get', { Size: size }, 'O(log N)', () => {
				for (let i = 0; i < lookups; i++) {
					redBlackMap.get(keys[i]);
				}
			});

			// Measure Map
			measure('Map.get', { Size: size }, 'O(1)', () => {
				for (let i = 0; i < lookups; i++) {
					map.get(keys[i]);
				}
			});
		};

		// Fix Ops count to 100k
		runTest(10000, 100000);
		runTest(100000, 100000);
		runTest(500000, 100000);
	}, 60000);

	it('should measure Deletion (delete) performance', () => {
		const runTest = (baseSize: number, ops: number) => {
			const redBlackMap = new RedBlackMap<number, number>(CompareNumbers);
			const map = new Map<number, number>();

			// Pre-fill to Size + Ops so we can delete Ops
			const totalSize = baseSize + ops;
			for (let i = 0; i < totalSize; i++) {
				redBlackMap.set(i, i);
				map.set(i, i);
			}

			// We delete the last 'ops' items
			const keysToDelete = new Int32Array(ops);
			for (let i = 0; i < ops; i++) {
				keysToDelete[i] = baseSize + i;
			}

			measure('RBMap.delete', { Size: baseSize }, 'O(log N)', () => {
				for (let i = 0; i < ops; i++) {
					redBlackMap.delete(keysToDelete[i]);
				}
			});

			measure('Map.delete', { Size: baseSize }, 'O(1)', () => {
				for (let i = 0; i < ops; i++) {
					map.delete(keysToDelete[i]);
				}
			});
		};

		runTest(10000, 100000);
		runTest(100000, 100000);
		runTest(500000, 100000);
	}, 60000);

	it('should measure Sequential Deletion during iteration performance', () => {
		const runTest = (size: number) => {
			const redBlackMap = new RedBlackMap<number, number>(CompareNumbers);
			const map = new Map<number, number>();

			// Pre-fill
			for (let i = 0; i < size; i++) {
				redBlackMap.set(i, i);
				map.set(i, i);
			}

			// This tests the O(N) optimization using ghost pointers
			measure('RBMap.iteration_delete', { Size: size }, 'O(N)', () => {
				for (const [key] of redBlackMap) {
					redBlackMap.delete(key);
				}
			});

			// Native JS Map iteration delete
			measure('Map.iteration_delete', { Size: size }, 'O(N)', () => {
				for (const [key] of map) {
					map.delete(key);
				}
			});
		};

		runTest(10000);
		runTest(100000);
		runTest(500000);
	}, 60000);

	it('should measure Range and Neighbor performance', () => {
		const runTest = (size: number, ops: number) => {
			const redBlackMap = new RedBlackMap<number, number>(CompareNumbers);
			// Fill
			for (let i = 0; i < size; i++) {
				redBlackMap.set(i, i);
			}

			// Random keys (some out of bounds)
			const keys = new Int32Array(ops);
			for (let i = 0; i < ops; i++) {
				keys[i] = Math.floor(Math.random() * size * 1.2);
			}

			// Floor emulation
			measure('RBMap.floor (emulated)', { Size: size }, 'O(log N)', () => {
				for (let i = 0; i < ops; i++) {
					redBlackMap.entriesReversed({ lte: keys[i] }).next();
				}
			});

			// Ceil emulation
			measure('RBMap.ceil (emulated)', { Size: size }, 'O(log N)', () => {
				for (let i = 0; i < ops; i++) {
					redBlackMap.entries({ gte: keys[i] }).next();
				}
			});

			// Range (Small fixed size, e.g., 20 items)
			measure('RBMap.entries(small)', { Size: size }, 'O(log N)', () => {
				for (let i = 0; i < ops; i++) {
					const k = keys[i];
					const it = redBlackMap.entries({ gte: k, lte: k + 20 });
					// eslint-disable-next-line @typescript-eslint/no-unused-vars
					for (const _ of it) { /* iterate */ }
				}
			});

			// Range Reversed (Small fixed size)
			measure('RBMap.entriesReversed(small)', { Size: size }, 'O(log N)', () => {
				for (let i = 0; i < ops; i++) {
					const k = keys[i];
					const it = redBlackMap.entriesReversed({ gte: k - 20, lte: k });
					// eslint-disable-next-line @typescript-eslint/no-unused-vars
					for (const _ of it) { /* iterate */ }
				}
			});

			// Large Range (Large size, e.g., 5000 items)
			// This specifically tests the pre-parsing optimization in the hot loop
			measure('RBMap.entries(large)', { Size: size, Ops: 1000 }, 'O(N)', () => {
				for (let i = 0; i < 1000; i++) {
					const it = redBlackMap.entries({ gte: 0, lte: 5000 });
					// eslint-disable-next-line @typescript-eslint/no-unused-vars
					for (const _ of it) { /* iterate */ }
				}
			});
		};

		runTest(10000, 100000);
		runTest(100000, 100000);
		runTest(500000, 100000);
	}, 90000);

	it('should measure Comparator impact on RedBlackMap.get', () => {
		const runImpactTest = (size: number, lookups: number, isWarmup = false) => {
			const redBlackMap = new RedBlackMap<number, number>(CompareNumbers);
			for (let i = 0; i < size; i++) redBlackMap.set(i, i);

			const keys = new Int32Array(lookups);
			for (let i = 0; i < lookups; i++) {
				keys[i] = Math.floor(Math.random() * size);
			}

			// 1. Warm up JIT for both the map and the raw comparator
			for (let i = 0; i < 10000; i++) {
				redBlackMap.get(keys[i % lookups]);
				CompareNumbers(i, i + 1);
			}

			// 2. Measure total get time (clean run)
			const totalTime = measure(
				isWarmup ? 'Impact: Warmup' : 'Impact: Total get',
				{ Size: size, Ops: lookups },
				'O(log N)',
				() => {
					for (let i = 0; i < lookups; i++) {
						redBlackMap.get(keys[i]);
					}
				}
			);

			// 3. Count actual comparisons
			let actualComparisons = 0;
			const redBlackMapCounting = new RedBlackMap<number, number>((a, b) => {
				actualComparisons++;
				return CompareNumbers(a, b);
			});
			for (let i = 0; i < size; i++) redBlackMapCounting.set(i, i);
			actualComparisons = 0;
			for (let i = 0; i < lookups; i++) {
				redBlackMapCounting.get(keys[i]);
			}

			// 4. Measure raw comparator time
			let sink = 0;
			measure(
				isWarmup ? 'Impact: Warmup Comp' : 'Impact: Raw Comp',
				{ Size: size, Ops: actualComparisons },
				'O(1)',
				() => {
					// We use a local reference to minimize property access overhead
					const comp = CompareNumbers;
					for (let i = 0; i < actualComparisons; i++) {
						// XOR with result to sink it with minimal overhead
						sink ^= comp(i, i + 1);
					}
				}
			);

			if (sink === 0xDEADBEEF) console.log(sink);
			return totalTime;
		};

		// Throwaway run to fully stabilize JIT before actual measurements
		runImpactTest(1000, 100000, true);

		const sizes = [1000, 10000, 100000, 500000];
		for (const size of sizes) {
			runImpactTest(size, 1000000);
		}
	});

	it('should measure Full Map Iteration performance', () => {
		const runTest = (size: number) => {
			const redBlackMap = new RedBlackMap<number, number>(CompareNumbers);
			const map = new Map<number, number>();

			for (let i = 0; i < size; i++) {
				redBlackMap.set(i, i);
				map.set(i, i);
			}

			measure('RBMap.iteration', { Size: size }, 'O(N)', () => {
				// eslint-disable-next-line @typescript-eslint/no-unused-vars
				for (const _ of redBlackMap) { /* iterate */ }
			});

			measure('RBMap.iterationReversed', { Size: size }, 'O(N)', () => {
				// eslint-disable-next-line @typescript-eslint/no-unused-vars
				for (const _ of redBlackMap.entriesReversed()) { /* iterate */ }
			});

			measure('Map.iteration', { Size: size }, 'O(N)', () => {
				// eslint-disable-next-line @typescript-eslint/no-unused-vars
				for (const _ of map) { /* iterate */ }
			});
		};

		runTest(10000);
		runTest(100000);
		runTest(500000);
	});

	it('should measure pop() and shift() performance', () => {
		const runTest = (size: number, ops: number) => {
			const redBlackMapShift = new RedBlackMap<number, number>(CompareNumbers);
			const redBlackMapPop = new RedBlackMap<number, number>(CompareNumbers);

			for (let i = 0; i < size + ops; i++) {
				redBlackMapShift.set(i, i);
				redBlackMapPop.set(i, i);
			}

			measure('RBMap.shift', { Size: size }, 'O(log N)', () => {
				for (let i = 0; i < ops; i++) {
					redBlackMapShift.shift();
				}
			});

			measure('RBMap.pop', { Size: size }, 'O(log N)', () => {
				for (let i = 0; i < ops; i++) {
					redBlackMapPop.pop();
				}
			});
		};

		runTest(10000, 100000);
		runTest(100000, 100000);
		runTest(500000, 100000);
	});

	it('should measure Constructor Initialization performance (with entries)', () => {
		const runTest = (size: number) => {
			const entries = new Array<[number, number]>(size);
			for (let i = 0; i < size; i++) {
				entries[i] = [i, i];
			}

			measure('RBMap.constructor (with entries)', { Size: size }, 'O(N log N)', () => {
				new RedBlackMap<number, number>(CompareNumbers, entries);
			});

			measure('Map.constructor (with entries)', { Size: size }, 'O(N)', () => {
				new Map<number, number>(entries);
			});
		};

		runTest(10000);
		runTest(100000);
		runTest(500000);
	});


	it('should measure clear() performance', () => {
		const runTest = (size: number) => {
			const redBlackMap = new RedBlackMap<number, number>(CompareNumbers);
			for (let i = 0; i < size; i++) redBlackMap.set(i, i);

			measure('RBMap.clear', { Size: size }, 'O(1)', () => {
				redBlackMap.clear();
				// Re-fill slightly to ensure it's still usable and wasn't just a no-op
				redBlackMap.set(1, 1);
			});
		};

		runTest(10000);
		runTest(100000);
		runTest(500000);
	});
});