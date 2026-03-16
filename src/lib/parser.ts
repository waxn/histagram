import JSZip from 'jszip';
import type {
	IGComment,
	IGConversation,
	IGLike,
	IGLoginActivity,
	IGMessage,
	IGPost,
	IGProfile,
	IGSearch,
	IGSocialEntry,
	InstagramData
} from './types';
import { emptyData } from './types';

// ── Encoding fix ─────────────────────────────────────────────────────────────
// Instagram exports UTF-8 text stored as latin1 bytes → fix mojibake
function fx(s: string): string {
	try {
		return decodeURIComponent(escape(s));
	} catch {
		return s;
	}
}
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function fixObj(o: any): any {
	if (typeof o === 'string') return fx(o);
	if (Array.isArray(o)) return o.map(fixObj);
	if (o !== null && typeof o === 'object') {
		const r: Record<string, unknown> = {};
		for (const [k, v] of Object.entries(o)) r[k] = fixObj(v);
		return r;
	}
	return o;
}

// ── File extraction ───────────────────────────────────────────────────────────

interface RawFile {
	path: string;
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	data: any; // parsed + encoding-fixed JSON
}

async function readJsonFiles(
	files: File[],
	onProgress?: (loaded: number, total: number) => void
): Promise<RawFile[]> {
	const result: RawFile[] = [];
	let loaded = 0;

	const isZip = (f: File) =>
		f.type === 'application/zip' ||
		f.type === 'application/x-zip-compressed' ||
		f.name.endsWith('.zip');

	async function processText(path: string, text: string) {
		try {
			result.push({ path: path.toLowerCase(), data: fixObj(JSON.parse(text)) });
		} catch {
			// skip invalid JSON
		}
	}

	// Calculate total for progress: zip files will expand later, estimate 1 per file
	const total = files.length;

	for (const file of files) {
		if (isZip(file)) {
			const zip = await JSZip.loadAsync(file);
			const entries = Object.values(zip.files).filter(
				(e) => !e.dir && e.name.toLowerCase().endsWith('.json')
			);
			for (const entry of entries) {
				const text = await entry.async('string');
				await processText(entry.name, text);
			}
		} else if (file.name.endsWith('.json')) {
			const text = await file.text();
			const path = (file.webkitRelativePath || file.name).toLowerCase();
			await processText(path, text);
		}
		loaded++;
		onProgress?.(loaded, total);
	}

	return result;
}

// ── Path classifiers ─────────────────────────────────────────────────────────

const match = (path: string, ...parts: string[]) => parts.every((p) => path.includes(p));

