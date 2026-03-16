<script lang="ts">
	import type { IGConversation, InstagramData } from '$lib/types';
	import { emptyData } from '$lib/types';
	import { parseInstagramExport } from '$lib/parser';
	import FileUpload from '$lib/components/FileUpload.svelte';
	import ConversationList from '$lib/components/ConversationList.svelte';
	import ChatView from '$lib/components/ChatView.svelte';
	import Stats from '$lib/components/Stats.svelte';
	import ProfileView from '$lib/components/ProfileView.svelte';
	import SocialView from '$lib/components/SocialView.svelte';
	import ActivityView from '$lib/components/ActivityView.svelte';
	import ContentView from '$lib/components/ContentView.svelte';
	import SearchesView from '$lib/components/SearchesView.svelte';
	import ChatSkeleton from '$lib/components/ChatSkeleton.svelte';
	import GlobalSearch from '$lib/components/GlobalSearch.svelte';

	type Section = 'messages' | 'profile' | 'social' | 'activity' | 'content' | 'searches' | 'stats';

	let igData: InstagramData = $state(emptyData());
	let selectedConv: IGConversation | null = $state(null);
	let chatJumpIdx: number | undefined = $state(undefined);
	let chatReady = $state(false);
	let section: Section = $state('messages');
	let loading = $state(false);
	let progress = $state({ loaded: 0, total: 1, label: '' });
	let error = $state('');

	async function handleFiles(files: File[]) {
		loading = true;
		error = '';
		progress = { loaded: 0, total: 1, label: 'Starting…' };
		try {
			const result = await parseInstagramExport(files, (loaded, total, label) => {
				progress = { loaded, total, label: label ?? 'Processing…' };
			});
			igData = result;
			if (result.conversations.length === 0 && !result.profile && !result.followers.length) {
				error = 'No recognisable Instagram data found. Make sure you upload .zip or message_*.json files from an Instagram data export.';
			} else {
				section = result.conversations.length > 0 ? 'messages' : result.profile ? 'profile' : 'stats';
				if (result.conversations[0]) selectConv(result.conversations[0]);
			}
		} catch (e) {
			error = `Parse error: ${e instanceof Error ? e.message : String(e)}`;
		} finally {
			loading = false;
		}
	}

	function selectConv(c: IGConversation, jumpIdx?: number) {
		chatReady = false;
		chatJumpIdx = jumpIdx;
		selectedConv = c;
		section = 'messages';
		requestAnimationFrame(() => requestAnimationFrame(() => { chatReady = true; }));
	}

	function reset() {
		for (const url of igData.mediaMap.values()) URL.revokeObjectURL(url);
		igData = emptyData();
		selectedConv = null;
		chatReady = false;
		section = 'messages';
		error = '';
	}

	const hasData = $derived(
		igData.conversations.length > 0 ||
		!!igData.profile ||
		igData.followers.length > 0 ||
		igData.posts.length > 0 ||
		igData.searches.length > 0
	);

	const navItems: { id: Section; icon: string; label: string; count?: () => number }[] = [
		{ id: 'messages', icon: '💬', label: 'Messages', count: () => igData.conversations.length },
		{ id: 'profile', icon: '👤', label: 'Profile' },
		{ id: 'social', icon: '👥', label: 'Social', count: () => igData.followers.length + igData.following.length },
		{ id: 'activity', icon: '❤️', label: 'Activity', count: () => igData.likedPosts.length + igData.comments.length },
		{ id: 'content', icon: '📸', label: 'Content', count: () => igData.posts.length + igData.stories.length + igData.reels.length },
		{ id: 'searches', icon: '🔍', label: 'Searches', count: () => igData.searches.length },
		{ id: 'stats', icon: '📊', label: 'Stats' }
	];
</script>

<svelte:head>
	<title>Histagram</title>
</svelte:head>

