// Recibe un mensaje del formulario de contacto y lo reenvía a Haras PS por mail.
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
  if (d.web) return json(200, { ok: true }); // trampa anti-spam

  const nombre = String(d.nombre || '').trim().slice(0, 120);
  const email = String(d.email || '').trim().slice(0, 160);
  const telefono = String(d.telefono || '').trim().slice(0, 40);
  const mensaje = String(d.mensaje || '').trim().slice(0, 3000);
  const lang = d.lang === 'en' ? 'en' : 'es';
  if (nombre.length < 3 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || mensaje.length < 3) {
    return json(400, { error: 'Revisá los datos de tu mensaje.' });
  }

  const key = process.env.RESEND_API_KEY;
  if (!key) return json(500, { error: 'El formulario no está configurado todavía. Escribinos a info.harasps@gmail.com.' });
  const to = process.env.MAIL_TO || 'info.harasps@gmail.com';
  const from = process.env.MAIL_FROM || 'Haras PS <onboarding@resend.dev>';

  try {
    await sendMail(key, {
      from, to: [to], reply_to: email,
      subject: `Nuevo mensaje de ${nombre}`,
      html: `<h2>Nuevo mensaje desde la web</h2>
<p><strong>Nombre:</strong> ${esc(nombre)}<br><strong>Email:</strong> ${esc(email)}${telefono ? `<br><strong>Teléfono:</strong> ${esc(telefono)}` : ''}<br><strong>Idioma de la web:</strong> ${lang === 'en' ? 'inglés' : 'español'}</p>
<p><strong>Mensaje:</strong><br>${esc(mensaje).replace(/\n/g, '<br>')}</p>
<p style="color:#666">Podés responder directamente a este mail: la respuesta le llega a quien escribió.</p>`,
    });
  } catch (e) {
    console.error(e);
    return json(502, { error: 'No pudimos enviar tu mensaje. Probá de nuevo o escribinos a info.harasps@gmail.com.' });
  }

  try { // acuse de recibo (si falla, el mensaje igual llegó)
    await sendMail(key, {
      from, to: [email], reply_to: to,
      subject: lang === 'en' ? 'We received your message' : 'Recibimos tu mensaje',
      html: lang === 'en'
        ? `<p>Hi ${esc(nombre.split(' ')[0])},</p><p>Thank you for writing to Haras PS. We received your message and will reply shortly.</p><p>Best regards,<br>Haras PS</p>`
        : `<p>Hola ${esc(nombre.split(' ')[0])},</p><p>¡Gracias por escribirle a Haras PS! Recibimos tu mensaje y te respondemos a la brevedad.</p><p>Saludos,<br>Haras PS</p>`,
    });
  } catch (e) { console.error('Acuse no enviado:', e.message); }
  return json(200, { ok: true });
};
