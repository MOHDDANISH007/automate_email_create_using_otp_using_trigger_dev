import { task } from "@trigger.dev/sdk/v3";
import nodemailer from "nodemailer";

// Create Gmail transporter
const transporter = nodemailer.createTransport({
    service: "gmail",
    auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS,
    },
    tls: {
        rejectUnauthorized: false
    }
});

export const loginemailTask = task({
    id: "login-email",
    maxDuration: 600,
    retry: {
        maxAttempts: 3,
        factor: 2,
        minTimeoutInMs: 1000,
        maxTimeoutInMs: 10000,
    },
    run: async (payload) => {
        const { email, userName, loginTime, ipAddress, userAgent, otp, emailType } = payload;
        
        console.log("📧 Starting login email task");
        console.log("📧 Email type:", emailType);
        console.log("📧 Recipient:", email);
        
        if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
            throw new Error("Missing EMAIL_USER or EMAIL_PASS environment variables");
        }
        
        let subject, text, html;
        
        // Login notification email
        if (emailType === "login") {
            subject = "🔐 New Login Detected on Your Account";
            text = `Hello ${userName},\n\nWe detected a new login to your account.\n\nLogin Details:\n• Time: ${loginTime}\n• IP Address: ${ipAddress}\n• Browser: ${userAgent}\n\nIf this was you, you can ignore this email.\n\nIf this wasn't you, please reset your password immediately.\n\nBest regards,\nThe Security Team`;
            
            html = `
                <!DOCTYPE html>
                <html>
                <head>
                    <meta charset="UTF-8">
                    <meta name="viewport" content="width=device-width, initial-scale=1.0">
                    <title>Login Alert</title>
                    <style>
                        body {
                            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
                            line-height: 1.6;
                            color: #333;
                            margin: 0;
                            padding: 0;
                            background-color: #f4f4f4;
                        }
                        .container {
                            max-width: 600px;
                            margin: 20px auto;
                            background: white;
                            border-radius: 10px;
                            overflow: hidden;
                            box-shadow: 0 2px 10px rgba(0,0,0,0.1);
                        }
                        .header {
                            background: linear-gradient(135deg, #f093fb 0%, #f5576c 100%);
                            color: white;
                            padding: 40px 20px;
                            text-align: center;
                        }
                        .header h1 {
                            margin: 0;
                            font-size: 32px;
                        }
                        .content {
                            padding: 40px 30px;
                            background: white;
                        }
                        .warning {
                            background-color: #fff3cd;
                            border-left: 4px solid #ffc107;
                            padding: 15px;
                            margin: 20px 0;
                            border-radius: 5px;
                        }
                        .info-box {
                            background-color: #e7f3ff;
                            border-left: 4px solid #2196F3;
                            padding: 15px;
                            margin: 20px 0;
                            border-radius: 5px;
                        }
                        .info-item {
                            padding: 8px 0;
                            border-bottom: 1px solid #eee;
                        }
                        .info-label {
                            font-weight: bold;
                            display: inline-block;
                            width: 120px;
                        }
                        .button {
                            display: inline-block;
                            padding: 12px 30px;
                            background: linear-gradient(135deg, #f093fb 0%, #f5576c 100%);
                            color: white;
                            text-decoration: none;
                            border-radius: 5px;
                            margin-top: 20px;
                        }
                        .footer {
                            text-align: center;
                            padding: 20px;
                            font-size: 12px;
                            color: #999;
                            background: #f9f9f9;
                        }
                    </style>
                </head>
                <body>
                    <div class="container">
                        <div class="header">
                            <h1>🔐 New Login Detected</h1>
                        </div>
                        <div class="content">
                            <h2>Hello ${userName},</h2>
                            <p>We detected a new login to your account.</p>
                            <div class="info-box">
                                <h3>📋 Login Details:</h3>
                                <div class="info-item">
                                    <span class="info-label">🕐 Time:</span>
                                    <span class="info-value">${loginTime}</span>
                                </div>
                                <div class="info-item">
                                    <span class="info-label">🌐 IP Address:</span>
                                    <span class="info-value">${ipAddress}</span>
                                </div>
                                <div class="info-item">
                                    <span class="info-label">💻 Browser:</span>
                                    <span class="info-value">${userAgent}</span>
                                </div>
                            </div>
                            <div class="warning">
                                <strong>⚠️ Security Alert:</strong> If this wasn't you, please reset your password immediately.
                            </div>
                            <a href="https://yourwebsite.com/reset-password" class="button">Reset Password</a>
                        </div>
                        <div class="footer">
                            <p>Best regards,<br>The Security Team</p>
                            <p>© 2024 Your Company. All rights reserved.</p>
                        </div>
                    </div>
                </body>
                </html>
            `;
        } 
        // OTP email
        else if (emailType === "login_otp") {
            subject = "🔐 Your Login OTP Code";
            text = `Hello ${userName},\n\nYour OTP for login is: ${otp}\n\nThis OTP is valid for 5 minutes.\n\nIf you didn't request this, please ignore this email.\n\nBest regards,\nThe Team`;
            
            html = `
                <!DOCTYPE html>
                <html>
                <head>
                    <meta charset="UTF-8">
                    <meta name="viewport" content="width=device-width, initial-scale=1.0">
                    <title>Login OTP</title>
                    <style>
                        body {
                            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
                            line-height: 1.6;
                            color: #333;
                            margin: 0;
                            padding: 0;
                            background-color: #f4f4f4;
                        }
                        .container {
                            max-width: 600px;
                            margin: 20px auto;
                            background: white;
                            border-radius: 10px;
                            overflow: hidden;
                            box-shadow: 0 2px 10px rgba(0,0,0,0.1);
                        }
                        .header {
                            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
                            color: white;
                            padding: 40px 20px;
                            text-align: center;
                        }
                        .header h1 {
                            margin: 0;
                            font-size: 32px;
                        }
                        .content {
                            padding: 40px 30px;
                            background: white;
                            text-align: center;
                        }
                        .otp-box {
                            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
                            color: white;
                            font-size: 36px;
                            font-weight: bold;
                            letter-spacing: 10px;
                            padding: 20px;
                            border-radius: 10px;
                            margin: 20px 0;
                            font-family: monospace;
                        }
                        .warning {
                            background-color: #fff3cd;
                            border-left: 4px solid #ffc107;
                            padding: 15px;
                            margin: 20px 0;
                            border-radius: 5px;
                            font-size: 14px;
                        }
                        .footer {
                            text-align: center;
                            padding: 20px;
                            font-size: 12px;
                            color: #999;
                            background: #f9f9f9;
                        }
                    </style>
                </head>
                <body>
                    <div class="container">
                        <div class="header">
                            <h1>🔐 Login Verification</h1>
                        </div>
                        <div class="content">
                            <h2>Hello ${userName},</h2>
                            <p>Your One-Time Password (OTP) for login is:</p>
                            <div class="otp-box">
                                ${otp}
                            </div>
                            <p>This OTP is valid for <strong>5 minutes</strong>.</p>
                            <div class="warning">
                                <strong>⚠️ Security Alert:</strong> Never share this OTP with anyone.
                            </div>
                            <p>If you didn't request this login, please ignore this email.</p>
                        </div>
                        <div class="footer">
                            <p>Best regards,<br>The Team</p>
                            <p>© 2024 Your Company. All rights reserved.</p>
                        </div>
                    </div>
                </body>
                </html>
            `;
        }
        
        try {
            await transporter.verify();
            console.log("✅ Gmail connection verified");
            
            const info = await transporter.sendMail({
                from: process.env.FROM_EMAIL || process.env.EMAIL_USER,
                to: email,
                subject: subject,
                text: text,
                html: html,
            });
            
            console.log(`✅ Email sent successfully to ${email}`);
            
            return { 
                success: true, 
                message: "Email sent successfully ✅",
                messageId: info.messageId,
                recipient: email
            };
        } catch (error) {
            console.error("❌ Failed to send email:", error.message);
            throw new Error(`Email sending failed: ${error.message}`);
        }
    }
});