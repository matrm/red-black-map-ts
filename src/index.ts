/**
 * Represents the color of a node in a Red-Black Tree.
 */
enum Color {
	RED,
	BLACK,
}

/**
 * Represents a node in a Red-Black Tree.
 * @template K The type of the key.
 * @template V The type of the value.
 */
class RedBlackNode<K, V> {
	/** The key of the node. */
	key: K;
	/** The value of the node. */
	value: V;
	/**
	 * The color of the node (RED or BLACK).
	 *
	 * Performance Note: We use 'Color | number' to allow a sentinel value of -1
	 * to mark a node as deleted. Using a small integer (Smi) instead of 'null' or
	 * a new object property keeps the node's memory footprint small and ensures
	 * the JS engine (like V8) maintains a stable 'hidden class' for the node,
	 * preventing costly de-optimizations during iteration.
	 */
	color: Color | number;
	/** Pointer to the left child node. */
	left: RedBlackNode<K, V> | null = null;
	/** Pointer to the right child node. */
	right: RedBlackNode<K, V> | null = null;
	/** Pointer to the parent node. */
	parent: RedBlackNode<K, V> | null = null;

	/**
	 * Creates a new Red-Black Tree node.
	 * @param key The key of the node.
	 * @param value The value of the node.
	 */
	constructor(key: K, value: V) {
		this.key = key;
		this.value = value;
		this.color = Color.RED;// New nodes are initially RED.
	}
}

/**
 * Common comparator for numbers using equality-first subtraction.
 *
 * Handles finite numbers and `Infinity`. This comparator is vulnerable to
 * type coercion (e.g., `5` vs `'5'` returns `0`). It is safe against `NaN`
 * and `undefined`, returning `NaN` which triggers a `TypeError` in the map.
 * `null` is coerced to `0`.
 *
 * Sort order: `[-Infinity, -1, 0, 1, Infinity]`
 *
 * @param a The first number to compare.
 * @param b The second number to compare.
 * @returns A negative number if a < b, a positive number if a > b, 0 if they are equal, or NaN.
 * @example
 * CompareNumbers(1, 2);// -1
 * CompareNumbers(Infinity, 5);// Infinity
 * CompareNumbers(Infinity, Infinity);// 0
 * CompareNumbers(5, NaN);// NaN (Triggers TypeError in map)
 * CompareNumbers(5, '5');// 0 (Vulnerable to coercion)
 */
export const CompareNumbers = (a: number, b: number): number => {
	return a === b ? 0 : a - b;
};

/**
 * Common comparator for strings using simple comparison operators (<, >).
 *
 * This provides a stable, deterministic order based on Unicode code points that is
 * consistent across all JavaScript environments and operating systems.
 *
 * It is vulnerable to type coercion (e.g., `'5'` vs `5` returns `0`) as it
 * allows comparison against non-string types.
 *
 * @param a The first string to compare.
 * @param b The second string to compare.
 * @returns A negative number if a < b, a positive number if a > b, or 0 if they are equal.
 * @example
 * CompareStrings('apple', 'banana');// -1
 * ['apple', 'cherry', 'banana'].sort(CompareStrings);// ['apple', 'banana', 'cherry']
 * CompareStrings('5', 5);// 0 (Vulnerable to coercion)
 */
export const CompareStrings = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

/**
 * Common comparator for strings using `localeCompare` for language-sensitive comparison.
 *
 * This provides a linguistic (human-readable) sort order. Note that results may vary
 * between different JavaScript engines, versions, or operating systems depending on
 * their locale implementation (e.g., ICU version).
 *
 * This comparator is safe against `null` or `undefined` as the first argument (throws).
 * However, it is vulnerable to coercion of the second argument (e.g., `'5'.localeCompare(5)`
 * returns `0`).
 *
 * @param a The first string to compare.
 * @param b The second string to compare.
 * @returns A negative number if a < b, a positive number if a > b, or 0 if they are equal (according to locale).
 * @example
 * CompareStringsLocale('apple', 'banana');// -1
 * CompareStringsLocale('5', 5);// 0 (Vulnerable to coercion)
 */
export const CompareStringsLocale = (a: string, b: string): number => a.localeCompare(b);

/**
 * Common comparator for Date objects.
 *
 * This comparator assumes both arguments are `Date` objects. It is safe against
 * invalid types because it will throw a `TypeError` if `getTime()` is not available.
 *
 * @param a The first Date to compare.
 * @param b The second Date to compare.
 * @returns A negative number if a < b, a positive number if a > b, or 0 if they are equal.
 * @example
 * CompareDates(new Date('2023-01-01'), new Date('2023-01-02'));// negative
 * CompareDates(new Date('2023-01-01'), '2023-01-01');// Safe (throws TypeError)
 */
export const CompareDates = (a: Date, b: Date): number => a.getTime() - b.getTime();

/**
 * Common comparator for booleans.
 *
 * This comparator is safe against type coercion for equality (using `===`)
 * but treats coerced types as unequal (e.g., `true` vs `1` returns `1`).
 *
 * @param a The first boolean to compare.
 * @param b The second boolean to compare.
 * @returns A negative number if a is false and b is true, a positive number if a is true and b is false, or 0 if they are equal.
 * @example
 * CompareBooleans(false, true);// -1
 * CompareBooleans(true, 1);// 1 (Safe; treated as unequal)
 */
export const CompareBooleans = (a: boolean, b: boolean): number => (a === b ? 0 : a ? 1 : -1);

