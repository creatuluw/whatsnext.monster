export interface Entity {
	id: string;
	type: string;
	properties: Record<string, unknown>;
	created: string;
	updated: string;
}

export interface Relation {
	from: string;
	rel: string;
	to: string;
	properties: Record<string, unknown>;
}

export type Operation =
	| { op: "create"; entity: Entity; timestamp: string }
	| { op: "update"; id: string; properties: Record<string, unknown>; timestamp: string }
	| { op: "delete"; id: string; timestamp: string }
	| { op: "relate"; from: string; rel: string; to: string; properties: Record<string, unknown>; timestamp: string }
	| { op: "unrelate"; from: string; rel: string; to: string; timestamp: string };

export interface Graph {
	entities: Map<string, Entity>;
	relations: Relation[];
}

export interface TypeSchema {
	required?: string[];
	forbidden_properties?: string[];
	[property: string]: unknown;
}

export interface RelationSchema {
	from_types: string[];
	to_types: string[];
	cardinality?: "one_to_one" | "one_to_many" | "many_to_one" | "many_to_many";
	acyclic?: boolean;
}

export interface Schema {
	types: Record<string, TypeSchema>;
	relations: Record<string, RelationSchema>;
}

export interface ValidationError {
	entityId: string;
	message: string;
}

export interface RelatedResult {
	relation: string;
	direction: "outgoing" | "incoming";
	entity: Entity;
}