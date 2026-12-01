// Architect: SP
import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faHome, faArrowLeft, faKey } from '@fortawesome/free-solid-svg-icons';
import { sendOtp, verifyOtp, completeSignup, forgotPassword, resetPassword } from '../../../services/userapi/authservice';
import { useUser } from '../../../Context/UserContext';
import { toast } from 'react-toastify';
import './LoginSignup.css';

const LoginSignup = () => {
  const navigate = useNavigate();
  const { login: contextLogin } = useUser();
  const [authMode, setAuthMode] = useState('login'); // 'login' | 'signup' | 'forgot'
  const [step, setStep] = useState(1);
  const [formData, setFormData] = useState({
    email: '',
    otp: '',
    password: '',
    confirmPassword: '',
    newPassword: '',
    confirmNewPassword: ''
  });
  const [validationErrors, setValidationErrors] = useState({
    email: '',
    password: '',
    confirmPassword: '',
    newPassword: '',
    confirmNewPassword: ''
  });
  const [passwordRequirements, setPasswordRequirements] = useState({
    length: false,
    uppercase: false,
    lowercase: false,
    number: false,
    special: false
  });
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);

  // Email validation function with precise error messaging
  const validateEmail = (email) => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!email || !email.trim()) {
      return 'Email address is required';
    }
    if (!emailRegex.test(email.trim())) {
      return 'Please enter a valid email address (e.g. yourname@example.com)';
    }
    return '';
  };

  // Password validation function with comprehensive requirement checklist
  const validatePassword = (password) => {
    const requirements = {
      length: Boolean(password && password.length >= 8),
      uppercase: /[A-Z]/.test(password || ''),
      lowercase: /[a-z]/.test(password || ''),
      number: /[0-9]/.test(password || ''),
      special: /[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/.test(password || '')
    };
    
    setPasswordRequirements(requirements);

    if (!password) {
      return 'Password is required';
    }
    
    const missingRequirements = [];
    if (!requirements.length) missingRequirements.push('at least 8 characters');
    if (!requirements.uppercase) missingRequirements.push('at least one uppercase letter (A-Z)');
    if (!requirements.lowercase) missingRequirements.push('at least one lowercase letter (a-z)');
    if (!requirements.number) missingRequirements.push('at least one number (0-9)');
    if (!requirements.special) missingRequirements.push('at least one special symbol (!@#$%^&*)');

    return missingRequirements.length > 0 
      ? `Password requires: ${missingRequirements.join(', ')}`
      : '';
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData({ ...formData, [name]: value });
    setError('');

    if (name === 'email') {
      setValidationErrors(prev => ({
        ...prev,
        email: validateEmail(value)
      }));
    } else if (name === 'password') {
      setValidationErrors(prev => ({
        ...prev,
        password: authMode === 'login' ? (value ? '' : 'Password is required') : validatePassword(value)
      }));
    } else if (name === 'newPassword') {
      setValidationErrors(prev => ({
        ...prev,
        newPassword: validatePassword(value)
      }));
    } else if (name === 'confirmPassword') {
      if (value !== formData.password) {
        setValidationErrors(prev => ({
          ...prev,
          confirmPassword: 'Passwords do not match'
        }));
      } else {
        setValidationErrors(prev => ({
          ...prev,
          confirmPassword: ''
        }));
      }
    } else if (name === 'confirmNewPassword') {
      if (value !== formData.newPassword) {
        setValidationErrors(prev => ({
          ...prev,
          confirmNewPassword: 'Passwords do not match'
        }));
      } else {
        setValidationErrors(prev => ({
          ...prev,
          confirmNewPassword: ''
        }));
      }
    }
  };

  const handleSendOtp = async (e) => {
    e.preventDefault();
    const emailError = validateEmail(formData.email);
    setValidationErrors(prev => ({ ...prev, email: emailError }));
    if (emailError) {
      setError(emailError);
      return;
    }

    setLoading(true);
    setError('');
    setMessage('');
    try {
      const response = await sendOtp(formData.email);
      if (response.success) {
        let successMsg = response.message;
        if (response.otp) {
          successMsg += ` (Development Mode: OTP auto-filled: ${response.otp})`;
          setFormData(prev => ({ ...prev, otp: response.otp }));
        }
        setMessage(successMsg);
        setStep(2);
      }
    } catch (error) {
      setError(error.message || 'An error occurred while sending verification OTP. Please try again.');
    }
    setLoading(false);
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    const otpValue = (formData.otp || '').trim();
    if (!otpValue) {
      const msg = 'Please enter the 6-digit verification code sent to your email.';
      setError(msg);
      toast.error(msg);
      return;
    }
    if (!/^\d{6}$/.test(otpValue)) {
      const msg = 'Verification code must be exactly 6 numeric digits.';
      setError(msg);
      toast.error(msg);
      return;
    }

    setLoading(true);
    setError('');
    setMessage('');
    try {
      const response = await verifyOtp(formData.email, otpValue);
      if (response.success) {
        setMessage(response.message);
        setStep(3);
      }
    } catch (error) {
      setError(error.message || 'Verification failed. Please check the code and try again.');
      toast.error(error.message || 'Verification failed.');
    }
    setLoading(false);
  };

  const handleSignup = async (e) => {
    e.preventDefault();
    const passError = validatePassword(formData.password);
    if (passError) {
      setValidationErrors(prev => ({ ...prev, password: passError }));
      setError(passError);
      toast.error(passError);
      return;
    }

    if (!formData.confirmPassword) {
      const confirmErr = 'Please confirm your password.';
      setValidationErrors(prev => ({ ...prev, confirmPassword: confirmErr }));
      setError(confirmErr);
      toast.error(confirmErr);
      return;
    }

    if (formData.password !== formData.confirmPassword) {
      const mismatch = 'Passwords do not match. Please ensure both passwords are identical.';
      setValidationErrors(prev => ({ ...prev, confirmPassword: mismatch }));
      setError(mismatch);
      toast.error(mismatch);
      return;
    }

    setLoading(true);
    setError('');
    setMessage('');
    
    try {
      const response = await completeSignup(
        formData.email,
        formData.otp,
        formData.password,
        formData.confirmPassword
      );

      if (response.success) {
        const loginResult = await contextLogin({
          email: formData.email,
          password: formData.password
        });

        if (loginResult && loginResult.success) {
          toast.success('Signup successful! Welcome to Unity Threads.');
          setMessage('Signup successful!');
          navigate('/');
        } else {
          const errorMsg = loginResult?.message || 'Signup completed but automatic login failed. Please sign in with your credentials.';
          setError(errorMsg);
          toast.error(errorMsg);
        }
      }
    } catch (error) {
      const errorMsg = error.message || 'An error occurred during account creation. Please try again.';
      setError(errorMsg);
      toast.error(errorMsg);
    }
    setLoading(false);
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    const emailError = validateEmail(formData.email);
    const passwordError = !formData.password ? 'Please enter your account password' : '';
    
    setValidationErrors({
      email: emailError,
      password: passwordError,
      confirmPassword: '',
      newPassword: '',
      confirmNewPassword: ''
    });

    if (emailError || passwordError) {
      setError(emailError || passwordError);
      return;
    }

    setLoading(true);
    setError('');
    setMessage('');
    
    try {
      const result = await contextLogin({
        email: formData.email,
        password: formData.password
      });

      if (result && result.success) {
        toast.success('Login successful!');
        setMessage('Login successful!');
        navigate('/');
      } else {
        const errorMsg = result?.message || 'Login failed. Please verify your email and password.';
        setError(errorMsg);
        toast.error(errorMsg);
        
        if (errorMsg.toLowerCase().includes('user') || errorMsg.toLowerCase().includes('email') || errorMsg.toLowerCase().includes('found')) {
          setValidationErrors(prev => ({
            ...prev,
            email: errorMsg
          }));
        } else {
          setValidationErrors(prev => ({
            ...prev,
            password: errorMsg
          }));
        }
      }
    } catch (error) {
      const errorMsg = error.message || 'An error occurred during login. Please try again.';
      setError(errorMsg);
      toast.error(errorMsg);
    }
    setLoading(false);
  };

  // Forgot password handlers
  const handleForgotSendOtp = async (e) => {
    e.preventDefault();
    const emailError = validateEmail(formData.email);
    setValidationErrors(prev => ({ ...prev, email: emailError }));
    if (emailError) {
      setError(emailError);
      return;
    }

    setLoading(true);
    setError('');
    setMessage('');
    try {
      const response = await forgotPassword(formData.email);
      if (response.success) {
        let msg = response.message || 'Password reset OTP sent to your email';
        if (response.otp) {
          msg += ` (Dev OTP: ${response.otp})`;
          setFormData(prev => ({ ...prev, otp: response.otp }));
        }
        setMessage(msg);
        toast.info(msg);
        setStep(2);
      }
    } catch (err) {
      setError(err.message || 'Failed to request password reset code. Please verify your email.');
      toast.error(err.message || 'Failed to request password reset code.');
    }
    setLoading(false);
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    const otpValue = (formData.otp || '').trim();
    if (!otpValue) {
      const msg = 'Please enter the 6-digit password reset code sent to your email.';
      setError(msg);
      toast.error(msg);
      return;
    }
    if (!/^\d{6}$/.test(otpValue)) {
      const msg = 'Password reset code must be exactly 6 numeric digits.';
      setError(msg);
      toast.error(msg);
      return;
    }

    const passError = validatePassword(formData.newPassword);
    if (passError) {
      setValidationErrors(prev => ({ ...prev, newPassword: passError }));
      setError(passError);
      toast.error(passError);
      return;
    }

    if (!formData.confirmNewPassword) {
      const confirmErr = 'Please confirm your new password.';
      setValidationErrors(prev => ({ ...prev, confirmNewPassword: confirmErr }));
      setError(confirmErr);
      toast.error(confirmErr);
      return;
    }

    if (formData.newPassword !== formData.confirmNewPassword) {
      const mismatch = 'New password and confirmation password do not match.';
      setValidationErrors(prev => ({ ...prev, confirmNewPassword: mismatch }));
      setError(mismatch);
      toast.error(mismatch);
      return;
    }

    setLoading(true);
    setError('');
    setMessage('');
    try {
      const response = await resetPassword(
        formData.email,
        otpValue,
        formData.newPassword,
        formData.confirmNewPassword
      );
      if (response.success) {
        toast.success('Password reset successfully! Please login with your new password.');
        setMessage('Password reset successfully! Redirecting to login...');
        setTimeout(() => {
          setAuthMode('login');
          setStep(1);
          setFormData(prev => ({ ...prev, password: '', newPassword: '', confirmNewPassword: '', otp: '' }));
          setMessage('');
          setError('');
        }, 1500);
      }
    } catch (err) {
      setError(err.message || 'Error resetting password');
      toast.error(err.message || 'Error resetting password');
    }
    setLoading(false);
  };

  return (
    <div className="auth-container">
      <div className="auth-box">
        <div className="auth-header">
          <h2>
            {authMode === 'login' && 'Login'}
            {authMode === 'signup' && 'Sign Up'}
            {authMode === 'forgot' && 'Reset Password'}
          </h2>
          {authMode !== 'forgot' && (
            <div className="auth-toggle">
              <button
                className={authMode === 'login' ? 'active' : ''}
                onClick={() => {
                  setAuthMode('login');
                  setError('');
                  setMessage('');
                }}
                disabled={loading}
              >
                Login
              </button>
              <button
                className={authMode === 'signup' ? 'active' : ''}
                onClick={() => {
                  setAuthMode('signup');
                  setStep(1);
                  setFormData({ email: '', otp: '', password: '', confirmPassword: '', newPassword: '', confirmNewPassword: '' });
                  setError('');
                  setMessage('');
                }}
                disabled={loading}
              >
                Sign Up
              </button>
            </div>
          )}
        </div>

        {error && <div className="auth-error-message">{error}</div>}
        {message && <div className="success-message">{message}</div>}

        {/* LOGIN FORM */}
        {authMode === 'login' && (
          <form onSubmit={handleLogin} className="auth-form">
            <div className="form-group">
              <input
                type="email"
                name="email"
                placeholder="Email Address"
                value={formData.email}
                onChange={handleChange}
                required
                disabled={loading}
                className={validationErrors.email ? 'error' : ''}
              />
              {validationErrors.email && (
                <div className="auth-error-message">{validationErrors.email}</div>
              )}
            </div>
            <div className="form-group">
              <input
                type="password"
                name="password"
                placeholder="Password"
                value={formData.password}
                onChange={handleChange}
                required
                disabled={loading}
                className={validationErrors.password ? 'error' : ''}
              />
              {validationErrors.password && (
                <div className="auth-error-message">{validationErrors.password}</div>
              )}
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '16px' }}>
              <button
                type="button"
                onClick={() => {
                  setAuthMode('forgot');
                  setStep(1);
                  setError('');
                  setMessage('');
                }}
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#0055ff',
                  cursor: 'pointer',
                  fontSize: '0.9rem',
                  fontWeight: '600',
                  padding: 0
                }}
              >
                Forgot Password?
              </button>
            </div>

            <button type="submit" className="auth-button" disabled={loading}>
              {loading ? 'Logging in...' : 'Login'}
            </button>
          </form>
        )}

        {/* SIGNUP FORM */}
        {authMode === 'signup' && (
          <form className="auth-form">
            {step === 1 && (
              <>
                <div className="form-group">
                  <input
                    type="email"
                    name="email"
                    placeholder="Email Address"
                    value={formData.email}
                    onChange={handleChange}
                    className={validationErrors.email ? 'error' : ''}
                  />
                  {validationErrors.email && (
                    <div className="auth-error-message">{validationErrors.email}</div>
                  )}
                </div>
                <button onClick={handleSendOtp} className="auth-button" disabled={loading}>
                  {loading ? 'Sending Verification Code...' : 'Send OTP'}
                </button>
              </>
            )}

            {step === 2 && (
              <>
                <div className="form-group">
                  <input
                    type="text"
                    name="otp"
                    placeholder="Enter 6-digit OTP"
                    value={formData.otp}
                    onChange={handleChange}
                    required
                    disabled={loading}
                  />
                </div>
                <button onClick={handleVerifyOtp} className="auth-button" disabled={loading}>
                  {loading ? 'Verifying Code...' : 'Verify OTP'}
                </button>
              </>
            )}

            {step === 3 && (
              <>
                <div className="form-group">
                  <input
                    type="password"
                    name="password"
                    placeholder="Create Password"
                    value={formData.password}
                    onChange={handleChange}
                    className={validationErrors.password ? 'error' : ''}
                  />
                  {formData.password && (
                    <div className="password-requirements">
                      <p>Password Requirements:</p>
                      <ul>
                        <li className={passwordRequirements.length ? 'met' : 'not-met'}>
                          {passwordRequirements.length ? '✓' : '✗'} At least 8 characters
                        </li>
                        <li className={passwordRequirements.uppercase ? 'met' : 'not-met'}>
                          {passwordRequirements.uppercase ? '✓' : '✗'} One uppercase letter
                        </li>
                        <li className={passwordRequirements.lowercase ? 'met' : 'not-met'}>
                          {passwordRequirements.lowercase ? '✓' : '✗'} One lowercase letter
                        </li>
                        <li className={passwordRequirements.number ? 'met' : 'not-met'}>
                          {passwordRequirements.number ? '✓' : '✗'} One number
                        </li>
                        <li className={passwordRequirements.special ? 'met' : 'not-met'}>
                          {passwordRequirements.special ? '✓' : '✗'} One special character (!@#$%^&*)
                        </li>
                      </ul>
                    </div>
                  )}
                  {validationErrors.password && (
                    <div className="auth-error-message">{validationErrors.password}</div>
                  )}
                </div>
                <div className="form-group">
                  <input
                    type="password"
                    name="confirmPassword"
                    placeholder="Confirm Password"
                    value={formData.confirmPassword}
                    onChange={handleChange}
                    className={validationErrors.confirmPassword ? 'error' : ''}
                  />
                  {validationErrors.confirmPassword && (
                    <div className="auth-error-message">{validationErrors.confirmPassword}</div>
                  )}
                </div>
                <button onClick={handleSignup} className="auth-button" disabled={loading || Object.values(validationErrors).some(error => error)}>
                  {loading ? 'Signing up...' : 'Complete Signup'}
                </button>
              </>
            )}
          </form>
        )}

        {/* FORGOT PASSWORD FORM */}
        {authMode === 'forgot' && (
          <form className="auth-form">
            {step === 1 && (
              <>
                <p style={{ fontSize: '0.92rem', color: '#64748b', marginBottom: '16px' }}>
                  Enter your registered email address to receive a secure password reset verification code.
                </p>
                <div className="form-group">
                  <input
                    type="email"
                    name="email"
                    placeholder="Enter Registered Email"
                    value={formData.email}
                    onChange={handleChange}
                    required
                    disabled={loading}
                    className={validationErrors.email ? 'error' : ''}
                  />
                  {validationErrors.email && (
                    <div className="auth-error-message">{validationErrors.email}</div>
                  )}
                </div>
                <button onClick={handleForgotSendOtp} className="auth-button" disabled={loading}>
                  {loading ? 'Sending Code...' : 'Send Reset Code'}
                </button>
              </>
            )}

            {step === 2 && (
              <>
                <p style={{ fontSize: '0.92rem', color: '#64748b', marginBottom: '16px' }}>
                  Enter the OTP sent to <strong>{formData.email}</strong> and set your new password.
                </p>
                <div className="form-group">
                  <input
                    type="text"
                    name="otp"
                    placeholder="Enter 6-digit OTP"
                    value={formData.otp}
                    onChange={handleChange}
                    required
                    disabled={loading}
                  />
                </div>
                <div className="form-group">
                  <input
                    type="password"
                    name="newPassword"
                    placeholder="New Password"
                    value={formData.newPassword}
                    onChange={handleChange}
                    required
                    disabled={loading}
                    className={validationErrors.newPassword ? 'error' : ''}
                  />
                  {formData.newPassword && (
                    <div className="password-requirements">
                      <p>Password Requirements:</p>
                      <ul>
                        <li className={passwordRequirements.length ? 'met' : 'not-met'}>
                          {passwordRequirements.length ? '✓' : '✗'} At least 8 characters
                        </li>
                        <li className={passwordRequirements.uppercase ? 'met' : 'not-met'}>
                          {passwordRequirements.uppercase ? '✓' : '✗'} One uppercase letter
                        </li>
                        <li className={passwordRequirements.lowercase ? 'met' : 'not-met'}>
                          {passwordRequirements.lowercase ? '✓' : '✗'} One lowercase letter
                        </li>
                        <li className={passwordRequirements.number ? 'met' : 'not-met'}>
                          {passwordRequirements.number ? '✓' : '✗'} One number
                        </li>
                        <li className={passwordRequirements.special ? 'met' : 'not-met'}>
                          {passwordRequirements.special ? '✓' : '✗'} One special character (!@#$%^&*)
                        </li>
                      </ul>
                    </div>
                  )}
                  {validationErrors.newPassword && (
                    <div className="auth-error-message">{validationErrors.newPassword}</div>
                  )}
                </div>
                <div className="form-group">
                  <input
                    type="password"
                    name="confirmNewPassword"
                    placeholder="Confirm New Password"
                    value={formData.confirmNewPassword}
                    onChange={handleChange}
                    required
                    disabled={loading}
                    className={validationErrors.confirmNewPassword ? 'error' : ''}
                  />
                  {validationErrors.confirmNewPassword && (
                    <div className="auth-error-message">{validationErrors.confirmNewPassword}</div>
                  )}
                </div>
                <button onClick={handleResetPassword} className="auth-button" disabled={loading}>
                  {loading ? 'Resetting Password...' : 'Reset Password'}
                </button>
              </>
            )}

            <div style={{ marginTop: '16px', textAlign: 'center' }}>
              <button
                type="button"
                onClick={() => {
                  setAuthMode('login');
                  setStep(1);
                  setError('');
                  setMessage('');
                }}
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#475569',
                  cursor: 'pointer',
                  fontSize: '0.9rem',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px'
                }}
              >
                <FontAwesomeIcon icon={faArrowLeft} /> Back to Login
              </button>
            </div>
          </form>
        )}

        <Link to="/" className="home-button">
          <FontAwesomeIcon icon={faHome} />
          <span>Back to Home</span>
        </Link>
      </div>
    </div>
  );
};

export default LoginSignup;