/**
 * Common comparator for BigInts.
 *
 * This comparator is vulnerable to cross-type comparison (e.g., `1n` vs `1` returns `0`).
 * It is also highly vulnerable to non-numeric types (e.g., `5n` vs `undefined` or `{}`
 * returns `0`), which can cause key collisions in the map.
 *
 * @param a The first BigInt to compare.
 * @param b The second BigInt to compare.
 * @returns A negative number if a < b, a positive number if a > b, or 0 if they are equal.
 * @example
 * CompareBigInts(1n, 2n);// -1
 * CompareBigInts(1n, 1);// 0 (Vulnerable to coercion)
 */
export const CompareBigInts = (a: bigint, b: bigint): number => (a < b ? -1 : a > b ? 1 : 0);

/**
 * Creates a TypeError for a key that cannot be compared using the configured comparator.
 * @param key The incomparable key.
 * @returns A TypeError with a descriptive message.
 */
const createIncomparableKeyError = (key: unknown): TypeError => new TypeError(`Incomparable key: ${key}`);

/**
 * A Red-Black Tree based implementation of a sorted Map.
 *
 * Design Principles:
 * - Error Handling: Explicit errors (like TypeError) are thrown only for user-level misuses
 *   that cannot be easily prevented by the type system, such as providing incomparable
 *   keys or bounds (e.g., NaN). We assume internal tree logic is correct and do
 *   not perform redundant internal consistency checks.
 * - Argument Correctness: The library relies on TypeScript's type system to ensure
 *   correctness. Users are protected from passing invalid arguments by compile-time
 *   errors. However, if these type checks are bypassed (e.g., in JavaScript or using 'any'),
 *   the library may experience silent errors, key collisions, or undefined behavior,
 *   as it avoids "correcting" bad arguments or performing costly runtime validation.
 * - Type Coercion: The library and its comparators are vulnerable to type coercion (e.g.,
 *   passing '5' to a map keyed by numbers). Because methods like .get() and .set()
 *   rely on the comparator to define key identity, using improper types can lead
 *   to unintended key collisions or lookups. Users must always respect the required
 *   types to ensure deterministic behavior.
 * - Range Options: TypeScript's type system prevents conflicting bounds (e.g., specifying
 *   both gte and gt). No redundant runtime validation is performed; users who ignore
 *   type requirements may experience silent bound prioritization.
 *
 * @template K The type of keys maintained by this map.
 * @template V The type of mapped values.
 */
export class RedBlackMap<K, V> {
	/** The root node of the Red-Black Tree. */
	private _root: RedBlackNode<K, V> | null = null;
	/** The function used to compare keys. */
	private _comparator: (a: K, b: K) => number;
	/** The number of elements in the map. */
	private _size: number = 0;
	/** The current version of the tree structure, used to detect concurrent modifications during iteration. */
	private _version: number = 0;
	/** The current version of the insertions, used to detect if any new keys were added. */
	private _insertVersion: number = 0;
	/** The current generation of the map, incremented only on clear(). Used to invalidate iterators. */
	private _generation: number = 0;
	/** Cache the last accessed node to optimize sequential access to the same key. */
	private _lastNode: RedBlackNode<K, V> | null = null;

	/**
	 * Creates a new RedBlackMap instance.
	 * @param comparator A function that defines the sort order of the keys.
	 * @param entries An optional iterable of [key, value] pairs to initialize the map.
	 */
	constructor(comparator: (a: K, b: K) => number, entries: Iterable<readonly [K, V]> = []) {
		this._comparator = comparator;
		for (const [key, value] of entries) {
			this.set(key, value);
		}
	}

	/**
	 * Returns the number of key-value pairs in the map.
	 */
	public get size(): number {
		return this._size;
	}

	/**
	 * Checks if the given key matches the last accessed node using strict equality.
	 * @private
	 */
	private _isLastKey(key: K): boolean {
		const last = this._lastNode;
		// Performance optimization: We ONLY check for reference equality (===) here.
		// For primitives, this is equivalent to value equality. For objects, this
		// avoids calling the comparator on every access, which adds significant
		// overhead to random access patterns (the common case).
		//
		// Safe Fallback: If this returns false (e.g., two different object references
		// that are semantically equal), the map will simply perform a standard
		// tree traversal. This is functionally correct but O(log N) instead of O(1).
		return !!last && last.key === key;
	}

	/**
	 * Rotates left at the given node.
	 * @param node The node at which to perform the rotation.
	 * @private
	 */
	private _rotateLeft(node: RedBlackNode<K, V>): void {
		const rightChild = node.right!;// rightChild cannot be null.
		node.right = rightChild.left;
		if (rightChild.left) {
			rightChild.left.parent = node;
		}
		rightChild.parent = node.parent;
		if (!node.parent) {
			this._root = rightChild;
		} else if (node === node.parent.left) {
			node.parent.left = rightChild;
		} else {
			node.parent.right = rightChild;
		}
		rightChild.left = node;
		node.parent = rightChild;
	}

	/**
	 * Rotates right at the given node.
	 * @param node The node at which to perform the rotation.
	 * @private
	 */
	private _rotateRight(node: RedBlackNode<K, V>): void {
		const leftChild = node.left!;// leftChild cannot be null.
		node.left = leftChild.right;
		if (leftChild.right) {
			leftChild.right.parent = node;
		}
		leftChild.parent = node.parent;
		if (!node.parent) {
			this._root = leftChild;
		} else if (node === node.parent.right) {
			node.parent.right = leftChild;
		} else {
			node.parent.left = leftChild;
		}
		leftChild.right = node;
		node.parent = leftChild;
	}

