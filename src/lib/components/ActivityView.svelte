<script lang="ts">
	import type { IGComment, IGLike } from '$lib/types';

	let {
		likedPosts,
		likedStories,
		likedComments,
		comments
	}: {
		likedPosts: IGLike[];
		likedStories: IGLike[];
		likedComments: IGLike[];
		comments: IGComment[];
	} = $props();

	type Tab = 'liked_posts' | 'liked_stories' | 'liked_comments' | 'comments';
	let tab: Tab = $state('liked_posts');
	let search = $state('');

	function formatDate(ts: number) {
		if (!ts) return '—';
		return new Date(ts * 1000).toLocaleString([], {
			year: 'numeric',
			month: 'short',
			day: 'numeric',
			hour: '2-digit',
			minute: '2-digit'
		});
	}

	const filteredLikes = $derived(() => {
		const lists: Record<string, IGLike[]> = {
			liked_posts: likedPosts,
			liked_stories: likedStories,
			liked_comments: likedComments
		};
		const list = lists[tab] ?? [];
		const q = search.trim().toLowerCase();
		return q ? list.filter((l) => l.ownerUsername.toLowerCase().includes(q)) : list;
	});

	const filteredComments = $derived(() => {
		const q = search.trim().toLowerCase();
		return q
			? comments.filter(
					(c) =>
						c.text.toLowerCase().includes(q) ||
						c.mediaOwner.toLowerCase().includes(q)
				)
			: comments;
	});

	const tabs = $derived([
		{ id: 'liked_posts' as Tab, label: 'Liked Posts', count: likedPosts.length },
		{ id: 'liked_stories' as Tab, label: 'Liked Stories', count: likedStories.length },
		{ id: 'liked_comments' as Tab, label: 'Liked Comments', count: likedComments.length },
		{ id: 'comments' as Tab, label: 'Your Comments', count: comments.length }
	]);
</script>

<div class="view">
	<h1 class="page-title">Activity</h1>

	<div class="tabs">
		{#each tabs as t}
			<button class="tab" class:active={tab === t.id} onclick={() => { tab = t.id; search = ''; }}>
				{t.label}
				{#if t.count > 0}
					<span class="badge">{t.count.toLocaleString()}</span>
				{/if}
			</button>
		{/each}
	</div>

	<div class="controls">
		<input
			class="search"
			type="text"
			placeholder="Search…"
			bind:value={search}
		/>
		<span class="count">
			{(tab === 'comments' ? filteredComments() : filteredLikes()).length.toLocaleString()} items
		</span>
	</div>

	{#if tab === 'comments'}
		{#if filteredComments().length === 0}
			<div class="empty">No comments data.</div>
		{:else}
			<div class="item-list">
				{#each filteredComments() as c}
					<div class="comment-item">
						<div class="comment-text">{c.text}</div>
						<div class="comment-meta">
							{#if c.mediaOwner}
								<a
									class="owner-link"
									href={c.href || `https://instagram.com/${c.mediaOwner}`}
									target="_blank"
									rel="noopener"
								>on @{c.mediaOwner}'s post</a>
							{/if}
							{#if c.timestamp}
								<span class="date">{formatDate(c.timestamp)}</span>
							{/if}
						</div>
					</div>
				{/each}
			</div>
		{/if}
	{:else}
		{#if filteredLikes().length === 0}
			<div class="empty">No data for this section.</div>
		{:else}
			<div class="item-list">
				{#each filteredLikes() as like}
					<div class="like-item">
						<div class="like-icon">❤️</div>
						<div class="like-info">
							<a
								class="like-owner"
								href={like.href || `https://instagram.com/${like.ownerUsername}`}
								target="_blank"
								rel="noopener"
							>
								{like.ownerUsername || 'Unknown'}
							</a>
							{#if like.timestamp}
								<span class="date">{formatDate(like.timestamp)}</span>
							{/if}
						</div>
						{#if like.href}
							<a class="open-link" href={like.href} target="_blank" rel="noopener" title="Open post">↗</a>
						{/if}
					</div>
				{/each}
			</div>
		{/if}
	{/if}
</div>

<style>
	.view {
		padding: 28px 36px;
		overflow-y: auto;
		height: 100%;
		box-sizing: border-box;
		scrollbar-width: thin;
		scrollbar-color: #333 transparent;
	}
	.page-title { font-size: 22px; font-weight: 700; color: #f0f0f0; margin: 0 0 20px; }
	.tabs { display: flex; gap: 4px; margin-bottom: 20px; flex-wrap: wrap; }
	.tab {
		padding: 7px 14px;
		background: #1a1a1a;
		border: 1px solid #333;
		border-radius: 20px;
		color: #888;
		font-size: 13px;
		cursor: pointer;
		display: flex;
		align-items: center;
		gap: 6px;
		transition: all 0.15s;
	}
	.tab:hover { border-color: #a855f7; color: #ccc; }
	.tab.active { background: #2a1a4a; border-color: #a855f7; color: #a855f7; }
	.badge {
		background: #333;
		padding: 1px 6px;
		border-radius: 10px;
		font-size: 11px;
	}
	.tab.active .badge { background: #3d2060; }
	.controls { display: flex; align-items: center; gap: 12px; margin-bottom: 16px; }
	.search {
		background: #1a1a1a;
		border: 1px solid #333;
		border-radius: 8px;
		padding: 8px 14px;
		color: #f0f0f0;
		font-size: 13px;
		outline: none;
		width: 260px;
		transition: border-color 0.2s;
	}
	.search:focus { border-color: #a855f7; }
	.search::placeholder { color: #555; }
	.count { font-size: 12px; color: #555; }
	.empty { color: #555; font-size: 14px; padding: 24px 0; }
	.item-list { display: flex; flex-direction: column; gap: 2px; }

	.like-item {
		display: flex;
		align-items: center;
		gap: 12px;
		padding: 10px 14px;
		background: #111;
		border-radius: 10px;
		transition: background 0.15s;
	}
	.like-item:hover { background: #161616; }
	.like-icon { font-size: 16px; flex-shrink: 0; }
	.like-info { flex: 1; display: flex; align-items: center; gap: 12px; min-width: 0; }
	.like-owner {
		font-size: 14px;
		font-weight: 500;
		color: #e0e0e0;
		text-decoration: none;
	}
	.like-owner:hover { color: #a855f7; }
	.date { font-size: 12px; color: #555; flex-shrink: 0; }
	.open-link {
		color: #555;
		text-decoration: none;
		font-size: 14px;
		padding: 4px 8px;
		border-radius: 6px;
		transition: color 0.15s;
		flex-shrink: 0;
	}
	.open-link:hover { color: #a855f7; }

	.comment-item {
		padding: 12px 16px;
		background: #111;
		border-radius: 10px;
		display: flex;
		flex-direction: column;
		gap: 6px;
		transition: background 0.15s;
	}
	.comment-item:hover { background: #161616; }
	.comment-text {
		font-size: 14px;
		color: #e0e0e0;
		line-height: 1.5;
		word-break: break-word;
	}
	.comment-meta { display: flex; gap: 12px; align-items: center; flex-wrap: wrap; }
	.owner-link {
		font-size: 12px;
		color: #a855f7;
		text-decoration: none;
	}
	.owner-link:hover { text-decoration: underline; }
</style>
