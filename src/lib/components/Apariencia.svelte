<script>
  import { onMount } from 'svelte';

  let dark = $state(false);

  function aplicar(oscuro) {
    dark = oscuro;
    document.documentElement.dataset.theme = oscuro ? 'dark' : 'light';
  }

  onMount(() => {
    const root = document.documentElement;
    const system = window.matchMedia?.('(prefers-color-scheme: dark)');
    dark = root.dataset.theme === 'dark';

    function seguirSistema(event) {
      if (!root.hasAttribute('data-theme-override')) aplicar(event.matches);
    }

    system?.addEventListener?.('change', seguirSistema);
    return () => system?.removeEventListener?.('change', seguirSistema);
  });

  function alternar() {
    const root = document.documentElement;
    aplicar(root.dataset.theme !== 'dark');
    root.dataset.themeOverride = '';
    try {
      localStorage.setItem('480academy:theme', root.dataset.theme);
    } catch {
      // The switch still works for the current page when storage is unavailable.
    }
  }
</script>

<button type="button" role="switch" aria-label="Modo oscuro" aria-checked={dark}
  title={dark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'} onclick={alternar}>
  <span class="moon" aria-hidden="true">☾</span>
  <span class="sun" aria-hidden="true">☀</span>
</button>

<style>
  button {
    display: grid;
    place-items: center;
    flex: none;
    inline-size: 44px;
    block-size: 44px;
    padding: 0;
    border: 1px solid #77777f;
    border-radius: 50%;
    background: var(--brand-black);
    color: white;
    font: 1.4rem/1 system-ui, sans-serif;
    cursor: pointer;
  }

  button:hover { background: #323232; }
  button:focus-visible { outline-color: white; }
  .sun, :global(html[data-theme='dark']) .moon { display: none; }
  :global(html[data-theme='dark']) .sun { display: inline; }
</style>
