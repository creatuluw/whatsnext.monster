import { db } from "$lib/server/db";
import { projectInfo } from "$lib/server/db/schema";
import { eq } from "drizzle-orm";
import { json, error } from "@sveltejs/kit";
import type { RequestHandler } from "./$types";
import { afterProjectInfoChange } from "$lib/server/sync/hooks";

export const GET: RequestHandler = async ({ params }) => {
	const projectId = Number(params.id);
	const rows = db.select().from(projectInfo).where(eq(projectInfo.projectId, projectId)).all();

	if (rows.length === 0) return json(null);

	const row = rows[0];
	return json({
		id: row.id,
		projectId: row.projectId,
		vision: row.vision || "",
		targetUsers: row.targetUsers || "",
		problemStatement: row.problemStatement || "",
		keyBenefits: row.keyBenefits || "",
		techStack: row.techStack || "",
		successMetrics: row.successMetrics || "",
		competitors: row.competitors || "",
		constraints: row.constraints || "",
		createdAt: row.createdAt,
		updatedAt: row.updatedAt,
	});
};

export const POST: RequestHandler = async ({ params, request }) => {
	const projectId = Number(params.id);
	const body = await request.json();

	const existing = db.select().from(projectInfo).where(eq(projectInfo.projectId, projectId)).all();
	const now = Math.floor(Date.now() / 1000);

	if (existing.length > 0) {
		db.update(projectInfo)
			.set({
				vision: body.vision ?? existing[0].vision,
				targetUsers: body.targetUsers ?? existing[0].targetUsers,
				problemStatement: body.problemStatement ?? existing[0].problemStatement,
				keyBenefits: body.keyBenefits ?? existing[0].keyBenefits,
				techStack: body.techStack ?? existing[0].techStack,
				successMetrics: body.successMetrics ?? existing[0].successMetrics,
				competitors: body.competitors ?? existing[0].competitors,
				constraints: body.constraints ?? existing[0].constraints,
				updatedAt: now,
			})
			.where(eq(projectInfo.id, existing[0].id))
			.run();

		afterProjectInfoChange(projectId);

		return json({ success: true, id: existing[0].id });
	}

	const result = db.insert(projectInfo).values({
		projectId,
		vision: body.vision || "",
		targetUsers: body.targetUsers || "",
		problemStatement: body.problemStatement || "",
		keyBenefits: body.keyBenefits || "",
		techStack: body.techStack || "",
		successMetrics: body.successMetrics || "",
		competitors: body.competitors || "",
		constraints: body.constraints || "",
		createdAt: now,
		updatedAt: now,
	}).run();

	afterProjectInfoChange(projectId);

	return json({ success: true, id: result.lastInsertRowid });
};

export const PATCH: RequestHandler = async ({ params, request }) => {
	const projectId = Number(params.id);
	const body = await request.json();

	const existing = db.select().from(projectInfo).where(eq(projectInfo.projectId, projectId)).all();
	if (existing.length === 0) throw error(404, "Project info not found");

	const updates: Record<string, any> = { updatedAt: Math.floor(Date.now() / 1000) };
	const fields = ["vision", "targetUsers", "problemStatement", "keyBenefits", "techStack", "successMetrics", "competitors", "constraints"];
	for (const f of fields) {
		if (body[f] !== undefined) updates[f] = body[f];
	}

	db.update(projectInfo).set(updates).where(eq(projectInfo.id, existing[0].id)).run();

	afterProjectInfoChange(projectId);

	return json({ success: true });
};