const nodemailer = require("nodemailer");

const transporter = nodemailer.createTransport({
  host: process.env.EMAIL_HOST || "smtp.ethereal.email",
  port: process.env.EMAIL_PORT || 587,
  auth: {
    user: process.env.EMAIL_USER || "test@ethereal.email",
    pass: process.env.EMAIL_PASS || "testpassword",
  },
});

async function sendRegistrationEmail(toEmail, eventTitle) {
  const mailOptions = {
    from: '"Virtual Events Platform" <noreply@virtualevents.com>',
    to: toEmail,
    subject: `Registration Confirmed: ${eventTitle}`,
    text: `You have successfully registered for the event: ${eventTitle}. We look forward to seeing you there!`,
    html: `<h2>Registration Confirmed</h2><p>You have successfully registered for <strong>${eventTitle}</strong>.</p><p>We look forward to seeing you there!</p>`,
  };

  try {
    const info = await transporter.sendMail(mailOptions);
    return { success: true, messageId: info.messageId };
  } catch (error) {
    console.error("Email sending failed:", error.message);
    return { success: false, error: error.message };
  }
}

module.exports = { sendRegistrationEmail };
