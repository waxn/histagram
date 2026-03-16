<script lang="ts">
	let { onFiles }: { onFiles: (files: File[]) => void } = $props();

	let dragging = $state(false);
	let inputEl: HTMLInputElement;

	function handleDrop(e: DragEvent) {
		e.preventDefault();
		dragging = false;
		const files = Array.from(e.dataTransfer?.files ?? []).filter((f) => f.name.endsWith('.json'));
		if (files.length) onFiles(files);
	}

	function handleInput(e: Event) {
		const files = Array.from((e.target as HTMLInputElement).files ?? []).filter((f) =>
			f.name.endsWith('.json')
		);
		if (files.length) onFiles(files);
	}
</script>

<div
	class="upload-zone"
	class:dragging
	role="button"
	tabindex="0"
	ondragover={(e) => {
		e.preventDefault();
		dragging = true;
	}}
	ondragleave={() => (dragging = false)}
	ondrop={handleDrop}
	onclick={() => inputEl.click()}
	onkeydown={(e) => e.key === 'Enter' && inputEl.click()}
>
	<div class="upload-icon">📂</div>
	<div class="upload-title">Drop Instagram JSON files here</div>
	<div class="upload-sub">
		From your Instagram data export, select all <code>message_*.json</code> files
		<br />
		(you can select multiple files at once)
	</div>
	<button class="upload-btn" onclick={(e) => { e.stopPropagation(); inputEl.click(); }}>
		Browse Files
	</button>
	<input
		bind:this={inputEl}
		type="file"
		accept=".json"
		multiple
		style="display:none"
		onchange={handleInput}
	/>
</div>

<style>
	.upload-zone {
		border: 2px dashed #444;
		border-radius: 16px;
		padding: 48px 32px;
		text-align: center;
		cursor: pointer;
		transition: border-color 0.2s, background 0.2s;
		background: #111;
		user-select: none;
	}
	.upload-zone:hover,
	.upload-zone.dragging {
		border-color: #a855f7;
		background: #1a0a2a;
	}
	.upload-icon {
		font-size: 48px;
		margin-bottom: 16px;
	}
	.upload-title {
		font-size: 18px;
		font-weight: 600;
		color: #f0f0f0;
		margin-bottom: 8px;
	}
	.upload-sub {
		font-size: 13px;
		color: #888;
		line-height: 1.6;
		margin-bottom: 20px;
	}
	.upload-sub code {
		background: #222;
		padding: 2px 6px;
		border-radius: 4px;
		color: #a855f7;
		font-size: 12px;
	}
	.upload-btn {
		background: #a855f7;
		color: white;
		border: none;
		padding: 10px 24px;
		border-radius: 8px;
		font-size: 14px;
		font-weight: 600;
		cursor: pointer;
		transition: background 0.2s;
	}
	.upload-btn:hover {
		background: #9333ea;
	}
</style>
