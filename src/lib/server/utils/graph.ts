export function detectCycle(
	adjacencyList: Map<number, number[]>,
	startNodeId: number
): number[] | null {
	const visited = new Set<number>();
	const recursionStack = new Set<number>();
	const path: number[] = [];

	function dfs(nodeId: number): boolean {
		visited.add(nodeId);
		recursionStack.add(nodeId);
		path.push(nodeId);

		const neighbors = adjacencyList.get(nodeId) || [];
		for (const neighbor of neighbors) {
			if (!visited.has(neighbor)) {
				if (dfs(neighbor)) return true;
			} else if (recursionStack.has(neighbor)) {
				const cycleStart = path.indexOf(neighbor);
				return true;
			}
		}

		recursionStack.delete(nodeId);
		path.pop();
		return false;
	}

	if (dfs(startNodeId)) {
		return path;
	}
	return null;
}

export function detectAnyCycle(
	dependencies: { taskId: number; dependsOnTaskId: number }[]
): number[] | null {
	const adj = new Map<number, number[]>();
	for (const dep of dependencies) {
		if (!adj.has(dep.dependsOnTaskId)) adj.set(dep.dependsOnTaskId, []);
		adj.get(dep.dependsOnTaskId)!.push(dep.taskId);
	}

	const visited = new Set<number>();
	for (const node of adj.keys()) {
		if (!visited.has(node)) {
			const cycle = detectCycle(adj, node);
			if (cycle) return cycle;
			visited.add(node);
		}
	}
	return null;
}

export function topologicalSort(
	dependencies: { taskId: number; dependsOnTaskId: number }[],
	allTaskIds: number[]
): number[] {
	const inDegree = new Map<number, number>();
	const adj = new Map<number, number[]>();

	for (const id of allTaskIds) {
		inDegree.set(id, 0);
		adj.set(id, []);
	}

	for (const dep of dependencies) {
		if (adj.has(dep.dependsOnTaskId) && inDegree.has(dep.taskId)) {
			adj.get(dep.dependsOnTaskId)!.push(dep.taskId);
			inDegree.set(dep.taskId, (inDegree.get(dep.taskId) || 0) + 1);
		}
	}

	const queue: number[] = [];
	for (const [id, degree] of inDegree) {
		if (degree === 0) queue.push(id);
	}

	const result: number[] = [];
	while (queue.length > 0) {
		const node = queue.shift()!;
		result.push(node);
		for (const neighbor of adj.get(node) || []) {
			const newDegree = (inDegree.get(neighbor) || 1) - 1;
			inDegree.set(neighbor, newDegree);
			if (newDegree === 0) queue.push(neighbor);
		}
	}

	return result;
}

export function getDependents(
	dependencies: { taskId: number; dependsOnTaskId: number }[],
	taskId: number
): number[] {
	return dependencies.filter((d) => d.dependsOnTaskId === taskId).map((d) => d.taskId);
}

export function getDependencies(
	dependencies: { taskId: number; dependsOnTaskId: number }[],
	taskId: number
): number[] {
	return dependencies.filter((d) => d.taskId === taskId).map((d) => d.dependsOnTaskId);
}
