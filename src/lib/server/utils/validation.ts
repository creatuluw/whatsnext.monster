import { error } from '@sveltejs/kit';

export function validateRequired(value: unknown, fieldName: string): string {
	if (!value || (typeof value === 'string' && value.trim() === '')) {
		throw error(400, `${fieldName} is required`);
	}
	return String(value).trim();
}

export function validateMaxLength(value: string, maxLen: number, fieldName: string): string {
	if (value.length > maxLen) {
		throw error(400, `${fieldName} must be at most ${maxLen} characters`);
	}
	return value;
}

export function validateProjectName(name: unknown): string {
	const n = validateRequired(name, 'Name');
	return validateMaxLength(n, 200, 'Name');
}

export function validateTaskStatus(status: unknown): string {
	const valid = ['pending', 'in-progress', 'review', 'done', 'deferred', 'cancelled'];
	if (!status || !valid.includes(String(status))) {
		throw error(400, `Invalid status. Must be one of: ${valid.join(', ')}`);
	}
	return String(status);
}

export function validateTaskPriority(priority: unknown): string {
	const valid = ['high', 'medium', 'low'];
	if (!priority || !valid.includes(String(priority))) {
		throw error(400, `Invalid priority. Must be one of: ${valid.join(', ')}`);
	}
	return String(priority);
}

export function validateMetadata(metadata: unknown): string {
	if (!metadata) return '{}';
	const str = typeof metadata === 'string' ? metadata : JSON.stringify(metadata);
	const MAX_METADATA_SIZE = 10 * 1024;
	if (str.length > MAX_METADATA_SIZE) {
		throw error(400, 'Metadata must be less than 10KB');
	}
	try {
		JSON.parse(str);
	} catch {
		throw error(400, 'Metadata must be valid JSON');
	}
	return str;
}

export function validatePRD(prd: unknown): string {
	if (!prd || typeof prd !== 'string') {
		throw error(400, 'PRD text is required');
	}
	const trimmed = prd.trim();
	if (trimmed.length === 0) {
		throw error(400, 'PRD text cannot be empty');
	}
	if (trimmed.length < 50) {
		throw error(400, 'PRD text is too short. Please add more detail (minimum 50 characters)');
	}
	return trimmed;
}

export function validateTag(name: unknown): string {
	const n = validateRequired(name, 'Tag name');
	return validateMaxLength(n, 100, 'Tag name');
}
