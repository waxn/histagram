<script lang="ts">
	import type { IGConversation, IGMessage } from '$lib/types';

	let { conversations, myUsername }: { conversations: IGConversation[]; myUsername: string } =
		$props();

	const stats = $derived.by(() => {
		let totalMessages = 0;
		let myMessages = 0;
		let minTs = Infinity;
		let maxTs = 0;
		const byMonth = new Map<string, number>();
		const byHour = new Array(24).fill(0);
		const byDay = new Array(7).fill(0);
		const wordFreq = new Map<string, number>();

		for (const conv of conversations) {
			totalMessages += conv.messageCount;
			for (const msg of conv.messages) {
				if (msg.sender_name === myUsername) myMessages++;
				if (msg.timestamp_ms < minTs) minTs = msg.timestamp_ms;
				if (msg.timestamp_ms > maxTs) maxTs = msg.timestamp_ms;

				const d = new Date(msg.timestamp_ms);
				const monthKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
				byMonth.set(monthKey, (byMonth.get(monthKey) || 0) + 1);
				byHour[d.getHours()]++;
				byDay[d.getDay()]++;

				if (msg.content) {
					for (const word of msg.content.toLowerCase().split(/\s+/)) {
						const clean = word.replace(/[^a-zÀ-ž0-9]/gi, '');
						if (clean.length >= 3 && !STOPWORDS.has(clean)) {
							wordFreq.set(clean, (wordFreq.get(clean) || 0) + 1);
						}
					}
				}
			}
		}

		// Sort months chronologically
		const sortedMonths = [...byMonth.entries()].sort(([a], [b]) => a.localeCompare(b));

		// Top conversations by message count
		const topConvs = [...conversations]
			.sort((a, b) => b.messageCount - a.messageCount)
			.slice(0, 15);

		// Top words
		const topWords = [...wordFreq.entries()].sort(([, a], [, b]) => b - a).slice(0, 30);

		const maxMonthCount = Math.max(...sortedMonths.map(([, v]) => v), 1);
		const maxHourCount = Math.max(...byHour, 1);
		const maxDayCount = Math.max(...byDay, 1);
		const maxConvCount = topConvs[0]?.messageCount ?? 1;

		return {
			totalMessages,
			myMessages,
			othersMessages: totalMessages - myMessages,
			totalConversations: conversations.length,
			dateRange:
				minTs === Infinity
					? null
					: { from: new Date(minTs), to: new Date(maxTs) },
			sortedMonths,
			byHour,
			byDay,
			topConvs,
			topWords,
			maxMonthCount,
			maxHourCount,
			maxDayCount,
			maxConvCount
		};
	});

	const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
	const MONTHS_SHORT = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

	function formatMonthLabel(key: string): string {
		const [y, m] = key.split('-');
		return `${MONTHS_SHORT[parseInt(m) - 1]} ${y.slice(2)}`;
	}

	function formatDateStr(d: Date): string {
		return d.toLocaleDateString([], { year: 'numeric', month: 'short', day: 'numeric' });
	}

	const STOPWORDS = new Set([
		'the','and','for','are','but','not','you','all','can','her','was','one','our',
		'out','day','get','has','him','his','how','its','let','may','new','now','old',
		'own','say','she','too','use','way','who','boy','did','man','put','sie','das',
		'die','der','und','ein','ich','ist','mit','von','das','dem','den','des','auch',
		'auf','bei','bis','ein','ins','mir','nur','schon','sehr','sich','sie','wie',
		'was','wir','zum','zur','have','that','this','will','with','from','they','been',
		'had','more','when','than','then','into','them','some','also','just','your',
		'what','about','there','their','were','here','over','come','after','think',
		'know','time','well','good','like','want','back','make','year','even',
		'yeah','okay','haha','lol','nah','yes','hey','omg'
	]);

	// SVG bar chart helper
	const CHART_H = 80;
	const BAR_W = 12;
	const BAR_GAP = 3;
</script>

