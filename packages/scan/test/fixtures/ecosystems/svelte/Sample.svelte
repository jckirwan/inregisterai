<script lang="ts">
  export let open: boolean;
  export let label: string;
  export let go: () => void;
</script>

<section>
  <div on:click={go}>Open</div>
  <div on:click={go} on:keydown={go} tabindex="0">Press</div>
  {#if open}
    <button>Save</button>
  {:else}
    <p>{label}</p>
  {/if}
  {#each [1, 2] as n}<li>{n}</li>{/each}
  <input type="text" aria-label={label} />
  <input type="text" />
</section>
