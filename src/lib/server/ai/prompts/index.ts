export function buildPRDParsingPrompt(prdText: string, numTasks: number = 10): string {
	return `You are an expert project manager and software architect. Parse the following Product Requirements Document (PRD) and generate a structured task list.

PRD:
---
${prdText}
---

Generate exactly ${numTasks} tasks. For each task provide:
- id: sequential integer starting from 1
- title: concise task title (max 100 chars)
- description: what needs to be done
- status: always "pending"
- priority: "high", "medium", or "low"
- details: implementation details and considerations
- testStrategy: how to verify this task is complete
- dependencies: array of task IDs this depends on (can be empty)

IMPORTANT: Return ONLY a valid JSON array of tasks. No markdown, no explanation, just the JSON array.

Example format:
[
  {
    "id": 1,
    "title": "Task title",
    "description": "Description",
    "status": "pending",
    "priority": "high",
    "details": "Implementation details",
    "testStrategy": "How to test",
    "dependencies": []
  }
]`;
}

export function buildTaskExpansionPrompt(
	taskTitle: string,
	taskDescription: string,
	taskDetails: string,
	numSubtasks: number = 5,
	researchContext: string = ''
): string {
	let prompt = `You are an expert software engineer. Break down the following task into ${numSubtasks} detailed subtasks.

Task: ${taskTitle}
Description: ${taskDescription}
${taskDetails ? `Details: ${taskDetails}` : ''}`;

	if (researchContext) {
		prompt += `\n\nResearch Context:\n${researchContext}`;
	}

	prompt += `

Generate exactly ${numSubtasks} subtasks. For each subtask provide:
- id: sequential integer starting from 1
- title: concise subtask title
- description: what needs to be done
- details: implementation details
- testStrategy: how to verify completion
- status: always "pending"

IMPORTANT: Return ONLY a valid JSON array. No markdown, no explanation.

Example:
[
  {
    "id": 1,
    "title": "Subtask title",
    "description": "Description",
    "details": "Implementation details",
    "testStrategy": "How to test",
    "status": "pending"
  }
]`;

	return prompt;
}

export function buildComplexityAnalysisPrompt(
	taskTitle: string,
	taskDescription: string,
	taskDetails: string,
	taskTestStrategy: string
): string {
	return `Analyze the complexity of this software development task and provide a score from 1-10.

Task: ${taskTitle}
Description: ${taskDescription}
${taskDetails ? `Details: ${taskDetails}` : ''}
${taskTestStrategy ? `Test Strategy: ${taskTestStrategy}` : ''}

Scoring guide:
1-3 (Low): Simple, well-defined, minimal dependencies
4-6 (Medium): Moderate complexity, some edge cases
7-10 (High): Complex, many unknowns, architectural decisions needed

Return ONLY a JSON object:
{
  "score": <number 1-10>,
  "justification": "<brief explanation>",
  "recommendedSubtasks": <number of recommended subtasks>,
  "expansionPrompt": "<prompt to use for expanding this task>"
}`;
}

export function buildResearchPrompt(query: string, projectContext: string = ''): string {
	let prompt = `Research the following topic and provide detailed, accurate information:\n\n${query}`;
	if (projectContext) {
		prompt += `\n\nProject Context:\n${projectContext}`;
	}
	prompt += '\n\nProvide a comprehensive response with actionable information.';
	return prompt;
}
