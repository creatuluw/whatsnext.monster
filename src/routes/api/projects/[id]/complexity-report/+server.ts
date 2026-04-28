import { db } from '$lib/server/db';
import { tasks, complexityReports } from '$lib/server/db/schema';
import { eq, sql, desc } from 'drizzle-orm';
import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ params }) => {
	const projectId = Number(params.id);

	const reports = db.select({
		id: complexityReports.id,
		taskId: complexityReports.taskId,
		score: complexityReports.score,
		recommendedSubtasks: complexityReports.recommendedSubtasks,
		expansionPrompt: complexityReports.expansionPrompt,
		analysis: complexityReports.analysis,
		createdAt: complexityReports.createdAt,
		taskTitle: tasks.title,
		taskPriority: tasks.priority,
		taskStatus: tasks.status
	})
	.from(complexityReports)
	.innerJoin(tasks, eq(complexityReports.taskId, tasks.id))
	.where(eq(tasks.projectId, projectId))
	.orderBy(desc(complexityReports.score))
	.all();

	const low = reports.filter(r => r.score <= 3).length;
	const medium = reports.filter(r => r.score >= 4 && r.score <= 6).length;
	const high = reports.filter(r => r.score >= 7).length;

	return json({
		reports,
		distribution: { low, medium, high, total: reports.length },
		average: reports.length > 0 ? Math.round(reports.reduce((sum, r) => sum + r.score, 0) / reports.length * 10) / 10 : 0
	});
};
