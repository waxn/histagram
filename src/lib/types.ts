export interface IGParticipant {
	name: string;
}

export interface IGPhoto {
	uri: string;
	creation_timestamp: number;
}

export interface IGReaction {
	reaction: string;
	actor: string;
}

export interface IGShare {
	link?: string;
	share_text?: string;
	original_content_owner?: string;
}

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

export interface ParseResult {
	conversations: IGConversation[];
	myUsername: string;
}
