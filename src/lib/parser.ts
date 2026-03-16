import { Unzip, UnzipInflate } from 'fflate';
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

// ── Timestamp normalization ───────────────────────────────────────────────────
// Instagram uses seconds in social data, but some exports use milliseconds.
// Normalize everything to seconds.
function normTs(ts: number): number {
	if (!ts) return 0;
	return ts > 1e12 ? Math.floor(ts / 1000) : ts;
}

// ── Encoding fix ─────────────────────────────────────────────────────────────
// Instagram exports UTF-8 text stored as latin1 bytes → fix mojibake.
// Fast-path: skip pure ASCII strings (the vast majority of fields).
const HAS_NON_ASCII = /[^\x00-\x7F]/;
function fx(s: string): string {
	if (!HAS_NON_ASCII.test(s)) return s; // fast path — no work needed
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

const decoder = new TextDecoder();

function parseJsonEntry(path: string, bytes: Uint8Array): RawFile | null {
	try {
		const text = decoder.decode(bytes);
		return { path: path.toLowerCase(), data: fixObj(JSON.parse(text)) };
	} catch {
		return null;
	}
}

// ── Media helpers ─────────────────────────────────────────────────────────────

const MIME: Record<string, string> = {
	jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png',
	gif: 'image/gif',  webp: 'image/webp', heic: 'image/heic',
	mp4: 'video/mp4',  mov: 'video/quicktime',
	m4a: 'audio/mp4',  aac: 'audio/aac',  mp3: 'audio/mpeg',
	ogg: 'audio/ogg',  wav: 'audio/wav',  opus: 'audio/ogg'
};

function mediaMime(path: string): string | null {
	const ext = path.split('.').pop()?.toLowerCase() ?? '';
	return MIME[ext] ?? null;
}

// Only extract media that lives under the messages/inbox tree —
// skipping posts/stories/reels keeps memory usage reasonable.
function isInboxMedia(path: string): boolean {
	return (path.includes('messages/inbox') || path.includes('messages\\inbox')) &&
		mediaMime(path) !== null;
}

// Stream a ZIP file chunk-by-chunk — never loads the full archive into memory.
// Peak RAM ≈ size of the largest single decompressed file, not the whole ZIP.
async function streamUnzip(
	file: File,
	onFile: (path: string, bytes: Uint8Array) => void,
	onProgress?: (bytesRead: number, total: number) => void
): Promise<void> {
	const total = file.size;

	await new Promise<void>((resolve, reject) => {
		const unzipper = new Unzip((stream) => {
			const lowerName = stream.name.toLowerCase();
			const isJson = lowerName.endsWith('.json');
			const isMedia = !isJson && isInboxMedia(lowerName);
			if (!isJson && !isMedia) return;

			const chunks: Uint8Array[] = [];
			stream.ondata = (err, chunk, final) => {
				if (err) return;
				if (chunk?.length) chunks.push(chunk);
				if (final) {
					// Merge chunks for this single file and hand off
					let len = 0;
					for (const c of chunks) len += c.length;
					const merged = new Uint8Array(len);
					let off = 0;
					for (const c of chunks) { merged.set(c, off); off += c.length; }
					onFile(stream.name, merged);
				}
			};
			stream.start();
		});
		unzipper.register(UnzipInflate);

		let bytesRead = 0;
		const reader = file.stream().getReader();
		const pump = () => {
			reader.read().then(({ done, value }) => {
				if (value?.length) {
					bytesRead += value.length;
					onProgress?.(bytesRead, total);
				}
				unzipper.push(value ?? new Uint8Array(0), done);
				if (done) resolve();
				else pump();
			}).catch(reject);
		};
		pump();
	});
}

async function readJsonFiles(
	files: File[],
	onProgress?: (bytesRead: number, totalBytes: number, label: string) => void
): Promise<{ rawFiles: RawFile[]; mediaMap: Map<string, string> }> {
	const rawFiles: RawFile[] = [];
	const mediaMap = new Map<string, string>();

	const isZip = (f: File) =>
		f.type === 'application/zip' ||
		f.type === 'application/x-zip-compressed' ||
		f.name.endsWith('.zip');

	const zips = files.filter(isZip);
	const jsonFiles = files.filter((f) => !isZip(f) && f.name.endsWith('.json'));
	const otherFiles = files.filter((f) => !isZip(f) && !f.name.endsWith('.json'));

	// Process ZIPs via streaming — never loads the full archive into RAM
	for (const file of zips) {
		let filesFound = 0;
		await streamUnzip(
			file,
			(path, bytes) => {
				const lowerPath = path.toLowerCase();
				if (lowerPath.endsWith('.json')) {
					const raw = parseJsonEntry(path, bytes);
					if (raw) { rawFiles.push(raw); filesFound++; }
				} else if (isInboxMedia(lowerPath)) {
					const mime = mediaMime(lowerPath)!;
					const blob = new Blob([bytes.buffer as ArrayBuffer], { type: mime });
					mediaMap.set(lowerPath, URL.createObjectURL(blob));
					filesFound++;
				}
			},
			(bytesRead, total) => {
				const pct = Math.round((bytesRead / total) * 100);
				const mb = (bytesRead / 1048576).toFixed(0);
				const totalMb = (total / 1048576).toFixed(0);
				onProgress?.(bytesRead, total, `Streaming ZIP… ${mb} / ${totalMb} MB (${pct}%) — ${filesFound} files parsed`);
			}
		);
	}

	// Process individual JSON files
	const jsonTotal = jsonFiles.reduce((s, f) => s + f.size, 0);
	let jsonRead = 0;
	for (const file of jsonFiles) {
		const buffer = await file.arrayBuffer();
		const path = (file.webkitRelativePath || file.name).toLowerCase();
		const raw = parseJsonEntry(path, new Uint8Array(buffer));
		if (raw) rawFiles.push(raw);
		jsonRead += file.size;
		onProgress?.(jsonRead, jsonTotal || 1, `Parsing files… ${rawFiles.length} loaded`);
	}

	// Folder uploads: create zero-copy blob URLs for inbox media files
	for (const file of otherFiles) {
		const path = (file.webkitRelativePath || file.name).toLowerCase();
		if (isInboxMedia(path)) {
			mediaMap.set(path, URL.createObjectURL(file));
		}
	}

	return { rawFiles, mediaMap };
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
					arr.push({ username: e.value, href: e.href || '', timestamp: normTs(e.timestamp || 0) });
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
				timestamp: normTs(sl[0].timestamp || 0),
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
					timestamp: normTs(commentField.timestamp || 0)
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
		// thread_path is already the unique conversation identifier ("inbox/username_hash").
		// Do NOT slice it — that would collapse all conversations to "inbox".
		// Only strip the filename when falling back to the file path.
		const key: string = data.thread_path
			? (data.thread_path as string)
			: path.split('/').slice(0, -1).join('/') || data.title || path;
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
	onProgress?: (loaded: number, total: number, label?: string) => void
): Promise<InstagramData> {
	const { rawFiles, mediaMap } = await readJsonFiles(files, (bytesRead, totalBytes, label) => {
		onProgress?.(bytesRead, totalBytes, label);
	});
	const result = emptyData();
	result.mediaMap = mediaMap;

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
