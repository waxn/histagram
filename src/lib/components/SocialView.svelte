<script lang="ts">
	import type { IGSocialEntry } from '$lib/types';

	let {
		followers,
		following,
		blocked,
		closeFriends
	}: {
		followers: IGSocialEntry[];
		following: IGSocialEntry[];
		blocked: IGSocialEntry[];
		closeFriends: IGSocialEntry[];
	} = $props();

	type Tab = 'followers' | 'following' | 'blocked' | 'close' | 'analysis';
	let tab: Tab = $state('followers');
	let search = $state('');

	const followerSet = $derived(new Set(followers.map((f) => f.username)));
	const followingSet = $derived(new Set(following.map((f) => f.username)));

	const notFollowingBack = $derived(following.filter((f) => !followerSet.has(f.username)));
	const youDontFollowBack = $derived(followers.filter((f) => !followingSet.has(f.username)));
	const mutuals = $derived(following.filter((f) => followerSet.has(f.username)));

	function currentList(): IGSocialEntry[] {
		const lists: Record<Tab, IGSocialEntry[]> = {
			followers,
			following,
			blocked,
			close: closeFriends,
			analysis: []
		};
		return lists[tab];
	}

	const filtered = $derived(() => {
		const q = search.trim().toLowerCase();
		if (!q) return currentList();
		return currentList().filter((e) => e.username.toLowerCase().includes(q));
	});

	function formatDate(ts: number) {
		if (!ts) return '—';
		return new Date(ts * 1000).toLocaleDateString([], {
			year: 'numeric',
			month: 'short',
			day: 'numeric'
		});
	}

	const tabs: { id: Tab; label: string; count?: number }[] = $derived([
		{ id: 'followers', label: 'Followers', count: followers.length },
		{ id: 'following', label: 'Following', count: following.length },
		{ id: 'blocked', label: 'Blocked', count: blocked.length },
		{ id: 'close', label: 'Close Friends', count: closeFriends.length },
		{ id: 'analysis', label: 'Analysis' }
	]);
</script>

