# File Tree: whatsnext.monster

Generated: 2026-04-29T22:04:06.618Z
Files: 114 | Directories: 68 | Duration: 10ms

## Extensions

- .ts: 74
- .svelte: 33
- .json: 3
- .css: 1
- .html: 1
- .md: 1
- .js: 1

## Structure

```
whatsnext.monster/
├── scripts/
│   ├── generate-codegraph.ts
│   └── generate-filetree.ts
├── src/
│   ├── lib/
│   │   ├── components/
│   │   │   ├── Accordion.svelte
│   │   │   ├── ArtifactDrawer.svelte
│   │   │   ├── BirdsFlocking.svelte
│   │   │   ├── Breadcrumb.svelte
│   │   │   ├── Button.svelte
│   │   │   ├── Card.svelte
│   │   │   ├── ConfirmModal.svelte
│   │   │   ├── Drawer.svelte
│   │   │   ├── EditDrawer.svelte
│   │   │   ├── Input.svelte
│   │   │   ├── LLMSidebar.svelte
│   │   │   ├── Modal.svelte
│   │   │   ├── NodeTree.svelte
│   │   │   ├── ProgressBar.svelte
│   │   │   ├── SearchAhead.svelte
│   │   │   ├── SpecEditor.svelte
│   │   │   ├── Tag.svelte
│   │   │   ├── Toast.svelte
│   │   │   └── Toggle.svelte
│   │   ├── server/
│   │   │   ├── ai/
│   │   │   │   ├── prompts/
│   │   │   │   │   └── index.ts
│   │   │   │   ├── providers/
│   │   │   │   │   ├── anthropic.ts
│   │   │   │   │   ├── google.ts
│   │   │   │   │   ├── openai.ts
│   │   │   │   │   ├── opencode.ts
│   │   │   │   │   ├── others.ts
│   │   │   │   │   └── perplexity.ts
│   │   │   │   ├── factory.ts
│   │   │   │   └── provider.ts
│   │   │   ├── codegraph/
│   │   │   │   ├── analyzer.ts
│   │   │   │   ├── index.ts
│   │   │   │   └── service.ts
│   │   │   ├── db/
│   │   │   │   ├── index.ts
│   │   │   │   └── schema.ts
│   │   │   ├── filetree/
│   │   │   │   ├── generator.ts
│   │   │   │   └── service.ts
│   │   │   ├── ontology/
│   │   │   │   ├── graph.ts
│   │   │   │   ├── index.ts
│   │   │   │   ├── schema.ts
│   │   │   │   └── types.ts
│   │   │   ├── sync/
│   │   │   │   ├── file-sync.ts
│   │   │   │   ├── hooks.ts
│   │   │   │   ├── path-resolver.ts
│   │   │   │   └── templates.ts
│   │   │   ├── utils/
│   │   │   │   ├── codebase-reader.ts
│   │   │   │   ├── export.ts
│   │   │   │   ├── graph.ts
│   │   │   │   ├── spec-writer.ts
│   │   │   │   └── validation.ts
│   │   │   └── opencode-process.ts
│   │   ├── stores/
│   │   │   └── toast.svelte.ts
│   │   ├── markdown.ts
│   │   └── types.ts
│   ├── routes/
│   │   ├── api/
│   │   │   ├── codegraph/
│   │   │   │   ├── generate/
│   │   │   │   │   └── +server.ts
│   │   │   │   └── status/
│   │   │   │       └── +server.ts
│   │   │   ├── filetree/
│   │   │   │   ├── generate/
│   │   │   │   │   └── +server.ts
│   │   │   │   └── status/
│   │   │   │       └── +server.ts
│   │   │   ├── projects/
│   │   │   │   ├── [id]/
│   │   │   │   │   ├── ai-status/
│   │   │   │   │   │   └── +server.ts
│   │   │   │   │   ├── analyze-codebase/
│   │   │   │   │   │   └── +server.ts
│   │   │   │   │   ├── analyze-complexity/
│   │   │   │   │   │   └── +server.ts
│   │   │   │   │   ├── complexity-report/
│   │   │   │   │   │   └── +server.ts
│   │   │   │   │   ├── dependencies/
│   │   │   │   │   │   └── +server.ts
│   │   │   │   │   ├── export/
│   │   │   │   │   │   └── +server.ts
│   │   │   │   │   ├── hierarchy/
│   │   │   │   │   │   └── +server.ts
│   │   │   │   │   ├── ideation/
│   │   │   │   │   │   └── +server.ts
│   │   │   │   │   ├── llm-chat/
│   │   │   │   │   │   └── +server.ts
│   │   │   │   │   ├── llm-chat-stream/
│   │   │   │   │   │   └── +server.ts
│   │   │   │   │   ├── next-task/
│   │   │   │   │   │   └── +server.ts
│   │   │   │   │   ├── parse-prd/
│   │   │   │   │   │   └── +server.ts
│   │   │   │   │   ├── project-info/
│   │   │   │   │   │   └── +server.ts
│   │   │   │   │   ├── specs/
│   │   │   │   │   │   ├── [specId]/
│   │   │   │   │   │   │   ├── breakdown/
│   │   │   │   │   │   │   │   └── +server.ts
│   │   │   │   │   │   │   └── +server.ts
│   │   │   │   │   │   └── +server.ts
│   │   │   │   │   ├── tags/
│   │   │   │   │   │   ├── [tagId]/
│   │   │   │   │   │   │   └── +server.ts
│   │   │   │   │   │   └── +server.ts
│   │   │   │   │   ├── tasks/
│   │   │   │   │   │   ├── [taskId]/
│   │   │   │   │   │   │   ├── expand/
│   │   │   │   │   │   │   │   └── +server.ts
│   │   │   │   │   │   │   └── +server.ts
│   │   │   │   │   │   ├── bulk-status/
│   │   │   │   │   │   │   └── +server.ts
│   │   │   │   │   │   ├── expand-all/
│   │   │   │   │   │   │   └── +server.ts
│   │   │   │   │   │   ├── promote/
│   │   │   │   │   │   │   └── +server.ts
│   │   │   │   │   │   └── +server.ts
│   │   │   │   │   └── +server.ts
│   │   │   │   └── +server.ts
│   │   │   ├── research/
│   │   │   │   └── +server.ts
│   │   │   ├── settings/
│   │   │   │   ├── ai-providers/
│   │   │   │   │   └── +server.ts
│   │   │   │   └── opencode-status/
│   │   │   │       └── +server.ts
│   │   │   ├── setup/
│   │   │   │   └── +server.ts
│   │   │   └── validate-path/
│   │   │       └── +server.ts
│   │   ├── projects/
│   │   │   └── [id]/
│   │   │       ├── backlog/
│   │   │       │   └── +page.svelte
│   │   │       ├── complexity/
│   │   │       │   └── +page.svelte
│   │   │       ├── export/
│   │   │       │   └── +page.svelte
│   │   │       ├── new-spec/
│   │   │       │   └── +page.svelte
│   │   │       ├── parse-prd/
│   │   │       │   └── +page.svelte
│   │   │       ├── tree/
│   │   │       │   └── +page.svelte
│   │   │       └── +page.svelte
│   │   ├── settings/
│   │   │   └── ai-providers/
│   │   │       └── +page.svelte
│   │   ├── setup/
│   │   │   └── +page.svelte
│   │   ├── tree/
│   │   │   └── +page.svelte
│   │   ├── ui/
│   │   │   └── +page.svelte
│   │   ├── +error.svelte
│   │   ├── +layout.svelte
│   │   └── +page.svelte
│   ├── app.css
│   ├── app.d.ts
│   ├── app.html
│   └── hooks.server.ts
├── drizzle.config.ts
├── opencode.json
├── package.json
├── prompt.md
├── svelte.config.js
├── tsconfig.json
└── vite.config.ts
```