	/**
	 * Fixes violations after insertion.
	 * @param node The newly inserted node that might violate Red-Black properties.
	 * @private
	 */
	private _fixInsertion(node: RedBlackNode<K, V>): void {
		let current = node;
		// Loop as long as current node is not root and its parent is RED.
		while (current !== this._root && current.parent && current.parent.color === Color.RED) {
			const parent = current.parent;
			const grandparent = parent.parent!;// Grandparent must exist if parent is RED (and not root).

			if (parent === grandparent.left) {
				const uncle = grandparent.right;
				if (uncle && uncle.color === Color.RED) {// Case 1: Uncle is RED.
					parent.color = Color.BLACK;
					uncle.color = Color.BLACK;
					grandparent.color = Color.RED;
					current = grandparent;// Move up to grandparent.
				} else {// Uncle is BLACK or null.
					if (current === parent.right) {// Case 2: Current is right child (triangle).
						current = parent;
						this._rotateLeft(current);
					}
					// After rotation (if any), current is now the original parent or original current.
					// Update parent for Case 3.
					current.parent!.color = Color.BLACK;// Case 3: Current is left child (line).
					grandparent.color = Color.RED;
					this._rotateRight(grandparent);
				}
			} else {// Parent is right child of Grandparent (symmetric to above).
				const uncle = grandparent.left;
				if (uncle && uncle.color === Color.RED) {// Case 1: Uncle is RED.
					parent.color = Color.BLACK;
					uncle.color = Color.BLACK;
					grandparent.color = Color.RED;
					current = grandparent;
				} else {// Uncle is BLACK or null.
					if (current === parent.left) {// Case 2: Current is left child (triangle).
						current = parent;
						this._rotateRight(current);
					}
					// After rotation (if any), current is now the original parent or original current.
					// Update parent for Case 3.
					current.parent!.color = Color.BLACK;// Case 3: Current is right child (line).
					grandparent.color = Color.RED;
					this._rotateLeft(grandparent);
				}
			}
		}
		if (this._root) {
			this._root.color = Color.BLACK;// Root must always be BLACK.
		}
	}

	/**
	 * Adds or updates an element with a specified key and value.
	 * @param key The key of the element to add or update.
	 * @param value The value of the element to add or update.
	 * @returns The `RedBlackMap` instance for chaining.
	 */
	public set(key: K, value: V): this {
		// Optimization: If setting the same key as the last operation, update value directly.
		if (this._isLastKey(key)) {
			this._lastNode!.value = value;
			return this;
		}

		let node = this._root;
		let parent: RedBlackNode<K, V> | null = null;
		let lastCmp = 0;

		// Traverse the tree to find the correct position for the new node.
		while (node) {
			parent = node;
			lastCmp = this._comparator(key, node.key);
			if (lastCmp < 0) {
				node = node.left;
			} else if (lastCmp > 0) {
				node = node.right;
			} else if (lastCmp === 0) {
				node.value = value;// Key already exists, update value.
				this._lastNode = node;
				return this;
			} else {
				throw createIncomparableKeyError(key);
			}
		}

		const newNode = new RedBlackNode(key, value);
		newNode.parent = parent;

		if (!parent) {
			// Ensure the key is comparable against itself before setting as root.
			const cmp = this._comparator(key, key);
			if (cmp !== 0) {
				throw createIncomparableKeyError(key);
			}
			this._root = newNode;// Map was empty.
		} else {
			if (lastCmp < 0) {
				parent.left = newNode;
			} else {
				parent.right = newNode;
			}
		}
		this._lastNode = newNode;
		this._size++;
		if (++this._version >= Number.MAX_SAFE_INTEGER) this._version = 0;
		if (++this._insertVersion >= Number.MAX_SAFE_INTEGER) this._insertVersion = 0;
		this._fixInsertion(newNode);// Fix any Red-Black property violations.
		return this;
	}

	/**
	 * Returns the value associated with the specified key.
	 * @param key The key of the element to return.
	 * @returns The value associated with the specified key, or `undefined` if the key does not exist.
	 */
	public get(key: K): V | undefined {
		if (this._isLastKey(key)) {
			return this._lastNode!.value;
		}
		let node = this._root;
		while (node) {
			const cmp = this._comparator(key, node.key);
			if (cmp < 0) {
				node = node.left;
			} else if (cmp > 0) {
				node = node.right;
			} else if (cmp === 0) {
				this._lastNode = node;
				return node.value;// Key found.
			} else {
				throw createIncomparableKeyError(key);
			}
		}
		return undefined;// Key not found.
	}

	/**
	 * Replaces subtree rooted at u with subtree rooted at v.
	 * @param u The root of the subtree to be replaced.
	 * @param v The root of the replacement subtree (can be null).
	 * @private
	 */
	private _transplant(u: RedBlackNode<K, V>, v: RedBlackNode<K, V> | null): void {
		if (!u.parent) {
			this._root = v;
		} else if (u === u.parent.left) {
			u.parent.left = v;
		} else {
			u.parent.right = v;
		}
		if (v) {
			v.parent = u.parent;
		}
	}

	/**
	 * Finds the node with the minimum key in the subtree rooted at node.
	 * @param node The root of the subtree to search.
	 * @returns The node with the minimum key in the subtree.
	 * @private
	 */
	private _minimum(node: RedBlackNode<K, V>): RedBlackNode<K, V> {
		let current = node;
		while (current.left) {
			current = current.left;
		}
		return current;
	}

	/**
	 * Finds the node with the maximum key in the subtree rooted at node.
	 * @param node The root of the subtree to search.
	 * @returns The node with the maximum key in the subtree.
	 * @private
	 */
	private _maximum(node: RedBlackNode<K, V>): RedBlackNode<K, V> {
		let current = node;
		while (current.right) {
			current = current.right;
		}
		return current;
	}

