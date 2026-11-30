<script>
  import { onMount } from 'svelte';

  let { onchange } = $props();
  let nueva = $state(false);

  onMount(() => {
    nueva = document.documentElement.dataset.nav === 'nueva';
  });

  function alternar() {
    const root = document.documentElement;
    nueva = !nueva;
    if (nueva) root.dataset.nav = 'nueva';
    else delete root.dataset.nav;
    try {
      localStorage.setItem('480academy:nav', nueva ? 'nueva' : 'clasica');
    } catch {
      // The switch still works for the current page when storage is unavailable.
    }
    onchange?.(nueva);
  }
</script>

<button type="button" role="switch" aria-checked={nueva} aria-label="Navegación nueva"
  title={nueva ? 'Volver a la navegación clásica' : 'Probar la navegación nueva'} onclick={alternar}>
  <span class="texto" aria-hidden="true">Nueva<span class="largo"> navegación</span></span>
  <span class="pista" aria-hidden="true"><span class="bola"></span></span>
</button>

<style>
  button {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    flex: none;
    block-size: 44px;
    padding: 0 12px;
    border: 1px solid #77777f;
    border-radius: 22px;
    background: var(--brand-black);
    color: white;
    font-size: 0.8125rem;
    font-weight: 600;
    cursor: pointer;
  }

  button:hover { background: #323232; }
  button:focus-visible { outline-color: white; }

  .pista {
    position: relative;
    inline-size: 30px;
    block-size: 18px;
    border-radius: 9px;
    background: #4d4d4d;
    transition: background-color 120ms ease;
  }

  .bola {
    position: absolute;
    inset-block-start: 2px;
    inset-inline-start: 2px;
    inline-size: 14px;
    block-size: 14px;
    border-radius: 50%;
    background: white;
    transition: transform 120ms ease;
  }

  [aria-checked='true'] .pista { background: var(--brand-red); }
  [aria-checked='true'] .bola { transform: translateX(12px); }

  @media (max-width: 559px) {
    button { padding: 0 10px; gap: 6px; }
    .largo { display: none; }
  }

  @media (max-width: 379px) {
    .texto { display: none; }
  }
</style>
