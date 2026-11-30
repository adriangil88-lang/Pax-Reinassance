/* Conexión directa entre navegadores (WebRTC), sin servidor de partida. Señalización manual por códigos. */
(function () {
  const ICE = [{ urls: 'stun:stun.l.google.com:19302' }];
  const b64 = u8 => { let s = ''; u8.forEach(b => s += String.fromCharCode(b)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
  const unb64 = t => { t = t.replace(/-/g, '+').replace(/_/g, '/'); while (t.length % 4) t += '='; const s = atob(t); return Uint8Array.from(s, c => c.charCodeAt(0)); };
  async function pack(obj) {
    const raw = new TextEncoder().encode(JSON.stringify(obj));
    if (typeof CompressionStream !== 'undefined') {
      const cs = new CompressionStream('deflate-raw'); const w = cs.writable.getWriter(); w.write(raw); w.close();
      return 'PR1:' + b64(new Uint8Array(await new Response(cs.readable).arrayBuffer()));
    }
    return 'PR0:' + b64(raw);
  }
  async function unpack(code) {
    code = (code || '').replace(/\s+/g, ''); const k = code.slice(0, 4), d = unb64(code.slice(4));
    if (k === 'PR1:') { const ds = new DecompressionStream('deflate-raw'); const w = ds.writable.getWriter(); w.write(d); w.close(); return JSON.parse(await new Response(ds.readable).text()); }
    if (k === 'PR0:') return JSON.parse(new TextDecoder().decode(d));
    throw new Error('Código no válido');
  }
  function gathered(pc) {
    return new Promise(res => {
      if (pc.iceGatheringState === 'complete') return res();
      const t = setTimeout(res, 4000);
      pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); res(); } });
    });
  }
  function Peer(role) {
    const me = { role, pc: new RTCPeerConnection({ iceServers: ICE }), ch: null, onmsg: null, onopen: null, onclose: null, open: false };
    const wire = ch => {
      me.ch = ch;
      ch.onopen = () => { me.open = true; me.onopen && me.onopen(); };
      ch.onclose = () => { me.open = false; me.onclose && me.onclose(); };
      ch.onmessage = e => { try { me.onmsg && me.onmsg(JSON.parse(e.data)); } catch (x) { } };
    };
    me.pc.onconnectionstatechange = () => { if (['failed', 'disconnected', 'closed'].includes(me.pc.connectionState)) { me.open = false; me.onclose && me.onclose(); } };
    me.pc.ondatachannel = e => wire(e.channel);
    me.send = o => { if (me.open) me.ch.send(JSON.stringify(o)); };
    me.createOffer = async () => { wire(me.pc.createDataChannel('pr')); await me.pc.setLocalDescription(await me.pc.createOffer()); await gathered(me.pc); return pack(me.pc.localDescription.toJSON()); };
    me.acceptOffer = async code => { await me.pc.setRemoteDescription(await unpack(code)); await me.pc.setLocalDescription(await me.pc.createAnswer()); await gathered(me.pc); return pack(me.pc.localDescription.toJSON()); };
    me.acceptAnswer = async code => { await me.pc.setRemoteDescription(await unpack(code)); };
    me.close = () => { try { me.pc.close(); } catch (e) { } };
    return me;
  }
  globalThis.PRNet = { Peer, supported: typeof RTCPeerConnection !== 'undefined' };
})();
