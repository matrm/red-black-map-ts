import { expect, it, describe } from 'vitest';

import { RedBlackMap, CompareNumbers, CompareStrings, CompareStringsLocale, CompareDates, CompareBooleans, CompareBigInts } from '../src/index';
import { getRoot, getLeft, getRight, getParent, isRed, isBlack, getKey, getValue, callFixDelete, getVersion, callFirstGreaterThan, callFirstLessThan } from './test-accessors';
import { CompareNumbersSafe, CompareNumbersNaNFront } from './custom-comparators';

/**
 * Helper function to validate essential Red-Black Tree properties.
 * Checks:
 * 1. Root is black.
 * 2. No red node has a red child (no consecutive reds).
 * 3. All simple paths from a node to a descendant leaf contain the same number of black nodes (black height).
 * 4. Parent pointers are correct.
 */
function validateRedBlackMap<K, V>(redBlackMap: RedBlackMap<K, V>) {
	const root = getRoot(redBlackMap);

	// Property 1: Root is black (or null for empty map).
	expect(root === null || isBlack(root)).toBe(true);

	// Property 2 & 4 (Parent Pointer) Check:
	function checkNode(node: any | null, parent: any | null) {
		if (!node) return;

		// Check Property 2: No consecutive red nodes
		if (isRed(node) && parent && isRed(parent)) {
			expect.fail(`Validation failed: Two consecutive red nodes detected - Child: ${getKey(node)}, Parent: ${getKey(parent)}`);
		}

		// Check Property 4: Parent pointer correctness.
		expect(getParent(node)).toBe(parent);

		// Recurse.
		checkNode(getLeft(node), node);
		checkNode(getRight(node), node);
	}
	checkNode(root, null);

	// Property 3: Every simple path from a node to a descendant leaf has the same black height.
	function getBlackHeight(node: any | null): number {
		if (!node) {
			return 1;// Null nodes (leaves) are considered black and contribute 1 to black height.
		}

		const leftHeight = getBlackHeight(getLeft(node));
		const rightHeight = getBlackHeight(getRight(node));

		if (leftHeight !== rightHeight) {
			expect.fail(`Validation failed: Black height mismatch at node ${getKey(node)} - Left: ${leftHeight}, Right: ${rightHeight}`);
		}

		return leftHeight + (isBlack(node) ? 1 : 0);
	}

	getBlackHeight(root);
}

/**
 * Helper to compare contents of both a RedBlackMap and a native JS Map.
 */
function assertMapsAreEqual<K, V>(redBlackMap: RedBlackMap<K, V>, jsMap: Map<K, V>) {
	// 1. Check Size
	expect(redBlackMap.size).toBe(jsMap.size);

	// 2. Check content via RedBlackMap.forEach
	redBlackMap.forEach((value, key) => {
		expect(jsMap.has(key)).toBe(true);
		expect(jsMap.get(key)).toBe(value);
	});

	// 3. Check content via JS Map iteration
	for (const [key, value] of jsMap) {
		expect(redBlackMap.has(key)).toBe(true);
		expect(redBlackMap.get(key)).toBe(value);
	}

	// 4. Check keys() iterator
	const redBlackMapKeys = new Set(redBlackMap.keys());
	const jsKeys = new Set(jsMap.keys());
	expect(redBlackMapKeys).toEqual(jsKeys);

	// 5. Check values() iterator (bag comparison)
	const redBlackMapValues = Array.from(redBlackMap.values()).sort();
	const jsValues = Array.from(jsMap.values()).sort();
	expect(redBlackMapValues).toEqual(jsValues);
}

