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

export const signupemailTask = task({
    id: "signup-email",
    maxDuration: 600,
    retry: {
        maxAttempts: 3,
        factor: 2,
        minTimeoutInMs: 1000,
        maxTimeoutInMs: 10000,
    },
    run: async (payload) => {
        const { email, userName, message } = payload;
        
        console.log("📧 Starting welcome email task for new user signup");
        console.log("📧 Recipient:", email);
        
        if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
            throw new Error("Missing EMAIL_USER or EMAIL_PASS environment variables");
        }
        
        const subject = "Welcome 🎉 to Our Platform!";
        const text = `Hello ${userName},\n\n${message || "Welcome to our platform! Your account has been successfully created."}\n\nWe're excited to have you on board!\n\nBest regards,\nThe Team`;
        const html = `
            <!DOCTYPE html>
            <html>
            <head>
                <meta charset="UTF-8">
                <meta name="viewport" content="width=device-width, initial-scale=1.0">
                <title>Welcome to Our Platform</title>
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
                    }
                    .button {
                        display: inline-block;
                        padding: 12px 30px;
                        background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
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
                        <h1>Welcome! 🎉</h1>
                    </div>
                    <div class="content">
                        <h2>Hello ${userName},</h2>
                        <p>${message || "Welcome to our platform! Your account has been successfully created."}</p>
                        <p>We're excited to have you on board! Here's what you can do next:</p>
                        <ul>
                            <li>Complete your profile</li>
                            <li>Explore our features</li>
                            <li>Connect with other users</li>
                        </ul>
                        <a href="https://yourwebsite.com/dashboard" class="button">Go to Dashboard</a>
                    </div>
                    <div class="footer">
                        <p>Best regards,<br>The Team</p>
                        <p>© 2024 Your Company. All rights reserved.</p>
                    </div>
                </div>
            </body>
            </html>
        `;
        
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
            
            console.log(`✅ Welcome email sent successfully to ${email}`);
            
            return { 
                success: true, 
                message: "Welcome email sent successfully ✅",
                messageId: info.messageId,
                recipient: email
            };
        } catch (error) {
            console.error("❌ Failed to send welcome email:", error.message);
            throw new Error(`Welcome email sending failed: ${error.message}`);
        }
    }
});