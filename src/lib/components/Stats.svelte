<script lang="ts">
	import type { InstagramData } from '$lib/types';

	let { data }: { data: InstagramData } = $props();

	const STOPWORDS = new Set([
		'the','and','for','are','but','not','you','all','can','her','was','one','our',
		'out','day','get','has','him','his','how','its','let','may','new','now','old',
		'own','say','she','too','use','way','who','did','man','put','sie','das','die',
		'der','und','ein','ich','ist','mit','von','dem','den','des','auch','auf','bei',
		'bis','ins','mir','nur','sich','wie','wir','zum','zur','have','that','this',
		'will','with','from','they','been','had','more','when','than','then','into',
		'them','some','also','just','your','what','about','there','their','were','here',
		'over','come','after','think','know','time','well','good','like','want','back',
		'make','year','even','yeah','okay','haha','lol','nah','yes','hey','omg'
	]);

	const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
	const MONTHS_SHORT = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

	const stats = $derived.by(() => {
		let totalMsgs = 0, myMsgs = 0;
		let minTs = Infinity, maxTs = 0;
		const byMonth = new Map<string, number>();
		const byHour = new Array(24).fill(0);
		const byDay = new Array(7).fill(0);
		const wordFreq = new Map<string, number>();

		// Cap word frequency sampling — scanning millions of words is slow
		const WORD_SAMPLE = 8000;
		let wordSampleCount = 0;

		for (const conv of data.conversations) {
			totalMsgs += conv.messageCount;
			for (const msg of conv.messages) {
				if (msg.sender_name === data.myUsername) myMsgs++;
				const ts = msg.timestamp_ms;
				if (ts < minTs) minTs = ts;
				if (ts > maxTs) maxTs = ts;
				const d = new Date(ts);
				const mk = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
				byMonth.set(mk, (byMonth.get(mk) || 0) + 1);
				byHour[d.getHours()]++;
				byDay[d.getDay()]++;
				if (wordSampleCount < WORD_SAMPLE && msg.content) {
					for (const word of msg.content.toLowerCase().split(/\s+/)) {
						const w = word.replace(/[^a-zÀ-ž0-9]/gi, '');
						if (w.length >= 3 && !STOPWORDS.has(w)) {
							wordFreq.set(w, (wordFreq.get(w) || 0) + 1);
						}
					}
					wordSampleCount++;
				}
			}
		}

		const sortedMonths = [...byMonth.entries()].sort(([a], [b]) => a.localeCompare(b));
		const topConvs = [...data.conversations].sort((a, b) => b.messageCount - a.messageCount).slice(0, 15);
		const topWords = [...wordFreq.entries()].sort(([, a], [, b]) => b - a).slice(0, 40);

		const followingSet = new Set(data.following.map((f) => f.username));
		const followerSet = new Set(data.followers.map((f) => f.username));
		const mutuals = data.following.filter((f) => followerSet.has(f.username)).length;
		const notBack = data.following.filter((f) => !followerSet.has(f.username)).length;

		return {
			totalMsgs, myMsgs,
			dateRange: minTs < Infinity ? { from: new Date(minTs), to: new Date(maxTs) } : null,
			sortedMonths, byHour, byDay, topConvs, topWords,
			maxMonth: Math.max(...sortedMonths.map(([, v]) => v), 1),
			maxHour: Math.max(...byHour, 1),
			maxDay: Math.max(...byDay, 1),
			maxConv: topConvs[0]?.messageCount ?? 1,
			followers: data.followers.length,
			following: data.following.length,
			mutuals, notBack,
			posts: data.posts.length,
			stories: data.stories.length,
			reels: data.reels.length,
			likedPosts: data.likedPosts.length,
			comments: data.comments.length,
			searches: data.searches.length
		};
	});

	function fmtDate(d: Date) {
		return d.toLocaleDateString([], { year: 'numeric', month: 'short', day: 'numeric' });
	}
	function fmtMonth(k: string) {
		const [y, m] = k.split('-');
		return `${MONTHS_SHORT[parseInt(m) - 1]} '${y.slice(2)}`;
	}
</script>

