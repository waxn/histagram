<script lang="ts">
	import type { IGSearch } from '$lib/types';

	let { searches }: { searches: IGSearch[] } = $props();

	let filter = $state('');

	const filtered = $derived(() => {
		const q = filter.trim().toLowerCase();
		return q ? searches.filter((s) => s.query.toLowerCase().includes(q)) : searches;
	});

	// Top search terms by frequency
	const topTerms = $derived(() => {
		const freq = new Map<string, number>();
		for (const s of searches) {
			const q = s.query.trim().toLowerCase();
			if (q) freq.set(q, (freq.get(q) || 0) + 1);
		}
		return [...freq.entries()].sort(([, a], [, b]) => b - a).slice(0, 50);
	});

	function formatDate(ts: number) {
		if (!ts) return '—';
		return new Date(ts * 1000).toLocaleString([], {
			year: 'numeric', month: 'short', day: 'numeric',
			hour: '2-digit', minute: '2-digit'
		});
	}

	// Group by month
	const byMonth = $derived(() => {
		const groups = new Map<string, IGSearch[]>();
		for (const s of filtered()) {
			const key = s.timestamp
				? new Date(s.timestamp * 1000).toLocaleDateString([], { year: 'numeric', month: 'long' })
				: '—';
			if (!groups.has(key)) groups.set(key, []);
			groups.get(key)!.push(s);
		}
		return [...groups.entries()];
	});

	let view: 'list' | 'top' = $state('top');
</script>

<div class="view">
	<h1 class="page-title">Search History</h1>

	{#if searches.length === 0}
		<div class="empty">No search history data found.</div>
	{:else}
		<div class="header-row">
			<div class="stats-row">
				<div class="stat">
					<span class="stat-val">{searches.length.toLocaleString()}</span>
					<span class="stat-lbl">Total Searches</span>
				</div>
				<div class="stat">
					<span class="stat-val">{topTerms().length.toLocaleString()}</span>
					<span class="stat-lbl">Unique Terms</span>
				</div>
			</div>
			<div class="view-toggle">
				<button class="vbtn" class:active={view === 'top'} onclick={() => (view = 'top')}>Top Terms</button>
				<button class="vbtn" class:active={view === 'list'} onclick={() => (view = 'list')}>All History</button>
			</div>
		</div>

		{#if view === 'top'}
			<div class="top-terms">
				{#each topTerms() as [term, count], i}
					{@const size = 13 + ((topTerms().length - i) / topTerms().length) * 14}
					<div class="term-row" onclick={() => { filter = term; view = 'list'; }}>
						<span class="term-text" style="font-size: {size}px">{term}</span>
						<span class="term-count">{count}×</span>
					</div>
				{/each}
			</div>
		{:else}
			<div class="controls">
				<input class="search" type="text" placeholder="Filter searches…" bind:value={filter} />
				<span class="count">{filtered().length.toLocaleString()} results</span>
				{#if filter}
					<button class="clear" onclick={() => (filter = '')}>✕ Clear</button>
				{/if}
			</div>

			{#each byMonth() as [month, items]}
				<div class="month-group">
					<div class="month-label">{month} <span class="month-count">({items.length})</span></div>
					<div class="search-list">
						{#each items as s}
							<div class="search-item">
								<span class="search-icon">🔍</span>
								<span class="search-query">{s.query}</span>
								{#if s.timestamp}
									<span class="search-date">{formatDate(s.timestamp)}</span>
								{/if}
							</div>
						{/each}
					</div>
				</div>
			{/each}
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
	.empty { color: #555; font-size: 14px; padding: 24px 0; }
	.header-row { display: flex; align-items: center; justify-content: space-between; margin-bottom: 24px; flex-wrap: wrap; gap: 12px; }
	.stats-row { display: flex; gap: 20px; }
	.stat { display: flex; flex-direction: column; gap: 2px; }
	.stat-val { font-size: 24px; font-weight: 700; color: #f0f0f0; }
	.stat-lbl { font-size: 11px; color: #666; text-transform: uppercase; letter-spacing: 0.5px; }
	.view-toggle { display: flex; gap: 2px; }
	.vbtn {
		padding: 6px 14px;
		background: #1a1a1a;
		border: 1px solid #333;
		color: #888;
		font-size: 13px;
		cursor: pointer;
		transition: all 0.15s;
	}
	.vbtn:first-child { border-radius: 8px 0 0 8px; }
	.vbtn:last-child { border-radius: 0 8px 8px 0; }
	.vbtn.active { background: #2a1a4a; border-color: #a855f7; color: #a855f7; }

	.top-terms {
		display: flex;
		flex-direction: column;
		gap: 4px;
		max-width: 600px;
	}
	.term-row {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 8px 14px;
		background: #111;
		border-radius: 8px;
		cursor: pointer;
		transition: background 0.15s;
		gap: 12px;
	}
	.term-row:hover { background: #1a1a1a; }
	.term-text { color: #e0e0e0; font-weight: 500; }
	.term-count { font-size: 12px; color: #666; flex-shrink: 0; }

	.controls { display: flex; align-items: center; gap: 10px; margin-bottom: 16px; flex-wrap: wrap; }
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
	.clear {
		background: none;
		border: 1px solid #444;
		color: #888;
		font-size: 12px;
		padding: 4px 10px;
		border-radius: 6px;
		cursor: pointer;
	}
	.clear:hover { border-color: #ef4444; color: #ef4444; }

	.month-group { margin-bottom: 20px; }
	.month-label {
		font-size: 13px;
		font-weight: 600;
		color: #666;
		margin-bottom: 8px;
		padding-bottom: 6px;
		border-bottom: 1px solid #1e1e1e;
	}
	.month-count { font-weight: 400; color: #444; }
	.search-list { display: flex; flex-direction: column; gap: 2px; }
	.search-item {
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 7px 12px;
		background: #111;
		border-radius: 8px;
		transition: background 0.15s;
	}
	.search-item:hover { background: #161616; }
	.search-icon { font-size: 12px; flex-shrink: 0; opacity: 0.5; }
	.search-query { font-size: 13px; color: #ddd; flex: 1; }
	.search-date { font-size: 11px; color: #444; flex-shrink: 0; }
</style>
