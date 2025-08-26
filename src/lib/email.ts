
import sgMail from "@sendgrid/mail";
import AWS from "aws-sdk";

import fs from "fs";
import path from "path";

const TEMPLATES_DIR = path.join(process.cwd(), "src", "lib", "email_templates");

export async function sendEmail(to: string, subject: string, html: string) {
  // Prefer SendGrid if configured
  if (process.env.SENDGRID_API_KEY) {
    sgMail.setApiKey(process.env.SENDGRID_API_KEY);
    const msg = { to, from: process.env.SENDGRID_FROM || "no-reply@orbitex.local", subject, html };
    await sgMail.send(msg);
    return { ok: true, provider: "sendgrid" };
  }

  // Fallback to AWS SES if configured
  if (process.env.AWS_ACCESS_KEY_ID && process.env.AWS_SECRET_ACCESS_KEY && process.env.AWS_REGION) {
    const ses = new AWS.SES({ region: process.env.AWS_REGION });
    await ses.sendEmail({
      Destination: { ToAddresses: [to] },
      Message: { Body: { Html: { Charset: "UTF-8", Data: html } }, Subject: { Charset: "UTF-8", Data: subject } },
      Source: process.env.SES_FROM || "no-reply@orbitex.local"
    }).promise();
    return { ok: true, provider: "ses" };
  }

  // If Postmark (POSTMARK_SERVER_TOKEN)
  if (process.env.POSTMARK_SERVER_TOKEN) {
    // Minimal Postmark via fetch (user can install official lib if desired)
    const res = await fetch("https://api.postmarkapp.com/email", {
      method: "POST",
      headers: {
        "Accept": "application/json",
        "Content-Type": "application/json",
        "X-Postmark-Server-Token": process.env.POSTMARK_SERVER_TOKEN
      },
      body: JSON.stringify({ From: process.env.POSTMARK_FROM || "no-reply@orbitex.local", To: to, Subject: subject, HtmlBody: html })
    });
    if (!res.ok) throw new Error("Postmark send error");
    return { ok: true, provider: "postmark" };
  }

  // Dev fallback: write to disk for inspection
  try {
    const out = path.join(process.cwd(), "data", "emails");
    await fs.promises.mkdir(out, { recursive: true });
    const file = path.join(out, `${Date.now()}-${to.replace(/[@.]/g,'_')}.html`);
    await fs.promises.writeFile(file, html);
    console.log("Wrote dev email to", file);
    return { ok: true, provider: "file" };
  } catch (e) {
    console.log("Email fallback failed:", e);
    return { ok: false };
  }
}

// helper to render a template by name with simple {{var}} interpolation
export function renderTemplate(name: string, vars: Record<string, any>) {
  try {
    const p = path.join(TEMPLATES_DIR, name + ".html");
    let html = fs.readFileSync(p, "utf-8");
    Object.entries(vars).forEach(([k,v]) => {
      // match {{ var }} with optional whitespace
      const re = new RegExp(`{{\\s*${k}\\s*}}`, "g");
      html = html.replace(re, String(v));
    });
    return html;
  } catch(e) { return ""; }
}
