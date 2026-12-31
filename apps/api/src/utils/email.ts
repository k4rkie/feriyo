import { Resend } from "resend";

export type EmailPayload =
  | {
      to: string;
      from?: string;
      purpose: "signup" | "login";
      code: string;
    }
  | {
      to: string;
      from?: string;
      purpose: "purchase";
      itemName?: string;
    };

const escapeHtml = (value: string) =>
  value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");

const buildEmailContent = (payload: EmailPayload) => {
  let subject: string;
  let heading: string;
  let body: string;

  if (payload.purpose === "purchase") {
    const item = escapeHtml(payload.itemName ?? "your item");
    subject = "Feriyo — Purchase Confirmed";
    heading = "Purchase Confirmed";
    body = `<p style="margin:0 0 16px;color:#A1A1A1;font-size:15px;line-height:1.6;">
      Your purchase of <strong style="color:#E5E5E5;">${item}</strong> was successful.
      Thank you for using Feriyo!
    </p>`;
  } else {
    const isSignup = payload.purpose === "signup";
    subject = isSignup
      ? "Feriyo — Verify Your Email"
      : "Feriyo — Your Login Code";
    heading = isSignup ? "Verify Your Email" : "Your Login Code";
    body = `<p style="margin:0 0 20px;color:#A1A1A1;font-size:15px;line-height:1.6;">
        ${isSignup ? "Use the code below to verify your Feriyo account." : "Use the code below to log in to Feriyo."}
        It expires in 10 minutes.
      </p>
      <div style="background:#1A1A1A;border:1px solid #2A2A2A;border-radius:8px;padding:20px;text-align:center;">
        <span style="color:#2ACFCF;font-size:32px;font-weight:700;letter-spacing:8px;">${escapeHtml(payload.code)}</span>
      </div>
      <p style="margin:20px 0 0;color:#A1A1A1;font-size:13px;line-height:1.5;">
        If you didn't request this code, you can safely ignore this email.
      </p>`;
  }

  const html = `<!DOCTYPE html>
<html>
  <body style="margin:0;padding:0;background:#1A1A1A;font-family:Arial,Helvetica,sans-serif;">
    <div style="max-width:480px;margin:0 auto;padding:32px 16px;">
      <div style="background:#111111;border:1px solid #2A2A2A;border-radius:8px;padding:32px;">
        <h1 style="margin:0 0 16px;color:#E5E5E5;font-size:22px;text-align:center;">${heading}</h1>
        ${body}
      </div>
      <p style="margin:16px 0 0;text-align:center;color:#A1A1A1;font-size:12px;">Feriyo</p>
    </div>
  </body>
</html>`;

  return { subject, html };
};

export const sendUserEmail = async (payload: EmailPayload) => {
  const resend = new Resend(process.env.RESEND_API_KEY);
  const { subject, html } = buildEmailContent(payload);

  const { error } = await resend.emails.send({
    from:
      payload.from ??
      process.env.RESEND_FROM_EMAIL ??
      "onboarding@resend.dev",
    to:
      process.env.NODE_ENV === "development"
        ? (process.env.DEV_EMAIL ?? payload.to)
        : payload.to,
    subject,
    html,
  });

  if (error) {
    throw new Error(error.message);
  }
};
