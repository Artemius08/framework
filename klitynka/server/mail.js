// Листи: потрібні лише для відновлення пароля. Працюють, коли задано SMTP_URL, MAIL_FROM і PUBLIC_URL.
export function createMail({ url = process.env.SMTP_URL, from = process.env.MAIL_FROM } = {}) {
  if (!url || !from) return null;
  let box;
  return async ({ to, subject, text }) => {
    box ??= import('nodemailer').then((m) => m.default.createTransport({ url, connectionTimeout: 10_000, socketTimeout: 15_000 }));
    await (await box.catch((e) => { box = undefined; throw e; })).sendMail({ from, to, subject, text });
  };
}