	/**
	 * Deletes the given node from the map and maintains Red-Black properties.
	 * @param nodeToDelete The node to be removed from the tree.
	 * @private
	 */
	private _deleteNode(nodeToDelete: RedBlackNode<K, V>): void {
		// Invalidate the cache if the node being physically removed is the cached one.
		if (nodeToDelete === this._lastNode) this._lastNode = null;
		let y = nodeToDelete;// y is the node to be spliced out or copied from.
		let yOriginalColor = y.color;
		let x: RedBlackNode<K, V> | null;// x is the child that replaces y.
		let parentOfX: RedBlackNode<K, V> | null;// Parent of x's position.

		if (!nodeToDelete.left) {
			x = nodeToDelete.right;
			parentOfX = nodeToDelete.parent;// x will be child of nodeToDelete.parent.
			this._transplant(nodeToDelete, x);
		} else if (!nodeToDelete.right) {
			x = nodeToDelete.left;
			parentOfX = nodeToDelete.parent;// x will be child of nodeToDelete.parent.
			this._transplant(nodeToDelete, x);
		} else {
			y = this._minimum(nodeToDelete.right);// y is the successor.
			yOriginalColor = y.color;
			x = y.right;// x is y's right child (might be null).

			if (y.parent === nodeToDelete) {
				// If y is direct child of nodeToDelete, x's conceptual parent is y.
				// After y moves to nodeToDelete's spot, x (if not null) will be y.right.
				// If x is null, its conceptual parent (for fixDelete) is y.
				parentOfX = y;
			} else {
				// y is not a direct child of nodeToDelete.
				// x will take y's original spot. So x's parent is y's original parent.
				parentOfX = y.parent;
				this._transplant(y, x);// x replaces y in its original position.
				y.right = nodeToDelete.right;
				y.right.parent = y;
			}
			this._transplant(nodeToDelete, y);// y replaces nodeToDelete.
			y.left = nodeToDelete.left;
			y.left.parent = y;
			y.color = nodeToDelete.color;// y takes nodeToDelete's color.
		}

		if (yOriginalColor === Color.BLACK) {
			// If x is not null, x.parent is its actual current parent.
			// If x is null, parentOfX is its conceptual parent for fixDelete.
			// The parent passed to fixDelete must be the actual parent of x's position.
			const actualParentOfX = x ? x.parent : parentOfX;
			this._fixDelete(x, actualParentOfX);
		}

		// Mark the physically removed node as deleted using a sentinel value (-1).
		//
		// CRITICAL FOR PERFORMANCE: We intentionally keep the structural pointers
		// (left, right, parent) even after a node is logically removed. This allows
		// active iterators to "climb" from a deleted node back into the current tree
		// to find the next logical successor in O(1) amortized time. Without this,
		// sequential deletions during iteration would trigger a full O(log N)
		// re-sync from the root on every step, causing an O(N log N) performance cliff.
		nodeToDelete.color = -1;

		// Nulling out the value ensures that if an active iterator is currently
		// holding this node as its pre-calculated 'nextNode', the user's data
		// (the value) can be garbage collected immediately even if the
		// iterator is paused. We keep the key for comparison during re-syncing.
		(nodeToDelete as any).value = null;

		this._size--;
		if (++this._version >= Number.MAX_SAFE_INTEGER) this._version = 0;
	}

	/**
	 * Fixes violations after deletion.
	 * @param x The node that replaced the deleted node, or null if the deleted node had no children.
	 * @param parentOfX The parent of the position formerly occupied by the deleted node.
	 * @private
	 */
	private _fixDelete(x: RedBlackNode<K, V> | null, parentOfX: RedBlackNode<K, V> | null): void {
		let currentX = x;
		let currentParent = parentOfX;

		while (currentX !== this._root && (!currentX || currentX.color === Color.BLACK)) {
			if (currentX === currentParent!.left) {// currentX is a left child (or null in left child's position).
				// In a valid Red-Black Tree, a black node (or the null position it occupied)
				// must always have a sibling to maintain the black-height invariant.
				// We use non-null assertions ('!') here for maximum performance. If the
				// tree is ever corrupted, this will trigger a TypeError, providing a
				// 'fail-fast' signal that is caught by our tests.
				let siblingW = currentParent!.right!;

				if (siblingW.color === Color.RED) {// Case 1: Sibling w is RED.
					siblingW.color = Color.BLACK;
					currentParent!.color = Color.RED;
					this._rotateLeft(currentParent!);
					siblingW = currentParent!.right!;// Update siblingW, it's now black and further down.
				}

				// Sibling w is now effectively BLACK.
				// Case 2: Sibling w is BLACK, and both of w's children are BLACK (or null).
				if (
					(!siblingW.left || siblingW.left.color === Color.BLACK) &&
					(!siblingW.right || siblingW.right.color === Color.BLACK)
				) {
					siblingW.color = Color.RED;
					currentX = currentParent;// Move "problem" (double blackness) up.
					currentParent = currentX!.parent;
				} else {// Sibling w is BLACK, and at least one of w's children is RED.
					// Case 3: Sibling w is BLACK, w.left is RED, w.right is BLACK (or null).
					if (!siblingW.right || siblingW.right.color === Color.BLACK) {
						if (siblingW.left) siblingW.left.color = Color.BLACK;
						siblingW.color = Color.RED;
						this._rotateRight(siblingW);
						siblingW = currentParent!.right!;// Update siblingW.
					}
					// Case 4: Sibling w is BLACK, w.right is RED.
					// Sibling w is new sibling from Case 3 or original if Case 3 was skipped.
					siblingW.color = currentParent!.color;
					currentParent!.color = Color.BLACK;
					if (siblingW.right) siblingW.right.color = Color.BLACK;
					this._rotateLeft(currentParent!);
					currentX = this._root;// Fixup complete, exit loop.
				}
			} else {// currentX is a right child (or null in right child's position) - symmetric to above.
				let siblingW = currentParent!.left!;

				if (siblingW.color === Color.RED) {// Case 1.
					siblingW.color = Color.BLACK;
					currentParent!.color = Color.RED;
					this._rotateRight(currentParent!);
					siblingW = currentParent!.left!;
				}

				// Case 2
				if (
					(!siblingW.left || siblingW.left.color === Color.BLACK) &&
					(!siblingW.right || siblingW.right.color === Color.BLACK)
				) {
					siblingW.color = Color.RED;
					currentX = currentParent;
					currentParent = currentX!.parent;
				} else {
					// Case 3
					if (!siblingW.left || siblingW.left.color === Color.BLACK) {
						if (siblingW.right) siblingW.right.color = Color.BLACK;
						siblingW.color = Color.RED;
						this._rotateLeft(siblingW);
						siblingW = currentParent!.left!;
					}
					// Case 4
					siblingW.color = currentParent!.color;
					currentParent!.color = Color.BLACK;
					if (siblingW.left) siblingW.left.color = Color.BLACK;
					this._rotateRight(currentParent!);
					currentX = this._root;
				}
			}
		}
		if (currentX) {
			currentX.color = Color.BLACK;// Ensure x (or the node it became) is BLACK if it's not null.
		}
		if (this._root) {
			this._root.color = Color.BLACK;// Ensure root is always black.
		}
	}

