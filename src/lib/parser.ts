import type { IGConversation, IGMessage, ParseResult } from './types';

// Instagram exports UTF-8 text encoded as latin1 bytes. This fixes the mojibake.
function fixEncoding(str: string): string {
	try {
		return decodeURIComponent(escape(str));
	} catch {
		return str;
	}
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function fixObject(obj: any): any {
	if (typeof obj === 'string') return fixEncoding(obj);
	if (Array.isArray(obj)) return obj.map(fixObject);
	if (typeof obj === 'object' && obj !== null) {
		const result: Record<string, unknown> = {};
		for (const [k, v] of Object.entries(obj)) {
			result[k] = fixObject(v);
		}
		return result;
	}
	return obj;
}

export async function parseFiles(
	files: File[],
	onProgress?: (loaded: number, total: number) => void
): Promise<ParseResult> {
	const convMap = new Map<string, unknown[]>();
	let loaded = 0;

	for (const file of files) {
		try {
			const text = await file.text();
			// eslint-disable-next-line @typescript-eslint/no-explicit-any
			const data = fixObject(JSON.parse(text)) as any;
			if (!data.participants || !data.messages) {
				loaded++;
				onProgress?.(loaded, files.length);
				continue;
			}
			// Group by conversation folder (thread_path without the filename)
			const threadPath: string = data.thread_path || file.webkitRelativePath || file.name;
			// Key: everything before the last slash, or the title if no path info
			const parts = threadPath.split('/');
			const key = parts.length > 1 ? parts.slice(0, -1).join('/') : data.title || file.name;
			if (!convMap.has(key)) convMap.set(key, []);
			convMap.get(key)!.push(data);
		} catch {
			// skip unparseable files
		}
		loaded++;
		onProgress?.(loaded, files.length);
	}

	const conversations: IGConversation[] = [];
	const senderCounts = new Map<string, number>();

	for (const [key, dataArr] of convMap) {
		// eslint-disable-next-line @typescript-eslint/no-explicit-any
		const first = dataArr[0] as any;
		const allMessages: IGMessage[] = [];

		for (const d of dataArr) {
			// eslint-disable-next-line @typescript-eslint/no-explicit-any
			allMessages.push(...(d as any).messages);
		}

		// Sort oldest first
		allMessages.sort((a, b) => a.timestamp_ms - b.timestamp_ms);

		for (const msg of allMessages) {
			if (msg.sender_name) {
				senderCounts.set(msg.sender_name, (senderCounts.get(msg.sender_name) || 0) + 1);
			}
		}

		conversations.push({
			id: key,
			title: first.title || key,
			participants: first.participants || [],
			messages: allMessages,
			thread_type: first.thread_type || 'Regular',
			is_still_participant: first.is_still_participant ?? true,
			messageCount: allMessages.length,
			lastMessageTimestamp: allMessages.at(-1)?.timestamp_ms ?? 0,
			firstMessageTimestamp: allMessages[0]?.timestamp_ms ?? 0
		});
	}

	conversations.sort((a, b) => b.lastMessageTimestamp - a.lastMessageTimestamp);

	// Detect my username as the most frequent sender across all conversations
	let myUsername = '';
	let maxCount = 0;
	for (const [name, count] of senderCounts) {
		if (count > maxCount) {
			maxCount = count;
			myUsername = name;
		}
	}

	return { conversations, myUsername };
}