<div class="view">
	<h1 class="page-title">Social</h1>

	<div class="tabs">
		{#each tabs as t}
			<button class="tab" class:active={tab === t.id} onclick={() => { tab = t.id; search = ''; }}>
				{t.label}
				{#if t.count !== undefined && t.count > 0}
					<span class="badge">{t.count.toLocaleString()}</span>
				{/if}
			</button>
		{/each}
	</div>

	{#if tab === 'analysis'}
		<div class="analysis">
			<div class="stat-cards">
				<div class="stat-card">
					<div class="stat-val">{followers.length.toLocaleString()}</div>
					<div class="stat-lbl">Followers</div>
				</div>
				<div class="stat-card">
					<div class="stat-val">{following.length.toLocaleString()}</div>
					<div class="stat-lbl">Following</div>
				</div>
				<div class="stat-card accent">
					<div class="stat-val">{mutuals.length.toLocaleString()}</div>
					<div class="stat-lbl">Mutuals</div>
				</div>
				<div class="stat-card warn">
					<div class="stat-val">{notFollowingBack.length.toLocaleString()}</div>
					<div class="stat-lbl">You follow, they don't</div>
				</div>
				<div class="stat-card">
					<div class="stat-val">{youDontFollowBack.length.toLocaleString()}</div>
					<div class="stat-lbl">They follow, you don't</div>
				</div>
				{#if blocked.length > 0}
					<div class="stat-card">
						<div class="stat-val">{blocked.length.toLocaleString()}</div>
						<div class="stat-lbl">Blocked</div>
					</div>
				{/if}
			</div>

			{#if notFollowingBack.length > 0}
				<div class="analysis-section">
					<h3>You follow but they don't follow back ({notFollowingBack.length})</h3>
					<div class="user-grid">
						{#each notFollowingBack.slice(0, 100) as u}
							<a class="user-chip" href={u.href || `https://instagram.com/${u.username}`} target="_blank" rel="noopener">
								{u.username}
							</a>
						{/each}
						{#if notFollowingBack.length > 100}
							<span class="more">+{notFollowingBack.length - 100} more</span>
						{/if}
					</div>
				</div>
			{/if}

			{#if youDontFollowBack.length > 0}
				<div class="analysis-section">
					<h3>They follow you but you don't follow back ({youDontFollowBack.length})</h3>
					<div class="user-grid">
						{#each youDontFollowBack.slice(0, 100) as u}
							<a class="user-chip" href={u.href || `https://instagram.com/${u.username}`} target="_blank" rel="noopener">
								{u.username}
							</a>
						{/each}
						{#if youDontFollowBack.length > 100}
							<span class="more">+{youDontFollowBack.length - 100} more</span>
						{/if}
					</div>
				</div>
			{/if}
		</div>
	{:else}
		<div class="list-controls">
			<input
				class="search"
				type="text"
				placeholder="Search usernames…"
				bind:value={search}
			/>
			<span class="count">{filtered().length.toLocaleString()} accounts</span>
		</div>

		{#if filtered().length === 0}
			<div class="empty">
				{currentList().length === 0 ? 'No data for this section.' : 'No results.'}
			</div>
		{:else}
			<div class="user-list">
				{#each filtered() as entry}
					<div class="user-row">
						<div class="user-avatar">{entry.username.slice(0, 1).toUpperCase()}</div>
						<div class="user-info">
							<a
								class="user-name"
								href={entry.href || `https://instagram.com/${entry.username}`}
								target="_blank"
								rel="noopener"
							>
								{entry.username}
							</a>
							{#if tab === 'followers' || tab === 'following'}
								<div class="user-meta">
									{#if tab === 'following' && !followerSet.has(entry.username)}
										<span class="tag no-follow">doesn't follow back</span>
									{/if}
									{#if tab === 'followers' && !followingSet.has(entry.username)}
										<span class="tag no-follow-you">you don't follow</span>
									{/if}
									{#if entry.timestamp}
										<span class="date">{formatDate(entry.timestamp)}</span>
									{/if}
								</div>
							{:else if entry.timestamp}
								<div class="user-meta">
									<span class="date">{formatDate(entry.timestamp)}</span>
								</div>
							{/if}
						</div>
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
	.page-title {
		font-size: 22px;
		font-weight: 700;
		color: #f0f0f0;
		margin: 0 0 20px;
	}
	.tabs {
		display: flex;
		gap: 4px;
		margin-bottom: 20px;
		flex-wrap: wrap;
	}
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
	.list-controls {
		display: flex;
		align-items: center;
		gap: 12px;
		margin-bottom: 16px;
	}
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
	.user-list {
		display: flex;
		flex-direction: column;
		gap: 2px;
	}
	.user-row {
		display: flex;
		align-items: center;
		gap: 12px;
		padding: 10px 14px;
		background: #111;
		border-radius: 10px;
		transition: background 0.15s;
	}
	.user-row:hover { background: #161616; }
	.user-avatar {
		width: 36px;
		height: 36px;
		border-radius: 50%;
		background: linear-gradient(135deg, #a855f7, #3b82f6);
		display: flex;
		align-items: center;
		justify-content: center;
		font-size: 14px;
		font-weight: 700;
		color: white;
		flex-shrink: 0;
	}
	.user-info { display: flex; flex-direction: column; gap: 2px; }
	.user-name {
		font-size: 14px;
		font-weight: 500;
		color: #e0e0e0;
		text-decoration: none;
	}
	.user-name:hover { color: #a855f7; text-decoration: underline; }
	.user-meta { display: flex; gap: 8px; align-items: center; }
	.tag {
		font-size: 11px;
		padding: 1px 6px;
		border-radius: 8px;
	}
	.tag.no-follow { background: #2a1020; color: #f472b6; }
	.tag.no-follow-you { background: #1a1a2a; color: #818cf8; }
	.date { font-size: 11px; color: #555; }

	/* Analysis */
	.analysis { display: flex; flex-direction: column; gap: 24px; }
	.stat-cards { display: flex; flex-wrap: wrap; gap: 12px; }
	.stat-card {
		background: #111;
		border: 1px solid #222;
		border-radius: 12px;
		padding: 16px 20px;
		min-width: 120px;
	}
	.stat-card.accent { border-color: #a855f740; background: #1a0a2a; }
	.stat-card.warn { border-color: #f472b640; background: #2a0a1a; }
	.stat-val { font-size: 28px; font-weight: 700; color: #f0f0f0; line-height: 1; }
	.stat-lbl { font-size: 12px; color: #666; margin-top: 6px; }
	.analysis-section h3 {
		font-size: 14px;
		font-weight: 600;
		color: #888;
		margin: 0 0 12px;
	}
	.user-grid { display: flex; flex-wrap: wrap; gap: 8px; }
	.user-chip {
		background: #1a1a1a;
		border: 1px solid #333;
		border-radius: 20px;
		padding: 4px 12px;
		font-size: 13px;
		color: #ccc;
		text-decoration: none;
		transition: all 0.15s;
	}
	.user-chip:hover { border-color: #a855f7; color: #a855f7; }
	.more { font-size: 12px; color: #555; align-self: center; padding: 4px 8px; }
</style>