<div class="stats">
	<h1 class="title">Statistics</h1>

	<!-- Overview -->
	<div class="cards">
		<div class="card"><div class="cv">{data.conversations.length.toLocaleString()}</div><div class="cl">Conversations</div></div>
		<div class="card"><div class="cv">{stats.totalMsgs.toLocaleString()}</div><div class="cl">Messages</div></div>
		<div class="card accent"><div class="cv">{stats.myMsgs.toLocaleString()}</div><div class="cl">Your Messages</div></div>
		{#if stats.totalMsgs > 0}
			<div class="card"><div class="cv">{Math.round((stats.myMsgs / stats.totalMsgs) * 100)}%</div><div class="cl">Your Share</div></div>
		{/if}
		{#if stats.followers > 0}<div class="card"><div class="cv">{stats.followers.toLocaleString()}</div><div class="cl">Followers</div></div>{/if}
		{#if stats.following > 0}<div class="card"><div class="cv">{stats.following.toLocaleString()}</div><div class="cl">Following</div></div>{/if}
		{#if stats.posts > 0}<div class="card"><div class="cv">{stats.posts.toLocaleString()}</div><div class="cl">Posts</div></div>{/if}
		{#if stats.stories > 0}<div class="card"><div class="cv">{stats.stories.toLocaleString()}</div><div class="cl">Stories</div></div>{/if}
		{#if stats.reels > 0}<div class="card"><div class="cv">{stats.reels.toLocaleString()}</div><div class="cl">Reels</div></div>{/if}
		{#if stats.likedPosts > 0}<div class="card"><div class="cv">{stats.likedPosts.toLocaleString()}</div><div class="cl">Posts Liked</div></div>{/if}
		{#if stats.comments > 0}<div class="card"><div class="cv">{stats.comments.toLocaleString()}</div><div class="cl">Comments</div></div>{/if}
		{#if stats.searches > 0}<div class="card"><div class="cv">{stats.searches.toLocaleString()}</div><div class="cl">Searches</div></div>{/if}
		{#if stats.dateRange}
			<div class="card wide">
				<div class="cv" style="font-size:15px">{fmtDate(stats.dateRange.from)} → {fmtDate(stats.dateRange.to)}</div>
				<div class="cl">Message Date Range</div>
			</div>
		{/if}
	</div>

	<!-- Messages over time -->
	{#if stats.sortedMonths.length > 0}
		<div class="section">
			<h2 class="sh">Messages Over Time</h2>
			<div class="timeline">
				{#each stats.sortedMonths as [month, count]}
					{@const pct = (count / stats.maxMonth) * 100}
					<div class="bcol" title="{fmtMonth(month)}: {count.toLocaleString()}">
						<div class="bar" style="height:{pct}%"></div>
						<div class="blabel">{fmtMonth(month)}</div>
					</div>
				{/each}
			</div>
		</div>
	{/if}

	<div class="two-col">
		<!-- Hour of day -->
		<div class="section">
			<h2 class="sh">Activity by Hour</h2>
			<div class="hchart">
				{#each stats.byHour as count, h}
					{@const pct = (count / stats.maxHour) * 100}
					<div class="hrow" title="{h}:00 – {count.toLocaleString()}">
						<div class="hlabel">{String(h).padStart(2, '0')}h</div>
						<div class="htrack"><div class="hfill" style="width:{pct}%"></div></div>
						<div class="hcount">{count.toLocaleString()}</div>
					</div>
				{/each}
			</div>
		</div>
		<!-- Day of week -->
		<div class="section">
			<h2 class="sh">Activity by Day</h2>
			<div class="hchart">
				{#each stats.byDay as count, d}
					{@const pct = (count / stats.maxDay) * 100}
					<div class="hrow" title="{DAYS[d]}: {count.toLocaleString()}">
						<div class="hlabel">{DAYS[d]}</div>
						<div class="htrack"><div class="hfill" style="width:{pct}%; background:#3b82f6"></div></div>
						<div class="hcount">{count.toLocaleString()}</div>
					</div>
				{/each}
			</div>
		</div>
	</div>

	<!-- Top conversations -->
	{#if stats.topConvs.length > 0}
		<div class="section">
			<h2 class="sh">Top Conversations</h2>
			<div class="hchart">
				{#each stats.topConvs as conv}
					{@const pct = (conv.messageCount / stats.maxConv) * 100}
					<div class="hrow">
						<div class="hlabel conv-lbl" title={conv.title}>{conv.title}</div>
						<div class="htrack"><div class="hfill" style="width:{pct}%; background:#a855f7"></div></div>
						<div class="hcount">{conv.messageCount.toLocaleString()}</div>
					</div>
				{/each}
			</div>
		</div>
	{/if}

	<!-- Social breakdown -->
	{#if stats.followers > 0 || stats.following > 0}
		{@const socialMax = Math.max(stats.followers, stats.following, stats.mutuals, stats.notBack)}
		<div class="section">
			<h2 class="sh">Social Breakdown</h2>
			<div class="hchart" style="max-width:500px">
				<div class="hrow">
					<div class="hlabel">Followers</div>
					<div class="htrack"><div class="hfill" style="width:{(stats.followers/socialMax)*100}%; background:#a855f7"></div></div>
					<div class="hcount">{stats.followers.toLocaleString()}</div>
				</div>
				<div class="hrow">
					<div class="hlabel">Following</div>
					<div class="htrack"><div class="hfill" style="width:{(stats.following/socialMax)*100}%; background:#3b82f6"></div></div>
					<div class="hcount">{stats.following.toLocaleString()}</div>
				</div>
				<div class="hrow">
					<div class="hlabel">Mutuals</div>
					<div class="htrack"><div class="hfill" style="width:{(stats.mutuals/socialMax)*100}%; background:#10b981"></div></div>
					<div class="hcount">{stats.mutuals.toLocaleString()}</div>
				</div>
				<div class="hrow">
					<div class="hlabel" title="You follow, they don't">Don't follow back</div>
					<div class="htrack"><div class="hfill" style="width:{(stats.notBack/socialMax)*100}%; background:#f472b6"></div></div>
					<div class="hcount">{stats.notBack.toLocaleString()}</div>
				</div>
			</div>
		</div>
	{/if}

	<!-- Top words -->
	{#if stats.topWords.length > 0}
		<div class="section">
			<h2 class="sh">Most Used Words (in messages)</h2>
			<div class="wordcloud">
				{#each stats.topWords as [word, count], i}
					{@const size = 12 + ((stats.topWords.length - i) / stats.topWords.length) * 18}
					<span class="word" style="font-size:{size}px; opacity:{0.4 + (count / stats.topWords[0][1]) * 0.6}" title="{count} uses">{word}</span>
				{/each}
			</div>
		</div>
	{/if}
</div>

<style>
	.stats {
		padding: 24px 32px;
		overflow-y: auto;
		height: 100%;
		box-sizing: border-box;
		scrollbar-width: thin;
		scrollbar-color: #333 transparent;
	}
	.title {
		font-size: 24px;
		font-weight: 700;
		margin: 0 0 24px;
		background: linear-gradient(135deg, #a855f7, #3b82f6);
		-webkit-background-clip: text;
		-webkit-text-fill-color: transparent;
		background-clip: text;
	}
	.cards { display: flex; flex-wrap: wrap; gap: 10px; margin-bottom: 32px; }
	.card { background: #111; border: 1px solid #222; border-radius: 12px; padding: 14px 18px; min-width: 110px; }
	.card.accent { border-color: #a855f740; background: #1a0a2a; }
	.card.wide { min-width: 240px; }
	.cv { font-size: 26px; font-weight: 700; color: #f0f0f0; line-height: 1; }
	.cl { font-size: 11px; color: #666; margin-top: 5px; text-transform: uppercase; letter-spacing: 0.4px; }

	.section { margin-bottom: 28px; }
	.sh { font-size: 15px; font-weight: 600; color: #ccc; margin: 0 0 14px; }
	.two-col { display: grid; grid-template-columns: 1fr 1fr; gap: 24px; margin-bottom: 28px; }
	@media (max-width: 700px) { .two-col { grid-template-columns: 1fr; } }

	/* Timeline */
	.timeline {
		display: flex;
		align-items: flex-end;
		gap: 2px;
		height: 100px;
		overflow-x: auto;
		padding-bottom: 24px;
		scrollbar-width: thin;
		scrollbar-color: #333 transparent;
	}
	.bcol {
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
	}
	.bcol:hover .bar { opacity: 0.7; }
	.blabel {
		position: absolute;
		bottom: -20px;
		font-size: 9px;
		color: #555;
		white-space: nowrap;
		transform: rotate(-45deg);
		transform-origin: top left;
		left: 6px;
	}

	/* Horizontal bars */
	.hchart { display: flex; flex-direction: column; gap: 5px; }
	.hrow { display: flex; align-items: center; gap: 10px; cursor: default; }
	.hlabel { font-size: 12px; color: #888; width: 36px; text-align: right; flex-shrink: 0; }
	.hlabel.conv-lbl { width: 140px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
	.htrack { flex: 1; background: #1a1a1a; border-radius: 4px; height: 14px; overflow: hidden; }
	.hfill {
		height: 100%;
		background: linear-gradient(90deg, #a855f7, #3b82f6);
		border-radius: 4px;
		min-width: 2px;
	}
	.hcount { font-size: 11px; color: #555; width: 56px; text-align: right; flex-shrink: 0; }

	/* Word cloud */
	.wordcloud { display: flex; flex-wrap: wrap; gap: 10px; align-items: baseline; }
	.word { color: #a855f7; font-weight: 500; cursor: default; transition: color 0.2s; }
	.word:hover { color: #f0f0f0; }
</style>
