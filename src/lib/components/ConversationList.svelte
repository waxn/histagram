<script lang="ts">
	import type { IGConversation } from '$lib/types';

	let {
		conversations,
		selected,
		myUsername,
		onSelect
	}: {
		conversations: IGConversation[];
		selected: IGConversation | null;
		myUsername: string;
		onSelect: (c: IGConversation) => void;
	} = $props();

	let search = $state('');
	let visibleCount = $state(80);

	const filtered = $derived(
		search.trim()
			? conversations.filter((c) => c.title.toLowerCase().includes(search.toLowerCase().trim()))
			: conversations
	);

	// Reset window when search changes
	$effect(() => { const _ = search; visibleCount = 80; });

	const visible = $derived(filtered.slice(0, visibleCount));
	const hasMoreConvs = $derived(filtered.length > visibleCount);

	function formatDate(ts: number) {
		if (!ts) return '';
		const d = new Date(ts);
		const now = new Date();
		const diff = now.getTime() - d.getTime();
		if (diff < 86400000) return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
		if (diff < 604800000) return d.toLocaleDateString([], { weekday: 'short' });
		return d.toLocaleDateString([], { month: 'short', day: 'numeric' });
	}

	function getPreview(c: IGConversation): string {
		const last = c.messages.at(-1);
		if (!last) return '';
		if (last.is_unsent) return '🚫 Message unsent';
		if (last.photos?.length) return '📷 Photo';
		if (last.videos?.length) return '🎥 Video';
		if (last.audio_files?.length) return '🎵 Audio';
		if (last.gifs?.length) return 'GIF';
		if (last.share?.link) return `🔗 ${last.share.share_text || last.share.link}`;
		if (last.call_duration !== undefined) return `📞 Call (${last.call_duration}s)`;
		return last.content || '';
	}

	function isGroup(c: IGConversation) {
		return c.thread_type === 'RegularGroup' || c.participants.length > 2;
	}
</script>

<div class="sidebar">
	<div class="sidebar-header">
		<div class="sidebar-title">Histagram</div>
		{#if myUsername}
			<div class="my-username">@{myUsername}</div>
		{/if}
	</div>

	<div class="search-wrap">
		<input
			class="search-input"
			type="text"
			placeholder="Search conversations…"
			bind:value={search}
		/>
	</div>

	<div class="conv-count">{filtered.length} conversation{filtered.length !== 1 ? 's' : ''}</div>

	<div class="conv-list">
		{#each visible as conv (conv.id)}
			<button
				class="conv-item"
				class:active={selected?.id === conv.id}
				onclick={() => onSelect(conv)}
			>
				<div class="conv-avatar" class:group={isGroup(conv)}>
					{isGroup(conv) ? '👥' : conv.title.slice(0, 1).toUpperCase()}
				</div>
				<div class="conv-info">
					<div class="conv-top">
						<span class="conv-name">{conv.title}</span>
						<span class="conv-time">{formatDate(conv.lastMessageTimestamp)}</span>
					</div>
					<div class="conv-bottom">
						<span class="conv-preview">{getPreview(conv)}</span>
						<span class="conv-badge">{conv.messageCount.toLocaleString()}</span>
					</div>
				</div>
			</button>
		{/each}
		{#if hasMoreConvs}
			<button class="load-more-convs" onclick={() => visibleCount += 80}>
				Show {Math.min(80, filtered.length - visibleCount)} more…
			</button>
		{/if}

		{#if filtered.length === 0}
			<div class="empty">No conversations found</div>
		{/if}
	</div>
</div>

<style>
	.sidebar {
		display: flex;
		flex-direction: column;
		height: 100%;
		background: #111;
		border-right: 1px solid #222;
	}
	.sidebar-header {
		padding: 20px 16px 12px;
		border-bottom: 1px solid #222;
	}
	.sidebar-title {
		font-size: 20px;
		font-weight: 700;
		background: linear-gradient(135deg, #a855f7, #3b82f6);
		-webkit-background-clip: text;
		-webkit-text-fill-color: transparent;
		background-clip: text;
	}
	.my-username {
		font-size: 12px;
		color: #666;
		margin-top: 2px;
	}
	.search-wrap {
		padding: 10px 12px;
	}
	.search-input {
		width: 100%;
		background: #1a1a1a;
		border: 1px solid #333;
		border-radius: 8px;
		padding: 8px 12px;
		color: #f0f0f0;
		font-size: 13px;
		outline: none;
		box-sizing: border-box;
		transition: border-color 0.2s;
	}
	.search-input:focus {
		border-color: #a855f7;
	}
	.search-input::placeholder {
		color: #555;
	}
	.conv-count {
		padding: 0 16px 8px;
		font-size: 11px;
		color: #555;
		text-transform: uppercase;
		letter-spacing: 0.5px;
	}
	.conv-list {
		flex: 1;
		overflow-y: auto;
		scrollbar-width: thin;
		scrollbar-color: #333 transparent;
	}
	.conv-item {
		display: flex;
		align-items: center;
		gap: 10px;
		width: 100%;
		padding: 10px 12px;
		background: none;
		border: none;
		cursor: pointer;
		text-align: left;
		border-bottom: 1px solid #1a1a1a;
		transition: background 0.15s;
		color: inherit;
	}
	.conv-item:hover {
		background: #1a1a1a;
	}
	.conv-item.active {
		background: #1e0a3a;
		border-left: 3px solid #a855f7;
	}
	.conv-avatar {
		width: 40px;
		height: 40px;
		border-radius: 50%;
		background: linear-gradient(135deg, #a855f7, #3b82f6);
		display: flex;
		align-items: center;
		justify-content: center;
		font-size: 16px;
		font-weight: 700;
		color: white;
		flex-shrink: 0;
	}
	.conv-avatar.group {
		font-size: 18px;
	}
	.conv-info {
		flex: 1;
		min-width: 0;
	}
	.conv-top {
		display: flex;
		justify-content: space-between;
		align-items: baseline;
		gap: 4px;
		margin-bottom: 2px;
	}
	.conv-name {
		font-size: 13px;
		font-weight: 600;
		color: #f0f0f0;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.conv-time {
		font-size: 11px;
		color: #555;
		flex-shrink: 0;
	}
	.conv-bottom {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 4px;
	}
	.conv-preview {
		font-size: 12px;
		color: #666;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.conv-badge {
		font-size: 10px;
		background: #2a1a4a;
		color: #a855f7;
		padding: 1px 6px;
		border-radius: 10px;
		flex-shrink: 0;
	}
	.empty {
		padding: 32px 16px;
		text-align: center;
		color: #555;
		font-size: 13px;
	}
	.load-more-convs {
		width: 100%;
		padding: 12px;
		background: none;
		border: none;
		border-top: 1px solid #1a1a1a;
		color: #666;
		font-size: 12px;
		cursor: pointer;
		transition: color 0.15s;
	}
	.load-more-convs:hover { color: #a855f7; }
</style>
