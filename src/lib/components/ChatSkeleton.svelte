<script lang="ts">
	let { title = '', count = 0 }: { title?: string; count?: number } = $props();

	// Generate a stable-looking set of fake bubbles
	const bubbles = [
		{ mine: false, w: 52 }, { mine: true, w: 38 },
		{ mine: false, w: 70 }, { mine: false, w: 44 },
		{ mine: true, w: 60 }, { mine: true, w: 28 },
		{ mine: false, w: 65 }, { mine: true, w: 48 },
		{ mine: false, w: 35 }, { mine: false, w: 72 },
		{ mine: true, w: 55 }, { mine: false, w: 40 },
		{ mine: true, w: 68 }, { mine: true, w: 32 },
		{ mine: false, w: 58 }, { mine: true, w: 45 },
	];
</script>

<div class="skeleton-wrap">
	<div class="skeleton-header">
		<div class="skel-block" style="width:160px; height:18px; border-radius:6px"></div>
		<div class="skel-block" style="width:200px; height:11px; border-radius:4px; margin-top:5px"></div>
	</div>

	<div class="skeleton-messages">
		<div class="date-chip skel-block" style="width:120px; height:12px; border-radius:6px; margin: 8px auto 16px"></div>

		{#each bubbles as b, i}
			<div class="row" class:mine={b.mine}>
				{#if !b.mine}
					<div class="skel-block avatar"></div>
				{/if}
				<div class="bubble-col" class:mine={b.mine}>
					{#if !b.mine && i % 4 === 0}
						<div class="skel-block sender-label" style="width:80px; height:10px; border-radius:4px; margin-bottom:4px; margin-left:4px"></div>
					{/if}
					<div
						class="skel-block bubble"
						class:mine={b.mine}
						style="width:{b.w}%; max-width:360px"
					></div>
				</div>
			</div>
			{#if i === 5}
				<div class="date-chip skel-block" style="width:100px; height:12px; border-radius:6px; margin: 12px auto"></div>
			{/if}
		{/each}
	</div>
</div>

<style>
	.skeleton-wrap {
		display: flex;
		flex-direction: column;
		height: 100%;
		background: #0d0d0d;
	}
	.skeleton-header {
		padding: 16px 20px;
		border-bottom: 1px solid #222;
		background: #111;
		flex-shrink: 0;
	}
	.skeleton-messages {
		flex: 1;
		overflow: hidden;
		padding: 16px 20px;
		display: flex;
		flex-direction: column;
		gap: 6px;
	}

	/* shimmer animation */
	.skel-block {
		background: linear-gradient(90deg, #1a1a1a 25%, #252525 50%, #1a1a1a 75%);
		background-size: 200% 100%;
		animation: shimmer 1.4s infinite;
		flex-shrink: 0;
	}
	@keyframes shimmer {
		0%   { background-position: 200% 0; }
		100% { background-position: -200% 0; }
	}

	.row {
		display: flex;
		align-items: flex-end;
		gap: 8px;
		margin-bottom: 4px;
	}
	.row.mine { flex-direction: row-reverse; }
	.avatar {
		width: 28px;
		height: 28px;
		border-radius: 50%;
		flex-shrink: 0;
	}
	.bubble-col {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		flex: 1;
	}
	.bubble-col.mine { align-items: flex-end; }
	.bubble {
		height: 34px;
		border-radius: 18px 18px 18px 4px;
	}
	.bubble.mine {
		border-radius: 18px 18px 4px 18px;
	}
	.date-chip { align-self: center; }
</style>
