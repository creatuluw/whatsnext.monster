import { readFileSync, appendFileSync, existsSync, writeFileSync } from "node:fs";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import type { Entity, Relation, Operation, Graph, Schema, ValidationError, RelatedResult } from "./types";

export function generateId(typeName: string): string {
	const prefix = typeName.toLowerCase().slice(0, 4);
	const suffix = crypto.randomUUID().replace(/-/g, "").slice(0, 8);
	return `${prefix}_${suffix}`;
}

export function loadGraph(path: string): Graph {
	const entities = new Map<string, Entity>();
	const relations: Relation[] = [];

	if (!existsSync(path)) {
		return { entities, relations };
	}

	const content = readFileSync(path, "utf-8");
	for (const line of content.split("\n")) {
		const trimmed = line.trim();
		if (!trimmed) continue;

		const record = JSON.parse(trimmed) as Operation;
		switch (record.op) {
			case "create":
				entities.set(record.entity.id, record.entity);
				break;
			case "update":
				if (entities.has(record.id)) {
					const existing = entities.get(record.id)!;
					Object.assign(existing.properties, record.properties);
					existing.updated = record.timestamp;
				}
				break;
			case "delete":
				entities.delete(record.id);
				break;
			case "relate":
				relations.push({
					from: record.from,
					rel: record.rel,
					to: record.to,
					properties: record.properties,
				});
				break;
			case "unrelate":
				const idx = relations.findIndex(
					(r) => r.from === record.from && r.rel === record.rel && r.to === record.to,
				);
				if (idx !== -1) relations.splice(idx, 1);
				break;
		}
	}

	return { entities, relations };
}

export function appendOp(path: string, record: Operation): void {
	mkdirSync(dirname(path), { recursive: true });
	appendFileSync(path, JSON.stringify(record) + "\n", "utf-8");
}

export function resetGraph(path: string): void {
	mkdirSync(dirname(path), { recursive: true });
	writeFileSync(path, "", "utf-8");
}

export function createEntity(
	typeName: string,
	properties: Record<string, unknown>,
	graphPath: string,
	entityId?: string,
): Entity {
	const id = entityId || generateId(typeName);
	const timestamp = new Date().toISOString();

	const entity: Entity = {
		id,
		type: typeName,
		properties,
		created: timestamp,
		updated: timestamp,
	};

	appendOp(graphPath, { op: "create", entity, timestamp });
	return entity;
}

export function getEntity(entityId: string, graphPath: string): Entity | undefined {
	const { entities } = loadGraph(graphPath);
	return entities.get(entityId);
}

export function queryEntities(
	typeName: string | undefined,
	where: Record<string, unknown>,
	graphPath: string,
): Entity[] {
	const { entities } = loadGraph(graphPath);
	const results: Entity[] = [];

	for (const entity of entities.values()) {
		if (typeName && entity.type !== typeName) continue;

		let match = true;
		for (const [key, value] of Object.entries(where)) {
			if (entity.properties[key] !== value) {
				match = false;
				break;
			}
		}

		if (match) results.push(entity);
	}

	return results;
}

export function listEntities(typeName: string | undefined, graphPath: string): Entity[] {
	const { entities } = loadGraph(graphPath);
	if (typeName) {
		return [...entities.values()].filter((e) => e.type === typeName);
	}
	return [...entities.values()];
}

export function updateEntity(
	entityId: string,
	properties: Record<string, unknown>,
	graphPath: string,
): Entity | undefined {
	const { entities } = loadGraph(graphPath);
	if (!entities.has(entityId)) return undefined;

	const timestamp = new Date().toISOString();
	appendOp(graphPath, { op: "update", id: entityId, properties, timestamp });

	const entity = entities.get(entityId)!;
	Object.assign(entity.properties, properties);
	entity.updated = timestamp;
	return entity;
}

export function deleteEntity(entityId: string, graphPath: string): boolean {
	const { entities } = loadGraph(graphPath);
	if (!entities.has(entityId)) return false;

	const timestamp = new Date().toISOString();
	appendOp(graphPath, { op: "delete", id: entityId, timestamp });
	return true;
}

export function createRelation(
	fromId: string,
	relType: string,
	toId: string,
	graphPath: string,
	properties: Record<string, unknown> = {},
): void {
	const timestamp = new Date().toISOString();
	appendOp(graphPath, { op: "relate", from: fromId, rel: relType, to: toId, properties, timestamp });
}

