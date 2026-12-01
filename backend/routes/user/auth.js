// Architect: SP - Secure Customer Authentication with Rate Limiting & Password Reset
const express = require('express');
const router = express.Router();
const User = require('../../models/user/User');
const { sendOtpEmail, sendPasswordResetEmail } = require('../../utils/email');
const jwt = require('jsonwebtoken');

// Simple, effective in-memory rate limiter for login protection
const loginAttempts = new Map();
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const MAX_ATTEMPTS = 5;

const loginRateLimiter = (req, res, next) => {
    const ip = req.ip || req.connection?.remoteAddress || 'unknown';
    const email = (req.body.email || '').trim().toLowerCase();
    const key = `${ip}_${email}`;

    const now = Date.now();
    const record = loginAttempts.get(key);

    if (record) {
        if (now - record.firstAttempt < RATE_LIMIT_WINDOW_MS) {
            if (record.count >= MAX_ATTEMPTS) {
                const remainingMinutes = Math.ceil((RATE_LIMIT_WINDOW_MS - (now - record.firstAttempt)) / (60 * 1000));
                return res.status(429).json({
                    success: false,
                    message: `Too many failed login attempts. Please try again after ${remainingMinutes} minute(s).`
                });
            }
        } else {
            // Window expired, reset
            loginAttempts.set(key, { count: 0, firstAttempt: now });
        }
    } else {
        loginAttempts.set(key, { count: 0, firstAttempt: now });
    }

    req.rateLimitKey = key;
    next();
};

const recordFailedAttempt = (key) => {
    if (!key) return;
    const now = Date.now();
    const record = loginAttempts.get(key) || { count: 0, firstAttempt: now };
    record.count += 1;
    loginAttempts.set(key, record);
};

const clearLoginAttempts = (key) => {
    if (key) loginAttempts.delete(key);
};

// Generate a secure 6-digit OTP
const generateOtp = () => Math.floor(100000 + Math.random() * 900000).toString();

