/* Static content: samples, app permissions, local tips, learn cards and quiz. */

export const SAMPLES = {
  email: `From: "M-Pesa Customer Care" <alerts@mpesa-secure-verify.xyz>
Reply-To: support.mpesa.tz@gmail.com
Return-Path: <bounce@mailer-24.top>
Subject: URGENT: Your M-Pesa account will be suspended
Authentication-Results: mx.example.com; spf=fail smtp.mailfrom=mpesa-secure-verify.xyz; dkim=none; dmarc=fail
Content-Type: text/html

<p>Dear Customer,</p>
<p>We noticed unusual activity on your account. To avoid suspension you must verify your account within 24 hours by confirming your PIN.</p>
<p><a href="http://vodacom-co-tz.login-verify.top/acc/confirm">https://www.vodacom.co.tz/account</a></p>
<p>Your statement is attached: Statement_Nov.pdf.exe</p>`,
  smsFrom: "0754 123 456",
  sms: "Ndugu, nimekosea kutuma TSh 150,000 kwenye M-Pesa yako. Tafadhali nirudishie haraka kwenye namba hii 0688 000 111. Mungu akubariki.",
  link: "http://paypa1-secure.login-verify-account.xyz/signin?session=88a1",
  qr: "https://crdbbank.co.tz.pay-secure.top/qr/checkout?amount=45000",
  app: { name: "WhatsApp Gold", package: "com.wagold.plus", developer: "WA Premium Team", category: "messaging", source: "msg", permissions: ["sms", "acc", "ovl", "con", "unk", "ntf"] },
  fileName: "Invoice_2026.pdf.js",
  fileBody: '// sample for testing only — not functional\nvar sh = new ActiveXObject("WScript.Shell");\nsh.Run("powershell -w hidden -enc SQBFAFgAIAAoAE4AZQB3AC0ATwBi...");\n',
};

export const PERMS: [string, string][] = [
  ["sms", "Read / send SMS"], ["acc", "Accessibility service"], ["ovl", "Display over other apps"], ["adm", "Device administrator"],
  ["ntf", "Notification access"], ["unk", "Install unknown apps"], ["cal", "Call logs / make calls"], ["con", "Contacts"],
  ["mic", "Microphone"], ["cam", "Camera"], ["loc", "Precise location"], ["sto", "All files / storage"],
];

export const LOCAL_TIPS = {
  password: [
    'Use a passphrase of four or more random words (e.g. "maembe-taa-baiskeli-jua") — long beats complicated.',
    "Use a password manager so every account gets its own unique password.",
    "Never reuse a password. Check whether yours has leaked at haveibeenpwned.com/Passwords.",
    "Turn on two-step verification for email, banking and social accounts so a stolen password alone isn't enough.",
  ],
  pattern: [
    "Use at least 7 dots and include a crossing line or a knight move (like 1→6) — it multiplies the guesses needed.",
    "Wipe your screen and shield your hand: smudge trails and shoulder-surfing reveal most patterns.",
    "For real protection switch to a 6+ digit PIN or a password, and add fingerprint or face unlock for convenience.",
    'Turn off "Make pattern visible" in your lock-screen settings so the line isn\'t drawn on screen.',
  ],
};

export const LEARN: [string, string, string, string][] = [
  ['"Nimekosea kutuma" refund trick', "You get an SMS that looks like a mobile-money deposit, then a call or text begging you to send it back.", "The \"deposit\" SMS comes from a normal phone number, not the official sender ID. Your real balance hasn't changed.", "Check your balance in the official app or menu. Don't send anything — the provider reverses genuine mistakes."],
  ["Fake customer care", 'A caller claims to be from your network or bank and needs your PIN to "fix", "upgrade" or "unblock" your line.', "They ask for a PIN, OTP or to dial a code. Real staff never need these.", "Hang up and call the official helpline yourself."],
  ["Phishing email", "An email copies a bank, M-Pesa, Microsoft or your employer and sends you to a fake login page.", "A sender address that doesn't match the brand, urgency, a link whose real domain is different.", "Don't click. Open the official site or app yourself and check there."],
  ["Fake loan apps", 'Instant loans "without collateral" that demand access to your contacts, photos and SMS.', 'Not licensed, sideloaded APKs, upfront "processing fees", huge interest.', "Borrow only from licensed lenders. Revoke permissions and uninstall."],
  ["Modified apps", '"WhatsApp Gold", "GB WhatsApp" and cracked "premium" apps promise extra features.', "Not on the official store, unknown developer, asks for Accessibility or SMS access.", "Uninstall it, change passwords and reinstall the official app."],
  ["QR code swap", "A fake QR sticker is placed over a real one on a poster, shop counter or parking meter.", "The sticker looks added on; the decoded link isn't the merchant or official domain.", "Check the decoded link first, or pay by typing the merchant number yourself."],
  ["Malicious attachments", '"Invoice", "statement" or "CV" files that are really programs or macro documents.', 'Double extensions like .pdf.exe, ZIP files, "Enable content" prompts, HTML attachments.', "Don't open it. Scan it here or ask the sender through another channel."],
  ["Job and task scams", '"Like and earn" or online jobs that pay small amounts at first, then ask for a deposit to "unlock" bigger tasks.', "Pay to work, pressure to recruit others, contact only via WhatsApp or Telegram.", "Never pay to get a job. Stop and report the number."],
];

export const QUIZ: [string, "scam" | "legit", string][] = [
  ['SMS from 0745 *** ***: "M-PESA: Umepokea Tsh 85,000 kutoka JOHN M. Salio jipya Tsh 86,200." A minute later the same number calls asking you to send it back.', "scam", "A real M-Pesa notification comes from the M-PESA sender ID, never a personal number. This is the refund trick."],
  ['Email from noreply@github.com: "New sign-in to your account from Chrome on Windows. If this wasn\'t you, review your security settings at github.com/settings/security."', "legit", "The sender domain is real, the link goes to the real domain, and it doesn't ask for your password. Still safest to open the site yourself."],
  ['"Hongera! Umeshinda Tsh 2,000,000 kwenye droo ya Vodacom. Tuma Tsh 20,000 ya usajili kupokea zawadi yako."', "scam", "You can't win a draw you didn't enter, and real prizes never require a fee."],
  ['Google Play: "Instagram" by Instagram, 1B+ downloads, rated 4.0. It asks for camera, microphone and photos.', "legit", "Official developer, huge install base, and permissions that fit a photo app."],
  ["A link in a WhatsApp group: https://crdbbank.co.tz.secure-login.top/verify", "scam", 'The real domain is secure-login.top. "crdbbank.co.tz" is only a decoy at the front.'],
];