// ── Sub-parsers ──────────────────────────────────────────────────────────────

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function parseSocialList(data: any): IGSocialEntry[] {
	const arr: IGSocialEntry[] = [];
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	function processItem(item: any) {
		const sl = item?.string_list_data;
		if (Array.isArray(sl)) {
			for (const e of sl) {
				if (e?.value) {
					arr.push({ username: e.value, href: e.href || '', timestamp: e.timestamp || 0 });
				}
			}
		}
	}
	if (Array.isArray(data)) {
		data.forEach(processItem);
	} else if (typeof data === 'object') {
		// data might be { relationships_following: [...] } etc.
		const list = Object.values(data).find((v) => Array.isArray(v)) as unknown[];
		if (list) list.forEach((item) => processItem(item));
	}
	return arr;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function parseLikes(data: any, type: IGLike['type']): IGLike[] {
	const arr: IGLike[] = [];
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	function processItem(item: any) {
		const sl = item?.string_list_data;
		if (Array.isArray(sl) && sl[0]) {
			arr.push({
				ownerUsername: item.title || '',
				href: sl[0].href || '',
				timestamp: sl[0].timestamp || 0,
				type
			});
		}
	}
	if (Array.isArray(data)) {
		data.forEach(processItem);
	} else if (typeof data === 'object') {
		const list = Object.values(data).find((v) => Array.isArray(v)) as unknown[];
		if (list) list.forEach((item) => processItem(item));
	}
	return arr;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function parseComments(data: any): IGComment[] {
	const arr: IGComment[] = [];
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	function processItem(item: any) {
		const sm = item?.string_map_data;
		if (sm) {
			const commentField = sm['Comment'] || sm['comment'];
			const ownerField = sm['Media Owner'] || sm['media_owner'] || sm['Author'] || {};
			if (commentField?.value) {
				arr.push({
					text: commentField.value,
					mediaOwner: ownerField?.value || item.title || '',
					href: ownerField?.href || '',
					timestamp: commentField.timestamp || 0
				});
			}
		}
	}
	if (Array.isArray(data)) {
		data.forEach(processItem);
	} else if (typeof data === 'object') {
		const list = Object.values(data).find((v) => Array.isArray(v)) as unknown[];
		if (list) list.forEach((item) => processItem(item));
	}
	return arr;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function parseSearches(data: any): IGSearch[] {
	const arr: IGSearch[] = [];
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	function processItem(item: any) {
		const sl = item?.string_list_data;
		if (Array.isArray(sl) && sl[0]) {
			arr.push({ query: sl[0].value || item.title || '', timestamp: sl[0].timestamp || 0 });
		}
	}
	const list = data?.searches_keyword ?? data?.searches_user ?? data;
	if (Array.isArray(list)) list.forEach(processItem);
	return arr;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function parsePosts(data: any, type: IGPost['type']): IGPost[] {
	const arr: IGPost[] = [];
	const list: unknown[] = Array.isArray(data) ? data : (Object.values(data).find((v) => Array.isArray(v)) as unknown[]) ?? [];
	for (const item of list) {
		// eslint-disable-next-line @typescript-eslint/no-explicit-any
		const it = item as any;
		if (it?.media && Array.isArray(it.media)) {
			for (const m of it.media) {
				arr.push({
					uri: m.uri,
					title: m.title || it.title || '',
					timestamp: m.creation_timestamp || it.creation_timestamp || 0,
					type
				});
			}
		} else if (it?.uri || it?.creation_timestamp) {
			arr.push({
				uri: it.uri,
				title: it.title || '',
				timestamp: it.creation_timestamp || 0,
				type
			});
		}
	}
	return arr;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function parseProfile(data: any): IGProfile | null {
	try {
		const user =
			data?.profile_user?.[0]?.string_map_data ||
			data?.profile_v2?.[0]?.string_map_data ||
			null;
		if (!user) return null;
		const g = (k: string) => {
			const keys = Object.keys(user);
			const found = keys.find((key) => key.toLowerCase() === k.toLowerCase());
			return found ? user[found]?.value || '' : '';
		};
		return {
			name: g('name'),
			username: g('username'),
			email: g('email') || g('email address'),
			phone: g('phone number') || g('phone confirmed') || g('phone'),
			bio: g('bio') || g('biography'),
			gender: g('gender'),
			privateAccount: g('private account')?.toLowerCase() === 'yes' || g('private account') === 'true',
			dateOfBirth: g('date of birth') || g('birthday')
		};
	} catch {
		return null;
	}
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function parseLoginActivity(data: any): IGLoginActivity[] {
	const list =
		data?.account_history_login_history ||
		data?.login_history ||
		data?.account_activity ||
		[];
	if (!Array.isArray(list)) return [];
	return list.map(
		// eslint-disable-next-line @typescript-eslint/no-explicit-any
		(item: any) => ({
			ipAddress: item.ip_address || item?.string_map_data?.['IP Address']?.value || '',
			timestamp: item.timestamp || item?.string_map_data?.['Time']?.timestamp || 0,
			userAgent: item.user_agent || item?.string_map_data?.['User Agent']?.value || '',
			appName: item.app_name || item?.string_map_data?.['App Name']?.value || ''
		})
	);
}

// ── Message parser (unchanged logic) ─────────────────────────────────────────

function parseMessageFiles(files: RawFile[]): { conversations: IGConversation[]; myUsername: string } {
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	const convMap = new Map<string, any[]>();

	for (const { path, data } of files) {
		if (!data?.participants || !data?.messages) continue;
		const threadPath: string = data.thread_path || path;
		const parts = threadPath.split('/');
		const key = parts.length > 1 ? parts.slice(0, -1).join('/') : data.title || path;
		if (!convMap.has(key)) convMap.set(key, []);
		convMap.get(key)!.push(data);
	}

	const conversations: IGConversation[] = [];
	const senderCounts = new Map<string, number>();

	for (const [key, dataArr] of convMap) {
		const first = dataArr[0];
		const allMessages: IGMessage[] = [];
		for (const d of dataArr) allMessages.push(...d.messages);
		allMessages.sort((a, b) => a.timestamp_ms - b.timestamp_ms);
		for (const msg of allMessages) {
			if (msg.sender_name) senderCounts.set(msg.sender_name, (senderCounts.get(msg.sender_name) || 0) + 1);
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

	let myUsername = '';
	let maxCount = 0;
	for (const [name, count] of senderCounts) {
		if (count > maxCount) { maxCount = count; myUsername = name; }
	}

	return { conversations, myUsername };
}

// ── Main entry point ─────────────────────────────────────────────────────────

export async function parseInstagramExport(
	files: File[],
	onProgress?: (loaded: number, total: number) => void
): Promise<InstagramData> {
	const rawFiles = await readJsonFiles(files, onProgress);
	const result = emptyData();

	// Separate message files from the rest
	const messageFiles = rawFiles.filter(
		({ path }) => path.includes('message_') && path.includes('.json') && path.includes('inbox')
	);

	// Parse messages
	const { conversations, myUsername } = parseMessageFiles(messageFiles);
	result.conversations = conversations;
	result.myUsername = myUsername;

	// Route each non-message file to the right parser
	for (const { path, data } of rawFiles) {
		if (path.includes('inbox')) continue; // handled above

		// Profile
		if (match(path, 'personal_information') && match(path, 'personal_information')) {
			const p = parseProfile(data);
			if (p) { result.profile = p; if (!result.myUsername) result.myUsername = p.username; }
		}

		// Followers
		if (match(path, 'followers_and_following', 'followers')) {
			result.followers.push(...parseSocialList(data));
		}
		// Following
		if (match(path, 'followers_and_following', 'following')) {
			result.following.push(...parseSocialList(data));
		}
		// Blocked
		if (match(path, 'blocked_accounts') || match(path, 'blocked_users')) {
			result.blocked.push(...parseSocialList(data));
		}
		// Close friends
		if (match(path, 'close_friends')) {
			result.closeFriends.push(...parseSocialList(data));
		}

		// Posts
		if (match(path, 'content', 'posts')) {
			result.posts.push(...parsePosts(data, 'photo'));
		}
		if (match(path, 'content', 'stories')) {
			result.stories.push(...parsePosts(data, 'story'));
		}
		if (match(path, 'content', 'reels') && !match(path, 'reel_topics')) {
			result.reels.push(...parsePosts(data, 'reel'));
		}
		if (match(path, 'content', 'archived')) {
			result.posts.push(...parsePosts(data, 'archived'));
		}

		// Likes
		if (match(path, 'likes', 'liked_posts')) {
			result.likedPosts.push(...parseLikes(data, 'post'));
		}
		if (match(path, 'story_likes') || (match(path, 'likes', 'liked_stories'))) {
			result.likedStories.push(...parseLikes(data, 'story'));
		}
		if (match(path, 'likes', 'liked_comments')) {
			result.likedComments.push(...parseLikes(data, 'comment'));
		}

		// Comments
		if (match(path, 'comments', 'post_comments') || match(path, 'comments', 'reels_comments')) {
			result.comments.push(...parseComments(data));
		}

		// Searches
		if (match(path, 'searches')) {
			result.searches.push(...parseSearches(data));
		}

		// Login activity
		if (match(path, 'login_activity') || match(path, 'login_history')) {
			result.loginActivity.push(...parseLoginActivity(data));
		}
	}

	// Deduplicate & sort
	result.followers.sort((a, b) => b.timestamp - a.timestamp);
	result.following.sort((a, b) => b.timestamp - a.timestamp);
	result.likedPosts.sort((a, b) => b.timestamp - a.timestamp);
	result.likedStories.sort((a, b) => b.timestamp - a.timestamp);
	result.likedComments.sort((a, b) => b.timestamp - a.timestamp);
	result.comments.sort((a, b) => b.timestamp - a.timestamp);
	result.searches.sort((a, b) => b.timestamp - a.timestamp);
	result.posts.sort((a, b) => b.timestamp - a.timestamp);
	result.stories.sort((a, b) => b.timestamp - a.timestamp);
	result.reels.sort((a, b) => b.timestamp - a.timestamp);
	result.loginActivity.sort((a, b) => b.timestamp - a.timestamp);

	return result;
}
