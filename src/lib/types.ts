// ── Messages ─────────────────────────────────────────────────────────────────

export interface IGParticipant { name: string }
export interface IGPhoto { uri: string; creation_timestamp: number }
export interface IGReaction { reaction: string; actor: string }
export interface IGShare { link?: string; share_text?: string; original_content_owner?: string }

export interface IGMessage {
	sender_name: string;
	timestamp_ms: number;
	content?: string;
	photos?: IGPhoto[];
	videos?: IGPhoto[];
	audio_files?: IGPhoto[];
	gifs?: IGPhoto[];
	reactions?: IGReaction[];
	share?: IGShare;
	type: string;
	is_unsent?: boolean;
	call_duration?: number;
}

export interface IGConversation {
	id: string;
	title: string;
	participants: IGParticipant[];
	messages: IGMessage[];
	thread_type: string;
	is_still_participant: boolean;
	messageCount: number;
	lastMessageTimestamp: number;
	firstMessageTimestamp: number;
}

// ── Profile ──────────────────────────────────────────────────────────────────

export interface IGProfile {
	name: string;
	username: string;
	email: string;
	phone: string;
	bio: string;
	gender: string;
	privateAccount: boolean;
	dateOfBirth?: string;
	profilePicUrl?: string;
}

// ── Social ───────────────────────────────────────────────────────────────────

export interface IGSocialEntry {
	username: string;
	href: string;
	timestamp: number;
}

// ── Content ──────────────────────────────────────────────────────────────────

export type IGContentType = 'photo' | 'video' | 'reel' | 'story' | 'archived';

export interface IGPost {
	uri?: string;
	title: string;
	timestamp: number;
	type: IGContentType;
}

// ── Activity ─────────────────────────────────────────────────────────────────

export interface IGLike {
	ownerUsername: string;
	href: string;
	timestamp: number;
	type: 'post' | 'story' | 'comment';
}

export interface IGComment {
	text: string;
	mediaOwner: string;
	href: string;
	timestamp: number;
}

export interface IGSearch {
	query: string;
	timestamp: number;
}

export interface IGLoginActivity {
	ipAddress: string;
	timestamp: number;
	userAgent: string;
	appName: string;
}

// ── Aggregated ───────────────────────────────────────────────────────────────

export interface InstagramData {
	conversations: IGConversation[];
	myUsername: string;
	profile: IGProfile | null;
	followers: IGSocialEntry[];
	following: IGSocialEntry[];
	blocked: IGSocialEntry[];
	closeFriends: IGSocialEntry[];
	posts: IGPost[];
	stories: IGPost[];
	reels: IGPost[];
	likedPosts: IGLike[];
	likedStories: IGLike[];
	likedComments: IGLike[];
	comments: IGComment[];
	searches: IGSearch[];
	loginActivity: IGLoginActivity[];
	/** URI (lowercased) → blob object URL for images/audio/video */
	mediaMap: Map<string, string>;
}

export function emptyData(): InstagramData {
	return {
		conversations: [],
		myUsername: '',
		profile: null,
		followers: [],
		following: [],
		blocked: [],
		closeFriends: [],
		posts: [],
		stories: [],
		reels: [],
		likedPosts: [],
		likedStories: [],
		likedComments: [],
		comments: [],
		searches: [],
		loginActivity: [],
		mediaMap: new Map()
	};
}