<div class="stats-page">
	<h1 class="stats-title">Statistics</h1>

	<!-- Overview cards -->
	<div class="cards">
		<div class="card">
			<div class="card-value">{stats.totalConversations.toLocaleString()}</div>
			<div class="card-label">Conversations</div>
		</div>
		<div class="card">
			<div class="card-value">{stats.totalMessages.toLocaleString()}</div>
			<div class="card-label">Total Messages</div>
		</div>
		<div class="card accent">
			<div class="card-value">{stats.myMessages.toLocaleString()}</div>
			<div class="card-label">Your Messages</div>
		</div>
		<div class="card">
			<div class="card-value">{stats.othersMessages.toLocaleString()}</div>
			<div class="card-label">Others' Messages</div>
		</div>
		{#if stats.totalMessages > 0}
			<div class="card">
				<div class="card-value">{Math.round((stats.myMessages / stats.totalMessages) * 100)}%</div>
				<div class="card-label">Your Share</div>
			</div>
		{/if}
		{#if stats.dateRange}
			<div class="card wide">
				<div class="card-value" style="font-size: 16px;">
					{formatDateStr(stats.dateRange.from)} → {formatDateStr(stats.dateRange.to)}
				</div>
				<div class="card-label">Date Range</div>
			</div>
		{/if}
	</div>

	<!-- Messages over time -->
	{#if stats.sortedMonths.length > 0}
		<div class="section">
			<h2 class="section-title">Messages Over Time</h2>
			<div class="timeline-chart">
				{#each stats.sortedMonths as [month, count]}
					{@const pct = (count / stats.maxMonthCount) * 100}
					<div class="bar-col" title="{formatMonthLabel(month)}: {count.toLocaleString()}">
						<div class="bar" style="height: {pct}%"></div>
						{#if stats.sortedMonths.length <= 36 || month.endsWith('-01')}
							<div class="bar-label">{formatMonthLabel(month)}</div>
						{:else}
							<div class="bar-label"></div>
						{/if}
					</div>
				{/each}
			</div>
		</div>
	{/if}

	<div class="two-col">
		<!-- Hour of day -->
		<div class="section">
			<h2 class="section-title">Activity by Hour</h2>
			<div class="bar-chart-h">
				{#each stats.byHour as count, h}
					{@const pct = (count / stats.maxHourCount) * 100}
					<div class="hbar-row" title="{h}:00 – {count.toLocaleString()} msgs">
						<div class="hbar-label">{String(h).padStart(2, '0')}h</div>
						<div class="hbar-track">
							<div class="hbar-fill" style="width: {pct}%"></div>
						</div>
						<div class="hbar-count">{count.toLocaleString()}</div>
					</div>
				{/each}
			</div>
		</div>

		<!-- Day of week -->
		<div class="section">
			<h2 class="section-title">Activity by Day</h2>
			<div class="bar-chart-h">
				{#each stats.byDay as count, d}
					{@const pct = (count / stats.maxDayCount) * 100}
					<div class="hbar-row" title="{DAYS[d]}: {count.toLocaleString()} msgs">
						<div class="hbar-label">{DAYS[d]}</div>
						<div class="hbar-track">
							<div class="hbar-fill" style="width: {pct}%; background: #3b82f6"></div>
						</div>
						<div class="hbar-count">{count.toLocaleString()}</div>
					</div>
				{/each}
			</div>
		</div>
	</div>

	<!-- Top conversations -->
	<div class="section">
		<h2 class="section-title">Top Conversations</h2>
		<div class="bar-chart-h">
			{#each stats.topConvs as conv}
				{@const pct = (conv.messageCount / stats.maxConvCount) * 100}
				<div class="hbar-row">
					<div class="hbar-label conv-label" title={conv.title}>{conv.title}</div>
					<div class="hbar-track">
						<div class="hbar-fill" style="width: {pct}%; background: #a855f7"></div>
					</div>
					<div class="hbar-count">{conv.messageCount.toLocaleString()}</div>
				</div>
			{/each}
		</div>
	</div>

	<!-- Top words -->
	{#if stats.topWords.length > 0}
		<div class="section">
			<h2 class="section-title">Most Used Words</h2>
			<div class="word-cloud">
				{#each stats.topWords as [word, count], i}
					{@const size = 13 + ((stats.topWords.length - i) / stats.topWords.length) * 16}
					<span
						class="word-chip"
						style="font-size: {size}px; opacity: {0.5 + (count / stats.topWords[0][1]) * 0.5}"
						title="{count} uses"
					>
						{word}
					</span>
				{/each}
			</div>
		</div>
	{/if}
</div>

<style>
	.stats-page {
		padding: 24px 32px;
		overflow-y: auto;
		height: 100%;
		box-sizing: border-box;
		scrollbar-width: thin;
		scrollbar-color: #333 transparent;
	}
	.stats-title {
		font-size: 24px;
		font-weight: 700;
		color: #f0f0f0;
		margin: 0 0 24px;
		background: linear-gradient(135deg, #a855f7, #3b82f6);
		-webkit-background-clip: text;
		-webkit-text-fill-color: transparent;
		background-clip: text;
	}
	.cards {
		display: flex;
		flex-wrap: wrap;
		gap: 12px;
		margin-bottom: 32px;
	}
	.card {
		background: #111;
		border: 1px solid #222;
		border-radius: 12px;
		padding: 16px 20px;
		min-width: 120px;
	}
	.card.accent {
		border-color: #a855f740;
		background: #1a0a2a;
	}
	.card.wide {
		min-width: 260px;
	}
	.card-value {
		font-size: 28px;
		font-weight: 700;
		color: #f0f0f0;
		line-height: 1;
	}
	.card-label {
		font-size: 12px;
		color: #666;
		margin-top: 6px;
		text-transform: uppercase;
		letter-spacing: 0.5px;
	}
	.section {
		margin-bottom: 32px;
	}
	.section-title {
		font-size: 16px;
		font-weight: 600;
		color: #ccc;
		margin: 0 0 16px;
	}
	.two-col {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 24px;
		margin-bottom: 32px;
	}
	@media (max-width: 700px) {
		.two-col { grid-template-columns: 1fr; }
	}

	/* Timeline bar chart */
	.timeline-chart {
		display: flex;
		align-items: flex-end;
		gap: 2px;
		height: 100px;
		overflow-x: auto;
		padding-bottom: 24px;
		scrollbar-width: thin;
		scrollbar-color: #333 transparent;
	}
	.bar-col {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: flex-end;
		height: 100%;
		flex-shrink: 0;
		width: 14px;
		position: relative;
		cursor: default;
	}
	.bar {
		width: 100%;
		background: linear-gradient(180deg, #a855f7, #3b82f6);
		border-radius: 2px 2px 0 0;
		min-height: 2px;
		transition: opacity 0.2s;
	}
	.bar-col:hover .bar {
		opacity: 0.7;
	}
	.bar-label {
		position: absolute;
		bottom: -20px;
		font-size: 9px;
		color: #555;
		white-space: nowrap;
		transform: rotate(-45deg);
		transform-origin: top left;
		left: 6px;
	}

	/* Horizontal bar chart */
	.bar-chart-h {
		display: flex;
		flex-direction: column;
		gap: 6px;
	}
	.hbar-row {
		display: flex;
		align-items: center;
		gap: 10px;
		cursor: default;
	}
	.hbar-label {
		font-size: 12px;
		color: #888;
		width: 36px;
		text-align: right;
		flex-shrink: 0;
	}
	.hbar-label.conv-label {
		width: 140px;
		text-align: right;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.hbar-track {
		flex: 1;
		background: #1a1a1a;
		border-radius: 4px;
		height: 16px;
		overflow: hidden;
	}
	.hbar-fill {
		height: 100%;
		background: linear-gradient(90deg, #a855f7, #3b82f6);
		border-radius: 4px;
		min-width: 2px;
		transition: width 0.3s ease;
	}
	.hbar-count {
		font-size: 11px;
		color: #666;
		width: 56px;
		text-align: right;
		flex-shrink: 0;
	}

	/* Word cloud */
	.word-cloud {
		display: flex;
		flex-wrap: wrap;
		gap: 10px;
		align-items: baseline;
	}
	.word-chip {
		color: #a855f7;
		font-weight: 500;
		cursor: default;
		transition: color 0.2s;
	}
	.word-chip:hover {
		color: #f0f0f0;
	}
</style>
