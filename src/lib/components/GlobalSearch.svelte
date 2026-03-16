<script lang="ts">
	import type { IGConversation } from '$lib/types';

	let {
		conversations,
		onNavigate
	}: {
		conversations: IGConversation[];
		onNavigate: (conv: IGConversation, msgIdx?: number) => void;
	} = $props();

	interface Result {
		type: 'conv' | 'msg';
		conv: IGConversation;
		msgIdx?: number;
		snippet?: string;
		sender?: string;
	}

	let query = $state('');
	let loading = $state(false);
	let open = $state(false);
	let results: Result[] = $state([]);
	let focused = $state(false);
	let inputEl: HTMLInputElement;
	let timer: ReturnType<typeof setTimeout>;

	$effect(() => {
		const q = query.trim().toLowerCase();
		clearTimeout(timer);
		results = [];

		if (!q) { loading = false; return; }

		loading = true;

		// Debounce: wait 220ms after last keystroke before searching
		timer = setTimeout(() => {
			const convHits: Result[] = [];
			const msgHits: Result[] = [];

			let msgScanned = 0;
			const MSG_CAP = 60_000;

			for (const conv of conversations) {
				// Title match — instant
				if (conv.title.toLowerCase().includes(q) && convHits.length < 8) {
					convHits.push({ type: 'conv', conv });
				}

				// Message content match — scan newest-first, stop early
				if (msgHits.length < 40 && msgScanned < MSG_CAP) {
					for (let i = conv.messages.length - 1; i >= 0; i--) {
						if (msgScanned++ >= MSG_CAP) break;
						const msg = conv.messages[i];
						if (msg.content?.toLowerCase().includes(q)) {
							msgHits.push({ type: 'msg', conv, msgIdx: i, snippet: msg.content, sender: msg.sender_name });
							if (msgHits.length >= 40) break;
						}
					}
				}
			}

			results = [...convHits, ...msgHits];
			loading = false;
		}, 220);
	});

	function select(r: Result) {
		onNavigate(r.conv, r.msgIdx);
		query = '';
		open = false;
		inputEl?.blur();
	}

	function esc(s: string) {
		return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
	}
	function highlight(text: string): string {
		const q = query.trim();
		if (!q) return esc(text);
		return esc(text).replace(
			new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'),
			(m) => `<mark>${m}</mark>`
		);
	}
	function snippet(text: string): string {
		const q = query.trim().toLowerCase();
		const idx = text.toLowerCase().indexOf(q);
		if (idx === -1) return esc(text.slice(0, 80));
		const start = Math.max(0, idx - 25);
		const end = Math.min(text.length, idx + q.length + 55);
		const raw = (start > 0 ? '…' : '') + text.slice(start, end) + (end < text.length ? '…' : '');
		return highlight(raw);
	}

	const convResults = $derived(results.filter((r) => r.type === 'conv'));
	const msgResults = $derived(results.filter((r) => r.type === 'msg'));
	const showDropdown = $derived(open && query.trim().length > 0);
</script>

