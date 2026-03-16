<script lang="ts">
	import type { IGConversation } from '$lib/types';
	import { parseFiles } from '$lib/parser';
	import FileUpload from '$lib/components/FileUpload.svelte';
	import ConversationList from '$lib/components/ConversationList.svelte';
	import ChatView from '$lib/components/ChatView.svelte';
	import Stats from '$lib/components/Stats.svelte';

	let conversations: IGConversation[] = $state([]);
	let selectedConv: IGConversation | null = $state(null);
	let view: 'chat' | 'stats' = $state('chat');
	let loading = $state(false);
	let progress = $state({ loaded: 0, total: 0 });
	let myUsername = $state('');
	let error = $state('');

	async function handleFiles(files: File[]) {
		loading = true;
		error = '';
		progress = { loaded: 0, total: files.length };
		try {
			const result = await parseFiles(files, (loaded, total) => {
				progress = { loaded, total };
			});
			conversations = result.conversations;
			myUsername = result.myUsername;
			if (result.conversations.length === 0) {
				error = 'No valid Instagram message JSON files found. Make sure you select message_*.json files from your Instagram data export.';
			} else {
				selectedConv = result.conversations[0];
			}
		} catch (e) {
			error = `Failed to parse files: ${e instanceof Error ? e.message : String(e)}`;
		} finally {
			loading = false;
		}
	}

	function reset() {
		conversations = [];
		selectedConv = null;
		myUsername = '';
		error = '';
	}
</script>

<svelte:head>
	<title>Histagram — Instagram Archive Viewer</title>
</svelte:head>

