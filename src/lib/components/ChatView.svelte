<script lang="ts">
	import type { IGConversation, IGMessage } from '$lib/types';
	import { tick } from 'svelte';

	let {
		conversation,
		myUsername
	}: {
		conversation: IGConversation;
		myUsername: string;
	} = $props();

	let searchQuery = $state('');
	let searchMatches: number[] = $state([]);
	let searchIdx = $state(0);
	let messagesEl: HTMLDivElement;

	// Group messages by date
	const grouped = $derived.by(() => {
		const groups: { date: string; messages: IGMessage[] }[] = [];
		let currentDate = '';
		let currentGroup: IGMessage[] = [];

		for (const msg of conversation.messages) {
			const d = new Date(msg.timestamp_ms);
			const dateStr = d.toLocaleDateString([], {
				weekday: 'long',
				year: 'numeric',
				month: 'long',
				day: 'numeric'
			});
			if (dateStr !== currentDate) {
				if (currentGroup.length) groups.push({ date: currentDate, messages: currentGroup });
				currentDate = dateStr;
				currentGroup = [msg];
			} else {
				currentGroup.push(msg);
			}
		}
		if (currentGroup.length) groups.push({ date: currentDate, messages: currentGroup });
		return groups;
	});

	// Flat index for search matching
	const flatMessages = $derived(conversation.messages);

	$effect(() => {
		// When conversation changes, scroll to bottom
		const _ = conversation.id;
		tick().then(() => {
			if (messagesEl) messagesEl.scrollTop = messagesEl.scrollHeight;
		});
	});

	$effect(() => {
		const q = searchQuery.trim().toLowerCase();
		if (!q) {
			searchMatches = [];
			searchIdx = 0;
			return;
		}
		const matches: number[] = [];
		for (let i = 0; i < flatMessages.length; i++) {
			if (flatMessages[i].content?.toLowerCase().includes(q)) matches.push(i);
		}
		searchMatches = matches;
		searchIdx = matches.length > 0 ? 0 : -1;
		if (matches.length > 0) scrollToMatch(0);
	});

	function scrollToMatch(idx: number) {
		tick().then(() => {
			const el = messagesEl?.querySelector(`[data-msgidx="${searchMatches[idx]}"]`);
			el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
		});
	}

	function nextMatch() {
		if (!searchMatches.length) return;
		searchIdx = (searchIdx + 1) % searchMatches.length;
		scrollToMatch(searchIdx);
	}

	function prevMatch() {
		if (!searchMatches.length) return;
		searchIdx = (searchIdx - 1 + searchMatches.length) % searchMatches.length;
		scrollToMatch(searchIdx);
	}

	function highlight(text: string, query: string): string {
		if (!query.trim()) return escHtml(text);
		const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
		return escHtml(text).replace(
			new RegExp(escaped, 'gi'),
			(m) => `<mark>${m}</mark>`
		);
	}

	function escHtml(s: string) {
		return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
	}

	function formatTime(ts: number) {
		return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
	}

	function isMine(msg: IGMessage) {
		return msg.sender_name === myUsername;
	}

	// Build a message-to-flat-index map for quick lookup
	const msgToIndex = $derived.by(() => {
		const map = new Map<IGMessage, number>();
		flatMessages.forEach((m, i) => map.set(m, i));
		return map;
	});

	function isHighlighted(msg: IGMessage): boolean {
		const idx = msgToIndex.get(msg);
		return idx !== undefined && searchMatches.includes(idx);
	}

	function isActiveMatch(msg: IGMessage): boolean {
		const idx = msgToIndex.get(msg);
		return idx !== undefined && searchMatches[searchIdx] === idx;
	}

	function getDataIdx(msg: IGMessage): number {
		return msgToIndex.get(msg) ?? -1;
	}

	// Color palette for senders in group chats
	const senderColors = [
		'#a855f7', '#3b82f6', '#10b981', '#f59e0b', '#ef4444',
		'#ec4899', '#14b8a6', '#f97316', '#8b5cf6', '#06b6d4'
	];
	const colorMap = $derived.by(() => {
		const map = new Map<string, string>();
		let i = 0;
		for (const p of conversation.participants) {
			if (p.name !== myUsername) {
				map.set(p.name, senderColors[i % senderColors.length]);
				i++;
			}
		}
		return map;
	});

	function senderColor(name: string): string {
		return colorMap.get(name) ?? '#888';
	}
