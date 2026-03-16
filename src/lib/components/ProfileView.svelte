<script lang="ts">
	import type { IGProfile } from '$lib/types';

	let { profile, myUsername }: { profile: IGProfile | null; myUsername: string } = $props();

	const fields = $derived(
		profile
			? [
					{ label: 'Name', value: profile.name },
					{ label: 'Username', value: profile.username || myUsername },
					{ label: 'Email', value: profile.email },
					{ label: 'Phone', value: profile.phone },
					{ label: 'Bio', value: profile.bio },
					{ label: 'Gender', value: profile.gender },
					{ label: 'Date of Birth', value: profile.dateOfBirth },
					{
						label: 'Account Type',
						value: profile.privateAccount ? 'Private' : 'Public'
					}
				].filter((f) => f.value)
			: []
	);
</script>

<div class="view">
	<h1 class="page-title">Profile</h1>

	{#if !profile}
		<div class="empty">
			No profile data found.<br />
			<span>Make sure to include <code>personal_information/personal_information.json</code></span>
		</div>
	{:else}
		<div class="profile-card">
			<div class="avatar">
				{(profile.username || myUsername || '?').slice(0, 1).toUpperCase()}
			</div>
			<div class="profile-name">{profile.name || profile.username || myUsername}</div>
			{#if profile.username || myUsername}
				<div class="profile-handle">@{profile.username || myUsername}</div>
			{/if}
			{#if profile.bio}
				<div class="profile-bio">{profile.bio}</div>
			{/if}
		</div>

		<div class="fields">
			{#each fields as f}
				<div class="field">
					<div class="field-label">{f.label}</div>
					<div class="field-value">{f.value}</div>
				</div>
			{/each}
		</div>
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
		margin: 0 0 24px;
	}
	.empty {
		color: #666;
		font-size: 14px;
		line-height: 1.8;
	}
	.empty code {
		background: #1a1a1a;
		padding: 2px 6px;
		border-radius: 4px;
		color: #a855f7;
		font-size: 12px;
	}
	.profile-card {
		background: #111;
		border: 1px solid #222;
		border-radius: 16px;
		padding: 28px;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 8px;
		margin-bottom: 24px;
		max-width: 400px;
	}
	.avatar {
		width: 72px;
		height: 72px;
		border-radius: 50%;
		background: linear-gradient(135deg, #a855f7, #3b82f6);
		display: flex;
		align-items: center;
		justify-content: center;
		font-size: 32px;
		font-weight: 700;
		color: white;
		margin-bottom: 8px;
	}
	.profile-name {
		font-size: 20px;
		font-weight: 700;
		color: #f0f0f0;
	}
	.profile-handle {
		font-size: 14px;
		color: #888;
	}
	.profile-bio {
		font-size: 14px;
		color: #ccc;
		text-align: center;
		line-height: 1.5;
		margin-top: 4px;
		white-space: pre-wrap;
	}
	.fields {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
		gap: 12px;
		max-width: 900px;
	}
	.field {
		background: #111;
		border: 1px solid #222;
		border-radius: 10px;
		padding: 14px 18px;
	}
	.field-label {
		font-size: 11px;
		color: #666;
		text-transform: uppercase;
		letter-spacing: 0.5px;
		margin-bottom: 4px;
	}
	.field-value {
		font-size: 14px;
		color: #e0e0e0;
		word-break: break-word;
		white-space: pre-wrap;
	}
</style>