{#if conversations.length === 0}
	<!-- Landing / upload screen -->
	<div class="landing">
		<div class="landing-content">
			<div class="logo">
				<span class="logo-text">Histagram</span>
			</div>
			<p class="tagline">Browse your Instagram message history</p>

			{#if loading}
				<div class="loading-box">
					<div class="spinner"></div>
					<div class="loading-text">
						Parsing files… {progress.loaded}/{progress.total}
					</div>
					<div class="progress-bar">
						<div
							class="progress-fill"
							style="width: {progress.total ? (progress.loaded / progress.total) * 100 : 0}%"
						></div>
					</div>
				</div>
			{:else}
				<FileUpload onFiles={handleFiles} />
				{#if error}
					<div class="error">{error}</div>
				{/if}
				<div class="how-to">
					<h3>How to get your Instagram data</h3>
					<ol>
						<li>Go to Instagram → Settings → Your activity → Download your information</li>
						<li>Select <strong>Messages</strong>, choose <strong>JSON format</strong></li>
						<li>Download and unzip the archive</li>
						<li>Find files in <code>messages/inbox/*/message_*.json</code></li>
						<li>Select all those JSON files and drop them above</li>
					</ol>
				</div>
			{/if}
		</div>
	</div>
{:else}
	<!-- Main app -->
	<div class="app">
		<!-- Sidebar -->
		<div class="sidebar-wrap">
			<ConversationList
				{conversations}
				selected={selectedConv}
				{myUsername}
				onSelect={(c) => {
					selectedConv = c;
					view = 'chat';
				}}
			/>
			<div class="sidebar-footer">
				<button
					class="footer-btn"
					class:active={view === 'stats'}
					onclick={() => (view = 'stats')}
				>
					📊 Stats
				</button>
				<button class="footer-btn reset-btn" onclick={reset}> ↩ Reset </button>
			</div>
		</div>

		<!-- Main panel -->
		<div class="main-panel">
			{#if view === 'stats'}
				<Stats {conversations} {myUsername} />
			{:else if selectedConv}
				{#key selectedConv.id}
					<ChatView conversation={selectedConv} {myUsername} />
				{/key}
			{:else}
				<div class="empty-state">
					<div class="empty-icon">💬</div>
					<div>Select a conversation to start reading</div>
				</div>
			{/if}
		</div>

		<!-- Username bar (top right) -->
		<div class="username-bar">
			<label>
				Your username:
				<input
					class="username-input"
					type="text"
					placeholder="e.g. john_doe"
					bind:value={myUsername}
				/>
			</label>
		</div>
	</div>
{/if}

<style>
	:global(*, *::before, *::after) {
		box-sizing: border-box;
	}
	:global(body) {
		margin: 0;
		padding: 0;
		background: #0a0a0a;
		color: #f0f0f0;
		font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
		height: 100vh;
		overflow: hidden;
	}
	:global(html) {
		height: 100%;
	}
	:global(#svelte) {
		height: 100vh;
		display: flex;
		flex-direction: column;
	}

	/* Landing */
	.landing {
		min-height: 100vh;
		display: flex;
		align-items: center;
		justify-content: center;
		padding: 32px;
		overflow-y: auto;
		background: radial-gradient(ellipse at 60% 20%, #1a0a2a 0%, #0a0a0a 60%);
	}
	.landing-content {
		width: 100%;
		max-width: 600px;
	}
	.logo {
		text-align: center;
		margin-bottom: 8px;
	}
	.logo-text {
		font-size: 40px;
		font-weight: 800;
		background: linear-gradient(135deg, #a855f7, #3b82f6, #ec4899);
		-webkit-background-clip: text;
		-webkit-text-fill-color: transparent;
		background-clip: text;
	}
	.tagline {
		text-align: center;
		color: #666;
		margin: 0 0 32px;
		font-size: 15px;
	}
	.loading-box {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 16px;
		padding: 40px;
	}
	.spinner {
		width: 40px;
		height: 40px;
		border: 3px solid #333;
		border-top-color: #a855f7;
		border-radius: 50%;
		animation: spin 0.8s linear infinite;
	}
	@keyframes spin {
		to { transform: rotate(360deg); }
	}
	.loading-text {
		color: #888;
		font-size: 14px;
	}
	.progress-bar {
		width: 100%;
		max-width: 300px;
		height: 4px;
		background: #222;
		border-radius: 2px;
		overflow: hidden;
	}
	.progress-fill {
		height: 100%;
		background: linear-gradient(90deg, #a855f7, #3b82f6);
		border-radius: 2px;
		transition: width 0.2s;
	}
	.error {
		margin-top: 16px;
		padding: 12px 16px;
		background: #2a0a0a;
		border: 1px solid #ef444444;
		border-radius: 8px;
		color: #ef4444;
		font-size: 13px;
	}
	.how-to {
		margin-top: 32px;
		background: #111;
		border: 1px solid #222;
		border-radius: 12px;
		padding: 20px 24px;
	}
	.how-to h3 {
		margin: 0 0 12px;
		font-size: 14px;
		color: #888;
		text-transform: uppercase;
		letter-spacing: 0.5px;
	}
	.how-to ol {
		margin: 0;
		padding-left: 20px;
		color: #999;
		font-size: 13px;
		line-height: 2;
	}
	.how-to strong {
		color: #ccc;
	}
	.how-to code {
		background: #1a1a1a;
		padding: 1px 6px;
		border-radius: 4px;
		color: #a855f7;
		font-size: 12px;
	}

	/* App layout */
	.app {
		display: flex;
		height: 100vh;
		overflow: hidden;
		position: relative;
	}
	.sidebar-wrap {
		width: 300px;
		flex-shrink: 0;
		display: flex;
		flex-direction: column;
		height: 100%;
	}
	.sidebar-wrap :global(.sidebar) {
		flex: 1;
		min-height: 0;
	}
	.sidebar-footer {
		display: flex;
		gap: 1px;
		background: #222;
		border-top: 1px solid #222;
		flex-shrink: 0;
	}
	.footer-btn {
		flex: 1;
		padding: 12px 8px;
		background: #111;
		border: none;
		color: #888;
		font-size: 13px;
		cursor: pointer;
		transition: background 0.15s, color 0.15s;
	}
	.footer-btn:hover {
		background: #1a1a1a;
		color: #f0f0f0;
	}
	.footer-btn.active {
		background: #1e0a3a;
		color: #a855f7;
	}
	.footer-btn.reset-btn:hover {
		color: #ef4444;
	}
	.main-panel {
		flex: 1;
		min-width: 0;
		height: 100%;
		display: flex;
		flex-direction: column;
	}
	.empty-state {
		flex: 1;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 12px;
		color: #555;
		font-size: 14px;
	}
	.empty-icon {
		font-size: 48px;
	}

	/* Username bar */
	.username-bar {
		position: absolute;
		top: 10px;
		right: 16px;
		z-index: 10;
	}
	.username-bar label {
		font-size: 12px;
		color: #666;
		display: flex;
		align-items: center;
		gap: 8px;
	}
	.username-input {
		background: #1a1a1a;
		border: 1px solid #333;
		border-radius: 6px;
		padding: 4px 10px;
		color: #f0f0f0;
		font-size: 12px;
		outline: none;
		width: 140px;
		transition: border-color 0.2s;
	}
	.username-input:focus {
		border-color: #a855f7;
	}
	.username-input::placeholder {
		color: #444;
	}
</style>
