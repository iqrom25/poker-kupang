// Alamat STUN/TURN untuk obrolan suara. TURN dipakai bila TURN_URLS, TURN_USERNAME, dan TURN_CREDENTIAL diisi (penyedia mana pun), atau TURN_KEY_ID dan TURN_KEY_API_TOKEN (Cloudflare).
const STUN = [{ urls: ['stun:stun.cloudflare.com:3478', 'stun:stun.l.google.com:19302'] }];
export async function iceServers(env = process.env) {
  const {
    TURN_KEY_ID: id,
    TURN_KEY_API_TOKEN: secret,
    TURN_URLS,
    TURN_USERNAME: username,
    TURN_CREDENTIAL: credential
  } = env;
  if (TURN_URLS && username && credential) {
    return [
      ...STUN,
      {
        urls: TURN_URLS.split(',')
          .map((u) => u.trim())
          .filter(Boolean),
        username,
        credential
      }
    ];
  }
  if (!id || !secret) {
    return STUN;
  }
  try {
    const r = await fetch(
      `https://rtc.live.cloudflare.com/v1/turn/keys/${id}/credentials/generate-ice-servers`,
      {
        method: 'POST',
        headers: { authorization: `Bearer ${secret}`, 'content-type': 'application/json' },
        body: JSON.stringify({ ttl: 6 * 3600 }),
        signal: AbortSignal.timeout(5000)
      }
    );
    if (!r.ok) {
      throw Error('TURN ' + r.status);
    }
    return [(await r.json()).iceServers].flat();
  } catch (e) {
    console.error(e);
    return STUN;
  }
}
