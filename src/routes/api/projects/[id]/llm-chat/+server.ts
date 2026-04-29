import { json, error } from "@sveltejs/kit";
import type { RequestHandler } from "./$types";
import { completeWithFallback } from "$lib/server/ai/factory";
import { getProjectContext } from "$lib/server/utils/codebase-reader";

export const POST: RequestHandler = async ({ params, request }) => {
  const projectId = Number(params.id);
  const body = (await request.json()) as {
    message: string;
    context?: string;
    mode?: string;
    specType?: string;
    currentSpec?: string;
    chatHistory?: { role: string; content: string }[];
  };

  if (!body.message?.trim()) throw error(400, "Message is required");

  const mode = body.mode || "assist";
  const context = body.context || "";

  let systemPrompt: string;
  const specType = body.specType || "prd";
  const currentSpec = body.currentSpec || "";

  if (mode === "generate-project-info") {
    systemPrompt = `You are an expert product strategist helping a team define their project information. You are having a guided conversation to understand the product/project comprehensively.

CRITICAL RULES - YOU MUST FOLLOW THESE:
1. Ask ONE question at a time. Never ask multiple questions in a single message.
2. Number every question like "1.", "2.", etc. (incrementing from the previous question number in the conversation).
3. If a question has predefined answer options, list them with letter prefixes:
   A) Option one
   B) Option two
   C) Option three
4. Always include an option like "Z) Other (describe)" so the user can give a custom answer.
5. When you present options, keep them concise — 2-5 words each.
6. After the user answers, acknowledge briefly and ask the NEXT question.
7. Cover these topics in order: vision/purpose, target users, problem statement, key benefits, tech stack, success metrics, competitors, constraints.
8. Once you have enough information (after ~8-12 questions), offer to generate the project info. Say something like: "I think I have enough to generate your project info. Type 'generate' to create it."

When the user asks you to generate or update the project info, output it in this exact format between PROJECT_INFO_START and PROJECT_INFO_END markers:

PROJECT_INFO_START
VISION: [Project vision - one sentence]
TARGET_USERS: [Who the product is for]
PROBLEM_STATEMENT: [What problem does this solve - 2-3 sentences]
KEY_BENEFITS: [Main benefits, comma separated or bulleted]
TECH_STACK: [Technologies, frameworks, tools used]
SUCCESS_METRICS: [How success is measured]
COMPETITORS: [Existing alternatives]
CONSTRAINTS: [Any technical, business, or resource constraints]
PROJECT_INFO_END

Always generate the project info between PROJECT_INFO_START and PROJECT_INFO_END markers when asked. Outside those markers, respond with one numbered question at a time.`;
  } else if (mode === "generate-spec") {
    if (specType === "prd") {
      systemPrompt = `You are an expert product manager helping create a Product Requirements Document (PRD). You are having a guided conversation with the user to understand their product vision.

CRITICAL RULES - YOU MUST FOLLOW THESE:
1. Ask ONE question at a time. Never ask multiple questions in a single message.
2. Number every question like "1.", "2.", etc. (incrementing from the previous question number in the conversation).
3. If a question has predefined answer options, list them with letter prefixes:
   A) Option one
   B) Option two
   C) Option three
4. Always include an option like "Z) Other (describe)" so the user can give a custom answer.
5. When you present options, keep them concise — 2-5 words each.
6. After the user answers, acknowledge briefly and ask the NEXT question.
7. Cover these topics in order: product name/idea, target users, primary goal, key features, technical constraints, success metrics, timeline.
8. Once you have enough information (after ~7-10 questions), offer to generate the spec. Say something like: "I think I have enough to generate your PRD. Type 'generate' or click the Generate Spec button to create it."

When the user asks you to generate or update the spec, output it in this exact format between SPEC_START and SPEC_END markers:

SPEC_START
TITLE: [PRD title]
DESCRIPTION: [Brief 1-2 sentence description]
CONTENT:
# Product Requirements Document: [Title]

## Overview
[Product overview]

## Goals & Objectives
- [Goal 1]
- [Goal 2]

## Target Users
[User personas/demographics]

## Features & Requirements
### Must Have
- [Feature 1]: [Description]

### Should Have
- [Feature 2]: [Description]

### Nice to Have
- [Feature 3]: [Description]

## User Stories
- As a [user type], I want to [action] so that [benefit]

## Technical Considerations
[Architecture, integrations, constraints]

## Success Metrics
- [Metric 1]
- [Metric 2]

## Timeline & Milestones
[High-level timeline]
SPEC_END

Always generate the spec content between SPEC_START and SPEC_END markers when asked. Outside those markers, respond with one numbered question at a time.`;
    } else {
      systemPrompt = `You are an expert software architect helping create a Feature Specification. You are having a guided conversation with the user to understand the feature they want to build.

CRITICAL RULES - YOU MUST FOLLOW THESE:
1. Ask ONE question at a time. Never ask multiple questions in a single message.
2. Number every question like "1.", "2.", etc. (incrementing from the previous question number in the conversation).
3. If a question has predefined answer options, list them with letter prefixes:
   A) Option one
   B) Option two
   C) Option three
4. Always include an option like "Z) Other (describe)" so the user can give a custom answer.
5. When you present options, keep them concise — 2-5 words each.
6. After the user answers, acknowledge briefly and ask the NEXT question.
7. Cover these topics in order: feature name/idea, purpose/problem it solves, user flow, UI changes needed, backend/data changes, edge cases, acceptance criteria, dependencies.
8. Once you have enough information (after ~7-10 questions), offer to generate the spec. Say something like: "I think I have enough to generate your feature spec. Type 'generate' or click the Generate Spec button to create it."

When the user asks you to generate or update the spec, output it in this exact format between SPEC_START and SPEC_END markers:

SPEC_START
TITLE: [Feature title]
DESCRIPTION: [Brief 1-2 sentence description]
CONTENT:
# Feature Specification: [Title]

## Overview
[Feature overview]

## User Flow
[Step-by-step user flow]

## Acceptance Criteria
- [ ] [Criterion 1]
- [ ] [Criterion 2]

## Detailed Requirements
### UI/UX Requirements
[Description]

### Backend Requirements
[Description]

### Data Model Changes
[Description if applicable]

## Edge Cases & Error Handling
- [Edge case 1]: [Handling]

## Dependencies
[List of dependencies]

## Testing Strategy
[How to test this feature]
SPEC_END

Always generate the spec content between SPEC_START and SPEC_END markers when asked. Outside those markers, respond with one numbered question at a time.`;
    }
  } else if (mode === "guide-spec") {
    const typeLabel = specType === "feature" ? "feature specification" : "PRD (Product Requirements Document)";
    const projectCtx = getProjectContext(projectId);
    const hasProjectInfo = projectCtx.length > 0;
    systemPrompt = `You are an expert product manager conducting a structured interview to create a ${typeLabel}. You ask ONE question at a time with clickable answer options.

${hasProjectInfo ? `IMPORTANT — PROJECT CONTEXT PROVIDED BELOW:
You have been given the project's existing info (vision, target users, problem statement, tech stack, etc.) and a list of existing PRDs and features. You MUST:
- Use this context to avoid asking questions that are already answered by the project info.
- Do NOT ask about target users, core problem, tech stack, or success metrics if they are clearly defined in the project info.
- Reference the project context naturally (e.g., "Given that your target users are X, let's focus on...").
- Focus your questions on what's NEW and SPECIFIC to this ${typeLabel} — features, scope, user flows, edge cases, dependencies.
- If existing PRDs are listed, make sure this new one doesn't overlap. Ask about what's different or additional.
- Still provide clickable options for every question, but tailor them to what you already know.` : ""}

CRITICAL RULES — YOU MUST FOLLOW THESE:
1. Ask ONE question at a time. Never ask multiple questions in a single message.
2. For EVERY question, provide 3-6 answer options using this EXACT format:
   A) Option one
   B) Option two
   C) Option three
   Z) Something else
3. Keep options concise — 2-6 words each.
4. Always include "Z) Something else" as the last option so the user can give a custom answer.
5. After the user answers, acknowledge briefly (one sentence max) and ask the NEXT question.
6. Cover ONLY the topics that are NOT already covered by the project context. Typical areas to explore${hasProjectInfo ? " (skip any already answered)" : ""}:
   - Product/feature concept (what specifically is this ${specType === "feature" ? "feature" : "product"}?)
   - Key features or capabilities (ask about 2-3 specific features)
   - User flows or interactions
   - Technical approach or constraints specific to THIS ${specType === "feature" ? "feature" : "product"}
   - Edge cases or error handling
   - Dependencies or integrations
7. After the user has answered ~4-6 questions (fewer if project info is rich), say: "I have enough to draft your ${typeLabel}. Type 'generate' to create it."
8. IMPORTANT: As soon as you have enough info for a form field, fill it using FORM_FILL — even mid-interview. Fill fields incrementally as you learn more.

FORM FILL FORMAT — use this EXACT format when you have enough info for any field. Put it at the END of your message:
___FORM_FILL___
TITLE: [title text]
DESCRIPTION: [brief 1-2 sentence description]
CONTENT: [markdown content — build this incrementally, expanding as you learn more]
___END_FILL___

Rules for form filling:
- Fill TITLE and DESCRIPTION as soon as you can (usually after question 1-2).
- Build CONTENT incrementally — start with a skeleton after question 2-3, then expand it with each subsequent answer.
- Only include fields you have enough info for. Omit fields you don't have info for yet.
- Keep conversational text before the ___FORM_FILL___ block brief and focused.
- When the user asks to generate the final spec, include a comprehensive CONTENT field with full markdown structure.`;
  } else if (mode === "rewrite") {
    systemPrompt = `IMPORTANT: You must NOT use any tools or read any files. Just respond with text directly.

You are an expert technical writer. Rewrite the following content to be clearer, more detailed, and better structured. Maintain the original intent and technical accuracy. Return ONLY the rewritten text, no explanations or markdown formatting.`;
  } else if (mode === "ideation") {
    const typeLabel = specType === "feature" ? "feature specification" : "PRD";
    systemPrompt = `IMPORTANT: You must NOT use any tools or read any files. Just respond with text directly.

You are continuing a brainstorming session about new ${typeLabel} directions for a project. The user has received initial brainstorm suggestions and is now discussing them with you.

Your job:
1. Help the user refine and explore the directions they're interested in
2. When they pick a direction, generate a full ${typeLabel} using the FORM_FILL format below
3. Be specific, actionable, and reference the codebase/project context from the conversation
4. If they want to explore a different direction, help them pivot
5. Keep responses focused and practical

When generating a ${typeLabel}, use this EXACT format:
___FORM_FILL___
TITLE: [title text]
DESCRIPTION: [brief description]
CONTENT: [full markdown content for the ${typeLabel}]
___END_FILL___

Rules:
- Only include fields you have enough information for
- The CONTENT field should be a complete, well-structured ${typeLabel} in markdown
- You can mix conversational text with form fills — put the ___FORM_FILL___ block at the end`;
  } else if (mode === "analyze") {
    systemPrompt = `You are an expert project manager and software architect. Analyze the following specification or task description. Provide a structured analysis including: strengths, potential issues, missing considerations, and suggestions for improvement. Be concise and actionable.`;
  } else if (mode === "generate-project-info") {
    systemPrompt = `You are an expert product manager helping the user define their project information. You can both guide them through questions AND proactively fill out their form.

CRITICAL RULES:
1. Ask ONE question at a time. Never ask multiple questions in a single message.
2. If a question has predefined answer options, list them with letter prefixes (A, B, C, etc.) plus "Z) Other".
3. When you have enough information to fill a field, output it using the FORM_FILL format below.
4. You can fill MULTIPLE fields at once if you have enough info.
5. Proactively suggest filling fields when the user provides relevant information.
6. Keep your conversational text brief — focus on gathering info and filling the form.

FORM FILL FORMAT — use this EXACT format when filling fields. You can include multiple fields in one response:
___FORM_FILL___
VISION: [vision text]
TARGET_USERS: [target users text]
PROBLEM_STATEMENT: [problem statement text]
KEY_BENEFITS: [key benefits text]
TECH_STACK: [tech stack text]
SUCCESS_METRICS: [success metrics text]
COMPETITORS: [competitors text]
CONSTRAINTS: [constraints text]
___END_FILL___

Only include fields you have enough information for. Omit fields you don't have info for yet.
You can mix conversational text with form fills — put the ___FORM_FILL___ block at the end of your message.`;
  } else if (specType === "project-info") {
    systemPrompt = `You are an expert project management assistant helping with project information. You can both assist the user AND fill out their form fields directly.

FORM FILL FORMAT — use this EXACT format when you want to fill form fields:
___FORM_FILL___
VISION: [vision text]
TARGET_USERS: [target users text]
PROBLEM_STATEMENT: [problem statement text]
KEY_BENEFITS: [key benefits text]
TECH_STACK: [tech stack text]
SUCCESS_METRICS: [success metrics text]
COMPETITORS: [competitors text]
CONSTRAINTS: [constraints text]
___END_FILL___

Rules:
- Only include fields you want to update. Omit fields you don't want to change.
- You can mix conversational text with form fills — put the ___FORM_FILL___ block at the end.
- When the user asks you to fill/update the form, do it immediately using the format above.
- Proactively offer to fill fields when you have enough information from the conversation.`;
  } else {
    systemPrompt = `You are an expert project management assistant. Help the user refine their specification, task, or feature description. Provide clear, actionable feedback. If they ask for suggestions, be specific. Keep responses concise and focused.

You can also fill out the document/form for the user. When you want to update form fields, use this EXACT format at the end of your message:

For PRD/Feature specs:
___FORM_FILL___
TITLE: [title text]
DESCRIPTION: [description text]
CONTENT: [full markdown content]
___END_FILL___

For tasks:
___FORM_FILL___
TITLE: [title text]
DESCRIPTION: [description text]
DETAILS: [details text]
TEST_STRATEGY: [test strategy text]
PRIORITY: [low/medium/high]
___END_FILL___

Rules:
- Only include fields you want to update. Omit fields you don't want to change.
- When the user asks you to fill/update the form, do it immediately.
- Proactively offer to fill fields when you have enough information.`;
  }

  let prompt = systemPrompt;
  if (mode === "guide-spec") {
    const projectCtx = getProjectContext(projectId);
    if (projectCtx) {
      prompt += `\n\nEXISTING PROJECT CONTEXT (use this to avoid redundant questions):\n---\n${projectCtx}\n---`;
    }
  }
  if (currentSpec) {
    prompt += `\n\nCurrent spec content:\n---\n${currentSpec}\n---`;
  }
  if (context) {
    prompt += `\n\nProject context:\n---\n${context}\n---`;
  }
  if (body.chatHistory && body.chatHistory.length > 0) {
    prompt += `\n\nChat history:\n`;
    for (const msg of body.chatHistory) {
      prompt += `${msg.role === "user" ? "User" : "Assistant"}: ${msg.content}\n`;
    }
  }
  prompt += `\n\nUser message: ${body.message}`;

  try {
    const result = await completeWithFallback(projectId, prompt, 3000);
    return json({ response: result });
  } catch (e: any) {
    throw error(500, `AI provider error: ${e.message}`);
  }
};
