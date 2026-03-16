<script lang="ts">
	import type { IGPost } from '$lib/types';

	let {
		posts,
		stories,
		reels
	}: {
		posts: IGPost[];
		stories: IGPost[];
		reels: IGPost[];
	} = $props();

	type Tab = 'posts' | 'stories' | 'reels';
	let tab: Tab = $state('posts');
	let search = $state('');

	function currentList(): IGPost[] {
		const lists: Record<Tab, IGPost[]> = { posts, stories, reels };
		return lists[tab];
	}

	const filtered = $derived(() => {
		const q = search.trim().toLowerCase();
		return q
			? currentList().filter((p) => p.title?.toLowerCase().includes(q))
			: currentList();
	});

	function formatDate(ts: number) {
		if (!ts) return '—';
		return new Date(ts * 1000).toLocaleDateString([], {
			year: 'numeric',
			month: 'long',
			day: 'numeric'
		});
	}

	function formatTime(ts: number) {
		if (!ts) return '';
		return new Date(ts * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
	}

	const tabs = $derived([
		{ id: 'posts' as Tab, label: 'Posts', count: posts.length },
		{ id: 'stories' as Tab, label: 'Stories', count: stories.length },
		{ id: 'reels' as Tab, label: 'Reels', count: reels.length }
	]);

	// Group by year
	const grouped = $derived(() => {
		const groups = new Map<string, IGPost[]>();
		for (const post of filtered()) {
			const year = post.timestamp ? new Date(post.timestamp * 1000).getFullYear().toString() : '—';
			if (!groups.has(year)) groups.set(year, []);
			groups.get(year)!.push(post);
		}
		return [...groups.entries()].sort(([a], [b]) => b.localeCompare(a));
	});
</script>

<div class="view">
	<h1 class="page-title">Content</h1>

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

	{#if currentList().length === 0}
		<div class="empty">No {tab} data found.</div>
	{:else}
		<div class="controls">
			<input class="search" type="text" placeholder="Search captions…" bind:value={search} />
			<span class="count">{filtered().length.toLocaleString()} items</span>
		</div>

		{#each grouped() as [year, items]}
			<div class="year-group">
				<div class="year-label">{year} <span class="year-count">({items.length})</span></div>
				<div class="post-grid">
					{#each items as post}
						<div class="post-card">
							<div class="post-thumb">
								{post.type === 'video' || post.type === 'reel' ? '🎥' : '📷'}
							</div>
							<div class="post-info">
								{#if post.title}
									<div class="post-caption">{post.title}</div>
								{:else}
									<div class="post-caption empty-caption">(no caption)</div>
								{/if}
								<div class="post-date">{formatDate(post.timestamp)} {formatTime(post.timestamp)}</div>
								{#if post.uri}
									<div class="post-uri">{post.uri.split('/').at(-1)}</div>
								{/if}
							</div>
						</div>
					{/each}
				</div>
			</div>
		{/each}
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
	.badge { background: #333; padding: 1px 6px; border-radius: 10px; font-size: 11px; }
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

	.year-group { margin-bottom: 28px; }
	.year-label {
		font-size: 14px;
		font-weight: 700;
		color: #888;
		margin-bottom: 12px;
		padding-bottom: 8px;
		border-bottom: 1px solid #222;
	}
	.year-count { font-weight: 400; color: #555; }
	.post-grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
		gap: 10px;
	}
	.post-card {
		background: #111;
		border: 1px solid #222;
		border-radius: 12px;
		padding: 14px;
		display: flex;
		gap: 12px;
		align-items: flex-start;
		transition: border-color 0.15s;
	}
	.post-card:hover { border-color: #333; }
	.post-thumb {
		font-size: 24px;
		flex-shrink: 0;
		width: 40px;
		height: 40px;
		display: flex;
		align-items: center;
		justify-content: center;
		background: #1a1a1a;
		border-radius: 8px;
	}
	.post-info { flex: 1; min-width: 0; }
	.post-caption {
		font-size: 13px;
		color: #e0e0e0;
		line-height: 1.4;
		display: -webkit-box;
		-webkit-line-clamp: 3;
		-webkit-box-orient: vertical;
		overflow: hidden;
		margin-bottom: 6px;
	}
	.post-caption.empty-caption { color: #555; font-style: italic; }
	.post-date { font-size: 11px; color: #555; }
	.post-uri { font-size: 10px; color: #444; margin-top: 2px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
</style>