	/**
	 * Returns a boolean indicating whether an element with the specified key exists or not.
	 * @param key The key of the element to test for presence.
	 * @returns `true` if an element with the specified key exists; otherwise `false`.
	 */
	public has(key: K): boolean {
		if (this._isLastKey(key)) {
			return true;
		}
		let node = this._root;
		while (node) {
			const cmp = this._comparator(key, node.key);
			if (cmp < 0) {
				node = node.left;
			} else if (cmp > 0) {
				node = node.right;
			} else if (cmp === 0) {
				this._lastNode = node;
				return true;// Key found.
			} else {
				throw createIncomparableKeyError(key);
			}
		}
		return false;// Key not found.
	}

	/**
	 * Removes the specified element from the map.
	 * @param key The key of the element to remove.
	 * @returns `true` if an element in the map existed and has been removed; otherwise `false`.
	 */
	public delete(key: K): boolean {
		if (this._isLastKey(key)) {
			this._deleteNode(this._lastNode!);
			return true;
		}

		let node = this._root;
		// Find the node to delete.
		while (node) {
			const cmp = this._comparator(key, node.key);
			if (cmp < 0) {
				node = node.left;
			} else if (cmp > 0) {
				node = node.right;
			} else if (cmp === 0) {
				this._deleteNode(node);// Node found, delete it.
				return true;
			} else {
				throw createIncomparableKeyError(key);
			}
		}
		return false;// Node not found.
	}

	/**
	 * Removes the first element (minimum key) from the map and returns it.
	 * @returns The removed `[key, value]` pair, or `undefined` if the map is empty.
	 */
	public shift(): [K, V] | undefined {
		if (!this._root) return undefined;
		const node = this._minimum(this._root);
		const entry: [K, V] = [node.key, node.value];
		this._deleteNode(node);
		return entry;
	}

	/**
	 * Removes the last element (maximum key) from the map and returns it.
	 * @returns The removed `[key, value]` pair, or `undefined` if the map is empty.
	 */
	public pop(): [K, V] | undefined {
		if (!this._root) return undefined;
		const node = this._maximum(this._root);
		const entry: [K, V] = [node.key, node.value];
		this._deleteNode(node);
		return entry;
	}

	/**
	 * Finds the successor of a node (the node with the smallest key strictly greater than the given node).
	 *
	 * Implementation Detail: This method supports O(1) amortized iteration even when the tree is
	 * modified during traversal. If the provided 'node' has been deleted (marked with color === -1),
	 * the method uses the node's retained structural pointers ("ghost pointers") to climb back
	 * into the current tree structure and find the logical successor.
	 *
	 * @param node The node for which to find the successor.
	 * @returns The successor node, or `null` if the given node is the maximum.
	 * @private
	 */
	private _getSuccessor(node: RedBlackNode<K, V>): RedBlackNode<K, V> | null {
		if (node.color !== -1) {
			// Standard in-order successor algorithm for active nodes:
			// 1. If right child exists, successor is the minimum of the right subtree.
			if (node.right) return this._minimum(node.right);
			// 2. Otherwise, climb up until we find an ancestor that we are in the left subtree of.
			let c: RedBlackNode<K, V> | null = node;
			let p: RedBlackNode<K, V> | null = c.parent;
			while (p && c === p.right) {
				c = p;
				p = p.parent;
			}
			return p;
		}

		// RESCUE LOGIC: The node was deleted from the tree.
		// Deleted nodes retain their 'parent', 'left', and 'right' pointers specifically
		// for this rescue logic, allowing iterators to maintain O(1) amortized
		// traversal during sequential deletions.

		// 1. Find the first non-deleted ancestor that is greater than our key.
		// We must climb past any deleted nodes AND any nodes we've already visited.
		let anc: RedBlackNode<K, V> | null = node.parent;
		while (anc && (anc.color === -1 || this._comparator(node.key, anc.key) >= 0)) {
			anc = anc.parent;
		}

		// 2. Optimize the search start point. During a deletion, a "successor" node (y)
		// might have been moved into this node's original position.
		let start: RedBlackNode<K, V> | null = anc || this._root;
		const r: RedBlackNode<K, V> | null = !node.parent ? this._root : (this._comparator(node.key, node.parent.key) < 0 ? node.parent.left : node.parent.right);

		// If the node currently at our old structural position is valid and greater than our key,
		// we can start the search from there instead of climbing all the way to a non-deleted ancestor.
		if (r && r.color !== -1 && this._comparator(r.key, node.key) > 0) {
			start = r;
		}

		// 3. Fallback to a subtree-bounded search to find the smallest key > node.key.
		return this._firstGreaterThan(node.key, start);
	}

