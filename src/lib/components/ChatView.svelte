<script lang="ts">
	import type { IGConversation, IGMessage } from '$lib/types';
	import { tick } from 'svelte';

	let {
		conversation,
		myUsername,
		jumpToIdx = undefined,
		mediaMap = new Map()
	}: {
		conversation: IGConversation;
		myUsername: string;
		jumpToIdx?: number;
		mediaMap?: Map<string, string>;
	} = $props();

	const WINDOW = 120;

	// If jumpToIdx is set, open the window around that message; else show tail
	let windowStart = $state(
		jumpToIdx !== undefined
			? Math.max(0, jumpToIdx - 40)
			: Math.max(0, conversation.messages.length - WINDOW)
	);
	let messagesEl: HTMLDivElement;
	let searchQuery = $state('');
	let searchMatches: number[] = $state([]);
	let searchIdx = $state(0);
	let searching = $state(false);
	let searchTimer: ReturnType<typeof setTimeout>;

	// Reset window + scroll on conversation change
	$effect(() => {
		const _ = conversation.id;
		windowStart = jumpToIdx !== undefined
			? Math.max(0, jumpToIdx - 40)
			: Math.max(0, conversation.messages.length - WINDOW);
		searchQuery = '';
		tick().then(() => {
			if (!messagesEl) return;
			if (jumpToIdx !== undefined) {
				const el = messagesEl.querySelector(`[data-msgidx="${jumpToIdx}"]`);
				el?.scrollIntoView({ block: 'center' });
			} else {
				messagesEl.scrollTop = messagesEl.scrollHeight;
			}
		});
	});

	const visibleMsgs = $derived(conversation.messages.slice(windowStart));
	const hasMore = $derived(windowStart > 0);

	function loadMore() {
		if (windowStart === 0) return;
		const prevScrollHeight = messagesEl.scrollHeight;
		windowStart = Math.max(0, windowStart - WINDOW);
		tick().then(() => {
			if (messagesEl) messagesEl.scrollTop = messagesEl.scrollHeight - prevScrollHeight;
		});
	}

	// Group visible messages by date
	const grouped = $derived.by(() => {
		const groups: { date: string; messages: IGMessage[] }[] = [];
		let curDate = '';
		let curGroup: IGMessage[] = [];
		for (const msg of visibleMsgs) {
			const d = new Date(msg.timestamp_ms);
			const ds = d.toLocaleDateString([], { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
			if (ds !== curDate) {
				if (curGroup.length) groups.push({ date: curDate, messages: curGroup });
				curDate = ds;
				curGroup = [msg];
			} else {
				curGroup.push(msg);
			}
		}
		if (curGroup.length) groups.push({ date: curDate, messages: curGroup });
		return groups;
	});

	// Debounced in-chat search across ALL messages
	$effect(() => {
		const q = searchQuery.trim().toLowerCase();
		clearTimeout(searchTimer);
		if (!q) { searchMatches = []; searchIdx = 0; searching = false; return; }
		searching = true;
		searchTimer = setTimeout(() => {
			const matches: number[] = [];
			for (let i = 0; i < conversation.messages.length; i++) {
				if (conversation.messages[i].content?.toLowerCase().includes(q)) matches.push(i);
			}
			searchMatches = matches;
			searchIdx = matches.length > 0 ? 0 : -1;
			searching = false;
			if (matches.length > 0) jumpToMatch(0);
		}, 200);
	});

	function jumpToMatch(idx: number) {
		const msgIdx = searchMatches[idx];
		// Expand window to include the match if needed
		if (msgIdx < windowStart || msgIdx >= windowStart + visibleMsgs.length) {
			windowStart = Math.max(0, msgIdx - Math.floor(WINDOW / 2));
		}
		tick().then(() => {
			const el = messagesEl?.querySelector(`[data-msgidx="${msgIdx}"]`);
			el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
		});
	}

	function nextMatch() {
		if (!searchMatches.length) return;
		searchIdx = (searchIdx + 1) % searchMatches.length;
		jumpToMatch(searchIdx);
	}
	function prevMatch() {
		if (!searchMatches.length) return;
		searchIdx = (searchIdx - 1 + searchMatches.length) % searchMatches.length;
		jumpToMatch(searchIdx);
	}

	function highlight(text: string, query: string): string {
		if (!query.trim()) return escHtml(text);
		const esc = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
		return escHtml(text).replace(new RegExp(esc, 'gi'), (m) => `<mark>${m}</mark>`);
	}
	function escHtml(s: string) {
		return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
	}
	function formatTime(ts: number) {
		return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
	}
	function isMine(msg: IGMessage) {
		return !!myUsername && msg.sender_name === myUsername;
	}

	// Map message index (in full array) → visible/highlighted state
	function getMsgAbsoluteIdx(msg: IGMessage): number {
		// windowStart + position in visibleMsgs
		return windowStart + visibleMsgs.indexOf(msg);
	}

	function resolveMedia(uri: string): string | undefined {
		return mediaMap.get(uri.toLowerCase());
	}

	const senderColors = ['#a855f7','#3b82f6','#10b981','#f59e0b','#ef4444','#ec4899','#14b8a6','#f97316'];
	const colorMap = $derived.by(() => {
		const map = new Map<string, string>();
		let i = 0;
		for (const p of conversation.participants) {
			if (p.name !== myUsername) { map.set(p.name, senderColors[i % senderColors.length]); i++; }
		}
		return map;
	});
	const senderColor = (name: string) => colorMap.get(name) ?? '#888';
</script>

<div class="chat-container">
	<div class="chat-header">
		<div class="chat-title">
			<span class="chat-name">{conversation.title}</span>
			<span class="chat-meta">
				{conversation.participants.length} participants · {conversation.messageCount.toLocaleString()} messages
			</span>
		</div>
		<div class="search-box">
			<input
				class="search-input"
				type="text"
				placeholder="Search in chat…"
				bind:value={searchQuery}
				onkeydown={(e) => {
					if (e.key === 'Enter') e.shiftKey ? prevMatch() : nextMatch();
					if (e.key === 'Escape') searchQuery = '';
				}}
			/>
			{#if searching}
				<span class="srch-spinner"></span>
			{:else if searchMatches.length > 0}
				<span class="match-count">{searchIdx + 1}/{searchMatches.length}</span>
				<button class="nav-btn" onclick={prevMatch}>↑</button>
				<button class="nav-btn" onclick={nextMatch}>↓</button>
			{:else if searchQuery.trim()}
				<span class="match-count no-match">0 results</span>
			{/if}
		</div>
	</div>

	<div class="messages" bind:this={messagesEl}>
		{#if hasMore}
			<button class="load-more" onclick={loadMore}>
				↑ Load {windowStart} older messages
			</button>
		{/if}

		{#each grouped as group}
			<div class="date-divider">{group.date}</div>
			{#each group.messages as msg}
				{@const mine = isMine(msg)}
				{@const absIdx = windowStart + visibleMsgs.indexOf(msg)}
				{@const isMatch = searchMatches.includes(absIdx)}
				{@const isActive = searchMatches[searchIdx] === absIdx}
				<div
					class="msg-row"
					class:mine
					class:highlighted={isMatch}
					class:active-match={isActive}
					data-msgidx={absIdx}
				>
					{#if !mine}
						<div class="msg-sender-label" style="color:{senderColor(msg.sender_name)}">{msg.sender_name}</div>
					{/if}
					<div class="bubble-wrap" class:mine>
						<div class="bubble" class:mine class:unsent={msg.is_unsent}>
							{#if msg.is_unsent}
								<span class="unsent-label">Message unsent</span>
							{:else if msg.content}
								<!-- eslint-disable-next-line svelte/no-at-html-tags -->
								<p class="msg-text">{@html highlight(msg.content, searchQuery)}</p>
							{/if}
							{#if msg.photos?.length}
								<div class="media-list">
									{#each msg.photos as photo}
										{@const src = resolveMedia(photo.uri)}
										{#if src}
											<img class="msg-img" {src} alt="" loading="lazy" />
										{:else}
											<div class="media-placeholder photo">📷 <span>{photo.uri.split('/').at(-1)}</span></div>
										{/if}
									{/each}
								</div>
							{/if}
							{#if msg.videos?.length}
								<div class="media-list">
									{#each msg.videos as vid}
										{@const src = resolveMedia(vid.uri)}
										{#if src}
											<!-- svelte-ignore a11y_media_has_caption -->
											<video class="msg-video" {src} controls></video>
										{:else}
											<div class="media-placeholder video">🎥 <span>{vid.uri.split('/').at(-1)}</span></div>
										{/if}
									{/each}
								</div>
							{/if}
							{#if msg.audio_files?.length}
								{#each msg.audio_files as af}
									{@const src = resolveMedia(af.uri)}
									{#if src}
										<audio class="msg-audio" {src} controls></audio>
									{:else}
										<div class="media-placeholder audio">🎵 <span>Voice message</span></div>
									{/if}
								{/each}
							{/if}
							{#if msg.gifs?.length}
								<div class="media-placeholder gif">GIF</div>
							{/if}
							{#if msg.share?.link || msg.share?.share_text}
								<div class="share-card">🔗 {msg.share.share_text || msg.share.link}</div>
							{/if}
							{#if msg.call_duration !== undefined}
								<div class="call-info">📞 Call · {msg.call_duration}s</div>
							{/if}
							<span class="msg-time">{formatTime(msg.timestamp_ms)}</span>
						</div>
						{#if msg.reactions?.length}
							<div class="reactions" class:mine>
								{#each msg.reactions as r}
									<span class="reaction" title={r.actor}>{r.reaction}</span>
								{/each}
							</div>
						{/if}
					</div>
				</div>
			{/each}
		{/each}
	</div>
</div>

<style>
	.chat-container { display: flex; flex-direction: column; height: 100%; background: #000; }
	.chat-header {
		display: flex; align-items: center; justify-content: space-between;
		padding: 12px 20px; border-bottom: 1px solid #1a1a1a; background: #0a0a0a;
		gap: 16px; flex-shrink: 0;
	}
	.chat-title { display: flex; flex-direction: column; gap: 2px; }
	.chat-name { font-size: 16px; font-weight: 700; color: #f5f5f5; }
	.chat-meta { font-size: 11px; color: #737373; }
	.search-box { display: flex; align-items: center; gap: 6px; }
	.search-input {
		background: #1c1c1c; border: 1px solid #262626; border-radius: 10px;
		padding: 6px 12px; color: #f5f5f5; font-size: 13px; outline: none;
		width: 200px; transition: border-color 0.15s;
	}
	.search-input:focus { border-color: #3797f0; }
	.search-input::placeholder { color: #737373; }
	.match-count { font-size: 12px; color: #888; white-space: nowrap; }
	.match-count.no-match { color: #ef4444; }
	.nav-btn {
		background: #1c1c1c; border: 1px solid #262626; color: #737373;
		width: 28px; height: 28px; border-radius: 6px; cursor: pointer;
		font-size: 13px; display: flex; align-items: center; justify-content: center;
		transition: border-color 0.15s, color 0.15s;
	}
	.nav-btn:hover { border-color: #3797f0; color: #3797f0; }
	.srch-spinner {
		width: 14px; height: 14px;
		border: 2px solid #262626; border-top-color: #3797f0;
		border-radius: 50%; animation: spin 0.7s linear infinite; flex-shrink: 0;
	}
	@keyframes spin { to { transform: rotate(360deg); } }

	.messages {
		flex: 1; overflow-y: auto; padding: 16px 20px;
		display: flex; flex-direction: column; gap: 2px;
		scrollbar-width: thin; scrollbar-color: #262626 transparent;
	}

	.load-more {
		align-self: center; margin-bottom: 12px;
		background: #1c1c1c; border: 1px solid #262626; border-radius: 20px;
		color: #737373; font-size: 12px; padding: 6px 16px;
		cursor: pointer; transition: all 0.15s;
	}
	.load-more:hover { border-color: #3797f0; color: #3797f0; }

	.date-divider {
		text-align: center; font-size: 11px; color: #737373;
		padding: 16px 0 8px; position: relative;
	}
	.date-divider::before, .date-divider::after {
		content: ''; position: absolute; top: 50%;
		width: calc(50% - 80px); height: 1px; background: #1a1a1a;
	}
	.date-divider::before { left: 0; }
	.date-divider::after { right: 0; }

	.msg-row { display: flex; flex-direction: column; align-items: flex-start; margin-bottom: 4px; }
	.msg-row.mine { align-items: flex-end; }
	.msg-sender-label { font-size: 11px; font-weight: 600; margin-bottom: 3px; margin-left: 12px; }
	.bubble-wrap { display: flex; flex-direction: column; align-items: flex-start; max-width: min(520px, 72%); }
	.bubble-wrap.mine { align-items: flex-end; }
	.bubble {
		background: #262626; border-radius: 20px 20px 20px 5px; padding: 8px 14px;
	}
	.bubble.mine { background: #3797f0; border-radius: 20px 20px 5px 20px; }
	.bubble.unsent { opacity: 0.5; font-style: italic; }

	:global(.bubble mark) { background: rgba(55,151,240,0.3); color: #fff; border-radius: 2px; padding: 0 1px; }
	.msg-row.highlighted .bubble { outline: 1px solid rgba(55,151,240,0.4); }
	.msg-row.active-match .bubble { outline: 2px solid #3797f0; }

	.msg-text { margin: 0; font-size: 14px; color: #f5f5f5; line-height: 1.5; white-space: pre-wrap; word-break: break-word; }
	.msg-time { display: block; font-size: 10px; color: rgba(255,255,255,0.4); margin-top: 4px; text-align: right; }
	.unsent-label { font-size: 13px; color: #666; font-style: italic; }
	.media-list { display: flex; flex-direction: column; gap: 4px; margin-top: 4px; }
	.media-placeholder {
		display: flex; align-items: center; gap: 8px; background: #1c1c1c;
		border-radius: 8px; padding: 8px 12px; font-size: 12px; color: #a8a8a8;
	}
	.media-placeholder span { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 200px; }
	.media-placeholder.photo { border-left: 3px solid #3797f0; }
	.media-placeholder.video { border-left: 3px solid #3797f0; }
	.media-placeholder.audio { border-left: 3px solid #3797f0; }
	.media-placeholder.gif { border-left: 3px solid #3797f0; }
	.msg-img { max-width: 280px; max-height: 320px; border-radius: 10px; display: block; margin-top: 4px; cursor: zoom-in; object-fit: cover; }
	.msg-video { max-width: 320px; border-radius: 10px; display: block; margin-top: 4px; }
	.msg-audio { display: block; margin-top: 6px; width: 260px; height: 36px; accent-color: #3797f0; }
	.share-card { font-size: 12px; color: #3797f0; margin-top: 4px; padding-left: 8px; border-left: 3px solid #3797f0; word-break: break-all; }
	.call-info { font-size: 13px; color: #a8a8a8; }
	.reactions { display: flex; gap: 4px; margin-top: 4px; flex-wrap: wrap; }
	.reactions.mine { justify-content: flex-end; }
	.reaction { background: #1c1c1c; border: 1px solid #262626; border-radius: 12px; padding: 2px 7px; font-size: 14px; }
</style>
