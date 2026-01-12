// Test-only accessors for RedBlackMap internals.
// This file lives in `tests/` so it won't be included in the published package
// or in the build output under `dist/`.

export function getRoot<K, V>(redBlackMap: any): any | null {
	return (redBlackMap as any)._root ?? null;
}

export function getLeft(node: any): any | null {
	return node ? node.left ?? null : null;
}

export function getRight(node: any): any | null {
	return node ? node.right ?? null : null;
}

export function getParent(node: any): any | null {
	return node ? node.parent ?? null : null;
}

export function getKey(node: any): any {
	return node ? node.key : undefined;
}

export function getValue(node: any): any {
	return node ? node.value : undefined;
}

// Enum values: RED = 0, BLACK = 1.
export function isRed(node: any): boolean {
	return !!node && (node.color === 0);
}

export function isBlack(node: any): boolean {
	return !node || (node.color === 1);
}

export function getVersion(redBlackMap: any): number {
	return (redBlackMap as any)._version;
}

export function callFixDelete(redBlackMap: any, node: any, parent: any): void {
	(redBlackMap as any)._fixDelete(node, parent);
}

export function callFirstGreaterThan(redBlackMap: any, key: any): any {
	return (redBlackMap as any)._firstGreaterThan(key);
}

export function callFirstLessThan(redBlackMap: any, key: any): any {
	return (redBlackMap as any)._firstLessThan(key);
}
