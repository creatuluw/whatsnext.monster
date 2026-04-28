import type { Task } from '$lib/types';

export function exportTasksJSON(tasks: Task[], projectName: string): string {
	return JSON.stringify({
		project: projectName,
		exportedAt: new Date().toISOString(),
		tasks: tasks.map((t) => ({
			id: t.taskNumber,
			title: t.title,
			description: t.description,
			status: t.status,
			priority: t.priority,
			details: t.details,
			testStrategy: t.testStrategy,
			metadata: JSON.parse(t.metadata || '{}'),
			dependencies: t.dependencies || [],
			subtasks: (t.subtasks || []).map((s) => ({
				id: s.taskNumber,
				title: s.title,
				description: s.description,
				status: s.status,
				priority: s.priority,
				details: s.details,
				testStrategy: s.testStrategy
			}))
		}))
	}, null, 2);
}

export function exportTasksMarkdown(tasks: Task[], projectName: string): string {
	let md = `# ${projectName}\n\n`;
	md += `Exported: ${new Date().toISOString()}\n\n`;

	for (const task of tasks) {
		md += `## Task ${task.taskNumber}: ${task.title}\n\n`;
		md += `- **Status**: ${task.status}\n`;
		md += `- **Priority**: ${task.priority}\n`;
		if (task.dependencies && task.dependencies.length > 0) {
			md += `- **Dependencies**: ${task.dependencies.join(', ')}\n`;
		}
		md += `\n### Description\n\n${task.description || 'N/A'}\n\n`;
		if (task.details) {
			md += `### Details\n\n${task.details}\n\n`;
		}
		if (task.testStrategy) {
			md += `### Test Strategy\n\n${task.testStrategy}\n\n`;
		}
		if (task.subtasks && task.subtasks.length > 0) {
			md += `### Subtasks\n\n`;
			for (const sub of task.subtasks) {
				md += `- **${sub.taskNumber}. ${sub.title}** [${sub.status}]\n`;
				if (sub.description) md += `  ${sub.description}\n`;
			}
			md += '\n';
		}
		md += '---\n\n';
	}

	return md;
}