	/**
	 * Finds the predecessor of a node (the node with the largest key strictly less than the given node).
	 *
	 * Implementation Detail: Like _getSuccessor, this method uses retained "ghost pointers"
	 * in deleted nodes to allow reversed iterators to re-sync with the current tree
	 * state in O(1) amortized time.
	 *
	 * @param node The node for which to find the predecessor.
	 * @returns The predecessor node, or `null` if the given node is the minimum.
	 * @private
	 */
	private _getPredecessor(node: RedBlackNode<K, V>): RedBlackNode<K, V> | null {
		if (node.color !== -1) {
			// Standard in-order predecessor algorithm for active nodes:
			if (node.left) return this._maximum(node.left);
			let c: RedBlackNode<K, V> | null = node;
			let p: RedBlackNode<K, V> | null = c.parent;
			while (p && c === p.left) {
				c = p;
				p = p.parent;
			}
			return p;
		}

		// RESCUE LOGIC: (Symmetric to _getSuccessor)
		// 1. Find the first non-deleted ancestor that is less than our key.
		let anc: RedBlackNode<K, V> | null = node.parent;
		while (anc && (anc.color === -1 || this._comparator(node.key, anc.key) <= 0)) {
			anc = anc.parent;
		}

		let start: RedBlackNode<K, V> | null = anc || this._root;
		const r: RedBlackNode<K, V> | null = !node.parent ? this._root : (this._comparator(node.key, node.parent.key) < 0 ? node.parent.left : node.parent.right);

		if (r && r.color !== -1 && this._comparator(r.key, node.key) < 0) {
			start = r;
		}

		return this._firstLessThan(node.key, start);
	}

	/**
	 * Finds the first node in the map that satisfies the range options.
	 * @param options The range options defining the lower bound.
	 * @returns The first node within the range, or `null` if no such node exists.
	 * @private
	 */
	private _findFirstNode(options?: RangeOptions<K>): RedBlackNode<K, V> | null {
		if (!options) {
			if (!this._root) return null;
			return this._minimum(this._root);
		}

		const isGt = 'gt' in options;
		const isGte = 'gte' in options;

		if (!isGt && !isGte) {
			if (!this._root) return null;
			return this._minimum(this._root);
		}

		let node = this._root;
		let best: RedBlackNode<K, V> | null = null;
		while (node) {
			if (isGt) {
				const minVal = options.gt as K;
				const cmp = this._comparator(node.key, minVal);
				if (cmp > 0) {
					best = node;
					node = node.left;
				} else if (cmp <= 0) {
					node = node.right;
				} else {
					throw createIncomparableKeyError(minVal);
				}
			} else {
				const minVal = options.gte as K;
				const cmp = this._comparator(node.key, minVal);
				if (cmp >= 0) {
					best = node;
					node = node.left;
				} else if (cmp < 0) {
					node = node.right;
				} else {
					throw createIncomparableKeyError(minVal);
				}
			}
		}
		return best;
	}

	/**
	 * Finds the last node in the map that satisfies the range options.
	 * @param options The range options defining the upper bound.
	 * @returns The last node within the range, or `null` if no such node exists.
	 * @private
	 */
	private _findLastNode(options?: RangeOptions<K>): RedBlackNode<K, V> | null {
		if (!options) {
			if (!this._root) return null;
			return this._maximum(this._root);
		}

		const isLt = 'lt' in options;
		const isLte = 'lte' in options;

		if (!isLt && !isLte) {
			if (!this._root) return null;
			return this._maximum(this._root);
		}

		let node = this._root;
		let best: RedBlackNode<K, V> | null = null;
		while (node) {
			if (isLt) {
				const maxVal = options.lt as K;
				const cmp = this._comparator(node.key, maxVal);
				if (cmp < 0) {
					best = node;
					node = node.right;
				} else if (cmp >= 0) {
					node = node.left;
				} else {
					throw createIncomparableKeyError(maxVal);
				}
			} else {
				const maxVal = options.lte as K;
				const cmp = this._comparator(node.key, maxVal);
				if (cmp <= 0) {
					best = node;
					node = node.right;
				} else if (cmp > 0) {
					node = node.left;
				} else {
					throw createIncomparableKeyError(maxVal);
				}
			}
		}
		return best;
	}

	/**
	 * Finds the smallest node with a key strictly greater than the given key.
	 * @param key The key to compare against.
	 * @param startNode The node to start the search from (defaults to root).
	 * @returns The first node with a key > `key`, or `null` if none exists.
	 * @private
	 */
	private _firstGreaterThan(key: K, startNode: RedBlackNode<K, V> | null = this._root): RedBlackNode<K, V> | null {
		let node = startNode;
		let best: RedBlackNode<K, V> | null = null;
		while (node) {
			const cmp = this._comparator(node.key, key);
			if (cmp > 0) {
				best = node;
				node = node.left;
			} else if (cmp <= 0) {
				node = node.right;
			} else {
				throw createIncomparableKeyError(key);
			}
		}
		return best;
	}

	/**
	 * Finds the largest node with a key strictly less than the given key.
	 * @param key The key to compare against.
	 * @param startNode The node to start the search from (defaults to root).
	 * @returns The first node with a key < `key`, or `null` if none exists.
	 * @private
	 */
	private _firstLessThan(key: K, startNode: RedBlackNode<K, V> | null = this._root): RedBlackNode<K, V> | null {
		let node = startNode;
		let best: RedBlackNode<K, V> | null = null;
		while (node) {
			const cmp = this._comparator(node.key, key);
			if (cmp < 0) {
				best = node;
				node = node.right;
			} else if (cmp >= 0) {
				node = node.left;
			} else {
				throw createIncomparableKeyError(key);
			}
		}
		return best;
	}

