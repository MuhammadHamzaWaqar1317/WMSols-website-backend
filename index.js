const express = require("express");
const app = express();
const cors = require("cors");
const nodemailer = require("nodemailer");
const multer = require("multer");
const path = require("path");
const fs = require("fs");
require("dotenv").config();

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, "uploads/"),
  filename: (req, file, cb) => {
    const uniqueName = Date.now() + "-" + file.originalname;
    cb(null, uniqueName);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
  fileFilter: (req, file, cb) => {
    const allowed = /pdf|doc|docx/;
    const ext = path.extname(file.originalname).toLowerCase();
    if (allowed.test(ext)) cb(null, true);
    else cb(new Error("Only PDF, DOC, DOCX allowed"));
  },
});

app.use(cors({ origin: "*" }));
app.use(express.json());

const transporter = nodemailer.createTransport({
  host: "mail.wmsols.com",
  port: 465,
  secure: true,
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
});
transporter.verify((error, success) => {
  if (error) console.error("SMTP connection error:", error);
  else console.log("SMTP server is ready", success);
});

app.get("/", (req, res) => {
  res.send("Server is running 🚀");
});

app.post("/contact", async (req, res) => {
  console.log("in endpoint");

  try {
    const { name, email, company, subject, message } = req.body;

    const htmlTemplate = `
      <div style="font-family: Arial, sans-serif; background-color: #f6f9fc; padding: 40px;">
        <div style="max-width: 600px; margin: auto; background: #ffffff; border-radius: 8px; overflow: hidden; box-shadow: 0 2px 8px rgba(0,0,0,0.05);">
          
          <div style="background: #0f172a; color: #ffffff; padding: 20px 30px;">
            <h2 style="margin: 0; font-size: 20px;">New Contact Form Submission</h2>
          </div>

          <div style="padding: 30px;">
            <p style="font-size: 14px; color: #334155;">
              You have received a new message from your website contact form.
            </p>

            <table style="width: 100%; border-collapse: collapse; margin-top: 20px;">
              <tr>
                <td style="padding: 8px 0; font-weight: bold; color: #0f172a;">Name:</td>
                <td style="padding: 8px 0; color: #334155;">${name}</td>
              </tr>
              <tr>
                <td style="padding: 8px 0; font-weight: bold; color: #0f172a;">Email:</td>
                <td style="padding: 8px 0; color: #334155;">${email}</td>
              </tr>
              <tr>
                <td style="padding: 8px 0; font-weight: bold; color: #0f172a;">Company:</td>
                <td style="padding: 8px 0; color: #334155;">${
                  company || "—"
                }</td>
              </tr>
              <tr>
                <td style="padding: 8px 0; font-weight: bold; color: #0f172a;">Subject:</td>
                <td style="padding: 8px 0; color: #334155;">${subject}</td>
              </tr>
            </table>

            <div style="margin-top: 25px;">
              <p style="font-weight: bold; color: #0f172a; margin-bottom: 6px;">Message:</p>
              <div style="background: #f1f5f9; padding: 15px; border-radius: 6px; color: #334155; font-size: 14px; line-height: 1.6;">
                ${message.replace(/\n/g, "<br/>")}
              </div>
            </div>

            <div style="margin-top: 30px; font-size: 12px; color: #64748b;">
              This message was sent from the contact form on your website.
            </div>
          </div>

          <div style="background: #f1f5f9; padding: 15px 30px; text-align: center; font-size: 12px; color: #64748b;">
            © ${new Date().getFullYear()} WMSols — All rights reserved.
          </div>
        </div>
      </div>
    `;

    const info = await transporter.sendMail({
      from: `"${name}" <${process.env.SMTP_USER}>`,
      to: process.env.CONTACT_MAIL,
      replyTo: email,
      subject: `Contact Form: ${subject}`,
      html: htmlTemplate,
    });

    console.log("Message sent:", info.messageId);
    res.json({ success: true, messageId: info.messageId });
  } catch (err) {
    console.error("Mail error:", err);
    res.status(500).json({ success: false, error: err.message });
  }
});