<div class="wrap">
	<div class="bar" class:active={focused}>
		<svg class="icon" viewBox="0 0 20 20" fill="currentColor">
			<path fill-rule="evenodd" d="M8 4a4 4 0 100 8 4 4 0 000-8zM2 8a6 6 0 1110.89 3.476l4.817 4.817a1 1 0 01-1.414 1.414l-4.816-4.816A6 6 0 012 8z" clip-rule="evenodd"/>
		</svg>
		<input
			bind:this={inputEl}
			bind:value={query}
			class="input"
			type="text"
			placeholder="Search conversations & messages…"
			autocomplete="off"
			spellcheck={false}
			onfocus={() => { focused = true; open = true; }}
			onblur={() => { focused = false; setTimeout(() => (open = false), 180); }}
			onkeydown={(e) => {
				if (e.key === 'Escape') { query = ''; inputEl.blur(); }
			}}
		/>
		{#if loading}
			<span class="spinner" title="Searching…"></span>
		{:else if query}
			<button class="clear" onclick={() => { query = ''; inputEl.focus(); }}>✕</button>
		{/if}
	</div>

	{#if showDropdown}
		<div class="dropdown">
			{#if loading}
				<div class="status"><span class="spinner sm"></span> Searching…</div>
			{:else if results.length === 0}
				<div class="status muted">No results for "<strong>{query}</strong>"</div>
			{:else}
				{#if convResults.length}
					<div class="section-label">Conversations</div>
					{#each convResults as r}
						<button class="result" onmousedown={() => select(r)}>
							<div class="result-avi">
								{r.conv.title.slice(0, 1).toUpperCase()}
							</div>
							<div class="result-body">
								<!-- eslint-disable-next-line svelte/no-at-html-tags -->
								<span class="result-title">{@html highlight(r.conv.title)}</span>
								<span class="result-meta">{r.conv.messageCount.toLocaleString()} messages</span>
							</div>
						</button>
					{/each}
				{/if}

				{#if msgResults.length}
					<div class="section-label">Messages</div>
					{#each msgResults as r}
						<button class="result" onmousedown={() => select(r)}>
							<div class="result-avi msg">💬</div>
							<div class="result-body">
								<span class="result-title">{r.conv.title}</span>
								<!-- eslint-disable-next-line svelte/no-at-html-tags -->
								<span class="result-snippet">{@html snippet(r.snippet ?? '')}</span>
								<span class="result-meta">{r.sender}</span>
							</div>
						</button>
					{/each}
				{/if}
			{/if}
		</div>
	{/if}
</div>

<style>
	.wrap {
		position: relative;
		padding: 10px 10px 6px;
		flex-shrink: 0;
	}
	.bar {
		display: flex;
		align-items: center;
		gap: 8px;
		background: #1a1a1a;
		border: 1px solid #2e2e2e;
		border-radius: 10px;
		padding: 0 10px;
		transition: border-color 0.15s;
	}
	.bar.active { border-color: #a855f7; }
	.icon {
		width: 14px;
		height: 14px;
		color: #555;
		flex-shrink: 0;
	}
	.input {
		flex: 1;
		background: none;
		border: none;
		outline: none;
		color: #f0f0f0;
		font-size: 13px;
		padding: 9px 0;
	}
	.input::placeholder { color: #555; }

	/* Spinning throbber */
	.spinner {
		width: 14px;
		height: 14px;
		border: 2px solid #333;
		border-top-color: #a855f7;
		border-radius: 50%;
		animation: spin 0.7s linear infinite;
		flex-shrink: 0;
	}
	.spinner.sm { width: 12px; height: 12px; }
	@keyframes spin { to { transform: rotate(360deg); } }

	.clear {
		background: none;
		border: none;
		color: #555;
		font-size: 12px;
		cursor: pointer;
		padding: 2px 4px;
		border-radius: 4px;
		flex-shrink: 0;
		line-height: 1;
	}
	.clear:hover { color: #ccc; }

	/* Dropdown */
	.dropdown {
		position: absolute;
		top: calc(100% - 4px);
		left: 10px;
		right: 10px;
		background: #161616;
		border: 1px solid #2e2e2e;
		border-radius: 12px;
		box-shadow: 0 8px 32px rgba(0,0,0,0.6);
		z-index: 100;
		max-height: 480px;
		overflow-y: auto;
		scrollbar-width: thin;
		scrollbar-color: #333 transparent;
	}
	.status {
		padding: 14px 16px;
		font-size: 13px;
		color: #888;
		display: flex;
		align-items: center;
		gap: 8px;
	}
	.status.muted { color: #555; }
	.status strong { color: #888; }
	.section-label {
		padding: 8px 14px 4px;
		font-size: 10px;
		text-transform: uppercase;
		letter-spacing: 0.8px;
		color: #555;
		font-weight: 600;
	}
	.result {
		display: flex;
		align-items: flex-start;
		gap: 10px;
		width: 100%;
		padding: 9px 14px;
		background: none;
		border: none;
		cursor: pointer;
		text-align: left;
		transition: background 0.1s;
		border-radius: 0;
		color: inherit;
	}
	.result:hover { background: #1e1e1e; }
	.result-avi {
		width: 30px;
		height: 30px;
		border-radius: 50%;
		background: linear-gradient(135deg, #a855f7, #3b82f6);
		color: white;
		font-size: 13px;
		font-weight: 700;
		display: flex;
		align-items: center;
		justify-content: center;
		flex-shrink: 0;
		margin-top: 1px;
	}
	.result-avi.msg {
		background: #1a1a2a;
		font-size: 14px;
	}
	.result-body {
		display: flex;
		flex-direction: column;
		gap: 2px;
		min-width: 0;
		flex: 1;
	}
	.result-title {
		font-size: 13px;
		font-weight: 500;
		color: #e0e0e0;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.result-snippet {
		font-size: 12px;
		color: #888;
		line-height: 1.4;
		display: -webkit-box;
		-webkit-line-clamp: 2;
		-webkit-box-orient: vertical;
		overflow: hidden;
	}
	.result-meta {
		font-size: 11px;
		color: #555;
	}
	:global(.result-title mark),
	:global(.result-snippet mark) {
		background: #a855f740;
		color: #d8b4fe;
		border-radius: 2px;
		padding: 0 1px;
	}
</style>