	/**
	 * Checks if a key is within the upper bound defined by range options.
	 * @param key The key to check.
	 * @param options The range options defining the upper bound.
	 * @returns `true` if the key is within the upper bound; otherwise `false`.
	 * @private
	 */
	private _isWithinMax(key: K, options?: RangeOptions<K>): boolean {
		if (!options) return true;

		const isLt = 'lt' in options;
		const isLte = 'lte' in options;

		if (isLt) {
			const maxVal = options.lt as K;
			const cmp = this._comparator(key, maxVal);
			if (cmp < 0) return true;
			if (cmp >= 0) return false;
			throw createIncomparableKeyError(maxVal);
		} else if (isLte) {
			const maxVal = options.lte as K;
			const cmp = this._comparator(key, maxVal);
			if (cmp <= 0) return true;
			if (cmp > 0) return false;
			throw createIncomparableKeyError(maxVal);
		}
		return true;
	}

	/**
	 * Checks if a key is within the lower bound defined by range options.
	 * @param key The key to check.
	 * @param options The range options defining the lower bound.
	 * @returns `true` if the key is within the lower bound; otherwise `false`.
	 * @private
	 */
	private _isWithinMin(key: K, options?: RangeOptions<K>): boolean {
		if (!options) return true;

		const isGt = 'gt' in options;
		const isGte = 'gte' in options;

		if (isGt) {
			const minVal = options.gt as K;
			const cmp = this._comparator(key, minVal);
			if (cmp > 0) return true;
			if (cmp <= 0) return false;
			throw createIncomparableKeyError(minVal);
		} else if (isGte) {
			const minVal = options.gte as K;
			const cmp = this._comparator(key, minVal);
			if (cmp >= 0) return true;
			if (cmp < 0) return false;
			throw createIncomparableKeyError(minVal);
		}
		return true;
	}

	/**
	 * Returns a new Iterator object that contains the `[key, value]` pairs for each element in the map in ascending order.
	 * Can optionally be filtered by a range.
	 * @param options The range options object.
	 * @param options.gte The inclusive lower bound (greater than or equal to).
	 * @param options.gt The exclusive lower bound (greater than).
	 * @param options.lte The inclusive upper bound (less than or equal to).
	 * @param options.lt The exclusive upper bound (less than).
	 * @yields The next `[key, value]` pair in the map in ascending order.
	 */
	public *entries<O extends RangeOptions<K, O>>(options?: O): Generator<[K, V], undefined, unknown> {
		let lastVersion = this._version;
		let lastInsertVersion = this._insertVersion;
		const capturedGeneration = this._generation;
		let node = this._findFirstNode(options);

		while (node && this._isWithinMax(node.key, options)) {
			const currentKey = node.key;
			const nextNode = this._getSuccessor(node);
			yield [currentKey, node.value];

			// If the version changed, the tree structure is different.
			if (this._version !== lastVersion) {
				if (this._generation !== capturedGeneration) return;

				if (this._insertVersion === lastInsertVersion) {
					node = nextNode && nextNode.color !== -1 ? nextNode : this._getSuccessor(node);
				} else {
					node = this._firstGreaterThan(currentKey);
				}
				lastVersion = this._version;
				lastInsertVersion = this._insertVersion;
			} else {
				node = nextNode;
			}
		}
	}

	/**
	 * Returns a new Iterator object that contains the `[key, value]` pairs for each element in the map in descending order.
	 * Can optionally be filtered by a range.
	 * @param options The range options object.
	 * @param options.gte The inclusive lower bound (greater than or equal to).
	 * @param options.gt The exclusive lower bound (greater than).
	 * @param options.lte The inclusive upper bound (less than or equal to).
	 * @param options.lt The exclusive upper bound (less than).
	 * @yields The next `[key, value]` pair in the map in descending order.
	 */
	public *entriesReversed<O extends RangeOptions<K, O>>(options?: O): Generator<[K, V], undefined, unknown> {
		let lastVersion = this._version;
		let lastInsertVersion = this._insertVersion;
		const capturedGeneration = this._generation;
		let node = this._findLastNode(options);

		while (node && this._isWithinMin(node.key, options)) {
			const currentKey = node.key;
			const prevNode = this._getPredecessor(node);
			yield [currentKey, node.value];

			// If the version changed, the tree structure is different.
			if (this._version !== lastVersion) {
				// Optimization: We only check the generation if a modification actually occurred.
				// This keeps the hot path (stable iteration) fast.
				if (this._generation !== capturedGeneration) return;

				// If no new nodes were inserted, we can safely jump to the logical predecessor
				// of currentKey without restarting from the root. This keeps sequential
				// deletions O(N) by climbing via the retained pointers of deleted nodes.
				if (this._insertVersion === lastInsertVersion) {
					// Use prevNode if it's still valid, otherwise re-calculate from node.
					node = prevNode && prevNode.color !== -1 ? prevNode : this._getPredecessor(node);
				} else {
					// Fallback: Re-sync from root to find the logical predecessor of currentKey.
					node = this._firstLessThan(currentKey);
				}
				lastVersion = this._version;
				lastInsertVersion = this._insertVersion;
			} else {
				// Optimization: Use the predecessor pointer for O(1) amortized iteration.
				// If version matches, the tree structure hasn't changed, and the predecessor is guaranteed.
				node = prevNode;
			}
		}
	}