// Validate strong password
const validatePasswordRequirements = (password) => {
    if (!password || typeof password !== 'string') return 'Password is required';
    if (password.length < 8) return 'Password must be at least 8 characters long';
    if (!/[A-Z]/.test(password)) return 'Password must contain at least one uppercase letter';
    if (!/[a-z]/.test(password)) return 'Password must contain at least one lowercase letter';
    if (!/[0-9]/.test(password)) return 'Password must contain at least one number';
    if (!/[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/.test(password)) {
        return 'Password must contain at least one special character (!@#$%^&*...)';
    }
    return null;
};

// Email format regex
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * POST /api/user/auth/send-otp
 * Generates signup OTP while strictly preventing duplicate registrations.
 */
router.post('/send-otp', async (req, res) => {
    const rawEmail = req.body.email;
    if (!rawEmail || typeof rawEmail !== 'string') {
        return res.status(400).json({ success: false, message: 'Valid email address is required' });
    }

    const email = rawEmail.trim().toLowerCase();
    if (!EMAIL_REGEX.test(email)) {
        return res.status(400).json({ success: false, message: 'Please provide a valid email format' });
    }

    try {
        // Prevent duplicate registration: check if a verified user already exists
        const existingUser = await User.findOne({ email });
        if (existingUser && existingUser.isVerified) {
            return res.status(409).json({
                success: false,
                message: 'An account with this email address already exists. Please log in instead.'
            });
        }

        const otp = generateOtp();
        const otpExpires = new Date(Date.now() + 5 * 60 * 1000); // 5 minutes expiry

        if (existingUser) {
            existingUser.otp = otp;
            existingUser.otpExpires = otpExpires;
            await existingUser.save();
        } else {
            await User.create({
                email,
                otp,
                otpExpires,
                isVerified: false
            });
        }

        await sendOtpEmail(email, otp);
        return res.status(200).json({ 
            success: true, 
            message: 'OTP sent to your email address',
            // Return otp only in non-production environments to aid automated testing if needed
            otp: process.env.NODE_ENV === 'test' ? otp : undefined
        });
    } catch (error) {
        console.error('Error sending OTP:', error);
        return res.status(500).json({ success: false, message: 'Server error while sending OTP', error: error.message });
    }
});

/**
 * POST /api/user/auth/verify-otp
 * Verifies the OTP before setting up password
 */
router.post('/verify-otp', async (req, res) => {
    const rawEmail = req.body.email;
    const otp = req.body.otp;

    if (!rawEmail || !otp) {
        return res.status(400).json({ success: false, message: 'Email and OTP are required' });
    }

    const email = rawEmail.trim().toLowerCase();

    try {
        const user = await User.findOne({ email });
        if (!user) {
            return res.status(404).json({ success: false, message: 'Account request not found' });
        }

        if (user.otp !== otp.trim()) {
            return res.status(400).json({ success: false, message: 'Invalid OTP code entered' });
        }

        if (!user.otpExpires || user.otpExpires < Date.now()) {
            return res.status(400).json({ success: false, message: 'OTP has expired. Please request a new one.' });
        }

        return res.status(200).json({ success: true, message: 'OTP verified successfully' });
    } catch (error) {
        console.error('Error verifying OTP:', error);
        return res.status(500).json({ success: false, message: 'Server error verifying OTP' });
    }
});

/**
 * POST /api/user/auth/complete-signup
 * Finalizes user registration with password validation
 */
router.post('/complete-signup', async (req, res) => {
    const { email: rawEmail, otp, password, confirmPassword } = req.body;

    if (!rawEmail) {
        return res.status(400).json({ success: false, message: 'Email address is required.' });
    }
    if (!otp) {
        return res.status(400).json({ success: false, message: '6-digit verification OTP code is required.' });
    }
    if (!password) {
        return res.status(400).json({ success: false, message: 'Password is required.' });
    }
    if (!confirmPassword) {
        return res.status(400).json({ success: false, message: 'Please confirm your password.' });
    }

    const email = rawEmail.trim().toLowerCase();

    if (password !== confirmPassword) {
        return res.status(400).json({ success: false, message: 'Password confirmation does not match password' });
    }

    const passwordError = validatePasswordRequirements(password);
    if (passwordError) {
        return res.status(400).json({ success: false, message: passwordError });
    }

    try {
        const user = await User.findOne({ email });
        if (!user) {
            return res.status(404).json({ success: false, message: 'Registration record not found' });
        }

        if (user.isVerified) {
            return res.status(409).json({ success: false, message: 'Account is already verified. Please log in.' });
        }

        if (user.otp !== otp.trim() || !user.otpExpires || user.otpExpires < Date.now()) {
            return res.status(400).json({ success: false, message: 'Invalid or expired OTP code' });
        }

        user.password = password; // Hashed by User model pre-save hook
        user.otp = undefined;
        user.otpExpires = undefined;
        user.isVerified = true;
        await user.save();

        const token = jwt.sign(
            { email: user.email, userId: user._id },
            process.env.JWT_SECRET,
            { expiresIn: '7d' }
        );

        return res.status(200).json({
            success: true,
            message: 'Signup completed successfully',
            token,
            user: user.getPublicProfile()
        });
    } catch (error) {
        console.error('Error completing signup:', error);
        return res.status(500).json({ success: false, message: 'Server error completing signup', error: error.message });
    }
});

/**
 * POST /api/user/auth/login
 * User login with brute-force rate limiting
 */
router.post('/login', loginRateLimiter, async (req, res) => {
    const { email: rawEmail, password } = req.body;

    if (!rawEmail || !password) {
        return res.status(400).json({ success: false, message: 'Email and password are required' });
    }

    const email = rawEmail.trim().toLowerCase();

    try {
        const user = await User.findOne({ email });
        if (!user || !user.isVerified) {
            recordFailedAttempt(req.rateLimitKey);
            return res.status(400).json({ success: false, message: 'Invalid credentials or account not verified' });
        }

        if (!user.password) {
            recordFailedAttempt(req.rateLimitKey);
            return res.status(400).json({ success: false, message: 'Password not set. Please complete verification.' });
        }

        const isMatch = await user.comparePassword(password);
        if (!isMatch) {
            recordFailedAttempt(req.rateLimitKey);
            return res.status(400).json({ success: false, message: 'Invalid credentials' });
        }

        // Login successful, clear failed attempts
        clearLoginAttempts(req.rateLimitKey);

        const token = jwt.sign(
            { email: user.email, userId: user._id },
            process.env.JWT_SECRET,
            { expiresIn: '7d' }
        );

        return res.status(200).json({
            success: true,
            message: 'Login successful',
            token,
            user: user.getPublicProfile()
        });
    } catch (error) {
        console.error('Error logging in:', error);
        return res.status(500).json({ success: false, message: 'Server error during login', error: error.message });
    }
});

/**
 * POST /api/user/auth/forgot-password
 * Initiates secure password reset
 */
router.post('/forgot-password', async (req, res) => {
    const rawEmail = req.body.email;
    if (!rawEmail) {
        return res.status(400).json({ success: false, message: 'Email is required' });
    }

    const email = rawEmail.trim().toLowerCase();

    try {
        const user = await User.findOne({ email, isVerified: true });
        if (!user) {
            // For security, still return generic success so emails cannot be enumerated
            return res.status(200).json({
                success: true,
                message: 'If an account exists with this email, a password reset code has been sent.'
            });
        }

        const otp = generateOtp();
        user.resetPasswordOtp = otp;
        user.resetPasswordOtpExpires = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes expiry
        await user.save();

        await sendPasswordResetEmail(email, otp);

        return res.status(200).json({
            success: true,
            message: 'If an account exists with this email, a password reset code has been sent.',
            otp: process.env.NODE_ENV === 'test' ? otp : undefined
        });
    } catch (error) {
        console.error('Error initiating password reset:', error);
        return res.status(500).json({ success: false, message: 'Server error requesting password reset' });
    }
});

/**
 * POST /api/user/auth/reset-password
 * Completes password reset using single-use OTP
 */
router.post('/reset-password', async (req, res) => {
    const { email: rawEmail, otp, password, confirmPassword } = req.body;

    if (!rawEmail) {
        return res.status(400).json({ success: false, message: 'Email address is required.' });
    }
    if (!otp) {
        return res.status(400).json({ success: false, message: 'Password reset code is required.' });
    }
    if (!password) {
        return res.status(400).json({ success: false, message: 'New password is required.' });
    }
    if (!confirmPassword) {
        return res.status(400).json({ success: false, message: 'Please confirm your new password.' });
    }

    const email = rawEmail.trim().toLowerCase();

    if (password !== confirmPassword) {
        return res.status(400).json({ success: false, message: 'Passwords do not match' });
    }

    const passwordError = validatePasswordRequirements(password);
    if (passwordError) {
        return res.status(400).json({ success: false, message: passwordError });
    }

    try {
        const user = await User.findOne({ email, isVerified: true });
        if (!user || !user.resetPasswordOtp) {
            return res.status(400).json({ success: false, message: 'Invalid or expired password reset request' });
        }

        if (user.resetPasswordOtp !== otp.trim()) {
            return res.status(400).json({ success: false, message: 'Invalid reset code' });
        }

        if (!user.resetPasswordOtpExpires || user.resetPasswordOtpExpires < Date.now()) {
            return res.status(400).json({ success: false, message: 'Password reset code has expired. Please request a new one.' });
        }

        user.password = password; // Hashed by User pre-save hook
        user.resetPasswordOtp = undefined;
        user.resetPasswordOtpExpires = undefined;
        await user.save();

        return res.status(200).json({
            success: true,
            message: 'Password reset successfully. You can now log in with your new password.'
        });
    } catch (error) {
        console.error('Error resetting password:', error);
        return res.status(500).json({ success: false, message: 'Server error resetting password' });
    }
});

module.exports = router;