{#if !hasData && !loading}
	<div class="landing">
		<div class="landing-inner">
			<div class="logo">Histagram</div>
			<p class="tagline">Your Instagram archive, beautifully browsable</p>
			<FileUpload onFiles={handleFiles} />
			{#if error}<div class="error">{error}</div>{/if}
			<div class="howto">
				<h3>How to get your data</h3>
				<ol>
					<li>Instagram → Settings → <em>Your activity</em> → <em>Download your information</em></li>
					<li>Choose <strong>JSON format</strong>, request the download</li>
					<li>Extract the ZIP — drop the <code>.zip</code> file here, or select the folder, or pick individual <code>message_*.json</code> files</li>
				</ol>
			</div>
		</div>
	</div>
{:else if loading}
	<div class="landing">
		<div class="landing-inner" style="align-items:center; text-align:center">
			<div class="logo">Histagram</div>
			<div class="spinner"></div>
			<div class="load-text">{progress.label || 'Loading…'}</div>
			<div class="prog-bar">
				<div class="prog-fill" style="width:{progress.total > 0 ? (progress.loaded/progress.total)*100 : 0}%"></div>
			</div>
		</div>
	</div>
{:else}
	<div class="app">
		<!-- Left nav -->
		<nav class="nav">
			<div class="nav-logo">H</div>
			{#each navItems as item}
				{@const count = item.count?.()}
				{#if !item.count || count}
					<button
						class="nav-item"
						class:active={section === item.id}
						onclick={() => section = item.id}
						title={item.label}
					>
						<span class="nav-icon">{item.icon}</span>
						<span class="nav-label">{item.label}</span>
						{#if count}
							<span class="nav-badge">{count > 999 ? Math.floor(count/1000)+'k' : count}</span>
						{/if}
					</button>
				{/if}
			{/each}
			<div class="nav-spacer"></div>
			<div class="nav-username">
				<div class="nav-username-label">Your username</div>
				<input
					class="nav-username-input"
					type="text"
					placeholder="e.g. john_doe"
					bind:value={igData.myUsername}
					title="Set your username so your messages appear on the right"
				/>
			</div>
			<button class="nav-item reset" onclick={reset} title="Load new data">↩ Load new</button>
		</nav>

		<!-- Content area -->
		<div class="content">
			{#if section === 'messages'}
				<!-- Conversation list + chat -->
				<div class="messages-layout">
					<div class="conv-sidebar">
						<GlobalSearch
							conversations={igData.conversations}
							onNavigate={(conv, idx) => selectConv(conv, idx)}
						/>
						<ConversationList
							conversations={igData.conversations}
							selected={selectedConv}
							myUsername={igData.myUsername}
							onSelect={(c) => selectConv(c)}
						/>
					</div>
					<div class="chat-area">
						{#if !selectedConv}
							<div class="empty-state">
								<div style="font-size:48px">💬</div>
								<div>Select a conversation</div>
							</div>
						{:else if !chatReady}
							<ChatSkeleton title={selectedConv.title} />
						{:else}
							{#key selectedConv.id}
								<ChatView conversation={selectedConv} myUsername={igData.myUsername} jumpToIdx={chatJumpIdx} mediaMap={igData.mediaMap} />
							{/key}
						{/if}
					</div>
				</div>

			{:else if section === 'profile'}
				<ProfileView profile={igData.profile} myUsername={igData.myUsername} />

			{:else if section === 'social'}
				<SocialView
					followers={igData.followers}
					following={igData.following}
					blocked={igData.blocked}
					closeFriends={igData.closeFriends}
				/>

			{:else if section === 'activity'}
				<ActivityView
					likedPosts={igData.likedPosts}
					likedStories={igData.likedStories}
					likedComments={igData.likedComments}
					comments={igData.comments}
				/>

			{:else if section === 'content'}
				<ContentView posts={igData.posts} stories={igData.stories} reels={igData.reels} />

			{:else if section === 'searches'}
				<SearchesView searches={igData.searches} />

			{:else if section === 'stats'}
				<Stats data={igData} />
			{/if}
		</div>

	</div>
{/if}

<style>
	:global(*, *::before, *::after) { box-sizing: border-box; }
	:global(body) {
		margin: 0;
		padding: 0;
		background: #0a0a0a;
		color: #f0f0f0;
		font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
		height: 100vh;
		overflow: hidden;
	}
	:global(html) { height: 100%; }
	:global(#svelte) { height: 100vh; display: flex; flex-direction: column; }

	/* ── Landing ── */
	.landing {
		min-height: 100vh;
		display: flex;
		align-items: center;
		justify-content: center;
		padding: 32px;
		overflow-y: auto;
		background: radial-gradient(ellipse at 60% 20%, #1a0a2a 0%, #0a0a0a 60%);
	}
	.landing-inner {
		width: 100%;
		max-width: 600px;
		display: flex;
		flex-direction: column;
		gap: 0;
	}
	.logo {
		font-size: 42px;
		font-weight: 800;
		background: linear-gradient(135deg, #a855f7, #3b82f6, #ec4899);
		-webkit-background-clip: text;
		-webkit-text-fill-color: transparent;
		background-clip: text;
		text-align: center;
		margin-bottom: 8px;
	}
	.tagline { text-align: center; color: #666; margin: 0 0 28px; font-size: 15px; }
	.error {
		margin-top: 14px;
		padding: 12px 16px;
		background: #2a0a0a;
		border: 1px solid #ef444444;
		border-radius: 8px;
		color: #ef4444;
		font-size: 13px;
	}
	.howto {
		margin-top: 28px;
		background: #111;
		border: 1px solid #222;
		border-radius: 12px;
		padding: 18px 22px;
	}
	.howto h3 { margin: 0 0 10px; font-size: 13px; color: #888; text-transform: uppercase; letter-spacing: 0.5px; }
	.howto ol { margin: 0; padding-left: 18px; color: #999; font-size: 13px; line-height: 2; }
	.howto strong { color: #ccc; }
	.howto em { color: #aaa; font-style: normal; }
	.howto code { background: #1a1a1a; padding: 1px 5px; border-radius: 4px; color: #a855f7; font-size: 12px; }

	/* Loading */
	.spinner {
		width: 40px;
		height: 40px;
		border: 3px solid #333;
		border-top-color: #a855f7;
		border-radius: 50%;
		animation: spin 0.8s linear infinite;
		margin: 20px auto;
	}
	@keyframes spin { to { transform: rotate(360deg); } }
	.load-text { color: #ccc; font-size: 15px; margin-bottom: 12px; font-weight: 500; }
	.load-sub { font-size: 12px; color: #555; margin-top: 6px; }
	.prog-bar { width: 300px; height: 4px; background: #222; border-radius: 2px; overflow: hidden; }
	.prog-fill { height: 100%; background: linear-gradient(90deg, #a855f7, #3b82f6); border-radius: 2px; transition: width 0.15s; }

	/* ── App layout ── */
	.app {
		display: flex;
		height: 100vh;
		overflow: hidden;
		position: relative;
	}

	/* Left nav */
	.nav {
		width: 200px;
		flex-shrink: 0;
		background: #0d0d0d;
		border-right: 1px solid #1e1e1e;
		display: flex;
		flex-direction: column;
		padding: 8px 0;
		height: 100%;
	}
	.nav-logo {
		font-size: 22px;
		font-weight: 800;
		background: linear-gradient(135deg, #a855f7, #3b82f6);
		-webkit-background-clip: text;
		-webkit-text-fill-color: transparent;
		background-clip: text;
		padding: 12px 16px 16px;
		letter-spacing: -0.5px;
	}
	.nav-item {
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 9px 16px;
		background: none;
		border: none;
		color: #666;
		font-size: 13px;
		cursor: pointer;
		text-align: left;
		width: 100%;
		border-radius: 0;
		transition: background 0.15s, color 0.15s;
		position: relative;
	}
	.nav-item:hover { background: #1a1a1a; color: #ccc; }
	.nav-item.active {
		background: #1e0a3a;
		color: #a855f7;
		border-right: 2px solid #a855f7;
	}
	.nav-item.reset { color: #555; }
	.nav-item.reset:hover { color: #ef4444; }
	.nav-icon { font-size: 16px; flex-shrink: 0; }
	.nav-label { flex: 1; }
	.nav-badge {
		font-size: 10px;
		background: #222;
		color: #666;
		padding: 1px 5px;
		border-radius: 8px;
	}
	.nav-item.active .nav-badge { background: #3d2060; color: #a855f7; }
	.nav-spacer { flex: 1; }
	.nav-username {
		padding: 10px 14px 4px;
		border-top: 1px solid #1e1e1e;
	}
	.nav-username-label {
		font-size: 10px;
		color: #555;
		text-transform: uppercase;
		letter-spacing: 0.5px;
		margin-bottom: 5px;
	}
	.nav-username-input {
		width: 100%;
		background: #1a1a1a;
		border: 1px solid #2a2a2a;
		border-radius: 6px;
		padding: 6px 10px;
		color: #e0e0e0;
		font-size: 12px;
		outline: none;
		box-sizing: border-box;
		transition: border-color 0.2s;
	}
	.nav-username-input:focus { border-color: #a855f7; }
	.nav-username-input::placeholder { color: #444; }

	/* Content */
	.content {
		flex: 1;
		min-width: 0;
		height: 100%;
		overflow: hidden;
		display: flex;
		flex-direction: column;
	}

	/* Messages 2-panel */
	.messages-layout {
		display: flex;
		height: 100%;
		overflow: hidden;
	}
	.conv-sidebar {
		width: 300px;
		flex-shrink: 0;
		height: 100%;
		border-right: 1px solid #1e1e1e;
	}
	.conv-sidebar :global(.sidebar) {
		height: 100%;
	}
	.chat-area {
		flex: 1;
		min-width: 0;
		height: 100%;
	}
	.empty-state {
		height: 100%;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 12px;
		color: #555;
		font-size: 14px;
	}

</style>