describe('RedBlackMap', () => {

	describe('Initialization', () => {
		it('should initialize an empty map', () => {
			const redBlackMap = new RedBlackMap<number, string>(CompareNumbers);
			expect(redBlackMap.size).toBe(0);
			const val = redBlackMap.get(1);
			expect(val).toBeUndefined();
			validateRedBlackMap(redBlackMap);
		});

		it('should initialize with an array of entries', () => {
			const entries: [number, string][] = [[1, 'one'], [2, 'two'], [3, 'three']];
			const redBlackMap = new RedBlackMap<number, string>(CompareNumbers, entries);
			expect(redBlackMap.size).toBe(3);
			expect(redBlackMap.get(1)).toBe('one');
			expect(redBlackMap.get(2)).toBe('two');
			expect(redBlackMap.get(3)).toBe('three');
			validateRedBlackMap(redBlackMap);
		});

		it('should initialize with a native Map', () => {
			const jsMap = new Map<number, string>([[10, 'ten'], [20, 'twenty']]);
			const redBlackMap = new RedBlackMap<number, string>(CompareNumbers, jsMap);
			expect(redBlackMap.size).toBe(2);
			expect(redBlackMap.get(10)).toBe('ten');
			expect(redBlackMap.get(20)).toBe('twenty');
			validateRedBlackMap(redBlackMap);
		});

		it('should handle duplicate keys during initialization by overwriting', () => {
			const entries: [number, string][] = [[1, 'one'], [2, 'two'], [1, 'one-new']];
			const redBlackMap = new RedBlackMap<number, string>(CompareNumbers, entries);
			expect(redBlackMap.size).toBe(2);
			expect(redBlackMap.get(1)).toBe('one-new');
			validateRedBlackMap(redBlackMap);
		});

		it('should throw TypeError when null is passed for entries but allow undefined', () => {
			// @ts-ignore
			expect(() => new RedBlackMap<number, string>(CompareNumbers, null)).toThrow(TypeError);
			// undefined should NOT throw because it triggers the default behavior (empty map)
			const redBlackMap = new RedBlackMap<number, string>(CompareNumbers, undefined);
			expect(redBlackMap.size).toBe(0);
		});

		it('should initialize correctly from another RedBlackMap instance', () => {
			const redBlackMapOriginal = new RedBlackMap<number, string>(CompareNumbers, [[1, 'a'], [2, 'b']]);
			const redBlackMapNew = new RedBlackMap<number, string>(CompareNumbers, redBlackMapOriginal);
			expect(redBlackMapNew.size).toBe(2);
			expect([...redBlackMapNew.entries()]).toEqual([[1, 'a'], [2, 'b']]);
			validateRedBlackMap(redBlackMapNew);
		});

		it('should initialize from a custom Generator', () => {
			function* entryGenerator(): Generator<[number, string]> {
				yield [1, 'one'];
				yield [2, 'two'];
			}
			const redBlackMap = new RedBlackMap<number, string>(CompareNumbers, entryGenerator());
			expect(redBlackMap.size).toBe(2);
			expect(redBlackMap.get(1)).toBe('one');
			expect(redBlackMap.get(2)).toBe('two');
			validateRedBlackMap(redBlackMap);
		});

		it('should throw when the entries iterable contains non-entry values', () => {
			const entries1: any = [[1, 'one'], null];
			expect(() => new RedBlackMap<number, string>(CompareNumbers, entries1)).toThrow();
			const entries2: any = [[1, 'one'], undefined];
			expect(() => new RedBlackMap<number, string>(CompareNumbers, entries2)).toThrow();
			const entries3: any = [[1, 'one'], 123];
			expect(() => new RedBlackMap<number, string>(CompareNumbers, entries3)).toThrow();
		});

		it('should throw when null is passed as the comparator (on first use)', () => {
			// @ts-ignore
			const redBlackMap = new RedBlackMap<number, string>(null);
			expect(() => redBlackMap.set(1, 'one')).toThrow();
		});
	});

	describe('Operations & Sorted Access', () => {
		describe('set / get / has', () => {
			it('should insert a single node and find it', () => {
				const redBlackMap = new RedBlackMap<number, string>(CompareNumbers);
				const instance = redBlackMap.set(1, 'one');

				expect(instance).toBe(redBlackMap);
				expect(redBlackMap.size).toBe(1);

				const val = redBlackMap.get(1);
				expect(val).toBe('one');

				const missing = redBlackMap.get(2);
				expect(missing).toBeUndefined();
				validateRedBlackMap(redBlackMap);
			});

			it('should overwrite value for existing key', () => {
				const redBlackMap = new RedBlackMap<number, string>(CompareNumbers);
				redBlackMap.set(1, 'one');
				expect(redBlackMap.size).toBe(1);

				const instance = redBlackMap.set(1, 'one-updated');
				expect(instance.size).toBe(1);
				expect(redBlackMap.get(1)).toBe('one-updated');
				validateRedBlackMap(redBlackMap);
			});

			it('should correctly handle has method', () => {
				const redBlackMap = new RedBlackMap<number, string>(CompareNumbers);
				const hasBefore = redBlackMap.has(1);
				expect(hasBefore).toBe(false);

				redBlackMap.set(1, 'one');
				const hasAfter = redBlackMap.has(1);
				expect(hasAfter).toBe(true);

				const hasOther = redBlackMap.has(2);
				expect(hasOther).toBe(false);

				const deleted = redBlackMap.delete(1);
				expect(deleted).toBe(true);
				expect(redBlackMap.has(1)).toBe(false);
				validateRedBlackMap(redBlackMap);
			});

			it('should return the map instance from set() to allow chaining', () => {
				const redBlackMap = new RedBlackMap<number, string>(CompareNumbers);
				const chain = redBlackMap.set(1, 'one');
				expect(chain).toBe(redBlackMap);

				redBlackMap.set(2, 'two').set(3, 'three');
				expect(redBlackMap.size).toBe(3);
				expect(redBlackMap.get(1)).toBe('one');
				expect(redBlackMap.get(2)).toBe('two');
				expect(redBlackMap.get(3)).toBe('three');
				validateRedBlackMap(redBlackMap);
			});

			it('should allow null and undefined as values', () => {
				const redBlackMap = new RedBlackMap<number, string | null | undefined>(CompareNumbers);
				redBlackMap.set(1, null);
				redBlackMap.set(2, undefined);

				expect(redBlackMap.has(1)).toBe(true);
				expect(redBlackMap.get(1)).toBe(null);
				expect(redBlackMap.has(2)).toBe(true);
				expect(redBlackMap.get(2)).toBeUndefined();

				expect(redBlackMap.has(3)).toBe(false);
				expect(redBlackMap.get(3)).toBeUndefined();
				validateRedBlackMap(redBlackMap);
			});
		});

		describe('delete', () => {
			it('should return false when removing a node that doesn’t exist', () => {
				const redBlackMap = new RedBlackMap<number, string>(CompareNumbers);
				redBlackMap.set(1, 'one');
				expect(redBlackMap.size).toBe(1);
				const deleted = redBlackMap.delete(2);
				expect(deleted).toBe(false);
				expect(redBlackMap.size).toBe(1);
				validateRedBlackMap(redBlackMap);
			});

			it('should correctly remove a red leaf node', () => {
				const redBlackMap = new RedBlackMap<number, string>(CompareNumbers);
				redBlackMap.set(4, 'four');
				redBlackMap.set(3, 'three');
				redBlackMap.set(5, 'five');
				redBlackMap.set(1, 'one');
				expect(redBlackMap.size).toBe(4);
				validateRedBlackMap(redBlackMap);

				const deleted = redBlackMap.delete(1);
				expect(deleted).toBe(true);
				expect(redBlackMap.size).toBe(3);
				expect(redBlackMap.get(1)).toBeUndefined();
				const keys = [...redBlackMap.keys()];
				expect(keys).toEqual([3, 4, 5]);
				validateRedBlackMap(redBlackMap);
			});

			it('should handle removal of a node with two children where successor is its right child', () => {
				const redBlackMap = new RedBlackMap<number, string>(CompareNumbers);
				redBlackMap.set(5, 'five');
				redBlackMap.set(3, 'three');
				redBlackMap.set(6, 'six');
				expect(redBlackMap.size).toBe(3);
				validateRedBlackMap(redBlackMap);

				const deleted = redBlackMap.delete(5);
				expect(deleted).toBe(true);
				expect(redBlackMap.size).toBe(2);
				expect(redBlackMap.get(5)).toBeUndefined();
				const keys = [...redBlackMap.keys()];
				expect(keys).toEqual([3, 6]);
				validateRedBlackMap(redBlackMap);
			});

			it('should handle removal of a node with two children where successor is NOT its direct child', () => {
				const redBlackMap = new RedBlackMap<number, string>(CompareNumbers);
				// Building a tree where 5 has two children, and successor of 5 is 6.
				// 6 is not a direct child of 5.
				//        5
				//      /   \
				//     3     8
				//          / \
				//         6   9
				//          \
				//           7
				[5, 3, 8, 6, 9, 7].forEach(k => redBlackMap.set(k, k.toString()));
				validateRedBlackMap(redBlackMap);

				const deleted = redBlackMap.delete(5);
				expect(deleted).toBe(true);
				expect(redBlackMap.size).toBe(5);
				expect(redBlackMap.get(5)).toBeUndefined();
				const keys = [...redBlackMap.keys()];
				expect(keys).toEqual([3, 6, 7, 8, 9]);
				validateRedBlackMap(redBlackMap);
			});

			it('should handle complex deletion fixups (Case 1, 2, 3, 4)', () => {
				const redBlackMap = new RedBlackMap<number, string>(CompareNumbers);
				[10, 20, 30, 40, 50, 60, 70, 80, 90].forEach(k => redBlackMap.set(k, `val${k}`));

				const d1 = redBlackMap.delete(10);// Case 2
				expect(d1).toBe(true);
				validateRedBlackMap(redBlackMap);

				const d2 = redBlackMap.delete(50);// Case 4
				expect(d2).toBe(true);
				validateRedBlackMap(redBlackMap);

				redBlackMap.delete(20);
				redBlackMap.delete(40);
				validateRedBlackMap(redBlackMap);

				expect(redBlackMap.size).toBe(5);
			});

			describe('Exhaustive Deletion Fixup Cases', () => {
				it('should hit Case 1: Sibling is RED (Left Child Deletion)', () => {
					const redBlackMap = new RedBlackMap<number, number>(CompareNumbers);
					// Setup a tree where the node to be deleted is BLACK and its sibling is RED.
					[10, 7, 15, 12, 17, 11].forEach(n => redBlackMap.set(n, n));
					// Tree structure:
					//      10(B)
					//     /  \
					//   7(B) 15(R)
					//       /  \
					//     12(B) 17(B)
					//     /
					//   11(R)
					// Delete 7. Sibling of 7 is 15, which is RED.
					redBlackMap.delete(7);
					validateRedBlackMap(redBlackMap);
				});

				it('should hit Case 1: Sibling is RED (Right Child Deletion)', () => {
					const redBlackMap = new RedBlackMap<number, number>(CompareNumbers);
					// Setup a tree where the node to be deleted is BLACK and its sibling is RED.
					[10, 15, 7, 8, 5, 9].forEach(n => redBlackMap.set(n, n));
					// Tree structure (symmetric to above):
					//      10(B)
					//     /  \
					//   7(R) 15(B)
					//   /  \
					// 5(B)  8(B)
					//        \
					//         9(R)
					// Delete 15. Sibling of 15 is 7, which is RED.
					redBlackMap.delete(15);
					validateRedBlackMap(redBlackMap);
				});

				it('should hit Case 2: Sibling is BLACK, both children are BLACK (Propagation)', () => {
					const redBlackMap = new RedBlackMap<number, number>(CompareNumbers);
					[20, 10, 30].forEach(n => redBlackMap.set(n, n));
					// 20(B)
					// / \
					// 10(B) 30(B)
					// Delete 10. Sibling 30 is BLACK, its children (null) are BLACK.
					// Case 2: 30 becomes RED, currentX becomes 20. Loop terminates because currentX is root.
					redBlackMap.delete(10);
					validateRedBlackMap(redBlackMap);
					expect(isBlack(getRoot(redBlackMap))).toBe(true);
					expect(isRed(getRight(getRoot(redBlackMap)))).toBe(true);
				});

				it('should hit Case 3: Sibling is BLACK, inner child is RED, outer child is BLACK', () => {
					const redBlackMap = new RedBlackMap<number, number>(CompareNumbers);
					[20, 10, 40, 30].forEach(n => redBlackMap.set(n, n));
					// 20(B)
					// / \
					// 10(B) 40(B)
					//       /
					//      30(R)
					// Delete 10. Sibling 40 is BLACK. 40.left is 30(R), 40.right is null(B).
					// Case 3 (Left child deletion): Sibling w is 40. w.right is BLACK, w.left is RED.
					redBlackMap.delete(10);
					validateRedBlackMap(redBlackMap);
				});

				it('should hit Case 3: Symmetric (Right child deletion)', () => {
					const redBlackMap = new RedBlackMap<number, number>(CompareNumbers);
					[20, 40, 10, 15].forEach(n => redBlackMap.set(n, n));
					// 20(B)
					// / \
					// 10(B) 40(B)
					//   \
					//   15(R)
					// Delete 40. Sibling 10 is BLACK. 10.left is null(B), 10.right is 15(R).
					redBlackMap.delete(40);
					validateRedBlackMap(redBlackMap);
				});

				it('should hit Case 4: Sibling is BLACK, outer child is RED (Left child deletion)', () => {
					const redBlackMap = new RedBlackMap<number, number>(CompareNumbers);
					[20, 10, 40, 50].forEach(n => redBlackMap.set(n, n));
					// 20(B)
					// / \
					// 10(B) 40(B)
					//       \
					//       50(R)
					// Delete 10. Sibling 40 is BLACK. 40.right is 50(R).
					redBlackMap.delete(10);
					validateRedBlackMap(redBlackMap);
				});

				it('should hit Case 4: Symmetric (Right child deletion)', () => {
					const redBlackMap = new RedBlackMap<number, number>(CompareNumbers);
					[20, 40, 10, 5].forEach(n => redBlackMap.set(n, n));
					// 20(B)
					// / \
					// 10(B) 40(B)
					// /
					// 5(R)
					// Delete 40. Sibling 10 is BLACK. 10.left is 5(R).
					redBlackMap.delete(40);
					validateRedBlackMap(redBlackMap);
				});
			});

			it('should handle Case 2 propagation to root and clearing map', () => {
				const redBlackMap = new RedBlackMap<number, number>(CompareNumbers);
				redBlackMap.set(10, 10);
				redBlackMap.delete(10);
				expect(redBlackMap.size).toBe(0);
				expect(getRoot(redBlackMap)).toBeNull();
				validateRedBlackMap(redBlackMap);
			});

			it('should cover the rescue logic in _getSuccessor when successor is moved', () => {
				const redBlackMap = new RedBlackMap<number, number>(CompareNumbers);
				// 20(B)
				// /  \
				// 10(B) 30(B)
				//       / \
				//      25(B) 40(B)
				[20, 10, 30, 25, 40].forEach(n => redBlackMap.set(n, n));

				const it = redBlackMap.keys();
				it.next();// 10
				it.next();// 20

				// Now at 20. nextNode pre-calculated is 25.
				// Delete 20. successor is 25. 25 moves to 20's spot.
				redBlackMap.delete(20);

				// it.next() should still find 25.
				expect(it.next().value).toBe(25);
				expect(it.next().value).toBe(30);
				expect(it.next().value).toBe(40);
				expect(it.next().done).toBe(true);
			});

			it('should cover the rescue logic in _getPredecessor when predecessor is moved', () => {
				const redBlackMap = new RedBlackMap<number, number>(CompareNumbers);
				// 30(B)
				// /  \
				// 20(B) 40(B)
				// / \
				// 10(B) 25(B)
				[30, 20, 40, 10, 25].forEach(n => redBlackMap.set(n, n));

				const it = redBlackMap.keysReversed();
				it.next();// 40
				it.next();// 30

				// Now at 30. prevNode pre-calculated is 25.
				// Delete 30. predecessor is 25. 25 moves to 30's spot.
				redBlackMap.delete(30);

				expect(it.next().value).toBe(25);
				expect(it.next().value).toBe(20);
				expect(it.next().value).toBe(10);
				expect(it.next().done).toBe(true);
			});

			it('should trigger rescue logic where r is used as start node in _getSuccessor', () => {
				const redBlackMap = new RedBlackMap<number, number>(CompareNumbers);
				// 10(B) -> 20(B)
				[10, 20].forEach(n => redBlackMap.set(n, n));

				const it = redBlackMap.keys();
				it.next();// 10

				// Delete 10. 20 moves to root.
				redBlackMap.delete(10);

				// _getSuccessor(10) uses rescue logic, r becomes 20, start becomes 20.
				expect(it.next().value).toBe(20);
				expect(it.next().done).toBe(true);
			});

			it('should trigger rescue logic where r is used as start node in _getPredecessor', () => {
				const redBlackMap = new RedBlackMap<number, number>(CompareNumbers);
				// 20(B)
				// /
				// 10(B)
				[20, 10].forEach(n => redBlackMap.set(n, n));

				const it = redBlackMap.keysReversed();
				it.next();// 20

				// Delete 20. 10 moves to root.
				redBlackMap.delete(20);

				// _getPredecessor(20) uses rescue logic, r becomes 10, start becomes 10.
				expect(it.next().value).toBe(10);
				expect(it.next().done).toBe(true);
			});

			it('should cover all branches of _fixDelete including Case 3 and symmetric cases', () => {
				// Case 3 (left child) -> Case 4
				// We need a black sibling with a red left child and black right child.
				const redBlackMap1 = new RedBlackMap<number, number>(CompareNumbers);
				// Manual construction of a scenario for Case 3 (currentX is left child)
				[20, 10, 40, 35, 30].forEach(n => redBlackMap1.set(n, n));
				// 20(B)
				//  / \
				// 10(B) 35(B)
				//       /  \
				//      30(R) 40(R)
				// Delete 10. sibling is 35 (B). 35.left is 30(R), 35.right is 40(R).
				// This hits Case 4 directly because 35.right is RED.
				// To hit Case 3, we need 35.right to be BLACK.

				const redBlackMap2 = new RedBlackMap<number, number>(CompareNumbers);
				[20, 10, 40, 30].forEach(n => redBlackMap2.set(n, n));
				// 20(B)
				//  / \
				// 10(B) 40(B)
				//       /
				//      30(R)
				// Delete 10. sibling is 40 (B). 40.right is null (B). 40.left is 30(R).
				// This hits Case 3 (sibling is 40, 40.right is B, 40.left is R).
				redBlackMap2.delete(10);
				validateRedBlackMap(redBlackMap2);

				// Symmetric Case 3 (currentX is right child)
				const redBlackMap3 = new RedBlackMap<number, number>(CompareNumbers);
				[20, 40, 10, 15].forEach(n => redBlackMap3.set(n, n));
				// 20(B)
				//  / \
				// 10(B) 40(B)
				//   \
				//   15(R)
				// Delete 40. sibling is 10 (B). 10.left is null (B). 10.right is 15(R).
				redBlackMap3.delete(40);
				validateRedBlackMap(redBlackMap3);
			});

			it('should handle deletion that moves problem to root (Case 2 at root)', () => {
				const redBlackMap = new RedBlackMap<number, string>(CompareNumbers);
				redBlackMap.set(20, 'twenty');
				redBlackMap.set(10, 'ten');
				redBlackMap.set(30, 'thirty');
				const deleted = redBlackMap.delete(10);
				expect(deleted).toBe(true);
				expect(redBlackMap.size).toBe(2);
				validateRedBlackMap(redBlackMap);
			});

			it('should handle a large number of insertions and deletions', () => {
				const redBlackMap = new RedBlackMap<number, string>(CompareNumbers);
				const N = 1000;
				const keys = Array.from({ length: N }, (_, i) => i);

				// Shuffle and insert
				for (let i = keys.length - 1; i > 0; i--) {
					const j = Math.floor(Math.random() * (i + 1));
					[keys[i], keys[j]] = [keys[j], keys[i]];
				}
				keys.forEach(k => redBlackMap.set(k, `val${k}`));
				expect(redBlackMap.size).toBe(N);
				validateRedBlackMap(redBlackMap);

				// Shuffle and delete half
				for (let i = keys.length - 1; i > 0; i--) {
					const j = Math.floor(Math.random() * (i + 1));
					[keys[i], keys[j]] = [keys[j], keys[i]];
				}
				for (let i = 0; i < N / 2; i++) {
					const deleted = redBlackMap.delete(keys[i]);
					expect(deleted).toBe(true);
				}
				expect(redBlackMap.size).toBe(N - N / 2);
				validateRedBlackMap(redBlackMap);

				const remainingKeys = keys.slice(N / 2).sort((a, b) => a - b);
				const currentKeys = [...redBlackMap.keys()];
				expect(currentKeys).toEqual(remainingKeys);
			});

			it('should handle deleting the root node when it is the only node (Black root)', () => {
				const redBlackMap = new RedBlackMap<number, string>(CompareNumbers);
				redBlackMap.set(10, 'ten');
				// Initially, root is black.
				const root = getRoot(redBlackMap);
				expect(isBlack(root)).toBe(true);

				const deleted = redBlackMap.delete(10);
				expect(deleted).toBe(true);
				expect(redBlackMap.size).toBe(0);
				expect(getRoot(redBlackMap)).toBe(null);
				validateRedBlackMap(redBlackMap);
			});

			it('should correctly handle re-inserting a deleted key', () => {
				const redBlackMap = new RedBlackMap<number, string>(CompareNumbers);
				redBlackMap.set(1, 'one');
				const deleted = redBlackMap.delete(1);
				expect(deleted).toBe(true);
				expect(redBlackMap.has(1)).toBe(false);
				redBlackMap.set(1, 'one-new');
				expect(redBlackMap.has(1)).toBe(true);
				expect(redBlackMap.get(1)).toBe('one-new');
				expect(redBlackMap.size).toBe(1);
				validateRedBlackMap(redBlackMap);
			});

			it('should retain structural pointers of deleted nodes to allow O(1) re-syncing', () => {
				const redBlackMap = new RedBlackMap<number, string>(CompareNumbers);
				redBlackMap.set(2, 'two');
				redBlackMap.set(1, 'one');
				redBlackMap.set(3, 'three');

				const root = getRoot(redBlackMap);
				const node1 = getLeft(root);

				redBlackMap.delete(1);

				expect((node1 as any).color).toBe(-1);
				// Verify internal tree pointers are retained.
				expect(getParent(node1)).toBe(root);

				// Crucially: verify the user's data (value) is cleared for GC,
				// while the key is kept for structural navigation.
				expect(getKey(node1)).not.toBeNull();
				expect(getValue(node1)).toBeNull();
			});

			it('should retain structural pointers of deleted nodes when they have two children', () => {
				const redBlackMap = new RedBlackMap<number, string>(CompareNumbers);
				redBlackMap.set(2, 'two');
				redBlackMap.set(1, 'one');
				redBlackMap.set(4, 'four');
				redBlackMap.set(3, 'three');

				const node2 = getRoot(redBlackMap);
				redBlackMap.delete(2);

				expect((node2 as any).color).toBe(-1);
				// Verify internal tree pointers are retained.
				expect(getLeft(node2)).not.toBeNull();
				expect(getRight(node2)).not.toBeNull();

				// Crucially: verify the user's data (value) is cleared for GC,
				// while the key is kept for structural navigation.
				expect(getKey(node2)).not.toBeNull();
				expect(getValue(node2)).toBeNull();
			});

			it('should maintain red-black properties through random operations (fuzzing)', () => {
				const redBlackMap = new RedBlackMap<number, number>(CompareNumbers);
				const keysSet = new Set<number>();
				const iterations = 5000;

				for (let i = 0; i < iterations; i++) {
					const op = Math.random();
					if (op < 0.5) {
						const key = Math.floor(Math.random() * 1000);
						redBlackMap.set(key, key);
						keysSet.add(key);
					} else {
						if (keysSet.size > 0) {
							const keys = Array.from(keysSet);
							const key = keys[Math.floor(Math.random() * keys.length)];
							redBlackMap.delete(key);
							keysSet.delete(key);
						}
					}
					if (i % 500 === 0) {
						validateRedBlackMap(redBlackMap);
						expect(redBlackMap.size).toBe(keysSet.size);
					}
				}
				validateRedBlackMap(redBlackMap);
			});
		});

		describe('shift', () => {
			it('should remove and return the minimum entry', () => {
				const redBlackMap = new RedBlackMap<number, string>(CompareNumbers);
				redBlackMap.set(20, 'twenty').set(10, 'ten').set(30, 'thirty');

				const entry = redBlackMap.shift();
				expect(entry).toEqual([10, 'ten']);
				expect(redBlackMap.size).toBe(2);
				expect(redBlackMap.has(10)).toBe(false);
				const keys = [...redBlackMap.keys()];
				expect(keys).toEqual([20, 30]);
				validateRedBlackMap(redBlackMap);
			});

			it('should return undefined if map is empty', () => {
				const redBlackMap = new RedBlackMap<number, string>(CompareNumbers);
				const entry = redBlackMap.shift();
				expect(entry).toBeUndefined();
			});

			it('should work correctly until empty', () => {
				const redBlackMap = new RedBlackMap<number, string>(CompareNumbers);
				[3, 1, 2].forEach(k => redBlackMap.set(k, k.toString()));

				expect(redBlackMap.shift() as [number, string]).toEqual([1, '1']);
				expect(redBlackMap.shift() as [number, string]).toEqual([2, '2']);
				expect(redBlackMap.shift() as [number, string]).toEqual([3, '3']);
				expect(redBlackMap.shift()).toBeUndefined();
				expect(redBlackMap.size).toBe(0);
			});

			it('should handle shift on a map with exactly one element', () => {
				const redBlackMap = new RedBlackMap<number, string>(CompareNumbers);
				redBlackMap.set(10, 'ten');
				expect(redBlackMap.shift()).toEqual([10, 'ten']);
				expect(redBlackMap.size).toBe(0);
				validateRedBlackMap(redBlackMap);
			});

			it('should remain valid after many consecutive shift operations', () => {
				const redBlackMap = new RedBlackMap<number, string>(CompareNumbers);
				const N = 100;
				for (let i = 0; i < N; i++) redBlackMap.set(i, i.toString());

				for (let i = 0; i < N; i++) {
					const entry = redBlackMap.shift();
					expect(entry).toEqual([i, i.toString()]);
					validateRedBlackMap(redBlackMap);
				}
				expect(redBlackMap.size).toBe(0);
			});
		});

		describe('pop', () => {
			it('should remove and return the maximum entry', () => {
				const redBlackMap = new RedBlackMap<number, string>(CompareNumbers);
				redBlackMap.set(20, 'twenty').set(10, 'ten').set(30, 'thirty');

				const entry = redBlackMap.pop();
				expect(entry).toEqual([30, 'thirty']);
				expect(redBlackMap.size).toBe(2);
				expect(redBlackMap.has(30)).toBe(false);
				const keys = [...redBlackMap.keys()];
				expect(keys).toEqual([10, 20]);
				validateRedBlackMap(redBlackMap);
			});

			it('should return undefined if map is empty', () => {
				const redBlackMap = new RedBlackMap<number, string>(CompareNumbers);
				const entry = redBlackMap.pop();
				expect(entry).toBeUndefined();
			});

			it('should work correctly until empty', () => {
				const redBlackMap = new RedBlackMap<number, string>(CompareNumbers);
				[3, 1, 2].forEach(k => redBlackMap.set(k, k.toString()));

				expect(redBlackMap.pop() as [number, string]).toEqual([3, '3']);
				expect(redBlackMap.pop() as [number, string]).toEqual([2, '2']);
				expect(redBlackMap.pop() as [number, string]).toEqual([1, '1']);
				expect(redBlackMap.pop()).toBeUndefined();
				expect(redBlackMap.size).toBe(0);
			});

			it('should remain valid after many consecutive pop operations', () => {
				const redBlackMap = new RedBlackMap<number, string>(CompareNumbers);
				const N = 100;
				for (let i = 0; i < N; i++) redBlackMap.set(i, i.toString());

				for (let i = N - 1; i >= 0; i--) {
					const entry = redBlackMap.pop();
					expect(entry).toEqual([i, i.toString()]);
					validateRedBlackMap(redBlackMap);
				}
				expect(redBlackMap.size).toBe(0);
			});

			it('should handle pop on a map with exactly one element', () => {
				const redBlackMap = new RedBlackMap<number, string>(CompareNumbers);
				redBlackMap.set(10, 'ten');
				expect(redBlackMap.pop()).toEqual([10, 'ten']);
				expect(redBlackMap.size).toBe(0);
				validateRedBlackMap(redBlackMap);
			});
		});

		describe('clear', () => {
			it('should clear the map', () => {
				const redBlackMap = new RedBlackMap<number, string>(CompareNumbers);
				redBlackMap.set(1, 'one');
				redBlackMap.set(2, 'two');
				expect(redBlackMap.size).toBe(2);
				redBlackMap.clear();
				expect(redBlackMap.size).toBe(0);
				expect(redBlackMap.get(1)).toBeUndefined();
				expect([...redBlackMap.keys()]).toEqual([]);
				validateRedBlackMap(redBlackMap);
			});

			it('should increment version on clear', () => {
				const redBlackMap = new RedBlackMap<number, string>(CompareNumbers);
				redBlackMap.set(1, 'one');
				const v1 = getVersion(redBlackMap);
				redBlackMap.clear();
				const v2 = getVersion(redBlackMap);
				expect(v2).toBeGreaterThan(v1);
			});
		});

		describe('version increment', () => {
			it('should increment version on set', () => {
				const redBlackMap = new RedBlackMap<number, string>(CompareNumbers);
				const v1 = getVersion(redBlackMap);
				redBlackMap.set(1, 'one');
				const v2 = getVersion(redBlackMap);
				expect(v2).toBeGreaterThan(v1);
			});

			it('should increment version on delete', () => {
				const redBlackMap = new RedBlackMap<number, string>(CompareNumbers);
				redBlackMap.set(1, 'one');
				const v1 = getVersion(redBlackMap);
				redBlackMap.delete(1);
				const v2 = getVersion(redBlackMap);
				expect(v2).toBeGreaterThan(v1);
			});

			it('should increment version on shift', () => {
				const redBlackMap = new RedBlackMap<number, string>(CompareNumbers);
				redBlackMap.set(1, 'one').set(2, 'two');
				const v1 = getVersion(redBlackMap);
				redBlackMap.shift();
				const v2 = getVersion(redBlackMap);
				expect(v2).toBeGreaterThan(v1);
			});

			it('should increment version on pop', () => {
				const redBlackMap = new RedBlackMap<number, string>(CompareNumbers);
				redBlackMap.set(1, 'one').set(2, 'two');
				const v1 = getVersion(redBlackMap);
				redBlackMap.pop();
				const v2 = getVersion(redBlackMap);
				expect(v2).toBeGreaterThan(v1);
			});
		});

		describe('forEach', () => {
			it('should implement forEach with correct signature (value, key, map)', () => {
				const redBlackMap = new RedBlackMap<number, string>(CompareNumbers);
				redBlackMap.set(1, 'one').set(2, 'two');

				const result: any[] = [];
				redBlackMap.forEach((value, key, redBlackMapInstance) => {
					result.push({ value, key, mapSize: redBlackMapInstance.size });
					expect(redBlackMapInstance).toBe(redBlackMap);
				});

				expect(result).toEqual([
					{ value: 'one', key: 1, mapSize: 2 },
					{ value: 'two', key: 2, mapSize: 2 }
				]);
			});

			it('should support thisArg in forEach', () => {
				const redBlackMap = new RedBlackMap<number, string>(CompareNumbers);
				redBlackMap.set(10, 'ten');

				const context = { multiplier: 2 };
				redBlackMap.forEach(function (this: typeof context, value, key) {
					expect(this.multiplier).toBe(2);
					expect(key).toBe(10);
				}, context);
			});

			it('should handle adding elements during forEach', () => {
				const redBlackMap = new RedBlackMap<number, number>(CompareNumbers);
				redBlackMap.set(1, 1).set(2, 2);

				const visited: number[] = [];
				redBlackMap.forEach((value, key) => {
					visited.push(key);
					if (key === 1) {
						redBlackMap.set(3, 3);
					}
				});
				// Iterator handles mutations by re-syncing, so it should visit 3.
				expect(visited).toEqual([1, 2, 3]);
			});

			it('should handle deleting elements during forEach', () => {
				const redBlackMap = new RedBlackMap<number, number>(CompareNumbers);
				redBlackMap.set(1, 1).set(2, 2).set(3, 3);

				const visited: number[] = [];
				redBlackMap.forEach((value, key) => {
					visited.push(key);
					if (key === 1) {
						redBlackMap.delete(2);
					}
				});
				expect(visited).toEqual([1, 3]);
			});

			it('should handle nested forEach calls', () => {
				const redBlackMap = new RedBlackMap<number, number>(CompareNumbers);
				[1, 2].forEach(n => redBlackMap.set(n, n));

				const results: string[] = [];
				redBlackMap.forEach((v1, k1) => {
					redBlackMap.forEach((v2, k2) => {
						results.push(`${k1}-${k2}`);
					});
				});

				expect(results).toEqual(['1-1', '1-2', '2-1', '2-2']);
			});

			it('should throw when null is passed as the callback', () => {
				const redBlackMap = new RedBlackMap<number, string>(CompareNumbers);
				redBlackMap.set(1, 'one');
				// @ts-ignore
				expect(() => redBlackMap.forEach(null)).toThrow();
			});
		});

		describe('forEachReversed', () => {
			it('should iterate in descending order with correct signature', () => {
				const redBlackMap = new RedBlackMap<number, string>(CompareNumbers);
				redBlackMap.set(1, 'one').set(2, 'two').set(3, 'three');

				const result: any[] = [];
				redBlackMap.forEachReversed((value, key, redBlackMapInstance) => {
					result.push({ value, key, mapSize: redBlackMapInstance.size });
					expect(redBlackMapInstance).toBe(redBlackMap);
				});

				expect(result).toEqual([
					{ value: 'three', key: 3, mapSize: 3 },
					{ value: 'two', key: 2, mapSize: 3 },
					{ value: 'one', key: 1, mapSize: 3 }
				]);
			});

			it('should support thisArg in forEachReversed', () => {
				const redBlackMap = new RedBlackMap<number, string>(CompareNumbers);
				redBlackMap.set(10, 'ten');

				const context = { multiplier: 2 };
				redBlackMap.forEachReversed(function (this: typeof context, value, key) {
					expect(this.multiplier).toBe(2);
					expect(key).toBe(10);
				}, context);
			});

			it('should throw when null is passed as the callback', () => {
				const redBlackMap = new RedBlackMap<number, string>(CompareNumbers);
				redBlackMap.set(1, 'one');
				// @ts-ignore
				expect(() => redBlackMap.forEachReversed(null)).toThrow();
			});
		});

		describe('NaN and Incomparable Keys', () => {
			it('should throw TypeError when interacting with NaN keys (CompareNumbers)', () => {
				const redBlackMap = new RedBlackMap<number, string>(CompareNumbers);
				redBlackMap.set(10, 'ten');

				expect(() => redBlackMap.set(NaN, 'nan')).toThrow(TypeError);
				expect(() => redBlackMap.get(NaN)).toThrow(TypeError);
				expect(() => redBlackMap.has(NaN)).toThrow(TypeError);
				expect(() => redBlackMap.delete(NaN)).toThrow(TypeError);

				expect(redBlackMap.size).toBe(1);
				validateRedBlackMap(redBlackMap);
			});

			it('should throw TypeError when interacting with incomparable keys (CompareNumbersSafe)', () => {
				const redBlackMap = new RedBlackMap<number, string>(CompareNumbersSafe);
				redBlackMap.set(10, 'ten');

				expect(() => redBlackMap.set(NaN, 'nan')).toThrow(TypeError);
				// @ts-ignore
				expect(() => redBlackMap.set('10', 'string-ten')).toThrow(TypeError);
				expect(() => redBlackMap.get(NaN)).toThrow(TypeError);
				// @ts-ignore
				expect(() => redBlackMap.get('10')).toThrow(TypeError);
				expect(() => redBlackMap.has(NaN)).toThrow(TypeError);
				// @ts-ignore
				expect(() => redBlackMap.has('10')).toThrow(TypeError);
				expect(() => redBlackMap.delete(NaN)).toThrow(TypeError);
				// @ts-ignore
				expect(() => redBlackMap.delete('10')).toThrow(TypeError);

				expect(redBlackMap.size).toBe(1);
				validateRedBlackMap(redBlackMap);
			});

			it('should fail naturally (throw TypeError) when passing a wrong type to a built-in comparator', () => {
				const redBlackMap = new RedBlackMap<number, string>(CompareNumbersSafe);
				// @ts-ignore
				expect(() => redBlackMap.set('a', 'apple')).toThrow(TypeError);
			});

			it('should handle incomparable keys as the first insertion gracefully', () => {
				const redBlackMap = new RedBlackMap<number, string>(CompareNumbersSafe);
				expect(() => redBlackMap.set(NaN, 'nan')).toThrow(TypeError);
				expect(redBlackMap.size).toBe(0);
				redBlackMap.set(10, 'ten');
				expect(redBlackMap.size).toBe(1);
				expect(redBlackMap.get(10)).toBe('ten');
				validateRedBlackMap(redBlackMap);
			});

			it('should throw TypeError for incomparable keys in range options', () => {
				const redBlackMap = new RedBlackMap<number, string>(CompareNumbersSafe);
				[1, 2, 3].forEach(n => redBlackMap.set(n, n.toString()));

				expect(() => [...redBlackMap.keys({ gte: NaN })]).toThrow(TypeError);
				expect(() => [...redBlackMap.keys({ gt: NaN })]).toThrow(TypeError);
				expect(() => [...redBlackMap.keysReversed({ lte: NaN })]).toThrow(TypeError);
				expect(() => [...redBlackMap.keysReversed({ lt: NaN })]).toThrow(TypeError);
			});

			it('should throw TypeError for incomparable keys in _firstGreaterThan and _firstLessThan', () => {
				const redBlackMap = new RedBlackMap<number, string>(CompareNumbersSafe);
				redBlackMap.set(10, 'ten');

				expect(() => callFirstGreaterThan(redBlackMap, NaN)).toThrow(TypeError);
				expect(() => callFirstLessThan(redBlackMap, NaN)).toThrow(TypeError);
			});

			it('should throw TypeError when a key in the tree becomes incomparable during iteration', () => {
				const keyObj = { id: 10 };
				// Custom comparator that allows the initial set but will throw when id is NaN
				const customCmp = (a: any, b: any) => {
					const res = a.id - b.id;
					if (Object.is(res, NaN)) return NaN;
					return res;
				};
				const redBlackMap = new RedBlackMap<any, number>(customCmp);

				redBlackMap.set(keyObj, 10);
				redBlackMap.set({ id: 20 }, 20);

				const it = redBlackMap.entries({ lte: { id: 100 } });
				// Mutate key to be incomparable with the bound
				keyObj.id = NaN;

				expect(() => it.next()).toThrow(TypeError);
			});

			it('should throw TypeError when a key in the tree becomes incomparable during reversed iteration', () => {
				const keyObj = { id: 10 };
				const customCmp = (a: any, b: any) => {
					const res = a.id - b.id;
					if (Object.is(res, NaN)) return NaN;
					return res;
				};
				const redBlackMap = new RedBlackMap<any, number>(customCmp);

				redBlackMap.set(keyObj, 10);
				redBlackMap.set({ id: 5 }, 5);

				const it = redBlackMap.entriesReversed({ gte: { id: 0 } });
				// Mutate key to be incomparable with the bound
				keyObj.id = NaN;

				expect(() => it.next()).toThrow(TypeError);
			});

			it('should not allow NaN to act as a universal key in CompareNumbersNaNFront', () => {
				const redBlackMap = new RedBlackMap<number, string>(CompareNumbersNaNFront);
				redBlackMap.set(NaN, 'nan-value');

				// @ts-ignore
				expect(() => redBlackMap.set('hello', 'string-value')).toThrow(TypeError);
				// @ts-ignore
				expect(() => redBlackMap.get('hello')).toThrow(TypeError);
				// @ts-ignore
				expect(() => redBlackMap.has('hello')).toThrow(TypeError);

				expect(redBlackMap.size).toBe(1);
				expect(redBlackMap.get(NaN)).toBe('nan-value');
			});

			it('should not incorrectly cache incomparable keys after a failed set()', () => {
				const redBlackMap = new RedBlackMap<number, string>(CompareNumbersSafe);
				const incomparableKey = 'not-a-number' as any;
				expect(() => redBlackMap.set(incomparableKey, 'val')).toThrow(TypeError);
				expect(redBlackMap.has(incomparableKey)).toBe(false);
				expect(redBlackMap.get(incomparableKey)).toBeUndefined();
			});

			it('should hit the cache for NaN keys when using CompareNumbersNaNFront', () => {
				const redBlackMap = new RedBlackMap<number, string>(CompareNumbersNaNFront);
				redBlackMap.set(NaN, 'nan-value');
				expect(redBlackMap.get(NaN)).toBe('nan-value');
				expect(redBlackMap.has(NaN)).toBe(true);
			});
		});

		describe('Internal Cache Behavior', () => {
			it('should cache the last accessed node on set', () => {
				const redBlackMap = new RedBlackMap<number, string>(CompareNumbers);
				redBlackMap.set(1, 'one');
				// @ts-ignore
				expect(redBlackMap._lastNode).toBeDefined();
				// @ts-ignore
				expect(redBlackMap._lastNode.key).toBe(1);
			});

			it('should cache the last accessed node on get', () => {
				const redBlackMap = new RedBlackMap<number, string>(CompareNumbers);
				redBlackMap.set(1, 'one');
				redBlackMap.set(2, 'two');
				redBlackMap.get(1);
				// @ts-ignore
				expect(redBlackMap._lastNode.key).toBe(1);
				redBlackMap.get(2);
				// @ts-ignore
				expect(redBlackMap._lastNode.key).toBe(2);
			});

			it('should cache the last accessed node on has', () => {
				const redBlackMap = new RedBlackMap<number, string>(CompareNumbers);
				redBlackMap.set(1, 'one');
				redBlackMap.set(2, 'two');
				redBlackMap.has(1);
				// @ts-ignore
				expect(redBlackMap._lastNode.key).toBe(1);
				redBlackMap.has(2);
				// @ts-ignore
				expect(redBlackMap._lastNode.key).toBe(2);
			});

			it('should invalidate cache when the cached node is deleted', () => {
				const redBlackMap = new RedBlackMap<number, string>(CompareNumbers);
				redBlackMap.set(1, 'one');
				redBlackMap.delete(1);
				// @ts-ignore
				expect(redBlackMap._lastNode).toBeNull();
			});

			it('should NOT invalidate cache when a different node is deleted', () => {
				const redBlackMap = new RedBlackMap<number, string>(CompareNumbers);
				redBlackMap.set(1, 'one');
				redBlackMap.set(2, 'two');
				redBlackMap.get(1);// Cache 1
				redBlackMap.delete(2);
				// @ts-ignore
				expect(redBlackMap._lastNode).toBeDefined();
				// @ts-ignore
				expect(redBlackMap._lastNode.key).toBe(1);
			});

			it('should invalidate cache on shift if cached node is removed', () => {
				const redBlackMap = new RedBlackMap<number, string>(CompareNumbers);
				redBlackMap.set(1, 'one');
				redBlackMap.get(1);// Cache 1
				redBlackMap.shift();// Removes 1 (min)
				// @ts-ignore
				expect(redBlackMap._lastNode).toBeNull();
			});

			it('should NOT invalidate cache on shift if cached node is NOT removed', () => {
				const redBlackMap = new RedBlackMap<number, string>(CompareNumbers);
				redBlackMap.set(1, 'one');
				redBlackMap.set(2, 'two');
				redBlackMap.get(2);// Cache 2
				redBlackMap.shift();// Removes 1 (min)
				// @ts-ignore
				expect(redBlackMap._lastNode).toBeDefined();
				// @ts-ignore
				expect(redBlackMap._lastNode.key).toBe(2);
			});

			it('should invalidate cache on pop if cached node is removed', () => {
				const redBlackMap = new RedBlackMap<number, string>(CompareNumbers);
				redBlackMap.set(1, 'one');
				redBlackMap.get(1);// Cache 1
				redBlackMap.pop();// Removes 1 (max)
				// @ts-ignore
				expect(redBlackMap._lastNode).toBeNull();
			});

			it('should NOT invalidate cache on pop if cached node is NOT removed', () => {
				const redBlackMap = new RedBlackMap<number, string>(CompareNumbers);
				redBlackMap.set(1, 'one');
				redBlackMap.set(2, 'two');
				redBlackMap.get(1);// Cache 1
				redBlackMap.pop();// Removes 2 (max)
				// @ts-ignore
				expect(redBlackMap._lastNode).toBeDefined();
				// @ts-ignore
				expect(redBlackMap._lastNode.key).toBe(1);
			});

			it('should invalidate cache on clear', () => {
				const redBlackMap = new RedBlackMap<number, string>(CompareNumbers);
				redBlackMap.set(1, 'one');
				redBlackMap.clear();
				// @ts-ignore
				expect(redBlackMap._lastNode).toBeNull();
			});

			it('should mask corruption when a key is mutated and accessed via cache', () => {
				const k1 = { id: 10 };
				const k2 = { id: 20 };
				const redBlackMap = new RedBlackMap<{ id: number }, string>((a, b) => a.id - b.id);

				redBlackMap.set(k1, 'ten');
				redBlackMap.set(k2, 'twenty');// _lastNode is now k2

				// Mutate k2 to violate tree invariants.
				// It is currently the right child of k1 because 20 > 10.
				k2.id = 5;

				// Cache hit: even though the tree is corrupted, the cache masks it.
				// This returns 'twenty' because k2 === _lastNode.key (reference equality).
				expect(redBlackMap.get(k2)).toBe('twenty');

				// Clear the cache by accessing k1.
				redBlackMap.get(k1);// _lastNode is now k1

				// Now accessing k2 requires a tree traversal.
				// The traversal will fail because it looks for id 5, starting at root (id 10).
				// Since 5 < 10, it goes left, but the node for k2 is on the right.
				expect(redBlackMap.get(k2)).toBeUndefined();
			});

			it('should demonstrate corruption amplification in set() after cache miss', () => {
				const k1 = { id: 10 };
				const k2 = { id: 20 };
				const redBlackMap = new RedBlackMap<{ id: number }, string>((a, b) => a.id - b.id);

				redBlackMap.set(k1, 'ten');
				redBlackMap.set(k2, 'twenty');

				// Clear cache for k2 by accessing k1
				redBlackMap.get(k1);

				// Mutate k2
				k2.id = 5;

				// Now call set(k2, 'new-twenty').
				// Since it's a cache miss, it will traverse.
				// It looks for id 5, doesn't find it, and inserts a NEW node for k2.
				redBlackMap.set(k2, 'new-twenty');

				// Now the map has two entries for the SAME object reference!
				expect(redBlackMap.size).toBe(3);

				// One is at the old position (right of k1, with id 5 but was inserted as 20)
				// One is at the new position (left of k1, with id 5)

				// Iterating will show both, likely in an inconsistent order
				const entries = Array.from(redBlackMap.entries());
				expect(entries.length).toBe(3);
				// The corrupted node (id 5 at position 20) will appear AFTER k1(10).
				expect(entries[2][0]).toBe(k2);
				expect(entries[2][1]).toBe('twenty');// The old value persists in the old node!
			});

			it('should maintain cache validity when cached node is moved as a successor during deletion', () => {
				const redBlackMap = new RedBlackMap<number, string>(CompareNumbers);
				redBlackMap.set(10, 'ten');
				redBlackMap.set(5, 'five');
				redBlackMap.set(15, 'fifteen');
				redBlackMap.set(20, 'twenty');
				redBlackMap.get(15);
				// @ts-ignore
				expect(redBlackMap._lastNode.key).toBe(15);
				redBlackMap.delete(10);
				expect(redBlackMap.has(10)).toBe(false);
				expect(redBlackMap.get(15)).toBe('fifteen');
				// @ts-ignore
				expect(redBlackMap._lastNode).not.toBeNull();
				// @ts-ignore
				expect(redBlackMap._lastNode.key).toBe(15);
			});

			it('should maintain cache validity when cached node is a child of the moved successor', () => {
				const redBlackMap = new RedBlackMap<number, string>(CompareNumbers);
				redBlackMap.set(10, 'ten');
				redBlackMap.set(5, 'five');
				redBlackMap.set(15, 'fifteen');
				redBlackMap.set(20, 'twenty');
				redBlackMap.get(20);
				// @ts-ignore
				expect(redBlackMap._lastNode.key).toBe(20);
				redBlackMap.delete(10);
				expect(redBlackMap.get(20)).toBe('twenty');
				// @ts-ignore
				expect(redBlackMap._lastNode.key).toBe(20);
			});

			it('should maintain cache validity when cached node is in the left subtree', () => {
				const redBlackMap = new RedBlackMap<number, string>(CompareNumbers);
				redBlackMap.set(10, 'ten');
				redBlackMap.set(5, 'five');
				redBlackMap.set(15, 'fifteen');
				redBlackMap.get(5);
				// @ts-ignore
				expect(redBlackMap._lastNode.key).toBe(5);
				redBlackMap.delete(10);
				expect(redBlackMap.get(5)).toBe('five');
				// @ts-ignore
				expect(redBlackMap._lastNode.key).toBe(5);
			});

			it('should update cache value when overwriting with set()', () => {
				const redBlackMap = new RedBlackMap<number, string>(CompareNumbers);
				redBlackMap.set(1, 'one');
				redBlackMap.get(1);
				redBlackMap.set(1, 'ONE');
				// @ts-ignore
				expect(redBlackMap._lastNode.value).toBe('ONE');
			});

			it('should correctly handle delete when _lastNode points to the node being deleted', () => {
				const redBlackMap = new RedBlackMap<number, string>(CompareNumbers);
				redBlackMap.set(1, 'one');
				redBlackMap.get(1);
				redBlackMap.delete(1);
				// @ts-ignore
				expect(redBlackMap._lastNode).toBeNull();
			});

			it('should hit cache for semantically equal keys with different references', () => {
				const k1 = { id: 10 };
				const k2 = { id: 10 };
				const redBlackMap = new RedBlackMap<{ id: number }, string>((a, b) => a.id - b.id);

				redBlackMap.set(k1, 'ten');
				// @ts-ignore
				expect(redBlackMap._lastNode.key).toBe(k1);

				// has(k2) should hit cache because cmp(k1, k2) === 0
				expect(redBlackMap.has(k2)).toBe(true);
				// @ts-ignore
				expect(redBlackMap._lastNode.key).toBe(k1);// Should still be the original key reference
			});

			it('should utilize cache in set() after a has() hit on the same key', () => {
				const redBlackMap = new RedBlackMap<number, string>(CompareNumbers);
				redBlackMap.set(10, 'ten');
				redBlackMap.set(20, 'twenty');

				redBlackMap.has(10);// Cache 10
				// @ts-ignore
				const lastNodeBefore = redBlackMap._lastNode;

				redBlackMap.set(10, 'ten-updated');
				// @ts-ignore
				expect(redBlackMap._lastNode).toBe(lastNodeBefore);
				expect(redBlackMap.get(10)).toBe('ten-updated');
			});

			it('should maintain cache validity when successor is moved and WAS the cached node', () => {
				const redBlackMap = new RedBlackMap<number, string>(CompareNumbers);
				// 20 is root, 10 is left, 30 is right, 25 is 30's left child.
				// 25 is successor of 20.
				[20, 10, 30, 25].forEach(n => redBlackMap.set(n, `val${n}`));

				redBlackMap.get(25);// Cache the successor
				// @ts-ignore
				expect(redBlackMap._lastNode.key).toBe(25);

				redBlackMap.delete(20);// This moves 25 to root.
				// @ts-ignore
				expect(redBlackMap._lastNode.key).toBe(25);
				expect(redBlackMap.get(25)).toBe('val25');
			});

			it('should update cache in set() even if another node was previously cached', () => {
				const redBlackMap = new RedBlackMap<number, string>(CompareNumbers);
				[20, 10, 30].forEach(n => redBlackMap.set(n, n.toString()));

				redBlackMap.get(10);// Cache 10

				// Adding a new node updates the cache to that new node.
				redBlackMap.set(40, '40');

				// @ts-ignore
				expect(redBlackMap._lastNode.key).toBe(40);
				expect(redBlackMap.get(40)).toBe('40');
			});
		});
	});

	describe('Iteration & Enumeration', () => {
		it('should return empty iterators for an empty map', () => {
			const redBlackMap = new RedBlackMap<number, string>(CompareNumbers);
			const entries = [...redBlackMap.entries()];
			expect(entries).toEqual([]);
			const entriesRev = [...redBlackMap.entriesReversed()];
			expect(entriesRev).toEqual([]);
			const keys = [...redBlackMap.keys()];
			expect(keys).toEqual([]);
			const keysRev = [...redBlackMap.keysReversed()];
			expect(keysRev).toEqual([]);
			const values = [...redBlackMap.values()];
			expect(values).toEqual([]);
			const valuesRev = [...redBlackMap.valuesReversed()];
			expect(valuesRev).toEqual([]);
		});

		it('should iterate correctly with a single node', () => {
			const redBlackMap = new RedBlackMap<number, string>(CompareNumbers);
			redBlackMap.set(10, 'ten');
			const entries = [...redBlackMap.entries()];
			expect(entries).toEqual([[10, 'ten']]);
			const entriesRev = [...redBlackMap.entriesReversed()];
			expect(entriesRev).toEqual([[10, 'ten']]);
			const keys = [...redBlackMap.keys()];
			expect(keys).toEqual([10]);
			const keysRev = [...redBlackMap.keysReversed()];
			expect(keysRev).toEqual([10]);
			const values = [...redBlackMap.values()];
			expect(values).toEqual(['ten']);
			const valuesRev = [...redBlackMap.valuesReversed()];
			expect(valuesRev).toEqual(['ten']);
			validateRedBlackMap(redBlackMap);
		});

		it('should iterate entries, keys, and values in ascending order', () => {
			const redBlackMap = new RedBlackMap<number, string>(CompareNumbers);
			const items: [number, string][] = [
				[5, 'five'], [3, 'three'], [7, 'seven'], [2, 'two'],
				[4, 'four'], [6, 'six'], [8, 'eight']
			];
			items.forEach(([key, value]) => redBlackMap.set(key, value));

			const sortedItems = items.sort((a, b) => a[0] - b[0]);
			const sortedKeys = sortedItems.map(item => item[0]);
			const sortedValues = sortedItems.map(item => item[1]);

			expect([...redBlackMap.entries()]).toEqual(sortedItems);
			expect([...redBlackMap.keys()]).toEqual(sortedKeys);
			expect([...redBlackMap.values()]).toEqual(sortedValues);
			validateRedBlackMap(redBlackMap);
		});

		it('should iterate entries, keys, and values in descending order', () => {
			const redBlackMap = new RedBlackMap<number, string>(CompareNumbers);
			const items: [number, string][] = [
				[5, 'five'], [3, 'three'], [7, 'seven'], [2, 'two'],
				[4, 'four'], [6, 'six'], [8, 'eight']
			];
			items.forEach(([key, value]) => redBlackMap.set(key, value));

			const sortedItemsDesc = items.sort((a, b) => b[0] - a[0]);
			const sortedKeysDesc = sortedItemsDesc.map(item => item[0]);
			const sortedValuesDesc = sortedItemsDesc.map(item => item[1]);

			expect([...redBlackMap.entriesReversed()]).toEqual(sortedItemsDesc);
			expect([...redBlackMap.keysReversed()]).toEqual(sortedKeysDesc);
			expect([...redBlackMap.valuesReversed()]).toEqual(sortedValuesDesc);
			validateRedBlackMap(redBlackMap);
		});

		it('should iterate correctly after insertions and deletions', () => {
			const redBlackMap = new RedBlackMap<number, string>(CompareNumbers);
			const initialKeys = [10, 20, 5, 15, 25, 3, 8];
			initialKeys.forEach(k => redBlackMap.set(k, `val${k}`));

			// Delete some keys.
			redBlackMap.delete(20);
			redBlackMap.delete(5);

			// Add some new keys.
			redBlackMap.set(1, 'val1');
			redBlackMap.set(18, 'val18');

			const finalKeys = [10, 15, 25, 3, 8, 1, 18];
			const sortedKeys = finalKeys.sort((a, b) => a - b);
			const sortedValues = sortedKeys.map(k => `val${k}`);
			const sortedEntries = sortedKeys.map(k => [k, `val${k}`] as [number, string]);

			const sortedKeysDesc = [...sortedKeys].reverse();
			const sortedValuesDesc = [...sortedValues].reverse();
			const sortedEntriesDesc = [...sortedEntries].reverse();

			expect([...redBlackMap.keys()]).toEqual(sortedKeys);
			expect([...redBlackMap.values()]).toEqual(sortedValues);
			expect([...redBlackMap.entries()]).toEqual(sortedEntries);

			expect([...redBlackMap.keysReversed()]).toEqual(sortedKeysDesc);
			expect([...redBlackMap.valuesReversed()]).toEqual(sortedValuesDesc);
			expect([...redBlackMap.entriesReversed()]).toEqual(sortedEntriesDesc);

			expect(redBlackMap.size).toBe(finalKeys.length);
			validateRedBlackMap(redBlackMap);
		});

		it('should be iterable via [Symbol.iterator]', () => {
			const redBlackMap = new RedBlackMap<number, string>(CompareNumbers);
			redBlackMap.set(1, 'one').set(2, 'two').set(3, 'three');

			const items: [number, string][] = [];
			for (const [key, value] of redBlackMap) {
				items.push([key, value]);
			}

			// Should act exactly like entries() (sorted by key)
			expect(items).toEqual([[1, 'one'], [2, 'two'], [3, 'three']]);
		});

		it('should handle adding elements during iteration', () => {
			const redBlackMap = new RedBlackMap<number, number>(CompareNumbers);
			redBlackMap.set(1, 1).set(2, 2);

			const visited: number[] = [];
			for (const [key] of redBlackMap) {
				visited.push(key);
				if (key === 1) {
					redBlackMap.set(3, 3);
				}
			}
			// Note: Stack-based iterator behavior during modification is implementation-defined.
			// But it should at least not crash.
			expect(visited.length).toBeGreaterThanOrEqual(2);
			expect(redBlackMap.has(3)).toBe(true);
		});

		it('should handle deleting elements during iteration', () => {
			const redBlackMap = new RedBlackMap<number, number>(CompareNumbers);
			redBlackMap.set(1, 1).set(2, 2).set(3, 3);

			const visited: number[] = [];
			for (const [key] of redBlackMap) {
				visited.push(key);
				if (key === 1) {
					redBlackMap.delete(2);
				}
			}
			expect(visited).not.toContain(2);
			expect(redBlackMap.size).toBe(2);
		});

		it('should handle deleting the current node and the next node during iteration', () => {
			const redBlackMap = new RedBlackMap<number, number>(CompareNumbers);
			[10, 20, 30, 40, 50].forEach(n => redBlackMap.set(n, n));

			const visited: number[] = [];
			const it = redBlackMap.keys();

			// 1. Visit 10
			visited.push(it.next().value!);
			// 2. Visit 20, then delete 20 (current) and 30 (next)
			visited.push(it.next().value!);
			redBlackMap.delete(20);
			redBlackMap.delete(30);

			// 3. Next should be 40
			let nextVal = it.next();
			expect(nextVal.value).toBe(40);
			visited.push(nextVal.value!);

			expect(visited).toEqual([10, 20, 40]);
		});

		it('should handle clearing the map during iteration', () => {
			const redBlackMap = new RedBlackMap<number, number>(CompareNumbers);
			[1, 2, 3].forEach(n => redBlackMap.set(n, n));

			const visited: number[] = [];
			for (const [key] of redBlackMap) {
				visited.push(key);
				redBlackMap.clear();
			}
			expect(visited).toEqual([1]);
			expect(redBlackMap.size).toBe(0);
		});

		it('should handle clearing the map during reversed iteration', () => {
			const redBlackMap = new RedBlackMap<number, number>(CompareNumbers);
			[1, 2, 3].forEach(n => redBlackMap.set(n, n));

			const visited: number[] = [];
			for (const [key] of redBlackMap.entriesReversed()) {
				visited.push(key);
				redBlackMap.clear();
			}
			expect(visited).toEqual([3]);
			expect(redBlackMap.size).toBe(0);
		});

		it('should handle concurrent iterators with independent mutations', () => {
			const redBlackMap = new RedBlackMap<number, number>(CompareNumbers);
			for (let i = 0; i < 10; i++) redBlackMap.set(i, i);

			const iter1 = redBlackMap.keys();
			const iter2 = redBlackMap.keys();

			expect(iter1.next().value).toBe(0);
			expect(iter2.next().value).toBe(0);

			// iter1 deletes 1
			redBlackMap.delete(1);
			expect(iter1.next().value).toBe(2);

			// iter2 deletes 2, 3, 4
			[2, 3, 4].forEach(n => redBlackMap.delete(n));
			expect(iter2.next().value).toBe(5);

			// Both continue
			expect(iter1.next().value).toBe(5);
		});

		it('should handle range iteration with mutations outside and inside the range', () => {
			const redBlackMap = new RedBlackMap<number, number>(CompareNumbers);
			[10, 20, 30, 40, 50].forEach(n => redBlackMap.set(n, n));

			// Range [20, 40]
			const it = redBlackMap.keys({ gte: 20, lte: 40 });

			expect(it.next().value).toBe(20);

			// Add element inside range
			redBlackMap.set(25, 25);
			// Add element outside range (before)
			redBlackMap.set(5, 5);
			// Add element outside range (after)
			redBlackMap.set(60, 60);

			expect(it.next().value).toBe(25);
			expect(it.next().value).toBe(30);

			// Delete remaining inside range
			redBlackMap.delete(40);
			expect(it.next().done).toBe(true);
		});

		it('should visit new elements added during iteration if they are greater than the current key', () => {
			const redBlackMap = new RedBlackMap<number, number>(CompareNumbers);
			redBlackMap.set(1, 1);

			const visited: number[] = [];
			for (const [key] of redBlackMap) {
				visited.push(key);
				if (key < 5) {
					redBlackMap.set(key + 1, key + 1);
				}
			}
			expect(visited).toEqual([1, 2, 3, 4, 5]);
		});

		it('should NOT visit new elements added during iteration if they are less than the current key', () => {
			const redBlackMap = new RedBlackMap<number, number>(CompareNumbers);
			redBlackMap.set(10, 10);

			const visited: number[] = [];
			for (const [key] of redBlackMap) {
				visited.push(key);
				if (key === 10) {
					redBlackMap.set(5, 5);
				}
			}
			expect(visited).toEqual([10]);
			expect(redBlackMap.has(5)).toBe(true);
		});

		it('should handle range iteration with many random modifications', () => {
			const redBlackMap = new RedBlackMap<number, number>(CompareNumbers);
			const initialSize = 100;
			for (let i = 0; i < initialSize; i++) redBlackMap.set(i * 2, i * 2);

			// Range [50, 150] -> Keys 50, 52, ..., 150
			const it = redBlackMap.keys({ gte: 50, lte: 150 });
			const visited: number[] = [];

			let count = 0;
			for (const key of it) {
				visited.push(key);
				// Randomly add/delete keys
				redBlackMap.set(key + 1, key + 1);// Add one just ahead
				redBlackMap.delete(key + 4);// Delete one a bit further ahead
				if (count++ > 500) break;// Safety
			}

			// Verify sorted order
			for (let i = 1; i < visited.length; i++) {
				expect(visited[i]).toBeGreaterThan(visited[i - 1]);
			}
			// Verify all visited keys were in range (or the range boundary shifted logically)
			// Actually, the bounds are fixed at the start of entries() call for isWithinMax/Min
			for (const key of visited) {
				expect(key).toBeGreaterThanOrEqual(50);
				expect(key).toBeLessThanOrEqual(150);
			}
		});

		describe('Exhaustive Modification During Iteration', () => {
			it('entriesReversed: should visit elements added before current key (descending)', () => {
				const redBlackMap = new RedBlackMap<number, number>(CompareNumbers);
				redBlackMap.set(10, 10).set(20, 20);
				const visited: number[] = [];
				for (const [key] of redBlackMap.entriesReversed()) {
					visited.push(key);
					if (key === 20) redBlackMap.set(15, 15);
				}
				expect(visited).toEqual([20, 15, 10]);
			});

			it('entriesReversed: should handle deleting the next element', () => {
				const redBlackMap = new RedBlackMap<number, number>(CompareNumbers);
				[10, 20, 30].forEach(n => redBlackMap.set(n, n));
				const visited: number[] = [];
				for (const [key] of redBlackMap.entriesReversed()) {
					visited.push(key);
					if (key === 30) redBlackMap.delete(20);
				}
				expect(visited).toEqual([30, 10]);
			});

			it('should handle rotation near the current iterator position', () => {
				const redBlackMap = new RedBlackMap<number, number>(CompareNumbers);
				// Setup a tree that will rotate when we add more
				[10, 20, 30, 40, 50].forEach(n => redBlackMap.set(n, n));

				const it = redBlackMap.keys();
				expect(it.next().value).toBe(10);
				expect(it.next().value).toBe(20);

				// Now add elements that cause a rotation/rebalance
				[5, 4, 3, 2, 1].forEach(n => redBlackMap.set(n, n));

				// Iterator should still correctly find 30
				expect(it.next().value).toBe(30);
				expect(it.next().value).toBe(40);
				expect(it.next().value).toBe(50);
			});

			it('should handle deleting the very last element of the map during iteration', () => {
				const redBlackMap = new RedBlackMap<number, number>(CompareNumbers);
				[1, 2, 3].forEach(n => redBlackMap.set(n, n));
				const visited: number[] = [];
				for (const [key] of redBlackMap.entries()) {
					visited.push(key);
					if (key === 2) redBlackMap.delete(3);
				}
				expect(visited).toEqual([1, 2]);
			});

			it('should permanently exhaust iterators after clear() even if new items are added', () => {
				const redBlackMap = new RedBlackMap<number, number>(CompareNumbers);
				[1, 2, 3].forEach(n => redBlackMap.set(n, n));

				const it = redBlackMap.entries();
				expect(it.next().value).toEqual([1, 1]);

				redBlackMap.clear();
				// Adding items that would normally "resurrect" the iterator
				redBlackMap.set(2, 2);
				redBlackMap.set(3, 3);
				redBlackMap.set(4, 4);

				const result = it.next();
				expect(result.value).toBeUndefined();
				expect(result.done).toBe(true);
			});

			it('should permanently exhaust reversed iterators after clear() even if new items are added', () => {
				const redBlackMap = new RedBlackMap<number, number>(CompareNumbers);
				[1, 2, 3].forEach(n => redBlackMap.set(n, n));

				const it = redBlackMap.entriesReversed();
				expect(it.next().value).toEqual([3, 3]);

				redBlackMap.clear();
				// Adding items that would normally "resurrect" the iterator
				redBlackMap.set(1, 1);
				redBlackMap.set(2, 2);

				const result = it.next();
				expect(result.value).toBeUndefined();
				expect(result.done).toBe(true);
			});

			it('should handle clearing the map at the last element', () => {
				const redBlackMap = new RedBlackMap<number, number>(CompareNumbers);
				[1, 2, 3].forEach(n => redBlackMap.set(n, n));
				const visited: number[] = [];
				for (const [key] of redBlackMap.entries()) {
					visited.push(key);
					if (key === 3) redBlackMap.clear();
				}
				expect(visited).toEqual([1, 2, 3]);
				expect(redBlackMap.size).toBe(0);
			});

			describe('Iteration Path Integrity', () => {
				it('should navigate through a chain of deleted nodes using ghost pointers', () => {
					const redBlackMap = new RedBlackMap<number, number>(CompareNumbers);
					// Create a simple path 0 -> 1 -> 2 -> 3 -> 4
					for (let i = 0; i < 5; i++) redBlackMap.set(i, i);

					const it = redBlackMap.keys();
					expect(it.next().value).toBe(0);

					// Delete all subsequent nodes except the last one
					redBlackMap.delete(1);
					redBlackMap.delete(2);
					redBlackMap.delete(3);

					// The iterator was at '0'. Its next node was '1'.
					// '1' is deleted, its successor was '2'.
					// '2' is deleted, its successor was '3'.
					// '3' is deleted, its successor was '4'.
					// It should jump all the way to '4'.
					expect(it.next().value).toBe(4);
					expect(it.next().done).toBe(true);
				});

				it('should handle complex re-sync when successor is moved during deletion', () => {
					const redBlackMap = new RedBlackMap<number, number>(CompareNumbers);
					// Create a structure where deleting a node moves another node
					// This setup is likely to cause a replacement during deletion
					[10, 5, 15, 12, 20].forEach(n => redBlackMap.set(n, n));

					const it = redBlackMap.keys();
					// Move to 10
					it.next();// 5
					expect(it.next().value).toBe(10);

					// Deleting 10 will move its successor (12) to its position.
					redBlackMap.delete(10);

					// Iterator should correctly find 12 as the next node
					expect(it.next().value).toBe(12);
					expect(it.next().value).toBe(15);
				});

				it('entriesReversed: should navigate backwards through deleted nodes', () => {
					const redBlackMap = new RedBlackMap<number, number>(CompareNumbers);
					for (let i = 0; i < 5; i++) redBlackMap.set(i, i);

					const it = redBlackMap.keysReversed();
					expect(it.next().value).toBe(4);

					redBlackMap.delete(3);
					redBlackMap.delete(2);

					expect(it.next().value).toBe(1);
				});
			});

			it('should handle re-adding a deleted next key immediately', () => {
				const redBlackMap = new RedBlackMap<number, number>(CompareNumbers);
				[10, 20, 30].forEach(n => redBlackMap.set(n, n));
				const it = redBlackMap.keys();
				expect(it.next().value).toBe(10);

				redBlackMap.delete(20);
				redBlackMap.set(20, 200);// Re-add with different value

				const next = it.next().value;
				expect(next).toBe(20);
				expect(redBlackMap.get(20)).toBe(200);
			});

			it('should handle deleting the root node when it is the current node in iteration', () => {
				const redBlackMap = new RedBlackMap<number, number>(CompareNumbers);
				// 20 is root
				// 10 is left
				// 30 is right
				redBlackMap.set(20, 20).set(10, 10).set(30, 30);

				const it = redBlackMap.keys();
				expect(it.next().value).toBe(10);

				// Now we are at 20 (the root)
				const res20 = it.next();
				expect(res20.value).toBe(20);

				// Delete the root during yield
				redBlackMap.delete(20);

				// Next should be 30
				const res30 = it.next();
				expect(res30.value).toBe(30);
				expect(res30.done).toBe(false);
				expect(it.next().done).toBe(true);
			});

			it('should handle deleting the root node and its successor when root is current', () => {
				const redBlackMap = new RedBlackMap<number, number>(CompareNumbers);
				// 20(root), 10, 30, 40
				[20, 10, 30, 40].forEach(n => redBlackMap.set(n, n));

				const it = redBlackMap.keys();
				it.next();// skip 10

				expect(it.next().value).toBe(20);// at 20

				redBlackMap.delete(20);
				redBlackMap.delete(30);

				// Next should be 40
				expect(it.next().value).toBe(40);
				expect(it.next().done).toBe(true);
			});

			it('entriesReversed: should handle deleting the root when it is current', () => {
				const redBlackMap = new RedBlackMap<number, number>(CompareNumbers);
				redBlackMap.set(20, 20).set(10, 10).set(30, 30);

				const it = redBlackMap.keysReversed();
				expect(it.next().value).toBe(30);

				expect(it.next().value).toBe(20);

				redBlackMap.delete(20);

				expect(it.next().value).toBe(10);
				expect(it.next().done).toBe(true);
			});

			it('should handle multiple iterators with overlapping modifications', () => {
				const redBlackMap = new RedBlackMap<number, number>(CompareNumbers);
				for (let i = 0; i < 10; i++) redBlackMap.set(i, i);

				const it1 = redBlackMap.keys();
				const it2 = redBlackMap.keys();

				expect(it1.next().value).toBe(0);
				expect(it2.next().value).toBe(0);

				redBlackMap.delete(1);
				redBlackMap.set(1.5, 1.5);

				expect(it1.next().value).toBe(1.5);
				expect(it2.next().value).toBe(1.5);

				redBlackMap.clear();
				expect(it1.next().done).toBe(true);
				expect(it2.next().done).toBe(true);
			});

			it('should handle shift() during iteration', () => {
				const redBlackMap = new RedBlackMap<number, number>(CompareNumbers);
				[1, 2, 3].forEach(n => redBlackMap.set(n, n));
				const visited: number[] = [];
				for (const [key] of redBlackMap) {
					visited.push(key);
					if (key === 1) redBlackMap.shift();// removes 1
				}
				expect(visited).toEqual([1, 2, 3]);
			});

			it('should handle pop() during iteration', () => {
				const redBlackMap = new RedBlackMap<number, number>(CompareNumbers);
				[1, 2, 3].forEach(n => redBlackMap.set(n, n));
				const visited: number[] = [];
				for (const [key] of redBlackMap) {
					visited.push(key);
					if (key === 1) redBlackMap.pop();// removes 3
				}
				expect(visited).toEqual([1, 2]);
			});

			it('should visit newly inserted nodes if they are ahead of current iteration', () => {
				const redBlackMap = new RedBlackMap<number, number>(CompareNumbers);
				redBlackMap.set(1, 1);
				redBlackMap.set(5, 5);

				const visited: number[] = [];
				for (const [key] of redBlackMap) {
					visited.push(key);
					if (key === 1) {
						redBlackMap.set(3, 3);// Insert between 1 and 5
					}
				}

				expect(visited).toEqual([1, 3, 5]);
			});

			it('should NOT visit newly inserted nodes if they are behind current iteration', () => {
				const redBlackMap = new RedBlackMap<number, number>(CompareNumbers);
				redBlackMap.set(5, 5);
				redBlackMap.set(10, 10);

				const visited: number[] = [];
				for (const [key] of redBlackMap) {
					visited.push(key);
					if (key === 10) {
						redBlackMap.set(2, 2);// Insert behind
					}
				}

				expect(visited).toEqual([5, 10]);
			});

			it('should handle multiple deletions correctly', () => {
				const redBlackMap = new RedBlackMap<number, number>(CompareNumbers);
				for (let i = 0; i < 10; i++) {
					redBlackMap.set(i, i);
				}

				const visited: number[] = [];
				for (const [key] of redBlackMap) {
					visited.push(key);
					if (key === 3) {
						redBlackMap.delete(4);
						redBlackMap.delete(5);
					}
				}

				expect(visited).toEqual([0, 1, 2, 3, 6, 7, 8, 9]);
			});

			it('should continue to the successor even if it was moved to replace the deleted node', () => {
				const redBlackMap = new RedBlackMap<number, number>(CompareNumbers);
				// 10 is root, 5 is left, 20 is right, 15 is successor of 10.
				[10, 5, 20, 15].forEach(n => redBlackMap.set(n, n));

				const it = redBlackMap.keys();
				expect(it.next().value).toBe(5);

				// Current node is 5, nextNode is 10.
				// Next call will yield 10 and capture 15 as nextNode.
				expect(it.next().value).toBe(10);

				// Now delete 10. 15 (successor) will move to replace 10.
				redBlackMap.delete(10);

				// Iterator should continue to 15.
				const nextResult = it.next();
				expect(nextResult.value).toBe(15);
				expect(nextResult.done).toBe(false);

				expect(it.next().value).toBe(20);
				expect(it.next().done).toBe(true);
			});

			it('should continue to successor above non-root ancestor after current node is deleted', () => {
				const redBlackMap = new RedBlackMap<number, number>(CompareNumbers);
				// Root(50)
				//  /
				// 20
				//  \
				//   40
				redBlackMap.set(50, 50);
				redBlackMap.set(20, 20);
				redBlackMap.set(40, 40);

				const it = redBlackMap.keys();

				expect(it.next().value).toBe(20);

				// Next is 40.
				const result40 = it.next();
				expect(result40.value).toBe(40);

				// Delete 40 during "yield"
				redBlackMap.delete(40);

				const result50 = it.next();
				expect(result50.value).toBe(50);
				expect(result50.done).toBe(false);

				expect(it.next().done).toBe(true);
			});

			it('should continue to successor even if current node AND its immediate successor are deleted', () => {
				const redBlackMap = new RedBlackMap<number, number>(CompareNumbers);
				// Root(60)
				//  /
				// 50
				//  /
				// 20
				//  \
				//   40
				redBlackMap.set(60, 60);
				redBlackMap.set(50, 50);
				redBlackMap.set(20, 20);
				redBlackMap.set(40, 40);

				const it = redBlackMap.keys();

				expect(it.next().value).toBe(20);

				// Next is 40.
				const result40 = it.next();
				expect(result40.value).toBe(40);

				// Delete 40 AND 50 during "yield"
				redBlackMap.delete(40);
				redBlackMap.delete(50);

				// Next node should be 60.
				const result60 = it.next();
				expect(result60.value).toBe(60);
				expect(result60.done).toBe(false);

				expect(it.next().done).toBe(true);
			});

			it('entriesReversed: should visit newly inserted nodes if they are ahead of current iteration (lesser keys)', () => {
				const redBlackMap = new RedBlackMap<number, number>(CompareNumbers);
				redBlackMap.set(5, 5);
				redBlackMap.set(1, 1);

				const visited: number[] = [];
				for (const [key] of redBlackMap.entriesReversed()) {
					visited.push(key);
					if (key === 5) {
						redBlackMap.set(3, 3);// Insert between 5 and 1
					}
				}

				expect(visited).toEqual([5, 3, 1]);
			});

			it('entriesReversed: should handle deletions during reversed iteration', () => {
				const redBlackMap = new RedBlackMap<number, number>(CompareNumbers);
				for (let i = 0; i < 5; i++) {
					redBlackMap.set(i, i);
				}

				const visited: number[] = [];
				for (const [key] of redBlackMap.entriesReversed()) {
					visited.push(key);
					if (key === 3) {
						redBlackMap.delete(3);// Delete current
						redBlackMap.delete(2);// Delete next
					}
				}

				expect(visited).toEqual([4, 3, 1, 0]);
			});

			it('entriesReversed: should continue to predecessor even if current node AND its immediate predecessor are deleted', () => {
				const redBlackMap = new RedBlackMap<number, number>(CompareNumbers);
				// Root(10)
				//   \
				//    20
				//     \
				//      50
				//      /
				//     30
				redBlackMap.set(10, 10);
				redBlackMap.set(20, 20);
				redBlackMap.set(50, 50);
				redBlackMap.set(30, 30);

				const it = redBlackMap.keysReversed();

				expect(it.next().value).toBe(50);

				// Next is 30.
				const result30 = it.next();
				expect(result30.value).toBe(30);

				// Delete 30 AND 20 during "yield"
				redBlackMap.delete(30);
				redBlackMap.delete(20);

				// Next node should be 10.
				const result10 = it.next();
				expect(result10.value).toBe(10);
				expect(result10.done).toBe(false);

				expect(it.next().done).toBe(true);
			});

			it('entriesReversed: should use optimized path when only current node is deleted', () => {
				const redBlackMap = new RedBlackMap<number, number>(CompareNumbers);
				[1, 2, 3].forEach(n => redBlackMap.set(n, n));

				const visited: number[] = [];
				for (const [key] of redBlackMap.entriesReversed()) {
					visited.push(key);
					if (key === 3) {
						redBlackMap.delete(3);// Only current is deleted, prevNode (2) is still valid
					}
				}
				expect(visited).toEqual([3, 2, 1]);
			});

			it('should maintain correct order with random modifications during iteration (fuzzing)', () => {
				const redBlackMap = new RedBlackMap<number, number>(CompareNumbers);
				const jsMap = new Map<number, number>();

				const seed = 123;
				let rng = seed;
				function nextRandom() {
					rng = (rng * 16807) % 2147483647;
					return rng / 2147483647;
				}

				// Initial fill
				for (let i = 0; i < 100; i++) {
					const k = Math.floor(nextRandom() * 1000);
					redBlackMap.set(k, k);
					jsMap.set(k, k);
				}

				const seen: number[] = [];
				const it = redBlackMap.entries();

				let iterations = 0;
				while (true) {
					const { value, done } = it.next();
					if (done) break;

					const key = value[0];
					seen.push(key);

					// Randomly modify the map
					const op = nextRandom();
					if (op < 0.2) {
						// Insert a new key
						const k = Math.floor(nextRandom() * 1000);
						if (!jsMap.has(k)) {
							redBlackMap.set(k, k);
							jsMap.set(k, k);
						}
					} else if (op < 0.5) {
						// Delete a random key
						const keys = Array.from(jsMap.keys());
						if (keys.length > 0) {
							const k = keys[Math.floor(nextRandom() * keys.length)];
							redBlackMap.delete(k);
							jsMap.delete(k);
						}
					}

					iterations++;
					if (iterations > 2000) break;// Safety
				}

				// Verify seen keys are in increasing order
				for (let i = 0; i < seen.length - 1; i++) {
					expect(seen[i]).toBeLessThan(seen[i + 1]);
				}
			});

			it('should specifically test structural rebalancing while preserving nextNode reference', () => {
				const redBlackMap = new RedBlackMap<number, number>(CompareNumbers);
				// Create a tree that is balanced
				const keys = [10, 5, 15, 3, 7, 12, 17, 1, 4, 6, 8, 11, 13, 16, 18];
				for (const k of keys) redBlackMap.set(k, k);

				const it = redBlackMap.keys();

				// Iterate to 7
				expect(it.next().value).toBe(1);
				expect(it.next().value).toBe(3);
				expect(it.next().value).toBe(4);
				expect(it.next().value).toBe(5);
				expect(it.next().value).toBe(6);
				expect(it.next().value).toBe(7);

				// Current key is 7. nextNode is 8.
				// Delete 10, 15, 17, 18 to cause major rebalancing on the right side.
				redBlackMap.delete(10);
				redBlackMap.delete(15);
				redBlackMap.delete(17);
				redBlackMap.delete(18);

				expect(it.next().value).toBe(8);
				expect(it.next().value).toBe(11);
				expect(it.next().value).toBe(12);
				expect(it.next().value).toBe(13);
				expect(it.next().value).toBe(16);
				expect(it.next().done).toBe(true);
			});

			it('should maintain correct order with random modifications during reversed iteration (fuzzing)', () => {
				const redBlackMap = new RedBlackMap<number, number>(CompareNumbers);
				const jsMap = new Map<number, number>();

				const seed = 456;
				let rng = seed;
				function nextRandom() {
					rng = (rng * 16807) % 2147483647;
					return rng / 2147483647;
				}

				for (let i = 0; i < 100; i++) {
					const k = Math.floor(nextRandom() * 1000);
					redBlackMap.set(k, k);
					jsMap.set(k, k);
				}

				const seen: number[] = [];
				const it = redBlackMap.entriesReversed();

				let iterations = 0;
				while (true) {
					const { value, done } = it.next();
					if (done) break;

					const key = value[0];
					seen.push(key);

					const op = nextRandom();
					if (op < 0.2) {
						const k = Math.floor(nextRandom() * 1000);
						if (!jsMap.has(k)) {
							redBlackMap.set(k, k);
							jsMap.set(k, k);
						}
					} else if (op < 0.5) {
						const keys = Array.from(jsMap.keys());
						if (keys.length > 0) {
							const k = keys[Math.floor(nextRandom() * keys.length)];
							redBlackMap.delete(k);
							jsMap.delete(k);
						}
					}
					iterations++;
					if (iterations > 2000) break;
				}

				for (let i = 0; i < seen.length - 1; i++) {
					expect(seen[i]).toBeGreaterThan(seen[i + 1]);
				}
			});
		});

		describe('Exhaustive Range Boundaries', () => {
			const setup = () => {
				const redBlackMap = new RedBlackMap<number, number>(CompareNumbers);
				[10, 20, 30, 40].forEach(n => redBlackMap.set(n, n));
				return redBlackMap;
			};

			it('gte: exact match', () => {
				expect([...setup().keys({ gte: 20 })]).toEqual([20, 30, 40]);
			});

			it('gte: between elements', () => {
				expect([...setup().keys({ gte: 25 })]).toEqual([30, 40]);
			});

			it('gt: exact match', () => {
				expect([...setup().keys({ gt: 20 })]).toEqual([30, 40]);
			});

			it('gt: between elements', () => {
				expect([...setup().keys({ gt: 25 })]).toEqual([30, 40]);
			});

			it('lte: exact match', () => {
				expect([...setup().keys({ lte: 30 })]).toEqual([10, 20, 30]);
			});

			it('lte: between elements', () => {
				expect([...setup().keys({ lte: 35 })]).toEqual([10, 20, 30]);
			});

			it('lt: exact match', () => {
				expect([...setup().keys({ lt: 30 })]).toEqual([10, 20]);
			});

			it('lt: between elements', () => {
				expect([...setup().keys({ lt: 35 })]).toEqual([10, 20, 30]);
			});
		});

		describe('Generator Types & Behavior', () => {
			it('should strictly return undefined value when done', () => {
				const redBlackMap = new RedBlackMap<number, string>(CompareNumbers);
				redBlackMap.set(1, 'one');
				const it = redBlackMap.entries();

				// First element
				let result = it.next();
				expect(result.done).toBe(false);
				expect(result.value).toEqual([1, 'one']);

				// Done
				result = it.next();
				expect(result.done).toBe(true);
				expect(result.value).toBeUndefined();

				// Call again after done
				result = it.next();
				expect(result.done).toBe(true);
				expect(result.value).toBeUndefined();
			});

			it('should ignore input passed to next()', () => {
				const redBlackMap = new RedBlackMap<number, string>(CompareNumbers);
				redBlackMap.set(1, 'A').set(2, 'B');
				const it = redBlackMap.keys();

				// Cast to any to bypass TS check for TNext=undefined
				// We want to prove runtime behavior ignores the input.
				const result1 = (it as any).next('nonsense');
				expect(result1.value).toBe(1);

				const result2 = (it as any).next(999);
				expect(result2.value).toBe(2);
			});

			it('should handle iterator return()', () => {
				const redBlackMap = new RedBlackMap<number, number>(CompareNumbers);
				[1, 2, 3].forEach(n => redBlackMap.set(n, n));
				const it = redBlackMap.entries();
				expect(it.next().value).toEqual([1, 1]);
				// Cast to any to bypass TS check for TReturn=undefined
				const returnResult = (it as any).return(999);
				expect(returnResult).toEqual({ done: true, value: 999 });
				expect(it.next().done).toBe(true);
			});
		});
	});

	describe('Comparators & Key Handling', () => {
		describe('Common Comparators', () => {
			describe('CompareNumbersSafe', () => {
				it('should return negative if a < b', () => {
					expect(CompareNumbersSafe(5, 10)).toBeLessThan(0);
				});

				it('should return positive if a > b', () => {
					expect(CompareNumbersSafe(10, 5)).toBeGreaterThan(0);
				});

				it('should return zero if a === b', () => {
					expect(CompareNumbersSafe(5, 5)).toBe(0);
				});

				it('should handle Infinity', () => {
					expect(CompareNumbersSafe(Infinity, Infinity)).toBe(0);
					expect(CompareNumbersSafe(5, Infinity)).toBeLessThan(0);
					expect(CompareNumbersSafe(Infinity, 5)).toBeGreaterThan(0);
				});

				it('should handle -Infinity', () => {
					expect(CompareNumbersSafe(-Infinity, -Infinity)).toBe(0);
					expect(CompareNumbersSafe(-Infinity, 5)).toBeLessThan(0);
					expect(CompareNumbersSafe(5, -Infinity)).toBeGreaterThan(0);
				});

				it('should handle both Infinities', () => {
					expect(CompareNumbersSafe(-Infinity, Infinity)).toBeLessThan(0);
					expect(CompareNumbersSafe(Infinity, -Infinity)).toBeGreaterThan(0);
				});

				it('should handle NaN', () => {
					expect(CompareNumbersSafe(NaN, 5)).toBeNaN();
					expect(CompareNumbersSafe(5, NaN)).toBeNaN();
					expect(CompareNumbersSafe(NaN, NaN)).toBeNaN();
					expect(CompareNumbersSafe(NaN, Infinity)).toBeNaN();
				});

				it('should treat numeric strings and coerced types as incomparable, even with NaN', () => {
					// @ts-ignore
					expect(CompareNumbersSafe(5, '5')).toBeNaN();
					// @ts-ignore
					expect(CompareNumbersSafe(NaN, 'hello')).toBeNaN();
					// @ts-ignore
					expect(CompareNumbersSafe('hello', NaN)).toBeNaN();
					// @ts-ignore
					expect(CompareNumbersSafe('a', 'b')).toBeNaN();
				});
			});
			describe('CompareNumbers', () => {
				it('should return negative if a < b', () => {
					expect(CompareNumbers(5, 10)).toBeLessThan(0);
				});

				it('should return positive if a > b', () => {
					expect(CompareNumbers(10, 5)).toBeGreaterThan(0);
				});

				it('should return zero if a === b', () => {
					expect(CompareNumbers(5, 5)).toBe(0);
				});

				it('should handle Infinity', () => {
					expect(CompareNumbers(Infinity, Infinity)).toBe(0);
					expect(CompareNumbers(5, Infinity)).toBeLessThan(0);
					expect(CompareNumbers(Infinity, 5)).toBeGreaterThan(0);
				});

				it('should handle -Infinity', () => {
					expect(CompareNumbers(-Infinity, -Infinity)).toBe(0);
					expect(CompareNumbers(-Infinity, 5)).toBeLessThan(0);
					expect(CompareNumbers(5, -Infinity)).toBeGreaterThan(0);
				});

				it('should handle both Infinities', () => {
					expect(CompareNumbers(-Infinity, Infinity)).toBeLessThan(0);
					expect(CompareNumbers(Infinity, -Infinity)).toBeGreaterThan(0);
				});

				it('should handle NaN', () => {
					expect(CompareNumbers(NaN, 5)).toBeNaN();
					expect(CompareNumbers(5, NaN)).toBeNaN();
					expect(CompareNumbers(NaN, NaN)).toBeNaN();
					expect(CompareNumbers(NaN, Infinity)).toBeNaN();
				});

				it('should be vulnerable to coercion (returning 0 for some mixed types)', () => {
					// @ts-ignore
					expect(CompareNumbers(5, '5')).toBe(0);
					// @ts-ignore
					expect(CompareNumbers(0, '')).toBe(0);
					// @ts-ignore
					expect(CompareNumbers(1, true)).toBe(0);
				});
			});
			describe('CompareNumbersNaNFront', () => {
				it('should return 0 when both are NaN', () => {
					expect(CompareNumbersNaNFront(NaN, NaN)).toBe(0);
				});

				it('should return -1 when only a is NaN (NaN is smaller)', () => {
					expect(CompareNumbersNaNFront(NaN, 5)).toBe(-1);
					expect(CompareNumbersNaNFront(NaN, -Infinity)).toBe(-1);
					expect(CompareNumbersNaNFront(NaN, Infinity)).toBe(-1);
				});

				it('should return 1 when only b is NaN (NaN is smaller)', () => {
					expect(CompareNumbersNaNFront(5, NaN)).toBe(1);
					expect(CompareNumbersNaNFront(-Infinity, NaN)).toBe(1);
					expect(CompareNumbersNaNFront(Infinity, NaN)).toBe(1);
				});

				it('should return 0 when a === b', () => {
					expect(CompareNumbersNaNFront(10, 10)).toBe(0);
					expect(CompareNumbersNaNFront(0, 0)).toBe(0);
					expect(CompareNumbersNaNFront(-5, -5)).toBe(0);
				});

				it('should return negative when a < b', () => {
					expect(CompareNumbersNaNFront(5, 10)).toBeLessThan(0);
					expect(CompareNumbersNaNFront(-10, 5)).toBeLessThan(0);
				});

				it('should return positive when a > b', () => {
					expect(CompareNumbersNaNFront(10, 5)).toBeGreaterThan(0);
					expect(CompareNumbersNaNFront(5, -10)).toBeGreaterThan(0);
				});

				it('should return NaN when types are not numbers, even if one operand is NaN', () => {
					// @ts-ignore
					expect(CompareNumbersNaNFront('5', 5)).toBeNaN();
					// @ts-ignore
					expect(CompareNumbersNaNFront(5, '5')).toBeNaN();
					// @ts-ignore
					expect(CompareNumbersNaNFront(NaN, 'hello')).toBeNaN();
					// @ts-ignore
					expect(CompareNumbersNaNFront('hello', NaN)).toBeNaN();
					// @ts-ignore
					expect(CompareNumbersNaNFront('a', 'b')).toBeNaN();
				});
			});
			describe('CompareStrings', () => {
				it('should return negative if a < b', () => {
					expect(CompareStrings('apple', 'banana')).toBeLessThan(0);
				});

				it('should return positive if a > b', () => {
					expect(CompareStrings('banana', 'apple')).toBeGreaterThan(0);
				});

				it('should return zero if a === b', () => {
					expect(CompareStrings('apple', 'apple')).toBe(0);
				});
			});

			describe('CompareStringsLocale', () => {
				it('should return negative if a < b', () => {
					expect(CompareStringsLocale('apple', 'banana')).toBeLessThan(0);
				});

				it('should return positive if a > b', () => {
					expect(CompareStringsLocale('banana', 'apple')).toBeGreaterThan(0);
				});

				it('should return zero if a === b', () => {
					expect(CompareStringsLocale('apple', 'apple')).toBe(0);
				});
			});

			describe('CompareDates', () => {
				it('should return negative if a < b', () => {
					const d1 = new Date('2023-01-01');
					const d2 = new Date('2023-01-02');
					expect(CompareDates(d1, d2)).toBeLessThan(0);
				});

				it('should return positive if a > b', () => {
					const d1 = new Date('2023-01-02');
					const d2 = new Date('2023-01-01');
					expect(CompareDates(d1, d2)).toBeGreaterThan(0);
				});

				it('should return zero if a === b', () => {
					const d1 = new Date('2023-01-01');
					const d2 = new Date('2023-01-01');
					expect(CompareDates(d1, d2)).toBe(0);
				});
			});

			describe('CompareBooleans', () => {
				it('should return negative if a is false and b is true', () => {
					expect(CompareBooleans(false, true)).toBeLessThan(0);
				});

				it('should return positive if a is true and b is false', () => {
					expect(CompareBooleans(true, false)).toBeGreaterThan(0);
				});

				it('should return zero if a === b', () => {
					expect(CompareBooleans(true, true)).toBe(0);
					expect(CompareBooleans(false, false)).toBe(0);
				});
			});

			describe('CompareBigInts', () => {
				it('should return negative if a < b', () => {
					expect(CompareBigInts(5n, 10n)).toBeLessThan(0);
				});

				it('should return positive if a > b', () => {
					expect(CompareBigInts(10n, 5n)).toBeGreaterThan(0);
				});

				it('should return zero if a === b', () => {
					expect(CompareBigInts(5n, 5n)).toBe(0);
				});
			});

			describe('0 vs -0', () => {
				it('should treat 0 and -0 as the same key with CompareNumbers (SameValueZero behavior)', () => {
					const redBlackMap = new RedBlackMap<number, string>(CompareNumbers);

					// Set 0, Get -0 and 0
					redBlackMap.set(0, 'zero');
					expect(redBlackMap.size).toBe(1);
					expect(redBlackMap.get(-0)).toBe('zero');
					expect(redBlackMap.get(0)).toBe('zero');

					// Overwrite with -0, Get 0
					redBlackMap.set(-0, 'negative-zero');
					expect(redBlackMap.size).toBe(1);
					expect(redBlackMap.get(0)).toBe('negative-zero');
					expect(redBlackMap.get(-0)).toBe('negative-zero');

					// Clear and swap: Set -0, Get 0
					redBlackMap.clear();
					redBlackMap.set(-0, 'init-neg-zero');
					expect(redBlackMap.get(0)).toBe('init-neg-zero');

					// Overwrite with 0, Get -0
					redBlackMap.set(0, 'final-zero');
					expect(redBlackMap.size).toBe(1);
					expect(redBlackMap.get(-0)).toBe('final-zero');

					// Verify native Map behavior for comparison
					const nativeMap = new Map<number, string>();
					nativeMap.set(0, 'zero');
					expect(nativeMap.size).toBe(1);
					expect(nativeMap.get(-0)).toBe('zero');
				});

				it('should treat 0 and -0 as the same key with CompareNumbers', () => {
					const redBlackMap = new RedBlackMap<number, string>(CompareNumbers);
					redBlackMap.set(0, 'zero');
					redBlackMap.set(-0, 'negative-zero');
					expect(redBlackMap.size).toBe(1);
					expect(redBlackMap.get(0)).toBe('negative-zero');
				});

				it('should treat 0 and -0 as the same key with CompareNumbersNaNFront', () => {
					const redBlackMap = new RedBlackMap<number, string>(CompareNumbersNaNFront);
					redBlackMap.set(0, 'zero');
					redBlackMap.set(-0, 'negative-zero');
					expect(redBlackMap.size).toBe(1);
					expect(redBlackMap.get(0)).toBe('negative-zero');
				});

				it('should treat 0 and -0 as the same key with CompareNumbersSafe', () => {
					const redBlackMap = new RedBlackMap<number, string>(CompareNumbersSafe);
					redBlackMap.set(0, 'zero');
					redBlackMap.set(-0, 'negative-zero');
					expect(redBlackMap.size).toBe(1);
					expect(redBlackMap.get(0)).toBe('negative-zero');
				});

				it('should treat 0n and -0n as the same key with CompareBigInts', () => {
					const redBlackMap = new RedBlackMap<bigint, string>(CompareBigInts);
					redBlackMap.set(0n, 'zero');
					// @ts-ignore - BigInt doesn't actually have a distinct -0n, but for completeness:
					redBlackMap.set(-0n, 'negative-zero');
					expect(redBlackMap.size).toBe(1);
					expect(redBlackMap.get(0n)).toBe('negative-zero');
				});
			});

			describe('Integration', () => {
				it('should work with CompareNumbers using example data', () => {
					const redBlackMap = new RedBlackMap<number, string>(CompareNumbers);
					const data = [10, 2, 5, 1];
					data.forEach(n => redBlackMap.set(n, n.toString()));
					const keys = [...redBlackMap.keys()];
					expect(keys).toEqual([1, 2, 5, 10]);
				});

				it('should work with CompareNumbers and Infinity as keys', () => {
					const redBlackMap = new RedBlackMap<number, string>(CompareNumbers);
					redBlackMap.set(Infinity, 'pos');
					redBlackMap.set(-Infinity, 'neg');
					redBlackMap.set(0, 'zero');
					redBlackMap.set(10, 'ten');

					expect(redBlackMap.get(Infinity)).toBe('pos');
					expect(redBlackMap.get(-Infinity)).toBe('neg');
					expect(redBlackMap.size).toBe(4);

					const keys = [...redBlackMap.keys()];
					expect(keys).toEqual([-Infinity, 0, 10, Infinity]);

					redBlackMap.delete(Infinity);
					expect(redBlackMap.has(Infinity)).toBe(false);
					expect(redBlackMap.size).toBe(3);
					validateRedBlackMap(redBlackMap);
				});

				it('should work with CompareStrings using example data', () => {
					const redBlackMap = new RedBlackMap<string, string>(CompareStrings);
					const data = ['cherry', 'apple', 'banana'];
					data.forEach(s => redBlackMap.set(s, s));
					const keys = [...redBlackMap.keys()];
					expect(keys).toEqual(['apple', 'banana', 'cherry']);
				});

				it('should work with CompareStringsLocale using example data', () => {
					const redBlackMap = new RedBlackMap<string, string>(CompareStringsLocale);
					const data = ['cherry', 'apple', 'banana'];
					data.forEach(s => redBlackMap.set(s, s));
					const keys = [...redBlackMap.keys()];
					expect(keys).toEqual(['apple', 'banana', 'cherry']);
				});

				it('should work with CompareDates using example data', () => {
					const redBlackMap = new RedBlackMap<Date, string>(CompareDates);
					const d1 = new Date('2023-01-01');
					const d2 = new Date('2023-01-02');
					redBlackMap.set(d2, 'second').set(d1, 'first');
					const keys = [...redBlackMap.keys()];
					expect(keys).toEqual([d1, d2]);
				});

				it('should work with CompareBooleans using example data', () => {
					const redBlackMap = new RedBlackMap<boolean, string>(CompareBooleans);
					redBlackMap.set(true, 'T').set(false, 'F');
					const keys = [...redBlackMap.keys()];
					expect(keys).toEqual([false, true]);
				});

				it('should work with CompareBigInts using example data', () => {
					const redBlackMap = new RedBlackMap<bigint, string>(CompareBigInts);
					const data = [5n, 1n, 2n];
					data.forEach(n => redBlackMap.set(n, n.toString()));
					const keys = [...redBlackMap.keys()];
					expect(keys).toEqual([1n, 2n, 5n]);
				});

				it('should allow storing and retrieving NaN keys using a custom comparator (CompareNumbersNaNFront)', () => {
					const redBlackMap = new RedBlackMap<number, string>(CompareNumbersNaNFront);

					redBlackMap.set(10, 'ten');
					redBlackMap.set(NaN, 'nan-val');
					redBlackMap.set(5, 'five');

					expect(redBlackMap.size).toBe(3);
					expect(redBlackMap.get(NaN)).toBe('nan-val');
					expect(redBlackMap.has(NaN)).toBe(true);

					// NaN should be at the front because CompareNumbersNaNFront returns -1 if a is NaN
					const keys = [...redBlackMap.keys()];
					expect(Object.is(keys[0], NaN)).toBe(true);
					expect(keys[1]).toBe(5);
					expect(keys[2]).toBe(10);

					redBlackMap.delete(NaN);
					expect(redBlackMap.size).toBe(2);
					expect(redBlackMap.has(NaN)).toBe(false);
					validateRedBlackMap(redBlackMap);
				});

				it('should work correctly for normal operations with CompareNumbers', () => {
					const redBlackMap = new RedBlackMap<number, string>(CompareNumbers);
					const data: [number, string][] = [[30, 'C'], [10, 'A'], [20, 'B']];
					data.forEach(([k, v]) => redBlackMap.set(k, v));

					expect(redBlackMap.size).toBe(3);
					expect(redBlackMap.get(20)).toBe('B');
					expect(redBlackMap.has(10)).toBe(true);
					expect([...redBlackMap.keys()]).toEqual([10, 20, 30]);

					redBlackMap.delete(20);
					expect(redBlackMap.size).toBe(2);
					expect([...redBlackMap.keys()]).toEqual([10, 30]);
					validateRedBlackMap(redBlackMap);
				});

				it('should handle range queries with CompareNumbersNaNFront including NaN', () => {
					const redBlackMap = new RedBlackMap<number, string>(CompareNumbersNaNFront);
					[10, NaN, 5, 20].forEach(n => redBlackMap.set(n, n.toString()));

					// All keys: [NaN, 5, 10, 20]
					expect([...redBlackMap.keys()]).toEqual([NaN, 5, 10, 20]);

					// Range excluding NaN
					expect([...redBlackMap.keys({ gte: 0 })]).toEqual([5, 10, 20]);

					// Range including only NaN (since it's at the front)
					expect([...redBlackMap.keys({ lt: 5 })]).toEqual([NaN]);

					// Range between numbers
					expect([...redBlackMap.keys({ gte: 5, lte: 15 })]).toEqual([5, 10]);
				});

				it('should handle Infinity as keys and bounds with CompareNumbers', () => {
					const redBlackMap = new RedBlackMap<number, string>(CompareNumbers);
					redBlackMap.set(-Infinity, 'neg');
					redBlackMap.set(0, 'zero');
					redBlackMap.set(Infinity, 'pos');

					expect([...redBlackMap.keys({ gt: -Infinity, lt: Infinity })]).toEqual([0]);
					expect([...redBlackMap.keys({ gte: -Infinity, lte: 0 })]).toEqual([-Infinity, 0]);
					expect([...redBlackMap.keys({ gte: 0, lte: Infinity })]).toEqual([0, Infinity]);
				});

				it('should handle Infinity and NaN together with CompareNumbersNaNFront', () => {
					const redBlackMap = new RedBlackMap<number, string>(CompareNumbersNaNFront);
					redBlackMap.set(Infinity, 'inf');
					redBlackMap.set(-Infinity, 'neg-inf');
					redBlackMap.set(NaN, 'nan');
					redBlackMap.set(10, 'ten');

					// Ordered: [NaN, -Infinity, 10, Infinity]
					expect([...redBlackMap.keys()]).toEqual([NaN, -Infinity, 10, Infinity]);

					// Range from NaN to finite
					expect([...redBlackMap.keys({ lte: 10 })]).toEqual([NaN, -Infinity, 10]);

					// Range from finite to Infinity
					expect([...redBlackMap.keys({ gte: 10 })]).toEqual([10, Infinity]);
				});

				it('should demonstrate CompareNumbers vulnerability to coercion within RedBlackMap', () => {
					const redBlackMap = new RedBlackMap<number, string>(CompareNumbers);

					redBlackMap.set(5, 'number-five');
					// @ts-ignore
					redBlackMap.set('5', 'string-five');// With CompareNumbers, this overwrites because 5 - '5' === 0

					expect(redBlackMap.size).toBe(1);
					expect(redBlackMap.get(5)).toBe('string-five');
					// @ts-ignore
					expect(redBlackMap.get('5')).toBe('string-five');

					// Compare with CompareNumbersSafe which is safe:
					const redBlackMapSafe = new RedBlackMap<number, string>(CompareNumbersSafe);
					redBlackMapSafe.set(5, 'number-five');
					// @ts-ignore
					expect(() => redBlackMapSafe.set('5', 'string-five')).toThrow(TypeError);
				});
			});
		});

		describe('Iteration with RangeOptions', () => {
			describe('RangeOptions Object', () => {
				it('should support inclusive bounds', () => {
					const redBlackMap = new RedBlackMap<number, string>(CompareNumbers, [[1, '1'], [3, '3'], [5, '5'], [7, '7'], [9, '9']]);
					const entries = [...redBlackMap.entries({ gte: 3, lte: 7 })];
					expect(entries).toEqual([[3, '3'], [5, '5'], [7, '7']]);

					const entriesRev = [...redBlackMap.entriesReversed({ gte: 3, lte: 7 })];
					expect(entriesRev).toEqual([[7, '7'], [5, '5'], [3, '3']]);
				});

				it('should support exclusive bounds', () => {
					const redBlackMap = new RedBlackMap<number, string>(CompareNumbers, [[1, '1'], [3, '3'], [5, '5'], [7, '7'], [9, '9']]);
					// (3, 7) -> 5
					const entries = [...redBlackMap.entries({ gt: 3, lt: 7 })];
					expect(entries).toEqual([[5, '5']]);

					// (3, 7) reversed -> 5
					const entriesRev = [...redBlackMap.entriesReversed({ gt: 3, lt: 7 })];
					expect(entriesRev).toEqual([[5, '5']]);

					// (1, 9) -> 3, 5, 7
					const entries2 = [...redBlackMap.entries({ gt: 1, lt: 9 })];
					expect(entries2).toEqual([[3, '3'], [5, '5'], [7, '7']]);
				});

				it('should support mixed inclusive/exclusive bounds', () => {
					const redBlackMap = new RedBlackMap<number, string>(CompareNumbers, [[1, '1'], [3, '3'], [5, '5'], [7, '7'], [9, '9']]);
					// [3, 7) -> 3, 5
					const entries = [...redBlackMap.entries({ gte: 3, lt: 7 })];
					expect(entries).toEqual([[3, '3'], [5, '5']]);

					// (3, 7] -> 5, 7
					const entries2 = [...redBlackMap.entries({ gt: 3, lte: 7 })];
					expect(entries2).toEqual([[5, '5'], [7, '7']]);
				});

				it('should support unbounded via options', () => {
					const redBlackMap = new RedBlackMap<number, string>(CompareNumbers, [[1, '1'], [3, '3'], [5, '5'], [7, '7'], [9, '9']]);

					// > 5
					const entries = [...redBlackMap.entries({ gt: 5 })];
					expect(entries).toEqual([[7, '7'], [9, '9']]);

					// < 5
					const entries2 = [...redBlackMap.entries({ lt: 5 })];
					expect(entries2).toEqual([[1, '1'], [3, '3']]);

					// >= 5
					const entries3 = [...redBlackMap.entries({ gte: 5 })];
					expect(entries3).toEqual([[5, '5'], [7, '7'], [9, '9']]);

					// <= 5
					const entries4 = [...redBlackMap.entries({ lte: 5 })];
					expect(entries4).toEqual([[1, '1'], [3, '3'], [5, '5']]);
				});

				it('should correctly emulate strict neighbor finding (Higher/Lower)', () => {
					const redBlackMap = new RedBlackMap<number, string>(CompareNumbers);
					[10, 20, 30].forEach(k => redBlackMap.set(k, k.toString()));

					// Lower(20): Largest key < 20 -> 10
					const lower = redBlackMap.entriesReversed({ lt: 20 }).next().value;
					expect(lower).toEqual([10, '10']);

					// Higher(20): Smallest key > 20 -> 30
					const higher = redBlackMap.entries({ gt: 20 }).next().value;
					expect(higher).toEqual([30, '30']);
				});

				it('should correctly emulate floor and ceiling finding', () => {
					const redBlackMap = new RedBlackMap<number, string>(CompareNumbers);
					[10, 20, 30].forEach(k => redBlackMap.set(k, k.toString()));

					// Floor(25): Largest key <= 25 -> 20
					const floor25 = redBlackMap.entriesReversed({ lte: 25 }).next().value;
					expect(floor25).toEqual([20, '20']);

					// Floor(20): Largest key <= 20 -> 20
					const floor20 = redBlackMap.entriesReversed({ lte: 20 }).next().value;
					expect(floor20).toEqual([20, '20']);

					// Ceil(15): Smallest key >= 15 -> 20
					const ceil15 = redBlackMap.entries({ gte: 15 }).next().value;
					expect(ceil15).toEqual([20, '20']);

					// Ceil(20): Smallest key >= 20 -> 20
					const ceil20 = redBlackMap.entries({ gte: 20 }).next().value;
					expect(ceil20).toEqual([20, '20']);
				});

				it('should match the README examples for finding nearest neighbors', () => {
					const redBlackMap = new RedBlackMap<number, string>(CompareNumbers);
					[10, 20, 30].forEach(k => redBlackMap.set(k, k.toString()));

					// Lower (strictly < 15):
					const lowerEntry = redBlackMap.entriesReversed({ lt: 15 }).next().value;
					expect(lowerEntry).toEqual([10, '10']);

					// Floor (<= 15):
					const floorEntry = redBlackMap.entriesReversed({ lte: 15 }).next().value;
					expect(floorEntry).toEqual([10, '10']);

					// Higher (strictly > 15):
					const higherEntry = redBlackMap.entries({ gt: 15 }).next().value;
					expect(higherEntry).toEqual([20, '20']);

					// Ceil (>= 15):
					const ceilEntry = redBlackMap.entries({ gte: 15 }).next().value;
					expect(ceilEntry).toEqual([20, '20']);

					// First: smallest key in the map
					const firstEntry = redBlackMap.entries().next().value;
					expect(firstEntry).toEqual([10, '10']);

					// Last: largest key in the map
					const lastEntry = redBlackMap.entriesReversed().next().value;
					expect(lastEntry).toEqual([30, '30']);
				});

				it('should handle invalid ranges with options', () => {
					const redBlackMap = new RedBlackMap<number, string>(CompareNumbers, [[1, '1'], [3, '3'], [5, '5'], [7, '7'], [9, '9']]);
					// gt 5 (means > 5) AND lt 5 (means < 5) -> Empty
					const entries = [...redBlackMap.entries({ gt: 5, lt: 5 })];
					expect(entries).toEqual([]);
				});

				it('should return a single element when gte equals lte', () => {
					const redBlackMap = new RedBlackMap<number, string>(CompareNumbers, [[1, '1'], [3, '3'], [5, '5'], [7, '7'], [9, '9']]);
					const keys = [...redBlackMap.keys({ gte: 5, lte: 5 })];
					expect(keys).toEqual([5]);
				});

				it('should return empty when gte equals lt', () => {
					const redBlackMap = new RedBlackMap<number, string>(CompareNumbers, [[1, '1'], [3, '3'], [5, '5'], [7, '7'], [9, '9']]);
					const keys = [...redBlackMap.keys({ gte: 5, lt: 5 })];
					expect(keys).toEqual([]);
				});

				it('should return empty when gt equals lte', () => {
					const redBlackMap = new RedBlackMap<number, string>(CompareNumbers, [[1, '1'], [3, '3'], [5, '5'], [7, '7'], [9, '9']]);
					const keys = [...redBlackMap.keys({ gt: 5, lte: 5 })];
					expect(keys).toEqual([]);
				});

				it('should return empty when min is greater than max', () => {
					const redBlackMap = new RedBlackMap<number, string>(CompareNumbers, [[1, '1'], [3, '3'], [5, '5'], [7, '7'], [9, '9']]);
					const keys1: number[] = [...redBlackMap.keys({ gte: 7, lte: 3 })];
					expect(keys1).toEqual([]);
					const keys2: number[] = [...redBlackMap.keys({ gt: 7, lt: 3 })];
					expect(keys2).toEqual([]);

					const keysRev1: number[] = [...redBlackMap.keysReversed({ gte: 7, lte: 3 })];
					expect(keysRev1).toEqual([]);
					const keysRev2: number[] = [...redBlackMap.keysReversed({ gt: 7, lt: 3 })];
					expect(keysRev2).toEqual([]);
				});

				it('should prioritize exclusive bounds over inclusive bounds when both are provided for the same side', () => {
					const redBlackMap = new RedBlackMap<number, string>(CompareNumbers, [[1, '1'], [3, '3'], [5, '5'], [7, '7'], [9, '9']]);
					// @ts-ignore
					const keys1: number[] = [...redBlackMap.keys({ gte: 1, gt: 3 })];
					// gt: 3 should win -> keys > 3 -> [5, 7, 9]
					expect(keys1).toEqual([5, 7, 9]);

					// @ts-ignore
					const keys2: number[] = [...redBlackMap.keys({ lte: 9, lt: 7 })];
					// lt: 7 should win -> keys < 7 -> [1, 3, 5]
					expect(keys2).toEqual([1, 3, 5]);
				});

				it('should handle unbounded range with empty options', () => {
					const redBlackMap = new RedBlackMap<number, string>(CompareNumbers, [[1, '1'], [3, '3'], [5, '5'], [7, '7'], [9, '9']]);
					const all = [[1, '1'], [3, '3'], [5, '5'], [7, '7'], [9, '9']];
					const entries = [...redBlackMap.entries({})];
					expect(entries).toEqual(all);
					const entriesRev = [...redBlackMap.entriesReversed({})];
					expect(entriesRev).toEqual([...all].reverse());
				});

				it('should handle unbounded range with no arguments', () => {
					const redBlackMap = new RedBlackMap<number, string>(CompareNumbers, [[1, '1'], [3, '3'], [5, '5'], [7, '7'], [9, '9']]);
					const all = [[1, '1'], [3, '3'], [5, '5'], [7, '7'], [9, '9']];
					const entries = [...redBlackMap.entries()];
					expect(entries).toEqual(all);
					const entriesRev = [...redBlackMap.entriesReversed()];
					expect(entriesRev).toEqual([...all].reverse());
				});

				it('should throw TypeError for NaN bounds', () => {
					const redBlackMap = new RedBlackMap<number, string>(CompareNumbers, [[1, '1'], [3, '3'], [5, '5'], [7, '7'], [9, '9']]);
					expect(() => [...redBlackMap.entries({ gte: NaN })]).toThrow(TypeError);
					expect(() => [...redBlackMap.entries({ gt: NaN })]).toThrow(TypeError);
					expect(() => [...redBlackMap.entries({ lte: NaN })]).toThrow(TypeError);
					expect(() => [...redBlackMap.entries({ lt: NaN })]).toThrow(TypeError);
					expect(() => [...redBlackMap.entriesReversed({ gte: NaN })]).toThrow(TypeError);
					expect(() => [...redBlackMap.entriesReversed({ gt: NaN })]).toThrow(TypeError);
					expect(() => [...redBlackMap.entriesReversed({ lte: NaN })]).toThrow(TypeError);
					expect(() => [...redBlackMap.entriesReversed({ lt: NaN })]).toThrow(TypeError);
				});

				it('should throw TypeError when explicit undefined bound is not supported by comparator', () => {
					const redBlackMap = new RedBlackMap<number, string>(CompareNumbers, [[1, '1'], [3, '3'], [5, '5'], [7, '7'], [9, '9']]);
					// @ts-ignore
					expect(() => [...redBlackMap.keys({ gte: undefined })]).toThrow(TypeError);
				});

				it('should respect explicit undefined as a bound if supported by comparator', () => {
					const undefinedLastComparator = (a: number | undefined, b: number | undefined): number => {
						if (a === b) return 0;
						if (a === undefined) return 1;
						if (b === undefined) return -1;
						return (a as number) - (b as number);
					};
					const redBlackMap = new RedBlackMap<number | undefined, string>(undefinedLastComparator);
					redBlackMap.set(1, '1');
					redBlackMap.set(undefined, 'undef');

					// Range: [undefined, +inf] -> should only return [undefined]
					const keys = [...redBlackMap.keys({ gte: undefined })];
					expect(keys).toEqual([undefined]);
				});

				it('should handle null as the options argument by treating it as no options', () => {
					const redBlackMap = new RedBlackMap<number, string>(CompareNumbers, [[1, '1'], [3, '3'], [5, '5'], [7, '7'], [9, '9']]);
					const all = [1, 3, 5, 7, 9];
					// @ts-ignore
					expect([...redBlackMap.keys(null)]).toEqual(all);
					// @ts-ignore
					expect([...redBlackMap.keysReversed(null)]).toEqual([...all].reverse());
				});

				it('should throw TypeError for incompatible types in options (runtime check)', () => {
					const redBlackMap = new RedBlackMap<number, string>(CompareNumbers, [[1, '1'], [3, '3'], [5, '5'], [7, '7'], [9, '9']]);
					const badOptions: any = { gte: "string" as any };
					expect(() => [...redBlackMap.entries(badOptions)]).toThrow(TypeError);
				});

				it('should handle Infinity and -Infinity as bounds', () => {
					const redBlackMap = new RedBlackMap<number, string>(CompareNumbers, [[1, '1'], [3, '3'], [5, '5'], [7, '7'], [9, '9']]);
					expect([...redBlackMap.keys({ gte: -Infinity, lte: Infinity })]).toEqual([1, 3, 5, 7, 9]);
					expect([...redBlackMap.keys({ gt: -Infinity, lt: Infinity })]).toEqual([1, 3, 5, 7, 9]);
				});
			});

			describe('Edge Cases', () => {
				it('entries() starting beyond the last key', () => {
					const redBlackMap = new RedBlackMap<number, string>(CompareNumbers);
					[10, 20].forEach(k => redBlackMap.set(k, k.toString()));

					const results = [...redBlackMap.keys({ gte: 30 })];
					expect(results).toEqual([]);
				});

				it('entriesReversed() starting before the first key', () => {
					const redBlackMap = new RedBlackMap<number, string>(CompareNumbers);
					[10, 20].forEach(k => redBlackMap.set(k, k.toString()));

					const results = [...redBlackMap.keysReversed({ lte: 5 })];
					expect(results).toEqual([]);
				});

				it('entries() with range covering nothing between keys', () => {
					const redBlackMap = new RedBlackMap<number, string>(CompareNumbers);
					[10, 20].forEach(k => redBlackMap.set(k, k.toString()));

					const results = [...redBlackMap.keys({ gte: 12, lte: 18 })];
					expect(results).toEqual([]);
				});


			});

			it('should handle empty maps', () => {
				const redBlackMap = new RedBlackMap<number, string>(CompareNumbers);
				const entries: [number, string][] = [...redBlackMap.entries({ gte: 1, lte: 10 })];
				expect(entries).toEqual([]);
				const entriesRev: [number, string][] = [...redBlackMap.entriesReversed({ gte: 1, lte: 10 })];
				expect(entriesRev).toEqual([]);
				const entriesUnbounded: [number, string][] = [...redBlackMap.entries({ gte: 1 })];
				expect(entriesUnbounded).toEqual([]);
				const entriesAll: [number, string][] = [...redBlackMap.entries()];
				expect(entriesAll).toEqual([]);
			});
		});

		describe('Null Keys and Bounds', () => {
			const compareWithNull = (a: number | null, b: number | null): number => {
				if (a === b) return 0;
				if (a === null) return -1;
				if (b === null) return 1;
				return CompareNumbers(a, b);
			};

			it('should handle null as a valid key and bound', () => {
				const redBlackMap = new RedBlackMap<number | null, string>(compareWithNull);
				redBlackMap.set(null, 'null-value');
				redBlackMap.set(1, 'one');
				redBlackMap.set(2, 'two');

				// Test basic methods
				expect(redBlackMap.has(null)).toBe(true);
				expect(redBlackMap.get(null)).toBe('null-value');
				expect(redBlackMap.size).toBe(3);

				// Test range bounds
				const results = Array.from(redBlackMap.entries({ gte: null }));
				expect(results).toEqual([[null, 'null-value'], [1, 'one'], [2, 'two']]);

				const resultsExclusive = Array.from(redBlackMap.entries({ gt: null }));
				expect(resultsExclusive).toEqual([[1, 'one'], [2, 'two']]);

				// Test deletion of null
				expect(redBlackMap.delete(null)).toBe(true);
				expect(redBlackMap.has(null)).toBe(false);
				expect(redBlackMap.size).toBe(2);
			});

			it('should handle null keys at the end of the range', () => {
				const compareNullLast = (a: number | null, b: number | null): number => {
					if (a === b) return 0;
					if (a === null) return 1;
					if (b === null) return -1;
					return CompareNumbers(a as number, b as number);
				};
				const redBlackMap = new RedBlackMap<number | null, string>(compareNullLast);
				redBlackMap.set(1, 'one');
				redBlackMap.set(2, 'two');
				redBlackMap.set(null, 'null-last');

				expect(Array.from(redBlackMap.keys({ lte: null }))).toEqual([1, 2, null]);
				expect(Array.from(redBlackMap.keys({ lt: null }))).toEqual([1, 2]);
			});

			it('should distinguish between null bound and no bound', () => {
				const compareNullInMiddle = (a: number | null, b: number | null): number => {
					if (a === b) return 0;
					if (a === null) return 0.5;// null is between 0 and 1
					if (b === null) return -0.5;
					return CompareNumbers(a, b);
				};

				const redBlackMap = new RedBlackMap<number | null, string>(compareNullInMiddle);
				redBlackMap.set(0, 'zero');
				redBlackMap.set(null, 'null-value');
				redBlackMap.set(1, 'one');

				const results = Array.from(redBlackMap.entries({ gte: null }));
				expect(results).toEqual([[null, 'null-value']]);
			});

			it('should work with string | null keys', () => {
				const compareStringsWithNull = (a: string | null, b: string | null): number => {
					if (a === b) return 0;
					if (a === null) return -1;
					if (b === null) return 1;
					return a.localeCompare(b);
				};

				const redBlackMap = new RedBlackMap<string | null, number>(compareStringsWithNull);
				redBlackMap.set(null, 0);
				redBlackMap.set('apple', 1);
				redBlackMap.set('banana', 2);

				expect(Array.from(redBlackMap.keys({ gte: 'apple' }))).toEqual(['apple', 'banana']);
				expect(Array.from(redBlackMap.keys({ lte: 'apple' }))).toEqual([null, 'apple']);
				expect(Array.from(redBlackMap.keys({ gte: null, lt: 'banana' }))).toEqual([null, 'apple']);
			});

			it('should handle a mix of string and null keys through various operations', () => {
				const compareStringsWithNull = (a: string | null, b: string | null): number => {
					if (a === b) return 0;
					if (a === null) return -1;
					if (b === null) return 1;
					return a.localeCompare(b);
				};

				const redBlackMap = new RedBlackMap<string | null, string>(compareStringsWithNull);

				// Mix of additions
				redBlackMap.set('c', 'charles');
				redBlackMap.set(null, 'nobody');
				redBlackMap.set('a', 'alice');
				redBlackMap.set('b', 'bob');

				// Ascending iteration
				expect([...redBlackMap.keys()]).toEqual([null, 'a', 'b', 'c']);

				// Range iteration
				expect([...redBlackMap.keys({ gt: null, lte: 'b' })]).toEqual(['a', 'b']);

				// Deletions
				expect(redBlackMap.delete('b')).toBe(true);
				expect(redBlackMap.delete(null)).toBe(true);
				expect(redBlackMap.size).toBe(2);
				expect([...redBlackMap.keys()]).toEqual(['a', 'c']);

				// Re-adding null
				redBlackMap.set(null, 'ghost');
				expect(redBlackMap.get(null)).toBe('ghost');
				expect([...redBlackMap.keys()]).toEqual([null, 'a', 'c']);

				// Descending iteration
				expect([...redBlackMap.keysReversed()]).toEqual(['c', 'a', null]);

				// Final state check
				expect(redBlackMap.has(null)).toBe(true);
				expect(redBlackMap.has('b')).toBe(false);
			});

			it('should handle undefined as a valid key with a proper comparator', () => {
				const compareWithUndefined = (a: number | undefined, b: number | undefined): number => {
					if (a === b) return 0;
					if (a === undefined) return -1;
					if (b === undefined) return 1;
					return CompareNumbers(a!, b!);
				};
				const redBlackMap = new RedBlackMap<number | undefined, string>(compareWithUndefined);
				redBlackMap.set(undefined, 'undef');
				redBlackMap.set(1, 'one');

				expect(redBlackMap.has(undefined)).toBe(true);
				expect(redBlackMap.get(undefined)).toBe('undef');
				expect(redBlackMap.size).toBe(2);
				expect([...redBlackMap.keys()]).toEqual([undefined, 1]);

				redBlackMap.delete(undefined);
				expect(redBlackMap.has(undefined)).toBe(false);
				expect(redBlackMap.size).toBe(1);
				validateRedBlackMap(redBlackMap);
			});

			it('should handle keys with missing (undefined) optional properties', () => {
				interface ComplexKey {
					id: number;
					subId?: number;
				}
				const compareComplex = (a: ComplexKey, b: ComplexKey): number => {
					if (a.id !== b.id) return a.id - b.id;
					return (a.subId ?? 0) - (b.subId ?? 0);
				};
				const redBlackMap = new RedBlackMap<ComplexKey, string>(compareComplex);
				const k1: ComplexKey = { id: 1 };
				const k2: ComplexKey = { id: 1, subId: 2 };

				redBlackMap.set(k1, 'no-sub');
				redBlackMap.set(k2, 'with-sub');

				expect(redBlackMap.size).toBe(2);
				expect(redBlackMap.get({ id: 1 })).toBe('no-sub');
				expect(redBlackMap.get({ id: 1, subId: 2 })).toBe('with-sub');
				validateRedBlackMap(redBlackMap);
			});
		});

		it('should handle string keys correctly, including iteration and deletion', () => {
			const redBlackMap = new RedBlackMap<string, number>(CompareStringsLocale);
			const keys = ['banana', 'apple', 'orange', 'grape', 'cherry'];
			keys.forEach((key) => redBlackMap.set(key, key.length));

			const sortedKeys = keys.sort((a, b) => a.localeCompare(b));
			const expectedEntries = sortedKeys.map(key => [key, key.length] as [string, number]);
			const expectedValues = sortedKeys.map(key => key.length);

			expect([...redBlackMap.entries()]).toEqual(expectedEntries);
			expect([...redBlackMap.keys()]).toEqual(sortedKeys);
			expect([...redBlackMap.values()]).toEqual(expectedValues);
			expect(redBlackMap.size).toBe(keys.length);
			validateRedBlackMap(redBlackMap);

			// Test get & has.
			expect(redBlackMap.get('apple')).toBe(5);
			expect(redBlackMap.has('orange')).toBe(true);
			expect(redBlackMap.get('kiwi')).toBeUndefined();
			expect(redBlackMap.has('kiwi')).toBe(false);

			// Test deletion.
			expect(redBlackMap.delete('orange')).toBe(true);
			expect(redBlackMap.size).toBe(keys.length - 1);
			validateRedBlackMap(redBlackMap);

			// Test iteration after deletion.
			const remainingKeys = sortedKeys.filter(key => key !== 'orange');
			const expectedRemainingEntries = remainingKeys.map(key => [key, key.length] as [string, number]);
			const expectedRemainingValues = remainingKeys.map(key => key.length);

			expect([...redBlackMap.entries()]).toEqual(expectedRemainingEntries);
			expect([...redBlackMap.entriesReversed()]).toEqual([...expectedRemainingEntries].reverse());
			expect([...redBlackMap.keys()]).toEqual(remainingKeys);
			expect([...redBlackMap.keysReversed()]).toEqual([...remainingKeys].reverse());
			expect([...redBlackMap.values()]).toEqual(expectedRemainingValues);
			expect([...redBlackMap.valuesReversed()]).toEqual([...expectedRemainingValues].reverse());
		});

		it('should handle string keys with overwrite', () => {
			const redBlackMap = new RedBlackMap<string, number>(CompareStringsLocale);
			redBlackMap.set('apple', 1);
			expect(redBlackMap.get('apple')).toBe(1);
			redBlackMap.set('apple', 5);
			expect(redBlackMap.get('apple')).toBe(5);
			expect(redBlackMap.size).toBe(1);
			expect([...redBlackMap.entries()]).toEqual([['apple', 5]]);
			validateRedBlackMap(redBlackMap);
		});

		it('should handle falsy keys and values correctly', () => {
			// Test with number keys where 0 is falsy
			{
				const redBlackMap = new RedBlackMap<number, number>(CompareNumbers);
				redBlackMap.set(0, 0);
				expect(redBlackMap.has(0)).toBe(true);
				expect(redBlackMap.get(0)).toBe(0);
				expect(redBlackMap.size).toBe(1);
				redBlackMap.delete(0);
				expect(redBlackMap.has(0)).toBe(false);
			}

			// Test with string keys where "" is falsy
			{
				const redBlackMap = new RedBlackMap<string, string>(CompareStringsLocale);
				redBlackMap.set("", "");
				expect(redBlackMap.has("")).toBe(true);
				expect(redBlackMap.get("")).toBe("");
				expect(redBlackMap.size).toBe(1);
			}
		});

		it('should distinguish between undefined value and key not found', () => {
			const redBlackMap = new RedBlackMap<number, number | undefined>((a, b) => a - b);
			redBlackMap.set(1, undefined);

			expect(redBlackMap.has(1)).toBe(true);
			expect(redBlackMap.get(1)).toBeUndefined();

			expect(redBlackMap.has(2)).toBe(false);
			expect(redBlackMap.get(2)).toBeUndefined();
		});

		it('behavior with incomparable keys (standard number comparator)', () => {
			const redBlackMap = new RedBlackMap<number, string>(CompareNumbers);
			redBlackMap.set(10, 'root');
			expect(() => redBlackMap.set(NaN, 'nan-value')).toThrow(TypeError);

			expect(redBlackMap.size).toBe(1);
			expect(redBlackMap.get(10)).toBe('root');
			expect(() => redBlackMap.has(NaN)).toThrow(TypeError);
			expect(() => redBlackMap.get(NaN)).toThrow(TypeError);
		});

		it('behavior when comparator returns NaN for other reasons', () => {
			const redBlackMap = new RedBlackMap<number, string>(CompareNumbers);
			redBlackMap.set(10, 'ten');
			// @ts-ignore - explicitly passing undefined to a number map
			expect(() => redBlackMap.set(undefined, 'undef')).toThrow(TypeError);

			expect(redBlackMap.size).toBe(1);
			expect(redBlackMap.get(10)).toBe('ten');
		});

		it('behavior with mutable keys (breaking the invariant)', () => {
			class Box {
				id: number;
				constructor(id: number) { this.id = id; }
			}

			const redBlackMap = new RedBlackMap<Box, string>((a, b) => a.id - b.id);
			const box1 = new Box(10);
			const box2 = new Box(20);

			redBlackMap.set(box1, 'box1');
			redBlackMap.set(box2, 'box2');

			expect(redBlackMap.has(box1)).toBe(true);

			// Mutate key
			box1.id = 30;// Now the map is technically invalid

			// If we search for box1 (id=30): Compare 30 vs Root(30). Match!
			expect(redBlackMap.get(box1)).toBe('box1');

			// But if we search for box2 (id=20): Compare 20 vs Root(30). 20 < 30. Go Left. Left is null. Not found.
			expect(redBlackMap.has(box2)).toBe(false);
		});

		it('behavior with keys mutated to NaN during iteration (without bounds)', () => {
			// This test documents that we do NOT throw TypeError for mutated keys
			// during iteration if no range bounds are provided.
			//
			// Reasoning: Performing a comparability check (e.g., cmp(key, key)) for
			// every yielded element would significantly degrade the performance of
			// the hot path (stable iteration). We follow a "garbage in, garbage out"
			// philosophy for keys that are mutated after they are inserted, as
			// mentioned in the Design Principles in src/index.ts.
			const keyObj = { id: 10 };
			const redBlackMap = new RedBlackMap<any, number>((a, b) => a.id - b.id);

			redBlackMap.set(keyObj, 10);
			redBlackMap.set({ id: 20 }, 20);

			const it = redBlackMap.keys();
			// Mutate key to NaN
			keyObj.id = NaN;

			// Should yield NaN without throwing because no bounds are checked
			const first = it.next();
			expect(Object.is(first.value.id, NaN)).toBe(true);

			const second = it.next();
			expect(second.value.id).toBe(20);
			expect(it.next().done).toBe(true);
		});

		it('comparator that says everything is equal', () => {
			const redBlackMap = new RedBlackMap<number, string>((a, b) => 0);

			redBlackMap.set(1, 'one');
			redBlackMap.set(2, 'two');

			expect(redBlackMap.size).toBe(1);
			expect(redBlackMap.get(1)).toBe('two');
			expect(redBlackMap.get(2)).toBe('two');
		});

		describe('Complex Types', () => {
			it('should handle Date objects as keys', () => {
				const redBlackMap = new RedBlackMap<Date, string>(CompareDates);
				const d1 = new Date('2023-01-01');
				const d2 = new Date('2023-01-02');
				const d3 = new Date('2023-01-03');

				redBlackMap.set(d2, 'second');
				redBlackMap.set(d1, 'first');
				redBlackMap.set(d3, 'third');

				expect([...redBlackMap.keys()]).toEqual([d1, d2, d3]);
				expect(redBlackMap.get(new Date('2023-01-01'))).toBe('first');// Value equality works due to comparator
			});

			it('should handle Objects with custom ID comparator', () => {
				interface User { id: number; name: string; }
				const redBlackMap = new RedBlackMap<User, string>((a, b) => a.id - b.id);

				const u1 = { id: 10, name: 'Alice' };
				const u2 = { id: 5, name: 'Bob' };
				const u3 = { id: 15, name: 'Charlie' };

				redBlackMap.set(u1, 'User 1');
				redBlackMap.set(u2, 'User 2');
				redBlackMap.set(u3, 'User 3');

				expect(redBlackMap.size).toBe(3);

				// Fetch using a different object reference but same ID
				expect(redBlackMap.get({ id: 5, name: 'Unknown' })).toBe('User 2');
			});

			it('should handle Boolean keys', () => {
				const redBlackMap = new RedBlackMap<boolean, string>((a, b) => (a === b ? 0 : a ? 1 : -1));

				redBlackMap.set(true, 'YES');
				redBlackMap.set(false, 'NO');

				expect(redBlackMap.size).toBe(2);
				expect(redBlackMap.get(true)).toBe('YES');
				expect(redBlackMap.get(false)).toBe('NO');
			});

			it('should handle complex values (Objects, Arrays)', () => {
				const redBlackMap = new RedBlackMap<number, any>((a, b) => a - b);
				const objVal = { type: 'complex' };
				const arrVal = [1, 2, 3];
				const dateVal = new Date();

				redBlackMap.set(1, objVal);
				redBlackMap.set(2, arrVal);
				redBlackMap.set(3, dateVal);

				expect(redBlackMap.get(1)).toBe(objVal);// Reference equality
				expect(redBlackMap.get(2)).toBe(arrVal);
				expect(redBlackMap.get(3)).toBe(dateVal);

				// Ensure mutation of value is reflected (since it's a reference)
				objVal.type = 'mutated';
				expect((redBlackMap.get(1) as any).type).toBe('mutated');
			});

			it('should work with TypedArray keys', () => {
				const compareUint8Arrays = (a: Uint8Array, b: Uint8Array): number => {
					const len = Math.min(a.length, b.length);
					for (let i = 0; i < len; i++) {
						if (a[i] < b[i]) return -1;
						if (a[i] > b[i]) return 1;
					}
					return a.length - b.length;
				};

				const redBlackMap = new RedBlackMap<Uint8Array, string>(compareUint8Arrays);
				const k1 = new Uint8Array([1, 2, 3]);
				const k2 = new Uint8Array([1, 2]);
				const k3 = new Uint8Array([1, 3]);

				redBlackMap.set(k1, '123').set(k2, '12').set(k3, '13');

				expect([...redBlackMap.keys()]).toEqual([k2, k1, k3]);
				expect(redBlackMap.get(new Uint8Array([1, 2, 3]))).toBe('123');
			});

			it('should work with Symbol keys', () => {
				const compareSymbols = (a: symbol, b: symbol): number => {
					const s1 = a.toString();
					const s2 = b.toString();
					return s1 < s2 ? -1 : s1 > s2 ? 1 : 0;
				};

				const redBlackMap = new RedBlackMap<symbol, string>(compareSymbols);
				const sA = Symbol('A');
				const sB = Symbol('B');

				redBlackMap.set(sB, 'Bee').set(sA, 'Aye');

				expect([...redBlackMap.keys()]).toEqual([sA, sB]);
				expect(redBlackMap.get(sA)).toBe('Aye');
			});
		});

		describe('Coercion & Safety Exhaustive', () => {
			describe('CompareNumbers', () => {
				it('is vulnerable to coercion', () => {
					// @ts-ignore
					expect(CompareNumbers(5, '5')).toBe(0);
					// @ts-ignore
					expect(CompareNumbers(0, '')).toBe(0);
					// @ts-ignore
					expect(CompareNumbers(0, null)).toBe(0);
					// @ts-ignore
					expect(CompareNumbers(1, true)).toBe(0);
				});

				it('is safe against NaN and undefined (returns NaN)', () => {
					expect(CompareNumbers(5, NaN)).toBeNaN();
					expect(CompareNumbers(NaN, 5)).toBeNaN();
					// @ts-ignore
					expect(CompareNumbers(5, undefined)).toBeNaN();
					// @ts-ignore
					expect(CompareNumbers(undefined, 5)).toBeNaN();
				});
			});

			describe('CompareStrings', () => {
				it('is vulnerable to coercion', () => {
					// @ts-ignore
					expect(CompareStrings('5', 5)).toBe(0);
					// @ts-ignore
					expect(CompareStrings('0', '')).toBeGreaterThan(0);// '0' > ''
					// @ts-ignore
					expect(CompareStrings('', 0)).toBe(0);
					// @ts-ignore
					expect(CompareStrings('true', true)).toBe(0);
				});
			});

			describe('CompareStringsLocale', () => {
				it('is safe against null/undefined as first argument (throws)', () => {
					// @ts-ignore
					expect(() => CompareStringsLocale(null, 'a')).toThrow(TypeError);
					// @ts-ignore
					expect(() => CompareStringsLocale(undefined, 'a')).toThrow(TypeError);
				});

				it('is vulnerable to coercion of second argument', () => {
					// @ts-ignore
					expect(CompareStringsLocale('5', 5)).toBe(0);
					// @ts-ignore
					expect(CompareStringsLocale('true', true)).toBe(0);
					// @ts-ignore
					expect(CompareStringsLocale('null', null)).toBe(0);
				});
			});

			describe('CompareDates', () => {
				it('is safe against invalid types (throws)', () => {
					// @ts-ignore
					expect(() => CompareDates(new Date(), '2023-01-01')).toThrow(TypeError);
					// @ts-ignore
					expect(() => CompareDates('2023-01-01', new Date())).toThrow(TypeError);
					// @ts-ignore
					expect(() => CompareDates(null, null)).toThrow(TypeError);
				});
			});

			describe('CompareBooleans', () => {
				it('is safe against coercion for equality', () => {
					// @ts-ignore
					expect(CompareBooleans(true, 1)).toBe(1);// true !== 1
					// @ts-ignore
					expect(CompareBooleans(false, 0)).toBe(-1);// false !== 0
					// @ts-ignore
					expect(CompareBooleans(false, '')).toBe(-1);
					// @ts-ignore
					expect(CompareBooleans(false, null)).toBe(-1);
				});
			});

			describe('CompareBigInts', () => {
				it('is vulnerable to cross-type numeric comparison', () => {
					// @ts-ignore
					expect(CompareBigInts(5n, 5)).toBe(0);
					// @ts-ignore
					expect(CompareBigInts(0n, false)).toBe(0);
					// @ts-ignore
					expect(CompareBigInts(1n, true)).toBe(0);
				});

				it('is highly vulnerable to non-numeric types (returns 0)', () => {
					// @ts-ignore
					expect(CompareBigInts(5n, '5')).toBe(0);
					// @ts-ignore
					expect(CompareBigInts(5n, { id: 5 })).toBe(0);
					// @ts-ignore
					expect(CompareBigInts(5n, undefined)).toBe(0);
				});
			});
		});
	});
	describe('Internal Mechanics', () => {
		it('should trigger rotateRight at root during insertion (Case 3)', () => {
			const redBlackMap = new RedBlackMap<number, string>(CompareNumbers);
			redBlackMap.set(10, 'ten');
			redBlackMap.set(5, 'five');
			redBlackMap.set(2, 'two');
			expect(redBlackMap.size).toBe(3);
			const root: any = getRoot(redBlackMap);
			expect(root.key).toBe(5);
			validateRedBlackMap(redBlackMap);
		});

		it('should hit the safeguard break in fixDelete via internal access', () => {
			const redBlackMap = new RedBlackMap<number, string>(CompareNumbers);
			redBlackMap.set(10, 'ten');

			expect(() => {
				callFixDelete(redBlackMap, null, null);
			}).toThrow(Error);
		});

		it('should use all test accessors', () => {
			const redBlackMap = new RedBlackMap<number, number>(CompareNumbers);
			redBlackMap.set(10, 100);
			const root = getRoot(redBlackMap);
			expect(getKey(root)).toBe(10);
			expect(getValue(root)).toBe(100);
			expect(getKey(null)).toBeUndefined();
			expect(getValue(null)).toBeUndefined();
			expect(getLeft(null)).toBeNull();
			expect(getRight(null)).toBeNull();
			expect(getParent(null)).toBeNull();
			expect(isRed(null)).toBe(false);
			expect(isBlack(null)).toBe(true);
		});
	});

	describe('Consistency with Native Map', () => {
		it('should maintain consistency through random operations', () => {
			const redBlackMap = new RedBlackMap<number, string>(CompareNumbers);
			const jsMap = new Map<number, string>();

			const iterations = 1000;
			const keyRange = 100;

			for (let i = 0; i < iterations; i++) {
				const op = Math.random();
				const key = Math.floor(Math.random() * keyRange);
				const value = `val-${key}-${i}`;

				if (op < 0.6) {
					redBlackMap.set(key, value);
					jsMap.set(key, value);
				} else if (op < 0.9) {
					const deletedRedBlackMap = redBlackMap.delete(key);
					const deletedJs = jsMap.delete(key);
					expect(deletedRedBlackMap).toBe(deletedJs);
				} else if (op < 0.95) {
					if (i % 100 === 0) {
						redBlackMap.clear();
						jsMap.clear();
					}
				} else {
					expect(redBlackMap.has(key)).toBe(jsMap.has(key));
					expect(redBlackMap.get(key)).toBe(jsMap.get(key));
				}

				if (i % 100 === 0 || i === iterations - 1) {
					assertMapsAreEqual(redBlackMap, jsMap);
					validateRedBlackMap(redBlackMap);
				}
			}
		});

		it('should handle string keys consistently', () => {
			const redBlackMap = new RedBlackMap<string, number>(CompareStringsLocale);
			const jsMap = new Map<string, number>();

			const actions: (() => void)[] = [
				() => { const k = 'a'; redBlackMap.set(k, 1); jsMap.set(k, 1); },
				() => { const k = 'b'; redBlackMap.set(k, 2); jsMap.set(k, 2); },
				() => { const k = 'a'; redBlackMap.set(k, 10); jsMap.set(k, 10); },
				() => { const k = 'c'; redBlackMap.set(k, 3); jsMap.set(k, 3); },
				() => { const k = 'b'; redBlackMap.delete(k); jsMap.delete(k); },
				() => { redBlackMap.clear(); jsMap.clear(); },
				() => { const k = 'new'; redBlackMap.set(k, 99); jsMap.set(k, 99); }
			];

			actions.forEach(action => {
				action();
				assertMapsAreEqual(redBlackMap, jsMap);
			});
		});

		it('should handle forEach behavior consistently (excluding order)', () => {
			const redBlackMap = new RedBlackMap<number, number>(CompareNumbers);
			const jsMap = new Map<number, number>();

			const data = [5, 1, 3, 2, 4];
			data.forEach(x => {
				redBlackMap.set(x, x * 10);
				jsMap.set(x, x * 10);
			});

			const context = { factor: 2 };
			const redBlackMapResult: { k: number; v: number; factor: number }[] = [];
			const jsResult: { k: number; v: number; factor: number }[] = [];

			redBlackMap.forEach(function (this: typeof context, v: number, k: number) {
				redBlackMapResult.push({ k, v, factor: this.factor });
			}, context);

			jsMap.forEach(function (this: typeof context, v: number, k: number) {
				jsResult.push({ k, v, factor: this.factor });
			}, context);

			redBlackMapResult.sort((a, b) => a.k - b.k);
			jsResult.sort((a, b) => a.k - b.k);

			expect(redBlackMapResult).toEqual(jsResult);
		});

		it('should remain consistent under mixed set, delete, shift, pop', () => {
			const redBlackMap = new RedBlackMap<number, number>(CompareNumbers);
			const jsMap = new Map<number, number>();

			const ops = 1000;
			for (let i = 0; i < ops; i++) {
				const rand = Math.random();
				const key = Math.floor(Math.random() * 100);

				if (rand < 0.4) {
					redBlackMap.set(key, i);
					jsMap.set(key, i);
				} else if (rand < 0.7) {
					redBlackMap.delete(key);
					jsMap.delete(key);
				} else if (rand < 0.85) {
					const redBlackMapShift = redBlackMap.shift();
					if (jsMap.size > 0) {
						const minKey = Math.min(...jsMap.keys());
						const minVal = jsMap.get(minKey);
						jsMap.delete(minKey);
						expect(redBlackMapShift).toEqual([minKey, minVal]);
					} else {
						expect(redBlackMapShift).toBeUndefined();
					}
				} else {
					const redBlackMapPop = redBlackMap.pop();
					if (jsMap.size > 0) {
						const maxKey = Math.max(...jsMap.keys());
						const maxVal = jsMap.get(maxKey);
						jsMap.delete(maxKey);
						expect(redBlackMapPop).toEqual([maxKey, maxVal]);
					} else {
						expect(redBlackMapPop).toBeUndefined();
					}
				}
				expect(redBlackMap.size).toBe(jsMap.size);

				if (i % 100 === 0 || i === ops - 1) {
					assertMapsAreEqual(redBlackMap, jsMap);
					validateRedBlackMap(redBlackMap);
				}
			}
		});
	});

	describe('Performance & Stress', () => {
		it('stress test: deeply nested map to check stack safety of iterators', () => {
			const redBlackMap = new RedBlackMap<number, number>(CompareNumbers);
			const N = 50_000;

			// Insert sorted data (worst case for BST, handled by RB Map)
			for (let i = 0; i < N; i++) {
				redBlackMap.set(i, i);
			}

			expect(redBlackMap.size).toBe(N);

			// Check iterator
			let count = 0;
			for (const _ of redBlackMap.keys()) {
				count++;
			}
			expect(count).toBe(N);

			// Delete all
			for (let i = 0; i < N; i++) {
				redBlackMap.delete(i);
			}
			expect(redBlackMap.size).toBe(0);
		});

		it('should handle many elements with shift/pop and still be valid', () => {
			const redBlackMap = new RedBlackMap<number, number>(CompareNumbers);
			const N = 5000;
			for (let i = 0; i < N; i++) redBlackMap.set(i, i);

			for (let i = 0; i < N / 2; i++) {
				redBlackMap.shift();
				redBlackMap.pop();
			}

			expect(redBlackMap.size).toBe(0);
		});
	});

	describe('Empty Map Safety', () => {
		it('should handle all methods called on an empty map', () => {
			const redBlackMap = new RedBlackMap<number, string>(CompareNumbers);

			// Basics
			expect(redBlackMap.size).toBe(0);
			expect(redBlackMap.get(1)).toBeUndefined();
			expect(redBlackMap.has(1)).toBe(false);
			expect(redBlackMap.delete(1)).toBe(false);

			// Iterators
			expect(redBlackMap.entries().next().done).toBe(true);
			expect(redBlackMap.keys().next().done).toBe(true);
			expect(redBlackMap.values().next().done).toBe(true);
			expect(redBlackMap.entriesReversed().next().done).toBe(true);
			expect(redBlackMap.keysReversed().next().done).toBe(true);
			expect(redBlackMap.valuesReversed().next().done).toBe(true);

			// Range
			expect(redBlackMap.entries().next().done).toBe(true);
			expect(redBlackMap.entriesReversed().next().done).toBe(true);
			expect(redBlackMap.entries({ gte: 1, lte: 10 }).next().done).toBe(true);

			// Misuse on empty map
			// @ts-ignore
			expect(redBlackMap.entries({ invalidOption: 123 }).next().done).toBe(true);
			// @ts-ignore
			expect(redBlackMap.entries(null).next().done).toBe(true);

			// forEach
			const cb = (): never => { throw new Error('Should not be called'); };
			redBlackMap.forEach(cb);
			redBlackMap.forEachReversed(cb);

			// clear
			redBlackMap.clear();
			expect(redBlackMap.size).toBe(0);
		});
	});

	describe('Native Map Compatibility and Differences', () => {
		it('Difference: Key Equality (Value vs. Reference)', () => {
			const nativeMap = new Map();
			const redBlackMap = new RedBlackMap<any, string>((a, b) => a.id - b.id);

			const key1 = { id: 1 };
			const key2 = { id: 1 };

			nativeMap.set(key1, 'a');
			redBlackMap.set(key1, 'a');

			expect(nativeMap.has(key2)).toBe(false);
			expect(redBlackMap.has(key2)).toBe(true);
		});

		it('Similarity: 0 vs -0', () => {
			const nativeMap = new Map();
			const redBlackMap = new RedBlackMap<number, string>(CompareNumbers);

			nativeMap.set(0, 'zero');
			redBlackMap.set(0, 'zero');

			expect(nativeMap.get(-0)).toBe('zero');
			expect(redBlackMap.get(-0)).toBe('zero');

			nativeMap.set(-0, 'negative-zero');
			redBlackMap.set(-0, 'negative-zero');

			expect(nativeMap.size).toBe(1);
			expect(redBlackMap.size).toBe(1);
			expect(nativeMap.get(0)).toBe('negative-zero');
			expect(redBlackMap.get(0)).toBe('negative-zero');
		});

		it('Difference: Incomparable Keys (NaN)', () => {
			const redBlackMap = new RedBlackMap<number, string>(CompareNumbers);
			expect(() => redBlackMap.set(NaN, 'value')).toThrow(TypeError);
		});

		it('Difference: Storing NaN with custom comparator', () => {
			const compareWithNaN = (a: number, b: number) => {
				if (isNaN(a) && isNaN(b)) return 0;
				if (isNaN(a)) return -1;
				if (isNaN(b)) return 1;
				return a - b;
			};

			const redBlackMap = new RedBlackMap<number, string>(compareWithNaN);
			redBlackMap.set(1, 'one');
			redBlackMap.set(NaN, 'not-a-number');
			redBlackMap.set(2, 'two');

			expect(redBlackMap.size).toBe(3);
			expect(redBlackMap.get(NaN)).toBe('not-a-number');
			expect(Array.from(redBlackMap.keys())).toEqual([NaN, 1, 2]);
		});

		it('Difference: Type Checking', () => {
			const redBlackMap = new RedBlackMap<number, string>(CompareNumbers);
			expect(redBlackMap instanceof Map).toBe(false);
		});

		it('Difference: Iterator Return Type', () => {
			const redBlackMap = new RedBlackMap<number, string>(CompareNumbers);
			redBlackMap.set(1, 'one');

			const keysIterator = redBlackMap.keys();
			expect(typeof (keysIterator as any).next).toBe('function');
			expect(typeof (keysIterator as any).throw).toBe('function');
			expect(typeof (keysIterator as any).return).toBe('function');

			const nativeMap = new Map();
			nativeMap.set(1, 'one');
			const nativeKeysIterator = nativeMap.keys();
			expect(typeof (nativeKeysIterator as any).next).toBe('function');
			expect(typeof (nativeKeysIterator as any).throw).toBe('undefined');
		});

		it('Difference: Symbol.toStringTag', () => {
			const nativeMap = new Map();
			const redBlackMap = new RedBlackMap<number, number>(CompareNumbers);

			expect(Object.prototype.toString.call(nativeMap)).toBe('[object Map]');
			expect(Object.prototype.toString.call(redBlackMap)).toBe('[object Object]');
		});
	});
});
