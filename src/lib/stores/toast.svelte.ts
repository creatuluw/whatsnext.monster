export type ToastType = 'default' | 'success' | 'warning' | 'danger';

export interface Toast {
	id: number;
	title: string;
	message: string;
	type: ToastType;
	visible: boolean;
	autoDismiss: boolean;
	duration: number;
}

let nextId = 0;

let toastList: Toast[] = $state([]);

export function getToasts() {
	return toastList;
}

export const toasts = {
	get value() { return toastList; }
};

export function addToast(
	title: string,
	message: string = '',
	type: ToastType = 'default',
	duration: number = 4000
) {
	const id = nextId++;
	const toast: Toast = {
		id,
		title,
		message,
		type,
		visible: true,
		autoDismiss: type !== 'danger',
		duration
	};
	toastList = [...toastList, toast];

	if (toast.autoDismiss) {
		setTimeout(() => removeToast(id), duration);
	}
	return id;
}

export function removeToast(id: number) {
	toastList = toastList.filter((t) => t.id !== id);
}

export function success(title: string, message?: string) { return addToast(title, message, 'success'); }
export function warning(title: string, message?: string) { return addToast(title, message, 'warning'); }
export function danger(title: string, message?: string) { return addToast(title, message, 'danger'); }
