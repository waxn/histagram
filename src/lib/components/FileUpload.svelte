<script lang="ts">
	let { onFiles }: { onFiles: (files: File[]) => void } = $props();

	let dragging = $state(false);
	let fileInput: HTMLInputElement;
	let folderInput: HTMLInputElement;

	function collect(fileList: FileList | null | undefined): File[] {
		return Array.from(fileList ?? []).filter(
			(f) => f.name.endsWith('.json') || f.name.endsWith('.zip')
		);
	}

	function handleDrop(e: DragEvent) {
		e.preventDefault();
		dragging = false;
		const files = collect(e.dataTransfer?.files);
		if (files.length) onFiles(files);
	}

	function handleFileInput(e: Event) {
		const files = collect((e.target as HTMLInputElement).files);
		if (files.length) onFiles(files);
	}
</script>

<div
	class="zone"
	class:dragging
	role="button"
	tabindex="0"
	ondragover={(e) => { e.preventDefault(); dragging = true; }}
	ondragleave={() => (dragging = false)}
	ondrop={handleDrop}
	onclick={() => fileInput.click()}
	onkeydown={(e) => e.key === 'Enter' && fileInput.click()}
>
	<div class="icon">📂</div>
	<div class="title">Drop your Instagram export here</div>
	<div class="sub">
		Supports a <strong>.zip</strong> file, an unzipped <strong>folder</strong>, or individual
		<code>message_*.json</code> files
	</div>

	<div class="btn-row" role="presentation" onclick={(e) => e.stopPropagation()} onkeydown={(e) => e.stopPropagation()}>
		<button class="btn" onclick={() => fileInput.click()}>Browse files (.zip / .json)</button>
		<button class="btn secondary" onclick={() => folderInput.click()}>Select folder</button>
	</div>

	<!-- File picker -->
	<input
		bind:this={fileInput}
		type="file"
		accept=".json,.zip"
		multiple
		style="display:none"
		onchange={handleFileInput}
	/>
	<!-- Folder picker -->
	<input
		bind:this={folderInput}
		type="file"
		multiple
		webkitdirectory
		style="display:none"
		onchange={handleFileInput}
	/>
</div>

<style>
	.zone {
		border: 2px dashed #262626;
		border-radius: 16px;
		padding: 48px 32px;
		text-align: center;
		cursor: pointer;
		transition: border-color 0.15s, background 0.15s;
		background: #0a0a0a;
		user-select: none;
	}
	.zone:hover,
	.zone.dragging {
		border-color: #3797f0;
		background: #0f1823;
	}
	.icon { font-size: 48px; margin-bottom: 16px; }
	.title { font-size: 18px; font-weight: 600; color: #f0f0f0; margin-bottom: 8px; }
	.sub { font-size: 13px; color: #888; line-height: 1.7; margin-bottom: 20px; }
	.sub strong { color: #ccc; }
	.sub code {
		background: #1c1c1c;
		padding: 2px 6px;
		border-radius: 4px;
		color: #3797f0;
		font-size: 12px;
	}
	.btn-row {
		display: flex;
		gap: 10px;
		justify-content: center;
		flex-wrap: wrap;
	}
	.btn {
		background: #3797f0;
		color: white;
		border: none;
		padding: 10px 22px;
		border-radius: 8px;
		font-size: 14px;
		font-weight: 600;
		cursor: pointer;
		transition: background 0.15s;
	}
	.btn:hover { background: #2d86df; }
	.btn.secondary {
		background: #1c1c1c;
		border: 1px solid #262626;
		color: #a8a8a8;
	}
	.btn.secondary:hover { border-color: #3797f0; color: #f5f5f5; }
</style>