export function removeRelation(fromId: string, relType: string, toId: string, graphPath: string): void {
	const timestamp = new Date().toISOString();
	appendOp(graphPath, { op: "unrelate", from: fromId, rel: relType, to: toId, timestamp });
}

export function getRelated(
	entityId: string,
	relType: string | undefined,
	graphPath: string,
	direction: "outgoing" | "incoming" | "both" = "outgoing",
): RelatedResult[] {
	const { entities, relations } = loadGraph(graphPath);
	const results: RelatedResult[] = [];

	for (const rel of relations) {
		const isOutgoing = rel.from === entityId;
		const isIncoming = rel.to === entityId;

		if (direction === "outgoing" && isOutgoing) {
			if (!relType || rel.rel === relType) {
				const target = entities.get(rel.to);
				if (target) results.push({ relation: rel.rel, direction: "outgoing", entity: target });
			}
		} else if (direction === "incoming" && isIncoming) {
			if (!relType || rel.rel === relType) {
				const source = entities.get(rel.from);
				if (source) results.push({ relation: rel.rel, direction: "incoming", entity: source });
			}
		} else if (direction === "both" && (isOutgoing || isIncoming)) {
			if (!relType || rel.rel === relType) {
				const dir: "outgoing" | "incoming" = isOutgoing ? "outgoing" : "incoming";
				const otherId = isOutgoing ? rel.to : rel.from;
				const other = entities.get(otherId);
				if (other) results.push({ relation: rel.rel, direction: dir, entity: other });
			}
		}
	}

	return results;
}

export function validateGraph(graphPath: string, schema: Schema): ValidationError[] {
	const { entities, relations } = loadGraph(graphPath);
	const errors: ValidationError[] = [];

	for (const [id, entity] of entities) {
		const typeSchema = schema.types[entity.type];
		if (!typeSchema) continue;

		for (const prop of typeSchema.required || []) {
			if (!(prop in entity.properties)) {
				errors.push({ entityId: id, message: `Missing required property '${prop}'` });
			}
		}

		for (const prop of typeSchema.forbidden_properties || []) {
			if (prop in entity.properties) {
				errors.push({ entityId: id, message: `Contains forbidden property '${prop}'` });
			}
		}

		for (const [key, value] of Object.entries(typeSchema)) {
			if (key.endsWith("_enum")) {
				const field = key.replace("_enum", "");
				const fieldValue = entity.properties[field];
				if (fieldValue && !(value as unknown[]).includes(fieldValue)) {
					errors.push({
						entityId: id,
						message: `'${field}' must be one of ${JSON.stringify(value)}, got '${String(fieldValue)}'`,
					});
				}
			}
		}
	}

	if (schema.relations) {
		for (const [relName, relSchema] of Object.entries(schema.relations)) {
			for (const rel of relations) {
				if (rel.rel !== relName) continue;
				const fromEntity = entities.get(rel.from);
				const toEntity = entities.get(rel.to);

				if (fromEntity && !relSchema.from_types.includes(fromEntity.type)) {
					errors.push({
						entityId: rel.from,
						message: `Relation '${relName}' invalid from type '${fromEntity.type}'`,
					});
				}
				if (toEntity && !relSchema.to_types.includes(toEntity.type)) {
					errors.push({
						entityId: rel.to,
						message: `Relation '${relName}' invalid to type '${toEntity.type}'`,
					});
				}
			}

			if (relSchema.acyclic) {
				const adj = new Map<string, string[]>();
				for (const rel of relations) {
					if (rel.rel !== relName) continue;
					if (!adj.has(rel.from)) adj.set(rel.from, []);
					adj.get(rel.from)!.push(rel.to);
				}
				const cycle = detectCycle(adj);
				if (cycle) {
					errors.push({
						entityId: cycle[0],
						message: `Circular dependency detected in '${relName}' relation`,
					});
				}
			}
		}
	}

	return errors;
}

function detectCycle(adj: Map<string, string[]>): string[] | null {
	const visited = new Set<string>();
	const stack = new Set<string>();
	const path: string[] = [];

	function dfs(node: string): boolean {
		visited.add(node);
		stack.add(node);
		path.push(node);

		for (const neighbor of adj.get(node) || []) {
			if (!visited.has(neighbor)) {
				if (dfs(neighbor)) return true;
			} else if (stack.has(neighbor)) {
				return true;
			}
		}

		stack.delete(node);
		path.pop();
		return false;
	}

	for (const node of adj.keys()) {
		if (!visited.has(node)) {
			if (dfs(node)) return path;
		}
	}

	return null;
}