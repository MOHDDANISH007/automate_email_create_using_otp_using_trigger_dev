import express from 'express';
import jwt from 'jsonwebtoken';
import dotenv from 'dotenv';
import { User } from "../models/user.model.js";
import { signupemailTask } from "../src/trigger/signup_email.js";
import { loginemailTask } from "../src/trigger/login_email.js";
import otpGenerator from "otp-generator";
import OTP from "../models/otp.model.js";

dotenv.config();

const router = express.Router();

// SIGNUP - with welcome email
router.post("/signup", async (req, res) => {
    try {
        const { name, email, password } = req.body;
        
        if (!name || !email || !password) {
            return res.status(400).json({ error: 'Name, email and password are required' });
        }

        const existingUser = await User.findOne({ email });
        if (existingUser) {
            return res.status(400).json({ error: 'User with this email already exists' });
        }
        
        const newUser = new User({ name, email, password });
        await newUser.save();

        // Trigger welcome email
        try {
            await signupemailTask.trigger({
                email: newUser.email,
                userName: newUser.name,
                message: "Your account has been successfully created! Welcome to our platform.",
                emailType: "welcome"
            });
            console.log(`📧 Welcome email triggered for ${newUser.email}`);
        } catch (emailError) {
            console.error('Email trigger failed:', emailError);
        }

        const token = jwt.sign(
            { id: newUser._id, email: newUser.email }, 
            process.env.JWT_SECRET, 
            { expiresIn: '2m' }
        );
        
        res.cookie('auth_token', token, { 
            httpOnly: true, 
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'strict',
            maxAge: 2 * 60 * 1000
        });
        
        res.status(201).json({ 
            success: true,
            message: 'User created successfully. Welcome email will be sent shortly!',
            user: {
                id: newUser._id,
                name: newUser.name,
                email: newUser.email
            },
            token 
        });
    } catch (error) {
        console.error('Error processing request:', error);
        res.status(500).json({ error: 'Internal Server Error' });
    }
});

// PASSWORD-BASED LOGIN
router.post("/login", async (req, res) => {
    try {
        const { email, password } = req.body;
        
        if (!email || !password) {
            return res.status(400).json({ error: 'Email and password are required' });
        }

        const user = await User.findOne({ email }).select('+password');
        
        if (!user) {
            return res.status(401).json({ error: 'Invalid email or password' });
        }

        const isPasswordValid = await user.matchPassword(password);
        
        if (!isPasswordValid) {
            return res.status(401).json({ error: 'Invalid email or password' });
        }

        // Trigger login notification email
        try {
            await loginemailTask.trigger({
                email: user.email,
                userName: user.name,
                loginTime: new Date().toLocaleString(),
                ipAddress: req.ip || req.connection.remoteAddress || 'Unknown',
                userAgent: req.headers['user-agent'] || 'Unknown',
                emailType: "login"
            });
            console.log(`📧 Login notification email triggered for ${user.email}`);
        } catch (emailError) {
            console.error('Login email trigger failed:', emailError);
        }

        const token = jwt.sign(
            { id: user._id, email: user.email }, 
            process.env.JWT_SECRET, 
            { expiresIn: '2m' }
        );
        
        res.cookie('auth_token', token, { 
            httpOnly: true, 
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'strict',
            maxAge: 2 * 60 * 1000
        });
        
        res.json({ 
            success: true,
            message: 'Login successful. Notification email sent!',
            user: {
                id: user._id,
                name: user.name,
                email: user.email
            },
            token 
        });
    } catch (error) {
        console.error('Error processing request:', error);
        res.status(500).json({ error: 'Internal Server Error' });
    }
});

// SEND OTP FOR LOGIN
router.post("/login-otp", async (req, res) => {
    try {
        const { email } = req.body;
        
        if (!email) {
            return res.status(400).json({ error: 'Email is required' });
        }
        
        const user = await User.findOne({ email });
        if (!user) {
            return res.status(401).json({ error: 'Invalid email' });
        }
        
        // Delete existing unused OTPs
        await OTP.deleteMany({ 
            userId: user._id, 
            type: 'login', 
            isUsed: false 
        });
        
        // Generate OTP
        const otp = otpGenerator.generate(6, { 
            digits: true, 
            upperCaseAlphabets: false, 
            lowerCaseAlphabets: false, 
            specialChars: false 
        });
        
        // Save OTP
        const otpEntry = new OTP({
            userId: user._id,
            email: user.email,
            otp: otp,
            type: 'login',
            expiresAt: new Date(Date.now() + 5 * 60 * 1000) // expire in 5 minutes
        });
        await otpEntry.save();
        
        // Trigger OTP email
        try {
            await loginemailTask.trigger({
                // payload for OTP email
                email: user.email,
                userName: user.name,
                otp: otp,
                emailType: "login_otp"
            });
            console.log(`📧 Login OTP email triggered for ${user.email}`);
        } catch (emailError) {
            console.error('Login OTP email trigger failed:', emailError);
            return res.status(500).json({ error: 'Failed to send OTP email' });
        }
        
        res.json({
            success: true,
            message: 'OTP sent to your email. Please verify to complete login.',
            email: user.email
        });
        
    } catch (error) {
        console.error('Error processing request:', error);
        res.status(500).json({ error: 'Internal Server Error' });
    }
});

