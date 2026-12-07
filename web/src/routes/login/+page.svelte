<script lang="ts">
	import { goto } from '$app/navigation';
	import Button from '#lib/components/Button.svelte';
	import Card from '#lib/components/Card.svelte';
	import Input from '#lib/components/Input.svelte';
	import { ApiError, getApi } from '#lib/api/client';
	import { readPublicApiUrl } from '#lib/api/env';
	import { loginFormDefaults, loginHelpText } from '#lib/auth/loginCopy';
	import { LINK_CLASS } from '#lib/ui/affordance';
	import { pushToast } from '#lib/toast';

	const http = Boolean(readPublicApiUrl());
	const defaults = loginFormDefaults(http);
	let email = $state(defaults.email);
	let password = $state(defaults.password);
	let pending = $state(false);
	let error = $state('');

	async function submit(event: Event) {
		event.preventDefault();
		pending = true;
		error = '';
		try {
			await getApi().login(email, password);
			pushToast({ title: '欢迎回来', tone: 'success' });
			await goto('/settings');
		} catch (err) {
			error = err instanceof ApiError ? err.message : '登录失败';
		} finally {
			pending = false;
		}
	}
</script>

<svelte:head>
	<title>轻心 · 登录</title>
</svelte:head>

<section class="mx-auto max-w-md pt-6" data-qx-login-mode={http ? 'http' : 'mock'}>
	<h1 class="text-3xl font-semibold">登录</h1>
	<p class="mt-2 text-base text-[var(--qx-muted)]">{loginHelpText(http)}</p>
	<Card class="mt-6">
		<form class="space-y-4" onsubmit={submit}>
			<Input label="邮箱" type="email" autocomplete="username" bind:value={email} />
			<Input label="密码" type="password" autocomplete="current-password" bind:value={password} />
			{#if error}
				<p class="text-base text-[var(--qx-danger)]">{error}</p>
			{/if}
			<Button type="submit" class="qx-page-action" disabled={pending}
				>{pending ? '登录中…' : '登录'}</Button
			>
		</form>
	</Card>
	<p class="mt-4 text-base">
		还没有账号？
		<a class={LINK_CLASS} href="/register">创建账号</a>
	</p>
</section>