	/**
	 * Returns a new Iterator object that contains the keys for each element in the map in ascending order.
	 * Can optionally be filtered by a range.
	 * @param options The range options object.
	 * @param options.gte The inclusive lower bound (greater than or equal to).
	 * @param options.gt The exclusive lower bound (greater than).
	 * @param options.lte The inclusive upper bound (less than or equal to).
	 * @param options.lt The exclusive upper bound (less than).
	 * @yields The next key in the map in ascending order.
	 */
	public *keys<O extends RangeOptions<K, O>>(options?: O): Generator<K, undefined, unknown> {
		for (const [key] of this.entries(options)) {
			yield key;
		}
	}

	/**
	 * Returns a new Iterator object that contains the keys for each element in the map in descending order.
	 * Can optionally be filtered by a range.
	 * @param options The range options object.
	 * @param options.gte The inclusive lower bound (greater than or equal to).
	 * @param options.gt The exclusive lower bound (greater than).
	 * @param options.lte The inclusive upper bound (less than or equal to).
	 * @param options.lt The exclusive upper bound (less than).
	 * @yields The next key in the map in descending order.
	 */
	public *keysReversed<O extends RangeOptions<K, O>>(options?: O): Generator<K, undefined, unknown> {
		for (const [key] of this.entriesReversed(options)) {
			yield key;
		}
	}

	/**
	 * Returns a new Iterator object that contains the values for each element in the map in ascending order.
	 * Can optionally be filtered by a range.
	 * @param options The range options object.
	 * @param options.gte The inclusive lower bound (greater than or equal to).
	 * @param options.gt The exclusive lower bound (greater than).
	 * @param options.lte The inclusive upper bound (less than or equal to).
	 * @param options.lt The exclusive upper bound (less than).
	 * @yields The next value in the map in ascending order.
	 */
	public *values<O extends RangeOptions<K, O>>(options?: O): Generator<V, undefined, unknown> {
		for (const [, value] of this.entries(options)) {
			yield value;
		}
	}

	/**
	 * Returns a new Iterator object that contains the values for each element in the map in descending order.
	 * Can optionally be filtered by a range.
	 * @param options The range options object.
	 * @param options.gte The inclusive lower bound (greater than or equal to).
	 * @param options.gt The exclusive lower bound (greater than).
	 * @param options.lte The inclusive upper bound (less than or equal to).
	 * @param options.lt The exclusive upper bound (less than).
	 * @yields The next value in the map in descending order.
	 */
	public *valuesReversed<O extends RangeOptions<K, O>>(options?: O): Generator<V, undefined, unknown> {
		for (const [, value] of this.entriesReversed(options)) {
			yield value;
		}
	}

	/**
	 * Removes all elements from the map.
	 */
	public clear(): void {
		this._root = null;
		this._lastNode = null;
		this._size = 0;
		if (++this._version >= Number.MAX_SAFE_INTEGER) this._version = 0;
		if (++this._insertVersion >= Number.MAX_SAFE_INTEGER) this._insertVersion = 0;
		if (++this._generation >= Number.MAX_SAFE_INTEGER) this._generation = 0;
	}

	/**
	 * Returns a new Iterator object that contains the `[key, value]` pairs for each element in the map in ascending order.
	 * @returns An iterator for the map entries in ascending order.
	 */
	public [Symbol.iterator](): Generator<[K, V], undefined, unknown> {
		return this.entries();
	}

	/**
	 * Executes a provided function once for each key-value pair in the map, in ascending order.
	 * @param callbackfn Function to execute for each element. It receives three arguments:
	 *   - `value`: The value of the current element.
	 *   - `key`: The key of the current element.
	 *   - `redBlackMap`: The `RedBlackMap` instance being traversed.
	 * @param thisArg Value to use as `this` when executing `callbackfn`.
	 */
	public forEach(callbackfn: (value: V, key: K, redBlackMap: RedBlackMap<K, V>) => void, thisArg?: any): void {
		for (const [key, value] of this.entries()) {
			callbackfn.call(thisArg, value, key, this);
		}
	}

	/**
	 * Executes a provided function once for each key-value pair in the map, in descending order.
	 * @param callbackfn Function to execute for each element. It receives three arguments:
	 *   - `value`: The value of the current element.
	 *   - `key`: The key of the current element.
	 *   - `redBlackMap`: The `RedBlackMap` instance being traversed.
	 * @param thisArg Value to use as `this` when executing `callbackfn`.
	 */
	public forEachReversed(callbackfn: (value: V, key: K, redBlackMap: RedBlackMap<K, V>) => void, thisArg?: any): void {
		for (const [key, value] of this.entriesReversed()) {
			callbackfn.call(thisArg, value, key, this);
		}
	}
}

/**
 * Represents the lower bound for range-based iteration.
 */
type MinBound<K> =
	| { gte: K; gt?: never }
	| { gt: K; gte?: never }
	| { gte?: never; gt?: never };

/**
 * Represents the upper bound for range-based iteration.
 */
type MaxBound<K> =
	| { lte: K; lt?: never }
	| { lt: K; lte?: never }
	| { lte?: never; lt?: never };

/**
 * Options for range-based iteration.
 *
 * This type uses a recursive generic `O` to enforce strict type checking of keys
 * and values in the options object. It prevents:
 * 1. Conflicting bounds (e.g., providing both `gte` and `gt`).
 * 2. Explicit `undefined` bounds when the key type `K` does not allow `undefined`.
 * 3. Extra, unknown properties.
 *
 * @template K The key type of the map.
 * @template O The type of the options object itself (inferred).
 */
type RangeOptions<K, O = unknown> = MinBound<K> & MaxBound<K> & {
	[P in keyof O]: P extends keyof (MinBound<any> & MaxBound<any>) ? K : never;
};