</script>

<div class="chat-container">
	<div class="chat-header">
		<div class="chat-title">
			<span class="chat-name">{conversation.title}</span>
			<span class="chat-meta">
				{conversation.participants.length} participant{conversation.participants.length !== 1 ? 's' : ''}
				· {conversation.messageCount.toLocaleString()} messages
			</span>
		</div>
		<div class="search-box">
			<input
				class="search-input"
				type="text"
				placeholder="Search messages…"
				bind:value={searchQuery}
				onkeydown={(e) => {
					if (e.key === 'Enter') e.shiftKey ? prevMatch() : nextMatch();
					if (e.key === 'Escape') searchQuery = '';
				}}
			/>
			{#if searchMatches.length > 0}
				<span class="match-count">{searchIdx + 1}/{searchMatches.length}</span>
				<button class="nav-btn" onclick={prevMatch} title="Previous">↑</button>
				<button class="nav-btn" onclick={nextMatch} title="Next">↓</button>
			{:else if searchQuery.trim()}
				<span class="match-count no-match">0 results</span>
			{/if}
		</div>
	</div>

	<div class="messages" bind:this={messagesEl}>
		{#each grouped as group}
			<div class="date-divider">{group.date}</div>

			{#each group.messages as msg}
				{@const mine = isMine(msg)}
				{@const msgIdx = getDataIdx(msg)}
				<div
					class="msg-row"
					class:mine
					class:highlighted={isHighlighted(msg)}
					class:active-match={isActiveMatch(msg)}
					data-msgidx={msgIdx}
				>
					{#if !mine}
						<div class="msg-sender-label" style="color: {senderColor(msg.sender_name)}">
							{msg.sender_name}
						</div>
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
										<div class="media-placeholder photo">
											📷 <span>{photo.uri.split('/').at(-1)}</span>
										</div>
									{/each}
								</div>
							{/if}

							{#if msg.videos?.length}
								<div class="media-list">
									{#each msg.videos as vid}
										<div class="media-placeholder video">
											🎥 <span>{vid.uri.split('/').at(-1)}</span>
										</div>
									{/each}
								</div>
							{/if}

							{#if msg.audio_files?.length}
								<div class="media-list">
									{#each msg.audio_files as aud}
										<div class="media-placeholder audio">
											🎵 <span>Voice message</span>
										</div>
									{/each}
								</div>
							{/if}

							{#if msg.gifs?.length}
								<div class="media-placeholder gif">GIF</div>
							{/if}

							{#if msg.share}
								<div class="share-card">
									{#if msg.share.link}
										<div class="share-link">🔗 {msg.share.share_text || msg.share.link}</div>
									{/if}
								</div>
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
	.chat-container {
		display: flex;
		flex-direction: column;
		height: 100%;
		background: #0d0d0d;
	}
	.chat-header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 14px 20px;
		border-bottom: 1px solid #222;
		background: #111;
		gap: 16px;
		flex-shrink: 0;
	}
	.chat-title {
		display: flex;
		flex-direction: column;
		gap: 2px;
	}
	.chat-name {
		font-size: 16px;
		font-weight: 700;
		color: #f0f0f0;
	}
	.chat-meta {
		font-size: 11px;
		color: #555;
	}
	.search-box {
		display: flex;
		align-items: center;
		gap: 6px;
	}
	.search-input {
		background: #1a1a1a;
		border: 1px solid #333;
		border-radius: 8px;
		padding: 6px 12px;
		color: #f0f0f0;
		font-size: 13px;
		outline: none;
		width: 200px;
		transition: border-color 0.2s;
	}
	.search-input:focus {
		border-color: #a855f7;
	}
	.search-input::placeholder {
		color: #555;
	}
	.match-count {
		font-size: 12px;
		color: #888;
		white-space: nowrap;
	}
	.match-count.no-match {
		color: #ef4444;
	}
	.nav-btn {
		background: #1a1a1a;
		border: 1px solid #333;
		color: #888;
		width: 28px;
		height: 28px;
		border-radius: 6px;
		cursor: pointer;
		font-size: 13px;
		display: flex;
		align-items: center;
		justify-content: center;
		transition: border-color 0.2s, color 0.2s;
	}
	.nav-btn:hover {
		border-color: #a855f7;
		color: #a855f7;
	}
	.messages {
		flex: 1;
		overflow-y: auto;
		padding: 16px 20px;
		display: flex;
		flex-direction: column;
		gap: 2px;
		scrollbar-width: thin;
		scrollbar-color: #333 transparent;
	}
	.date-divider {
		text-align: center;
		font-size: 11px;
		color: #555;
		padding: 16px 0 8px;
		position: relative;
	}
	.date-divider::before,
	.date-divider::after {
		content: '';
		position: absolute;
		top: 50%;
		width: calc(50% - 80px);
		height: 1px;
		background: #222;
	}
	.date-divider::before {
		left: 0;
	}
	.date-divider::after {
		right: 0;
	}
	.msg-row {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		margin-bottom: 4px;
	}
	.msg-row.mine {
		align-items: flex-end;
	}
	.msg-sender-label {
		font-size: 11px;
		font-weight: 600;
		margin-bottom: 3px;
		margin-left: 12px;
	}
	.bubble-wrap {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		max-width: min(520px, 72%);
	}
	.bubble-wrap.mine {
		align-items: flex-end;
	}
	.bubble {
		background: #1e1e1e;
		border-radius: 18px 18px 18px 4px;
		padding: 8px 14px;
		position: relative;
	}
	.bubble.mine {
		background: #3b2a6e;
		border-radius: 18px 18px 4px 18px;
	}
	.bubble.unsent {
		opacity: 0.5;
		font-style: italic;
	}

	/* Search highlighting */
	:global(.bubble mark) {
		background: #a855f7;
		color: white;
		border-radius: 2px;
		padding: 0 1px;
	}
	.msg-row.highlighted .bubble {
		outline: 1px solid #a855f766;
	}
	.msg-row.active-match .bubble {
		outline: 2px solid #a855f7;
	}

	.msg-text {
		margin: 0;
		font-size: 14px;
		color: #e8e8e8;
		line-height: 1.5;
		white-space: pre-wrap;
		word-break: break-word;
	}
	.msg-time {
		display: block;
		font-size: 10px;
		color: #555;
		margin-top: 4px;
		text-align: right;
	}
	.unsent-label {
		font-size: 13px;
		color: #666;
		font-style: italic;
	}
	.media-list {
		display: flex;
		flex-direction: column;
		gap: 4px;
		margin-top: 4px;
	}
	.media-placeholder {
		display: flex;
		align-items: center;
		gap: 8px;
		background: #0d0d0d;
		border-radius: 8px;
		padding: 8px 12px;
		font-size: 12px;
		color: #666;
	}
	.media-placeholder span {
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
		max-width: 200px;
	}
	.media-placeholder.photo { border-left: 3px solid #3b82f6; }
	.media-placeholder.video { border-left: 3px solid #ef4444; }
	.media-placeholder.audio { border-left: 3px solid #10b981; }
	.media-placeholder.gif { border-left: 3px solid #f59e0b; }
	.share-card {
		margin-top: 6px;
		border-left: 3px solid #a855f7;
		padding-left: 8px;
	}
	.share-link {
		font-size: 12px;
		color: #a855f7;
		word-break: break-all;
	}
	.call-info {
		font-size: 13px;
		color: #888;
	}
	.reactions {
		display: flex;
		gap: 4px;
		margin-top: 4px;
		flex-wrap: wrap;
	}
	.reactions.mine {
		justify-content: flex-end;
	}
	.reaction {
		background: #1a1a1a;
		border: 1px solid #333;
		border-radius: 12px;
		padding: 2px 7px;
		font-size: 14px;
		cursor: default;
	}
</style>
