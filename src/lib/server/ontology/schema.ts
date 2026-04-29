import type { Schema } from "./types";

export const CODEGRAPH_SCHEMA: Schema = {
	types: {
		CodeFile: {
			required: ["path", "language"],
			language_enum: ["typescript", "svelte", "css", "json", "javascript"],
		},
		Function: {
			required: ["name", "filePath"],
		},
		Class: {
			required: ["name", "filePath"],
		},
		Interface: {
			required: ["name", "filePath"],
		},
		Variable: {
			required: ["name", "filePath"],
		},
		Component: {
			required: ["name", "filePath"],
			component_type_enum: ["page", "layout", "component", "error"],
		},
		Route: {
			required: ["path", "filePath"],
		},
		APIEndpoint: {
			required: ["path", "method", "filePath"],
			method_enum: ["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"],
		},
		DatabaseTable: {
			required: ["name", "filePath"],
		},
		Module: {
			required: ["name", "path"],
		},
		AIFunction: {
			required: ["name", "provider", "filePath"],
		},
	},
	relations: {
		contains: {
			from_types: ["CodeFile", "Module", "Component"],
			to_types: [
				"CodeFile",
				"Function",
				"Class",
				"Interface",
				"Variable",
				"Component",
				"Route",
				"APIEndpoint",
				"DatabaseTable",
				"AIFunction",
				"Module",
			],
			cardinality: "one_to_many",
		},
		imports: {
			from_types: ["CodeFile", "Module", "Component", "Function"],
			to_types: ["CodeFile", "Module", "Function", "Class", "Interface", "Variable", "Component"],
			cardinality: "many_to_many",
		},
		exports: {
			from_types: ["CodeFile", "Module"],
			to_types: ["Function", "Class", "Interface", "Variable", "Component"],
			cardinality: "one_to_many",
		},
		calls: {
			from_types: ["Function", "Component", "APIEndpoint"],
			to_types: ["Function", "APIEndpoint", "AIFunction"],
			cardinality: "many_to_many",
		},
		extends: {
			from_types: ["Class", "Interface", "Component"],
			to_types: ["Class", "Interface", "Component"],
			cardinality: "many_to_one",
		},
		implements: {
			from_types: ["Class", "Component"],
			to_types: ["Interface"],
			cardinality: "many_to_many",
		},
		depends_on: {
			from_types: ["Function", "Component", "Module", "Route"],
			to_types: ["Function", "Component", "Module", "DatabaseTable"],
			cardinality: "many_to_many",
		},
		handles: {
			from_types: ["Route", "APIEndpoint"],
			to_types: ["Function", "Component"],
			cardinality: "one_to_many",
		},
		queries: {
			from_types: ["Function", "APIEndpoint"],
			to_types: ["DatabaseTable"],
			cardinality: "many_to_many",
		},
		renders: {
			from_types: ["Component", "Route"],
			to_types: ["Component"],
			cardinality: "many_to_many",
		},
		uses_provider: {
			from_types: ["Function", "AIFunction"],
			to_types: ["AIFunction"],
			cardinality: "many_to_many",
		},
	},
};