app.post("/general-application", upload.single("resume"), async (req, res) => {
  const resume = req.file;

  try {
    const { name, email } = req.body;

    const html = `
      <div style="font-family: Arial, sans-serif; color: #333;">
        <div style="background-color: #0d6efd; padding: 10px; color: white; text-align: center; border-radius: 5px 5px 0 0;">
          <h2 style="margin: 0;">WMSols Careers Portal</h2>
        </div>
        <div style="padding: 20px; background-color: #f9f9f9; border-radius: 0 0 5px 5px;">
          <h3 style="color: #0d6efd;">New Resume Submission</h3>
          <table style="width: 100%; border-collapse: collapse; margin-top: 10px;">
            <tr>
              <td style="font-weight: bold; padding: 4px 8px; width: 120px;">Name:</td>
              <td style="padding: 4px 8px;">${name}</td>
            </tr>
            <tr>
              <td style="font-weight: bold; padding: 4px 8px;">Email:</td>
              <td style="padding: 4px 8px;">${email}</td>
            </tr>
            <tr>
              <td style="font-weight: bold; padding: 4px 8px;">Message:</td>
              <td style="padding: 4px 8px;">User submitted resume via Careers CTA form.</td>
            </tr>
          </table>
          <p style="margin-top: 20px; font-size: 0.9rem; color: #555;">
            This email contains a resume attachment. Please review the candidate's application.
          </p>
        </div>
      </div>
    `;

    await transporter.sendMail({
      from: `"${name}" <${process.env.SMTP_USER}>`,
      to: process.env.CAREER_MAIL,
      replyTo: email,
      subject: `General Resume Submission — ${name}`,
      html,
      attachments: resume
        ? [
            {
              filename: resume.originalname,
              path: resume.path,
            },
          ]
        : [],
    });

    res.json({ success: true });
  } catch (err) {
    console.error("General application error:", err);
    res.status(500).json({ success: false, error: err.message });
  } finally {
    if (resume?.path) {
      fs.unlink(resume.path, (err) => {
        if (err) console.error("Failed to delete file:", err);
        else console.log("Uploaded file deleted:", resume.path);
      });
    }
  }
});

app.post("/apply-job", upload.single("resume"), async (req, res) => {
  const resume = req.file;

  try {
    const { name, email, message, jobTitle, jobLocation, jobType } = req.body;

    const html = `
      <div style="font-family: Arial, sans-serif; color: #333;">
        <h2 style="color: #0d6efd;">New Job Application</h2>
        <table style="width: 100%; border-collapse: collapse;">
          <tr>
            <td style="font-weight: bold; padding: 4px 8px;">Name:</td>
            <td style="padding: 4px 8px;">${name}</td>
          </tr>
          <tr>
            <td style="font-weight: bold; padding: 4px 8px;">Email:</td>
            <td style="padding: 4px 8px;">${email}</td>
          </tr>
          <tr>
            <td style="font-weight: bold; padding: 4px 8px;">Job:</td>
            <td style="padding: 4px 8px;">${jobTitle} (${jobLocation} • ${jobType})</td>
          </tr>
          <tr>
            <td style="font-weight: bold; padding: 4px 8px;">Message:</td>
            <td style="padding: 4px 8px;">${message || "—"}</td>
          </tr>
        </table>
        <p style="margin-top: 20px; font-size: 0.9rem; color: #666;">
          This message was sent via WMSols Careers Portal.
        </p>
      </div>
    `;

    await transporter.sendMail({
      from: `"${name}" <${process.env.SMTP_USER}>`,
      to: process.env.CAREER_MAIL,
      replyTo: email,
      subject: `Job Application — ${jobTitle}`,
      html,
      attachments: resume
        ? [
            {
              filename: resume.originalname,
              path: resume.path,
            },
          ]
        : [],
    });

    res.json({ success: true });
  } catch (err) {
    console.error("Apply job error:", err);
    res.status(500).json({ success: false, error: err.message });
  } finally {
    if (resume?.path) {
      fs.unlink(resume.path, (err) => {
        if (err) console.error("Failed to delete file:", err);
        else console.log("Uploaded file deleted:", resume.path);
      });
    }
  }
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