// VERIFY OTP
router.post("/verify-otp", async (req, res) => {
    try {
        const { email, otp } = req.body;
        
        if (!email || !otp) {
            return res.status(400).json({ error: 'Email and OTP are required' });
        }
        
        const user = await User.findOne({ email });
        if (!user) {
            return res.status(401).json({ error: 'Invalid email' });
        }
        
        const otpRecord = await OTP.findOne({
            userId: user._id,
            email: email,
            otp: otp,
            type: 'login',
            isUsed: false,
            expiresAt: { $gt: new Date() }
        });
        
        if (!otpRecord) {
            return res.status(401).json({ error: 'Invalid or expired OTP' });
        }
        
        // Mark OTP as used
        otpRecord.isUsed = true;
        await otpRecord.save();
        
        // Generate token
        const token = jwt.sign(
            { id: user._id, email: user.email }, 
            process.env.JWT_SECRET, 
            { expiresIn: '2m' }
        );
        
        res.cookie('auth_token', token, { 
            httpOnly: true, 
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'strict',
            maxAge: 2 * 60 * 1000
        });
        
        res.json({ 
            success: true,
            message: 'Login successful with OTP',
            user: {
                id: user._id,
                name: user.name,
                email: user.email
            },
            token 
        });
        
    } catch (error) {
        console.error('Error processing request:', error);
        res.status(500).json({ error: 'Internal Server Error' });
    }
});

// RESEND OTP
router.post("/resend-otp", async (req, res) => {
    try {
        const { email } = req.body;
        
        if (!email) {
            return res.status(400).json({ error: 'Email is required' });
        }
        
        const user = await User.findOne({ email });
        if (!user) {
            return res.status(401).json({ error: 'Invalid email' });
        }
        
        // Delete existing unused OTPs
        await OTP.deleteMany({ 
            userId: user._id, 
            type: 'login', 
            isUsed: false 
        });
        
        // Generate new OTP
        const otp = otpGenerator.generate(6, { 
            digits: true, 
            upperCaseAlphabets: false, 
            lowerCaseAlphabets: false, 
            specialChars: false 
        });
        
        const otpEntry = new OTP({
            userId: user._id,
            email: user.email,
            otp: otp,
            type: 'login',
            expiresAt: new Date(Date.now() + 5 * 60 * 1000)
        });
        await otpEntry.save();
        
        // Trigger OTP email
        try {
            await loginemailTask.trigger({
                email: user.email,
                userName: user.name,
                otp: otp,
                emailType: "login_otp"
            });
            console.log(`📧 Resent OTP email triggered for ${user.email}`);
        } catch (emailError) {
            console.error('Resend OTP email trigger failed:', emailError);
            return res.status(500).json({ error: 'Failed to resend OTP email' });
        }
        
        res.json({
            success: true,
            message: 'New OTP sent to your email'
        });
        
    } catch (error) {
        console.error('Error processing request:', error);
        res.status(500).json({ error: 'Internal Server Error' });
    }
});

// LOGOUT
router.post("/logout", async (req, res) => {
    try {
        res.clearCookie('auth_token', {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'strict'
        });
        
        res.json({ 
            success: true,
            message: 'Logout successful' 
        });
    } catch (error) {
        console.error('Error processing request:', error);
        res.status(500).json({ error: 'Internal Server Error' });
    }
});

// GET CURRENT USER
router.get("/me", async (req, res) => {
    try {
        const token = req.cookies?.auth_token || req.headers.authorization?.split(' ')[1];
        
        if (!token) {
            return res.status(401).json({ error: 'Not authenticated' });
        }
        
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        const user = await User.findById(decoded.id).select('-password');
        
        if (!user) {
            return res.status(401).json({ error: 'User not found' });
        }
        
        res.json({
            success: true,
            user: {
                id: user._id,
                name: user.name,
                email: user.email
            }
        });
    } catch (error) {
        console.error('Error processing request:', error);
        res.status(401).json({ error: 'Invalid or expired token' });
    }
});

export default router;