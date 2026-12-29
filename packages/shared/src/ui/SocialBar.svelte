<script lang="ts">
  // Tombol audio, mic, emot, dan chat, beserta panelnya. Tampil hanya saat main bersama.
  import { tick } from 'svelte';
  import { EMOTES } from '../room/emotes.js';
  import type { ChatState } from './chat-state.svelte.ts';
  import type { VoiceState } from './voice-state.svelte.ts';
  import Bubble from './Bubble.svelte';

  const { chat, voice }: { chat: ChatState; voice: VoiceState } = $props();
  const QUICK = ['Mantap!', 'Cepat e!', 'Sabar dulu', 'Ampun!'];
  let emotesOpen = $state(false);
  let draft = $state('');
  let log: HTMLOListElement;
  let input: HTMLInputElement;
  let chatButton: HTMLButtonElement;

  const audioLabel = $derived(voice.on ? 'Matikan audio' : 'Nyalakan audio, dengar teman');
  const micLabel = $derived(
    voice.mic ? 'Matikan mic' : 'Nyalakan mic. Tahan untuk bicara sebentar'
  );
  const sendEmote = (m: object) => {
    chat.send(m);
    emotesOpen = false;
  };
  async function openChat() {
    emotesOpen = false;
    chat.setOpen(true);
    await tick();
    log.scrollTop = 1e6;
    if (matchMedia('(hover:hover)').matches) {
      input.focus();
    }
  }
  async function closeChat() {
    emotesOpen = false;
    chat.setOpen(false);
    await tick();
    chatButton.focus();
  }
  async function submit(e: SubmitEvent) {
    e.preventDefault();
    const t = draft.trim();
    if (!t) {
      return;
    }
    draft = '';
    if (!(await chat.send({ a: 'say', t })) && !draft) {
      draft = t;
    }
  }

  // Ikut turun ke pesan terbaru, kecuali pemain sedang membaca pesan lama.
  let atBottom = true;
  // $effect.pre membaca posisi gulir sebelum pesan baru digambar, $effect menggulir sesudahnya.
  $effect.pre(() => {
    void chat.log;
    if (log) {
      atBottom = log.scrollHeight - log.scrollTop - log.clientHeight < 60;
    }
  });
  // Menggulir hanya bisa lewat DOM.
  $effect(() => {
    void chat.log;
    if (atBottom) {
      log.scrollTop = 1e6;
    }
  });
  // Mengosongkan isian saat chat ditutup dari luar komponen ini.
  $effect(() => {
    if (!chat.visible) {
      draft = '';
      emotesOpen = false;
    }
  });
</script>

<svelte:window
  onpointerdown={(e) => {
    if (emotesOpen && !(e.target as Element).closest('#emotes,#emote')) {
      emotesOpen = false;
    }
  }}
/>

<div id="social" hidden={!chat.visible}>
  <Bubble id="peek" bubble={chat.bubbles.peek} />
  <button
    id="audio"
    class={['round', { busy: voice.linking }]}
    hidden={!voice.supported}
    aria-pressed={voice.on}
    aria-label={audioLabel}
    title={audioLabel}
    onclick={() => voice.audio()}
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
    class={['round', { loud: voice.talking }]}
    hidden={!voice.supported}
    aria-pressed={voice.mic}
    aria-label={micLabel}
    title={micLabel}
    onclick={() => voice.tap()}
    onpointerdown={(e) => voice.press(e)}
    onpointerup={() => voice.release()}
    onpointercancel={() => voice.release()}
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
    aria-expanded={emotesOpen}
    aria-controls="emotes"
    onclick={() => (emotesOpen = !emotesOpen)}
  >
    <svg viewBox="0 0 24 24">
      <circle cx="12" cy="12" r="9" /><path d="M8 14c1 2 2.4 3 4 3s3-1 4-3M9 9.5v.01M15 9.5v.01" />
    </svg>
  </button>
  <button
    id="chatbtn"
    class="round"
    aria-label={chat.unread ? `Chat, ${chat.unread} pesan baru` : 'Chat'}
    aria-expanded={chat.open}
    aria-controls="chat"
    bind:this={chatButton}
    onclick={openChat}
  >
    <svg viewBox="0 0 24 24"><path d="M4 5h16v11H10l-5 4v-4H4z" /></svg><i
      id="unread"
      hidden={!chat.unread}
    >
      {chat.unread > 9 ? '9+' : chat.unread}
    </i>
  </button>
  <div id="emotes" hidden={!emotesOpen}>
    <div>
      {#each EMOTES as e, i (e)}<button id="em-{i}" onclick={() => sendEmote({ a: 'say', e: i })}>
          {e}
        </button>{/each}
    </div>
    <div class="quick">
      {#each QUICK as q, i (q)}<button id="qk-{i}" onclick={() => sendEmote({ a: 'say', t: q })}>
          {q}
        </button>{/each}
    </div>
  </div>
  <div id="micbox" role="status" hidden={!voice.note}>
    <p id="micnote">{voice.note?.text ?? ''}</p>
    <div id="micpick" hidden={!voice.note?.pickMic}>
      <div id="miclevel"><i style:transform="scaleX({voice.level})"></i></div>
      <label for="micdev">Mic yang dipakai</label><select
        id="micdev"
        onchange={(e) => voice.changeMic(e.currentTarget.value)}
      >
        {#each voice.devices as d (d.id)}<option value={d.id} selected={d.now}>
            {d.name}
          </option>{/each}
      </select>
    </div>
    <button id="micok" class="quiet" onclick={() => (voice.note = null)}>Tutup</button>
  </div>
</div>
<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<section
  id="chat"
  aria-label="Chat"
  hidden={!chat.open}
  onkeydown={(e) => {
    if (e.key === 'Escape') {
      closeChat();
    }
  }}
>
  <header>
    <h2>Chat</h2>
    <button id="chatclose" class="quiet" onclick={closeChat}>Tutup</button>
  </header>
  <p id="chatempty" hidden={chat.log.length > 0}>Belum ada pesan. Sapa temanmu dulu.</p>
  <ol id="chatlog" aria-live="polite" bind:this={log}>
    {#each chat.log as m (m.i)}<li class={{ me: m.s === chat.me }}>
        <b>{m.s === chat.me ? 'Kamu' : m.n}</b><span class={{ emo: m.e !== undefined }}>
          {m.e !== undefined ? EMOTES[m.e] : m.t}
        </span>
      </li>{/each}
  </ol>
  <form id="chatform" class="row" onsubmit={submit}>
    <input
      id="chattext"
      bind:this={input}
      bind:value={draft}
      maxlength="120"
      autocomplete="off"
      enterkeyhint="send"
      aria-label="Tulis pesan"
      placeholder="Tulis pesan"
    /><button class="big">Kirim</button>
  </form>
</section>
