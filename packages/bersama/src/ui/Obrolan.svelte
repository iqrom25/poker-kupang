<script lang="ts">
  // Tombol audio, mic, emot, dan chat, beserta panelnya. Tampil hanya saat main bersama.
  import { tick } from 'svelte';
  import { EMOTES } from '../emotes.js';
  import type { Obrolan } from './obrolan.svelte.ts';
  import type { Suara } from './suara.svelte.ts';
  import Balon from './Balon.svelte';

  const { chat, suara }: { chat: Obrolan; suara: Suara } = $props();
  const QUICK = ['Mantap!', 'Cepat e!', 'Sabar dulu', 'Ampun!'];
  let emot = $state(false);
  let teks = $state('');
  let log: HTMLOListElement;
  let isian: HTMLInputElement;
  let tombol: HTMLButtonElement;

  const labelAudio = $derived(suara.on ? 'Matikan audio' : 'Nyalakan audio, dengar teman');
  const labelMic = $derived(
    suara.mic ? 'Matikan mic' : 'Nyalakan mic. Tahan untuk bicara sebentar'
  );
  const kirimEmot = (m: object) => {
    chat.kirim(m);
    emot = false;
  };
  async function buka() {
    emot = false;
    chat.buka(true);
    await tick();
    log.scrollTop = 1e6;
    if (matchMedia('(hover:hover)').matches) {
      isian.focus();
    }
  }
  async function tutup() {
    emot = false;
    chat.buka(false);
    await tick();
    tombol.focus();
  }
  async function kirim(e: SubmitEvent) {
    e.preventDefault();
    const t = teks.trim();
    if (!t) {
      return;
    }
    teks = '';
    if (!(await chat.kirim({ a: 'say', t })) && !teks) {
      teks = t;
    }
  }

  // Ikut turun ke pesan terbaru, kecuali pemain sedang membaca pesan lama.
  let diBawah = true;
  // $effect.pre membaca posisi gulir sebelum pesan baru digambar, $effect menggulir sesudahnya.
  $effect.pre(() => {
    void chat.log;
    if (log) {
      diBawah = log.scrollHeight - log.scrollTop - log.clientHeight < 60;
    }
  });
  // Menggulir hanya bisa lewat DOM.
  $effect(() => {
    void chat.log;
    if (diBawah) {
      log.scrollTop = 1e6;
    }
  });
  // Mengosongkan isian saat chat ditutup dari luar komponen ini.
  $effect(() => {
    if (!chat.tampil) {
      teks = '';
      emot = false;
    }
  });
</script>

<svelte:window
  onpointerdown={(e) => {
    if (emot && !(e.target as Element).closest('#emotes,#emote')) {
      emot = false;
    }
  }}
/>

<div id="social" hidden={!chat.tampil}>
  <Balon id="peek" isi={chat.balon.peek} />
  <button
    id="audio"
    class={['round', { busy: suara.linking }]}
    hidden={!suara.supported}
    aria-pressed={suara.on}
    aria-label={labelAudio}
    title={labelAudio}
    onclick={() => suara.audio()}
  >
    <svg viewBox="0 0 24 24">
      <path d="M4 9.5v5h3.5l4.5 4v-13l-4.5 4z" /><path
        class="yes"
        d="M15.5 9a4.5 4.5 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"
      /><path class="no" d="M16 9.5l5 5M21 9.5l-5 5" />
    </svg>
  </button>
  <button
    id="mic"
    class={['round', { loud: suara.talking }]}
    hidden={!suara.supported}
    aria-pressed={suara.mic}
    aria-label={labelMic}
    title={labelMic}
    onclick={() => suara.ketuk()}
    onpointerdown={(e) => suara.tekan(e)}
    onpointerup={() => suara.lepas()}
    onpointercancel={() => suara.lepas()}
    oncontextmenu={(e) => e.preventDefault()}
  >
    <svg viewBox="0 0 24 24">
      <rect x="9" y="3" width="6" height="11" rx="3" /><path
        d="M6 11.5a6 6 0 0 0 12 0M12 17.5V21"
      /><path class="no" d="M4 4l16 16" />
    </svg>
  </button>
  <button
    id="emote"
    class="round"
    aria-label="Kirim emot"
    aria-expanded={emot}
    aria-controls="emotes"
    onclick={() => (emot = !emot)}
  >
    <svg viewBox="0 0 24 24">
      <circle cx="12" cy="12" r="9" /><path d="M8 14c1 2 2.4 3 4 3s3-1 4-3M9 9.5v.01M15 9.5v.01" />
    </svg>
  </button>
  <button
    id="chatbtn"
    class="round"
    aria-label={chat.unread ? `Chat, ${chat.unread} pesan baru` : 'Chat'}
    aria-expanded={chat.terbuka}
    aria-controls="chat"
    bind:this={tombol}
    onclick={buka}
  >
    <svg viewBox="0 0 24 24"><path d="M4 5h16v11H10l-5 4v-4H4z" /></svg><i
      id="unread"
      hidden={!chat.unread}
    >
      {chat.unread > 9 ? '9+' : chat.unread}
    </i>
  </button>
  <div id="emotes" hidden={!emot}>
    <div>
      {#each EMOTES as e, i (e)}<button id="em-{i}" onclick={() => kirimEmot({ a: 'say', e: i })}>
          {e}
        </button>{/each}
    </div>
    <div class="quick">
      {#each QUICK as q, i (q)}<button id="qk-{i}" onclick={() => kirimEmot({ a: 'say', t: q })}>
          {q}
        </button>{/each}
    </div>
  </div>
  <div id="micbox" role="status" hidden={!suara.catatan}>
    <p id="micnote">{suara.catatan?.teks ?? ''}</p>
    <div id="micpick" hidden={!suara.catatan?.pilih}>
      <div id="miclevel"><i style:transform="scaleX({suara.level})"></i></div>
      <label for="micdev">Mic yang dipakai</label><select
        id="micdev"
        onchange={(e) => suara.gantiMic(e.currentTarget.value)}
      >
        {#each suara.alat as d (d.id)}<option value={d.id} selected={d.now}>{d.name}</option>{/each}
      </select>
    </div>
    <button id="micok" class="quiet" onclick={() => (suara.catatan = null)}>Tutup</button>
  </div>
</div>
<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<section
  id="chat"
  aria-label="Chat"
  hidden={!chat.terbuka}
  onkeydown={(e) => {
    if (e.key === 'Escape') {
      tutup();
    }
  }}
>
  <header>
    <h2>Chat</h2>
    <button id="chatclose" class="quiet" onclick={tutup}>Tutup</button>
  </header>
  <p id="chatempty" hidden={chat.log.length > 0}>Belum ada pesan. Sapa temanmu dulu.</p>
  <ol id="chatlog" aria-live="polite" bind:this={log}>
    {#each chat.log as m (m.i)}<li class={{ me: m.s === chat.me }}>
        <b>{m.s === chat.me ? 'Kamu' : m.n}</b><span class={{ emo: m.e !== undefined }}>
          {m.e !== undefined ? EMOTES[m.e] : m.t}
        </span>
      </li>{/each}
  </ol>
  <form id="chatform" class="row" onsubmit={kirim}>
    <input
      id="chattext"
      bind:this={isian}
      bind:value={teks}
      maxlength="120"
      autocomplete="off"
      enterkeyhint="send"
      aria-label="Tulis pesan"
      placeholder="Tulis pesan"
    /><button class="big">Kirim</button>
  </form>
</section>
