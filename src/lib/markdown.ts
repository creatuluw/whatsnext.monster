import { marked } from 'marked';

marked.setOptions({
	breaks: true,
	gfm: true
});

export function renderMarkdown(text: string): string {
	try {
		return marked.parse(text) as string;
	} catch {
		return text;
	}
}
