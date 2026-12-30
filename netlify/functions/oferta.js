// Recibe una oferta privada, avisa a Haras PS y agradece al comprador.
// Variables en Netlify: RESEND_API_KEY (obligatoria), MAIL_TO, MAIL_FROM (opcionales)
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const json = (status, body) => ({ statusCode: status, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

async function sendMail(key, payload) {
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!r.ok) throw new Error(`Resend ${r.status}: ${await r.text()}`);
}

exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') return json(405, { error: 'Método no permitido' });
  let d;
  try { d = JSON.parse(event.body || '{}'); } catch { return json(400, { error: 'Datos inválidos' }); }
  if (d.web) return json(200, { ok: true }); // trampa anti-spam: los bots completan este campo

  const potrillo = String(d.potrillo || '').trim().slice(0, 140);
  const nombre = String(d.nombre || '').trim().slice(0, 120);
  const email = String(d.email || '').trim().slice(0, 160);
  const telefono = String(d.telefono || '').trim().slice(0, 40);
  const mensaje = String(d.mensaje || '').trim().slice(0, 1000);
  const monto = Math.round(Number(d.monto));
  if (!potrillo || nombre.length < 3 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || telefono.replace(/\D/g, '').length < 8 || !(monto >= 1 && monto <= 10000000)) {
    return json(400, { error: 'Revisá los datos de tu oferta.' });
  }

  const key = process.env.RESEND_API_KEY;
  if (!key) return json(500, { error: 'El envío de ofertas no está configurado todavía. Escribinos a info.harasps@gmail.com.' });
  const to = process.env.MAIL_TO || 'info.harasps@gmail.com';
  const from = process.env.MAIL_FROM || 'Haras PS <onboarding@resend.dev>';
  const usd = new Intl.NumberFormat('es-AR').format(monto);

  try {
    // 1) Aviso a Haras PS (si falla, la oferta no se registró: se informa error)
    await sendMail(key, {
      from, to: [to], reply_to: email,
      subject: `Nueva oferta: US$ ${usd} por ${potrillo}`,
      html: `<h2>Nueva oferta privada</h2>
<p><strong>Potrillo:</strong> ${esc(potrillo)}<br><strong>Oferta:</strong> US$ ${usd}</p>
<p><strong>Nombre:</strong> ${esc(nombre)}<br><strong>Email:</strong> ${esc(email)}<br><strong>Teléfono:</strong> ${esc(telefono)}</p>
${mensaje ? `<p><strong>Mensaje:</strong><br>${esc(mensaje).replace(/\n/g, '<br>')}</p>` : ''}
<p style="color:#666">Podés responder directamente a este mail: la respuesta le llega al comprador.</p>`,
    });
  } catch (e) {
    console.error(e);
    return json(502, { error: 'No pudimos enviar tu oferta. Probá de nuevo o escribinos a info.harasps@gmail.com.' });
  }

  // 2) Agradecimiento al comprador (si falla, la oferta igual ya llegó a Haras PS)
  try {
    await sendMail(key, {
      from, to: [email], reply_to: to,
      subject: `Recibimos tu oferta por ${potrillo}`,
      html: `<p>Hola ${esc(nombre.split(' ')[0])},</p>
<p>¡Gracias por tu interés en <strong>${esc(potrillo)}</strong>! Recibimos tu oferta y será evaluada por Haras PS.</p>
<p>Te respondemos por este medio en las próximas horas.</p>
<p>Saludos,<br>Haras PS</p>`,
    });
  } catch (e) {
    console.error('Mail al comprador no enviado:', e.message);
  }
  return json(200, { ok: true });
};
