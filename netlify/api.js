// Proxy: เก็บ URL และ API_KEY ไว้ฝั่ง Server
exports.handler = async (ev) => {
  const reply = (code, body) => ({ statusCode: code, headers: { 'Content-Type': 'application/json' }, body });
  const err = (c, m) => reply(c, JSON.stringify({ success: false, message: m, data: null }));
  if (ev.httpMethod !== 'POST' || (ev.body || '').length > 5000) return err(400, 'คำขอไม่ถูกต้อง');
  try {
    const { action, data, token } = JSON.parse(ev.body);
    const r = await fetch(process.env.GAS_URL, { method: 'POST', body: JSON.stringify({
      action, data, token, key: process.env.API_KEY, ip: ev.headers['x-nf-client-connection-ip'] }) });
    return reply(200, JSON.stringify(await r.json()));
  } catch { return err(502, 'เชื่อมต่อฐานข้อมูลไม่ได้ กรุณาลองใหม่'); }
};
