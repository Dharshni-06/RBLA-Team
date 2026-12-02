import React, { useState } from 'react';
import './ContactUs.css';
import { toast } from 'react-toastify';
import { FaInstagram, FaFacebookF, FaTwitter, FaUser, FaEnvelope, FaPhone, FaComment, FaPen } from "react-icons/fa";

const ContactUs = () => {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    subject: '',
    message: ''
  });
  const [errors, setErrors] = useState({});

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors(prev => ({ ...prev, [name]: '' }));
    }
  };

  const validateForm = () => {
    const errs = {};
    if (!formData.name.trim()) {
      errs.name = 'Please enter your full name';
    } else if (formData.name.trim().length < 2) {
      errs.name = 'Name must be at least 2 characters';
    }

    if (!formData.email.trim()) {
      errs.email = 'Please enter your email address';
    } else if (!/\S+@\S+\.\S+/.test(formData.email.trim())) {
      errs.email = 'Please enter a valid email address (e.g. name@domain.com)';
    }

    if (!formData.phone.trim()) {
      errs.phone = 'Please enter your phone number';
    } else if (!/^[6-9]\d{9}$/.test(formData.phone.replace(/[\s-]/g, ''))) {
      errs.phone = 'Please enter a valid 10-digit Indian mobile number';
    }

    if (!formData.subject.trim()) {
      errs.subject = 'Please enter the subject of your inquiry';
    }

    if (!formData.message.trim()) {
      errs.message = 'Please write your message';
    } else if (formData.message.trim().length < 10) {
      errs.message = 'Message must contain at least 10 characters';
    }

    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (validateForm()) {
      toast.success('Thank you! Your message has been received. Our team will get back to you shortly.');
      setFormData({
        name: '',
        email: '',
        phone: '',
        subject: '',
        message: ''
      });
      setErrors({});
    } else {
      const firstError = Object.values(errors)[0] || 'Please complete all required fields with valid information.';
      toast.error(firstError);
    }
  };

  return (
    <> {/* React Fragment to wrap multiple sections */}
      <section className="contact-us">
        <div className="contact-us-left">
          <h1>Contact</h1>
          <div className="underline"></div>
          <p>
            We’d love to help you with an order, for general customer service
            enquiries or product questions. The best time to reach us is Mon - Sat
            9:00 am - 6:00 pm (Indian Standard Time).
          </p>
          <div className="contact-details">
            <h3>Visit Office</h3>
            <p>No.7, Ganganagram, Irular Colony, Karthikapuram, Thiruthani, Thiruvallur - 631209, Tamilnadu.</p>
          </div>
          <div className="contact-details">
            <h3>Email</h3>
            <a href="mailto:varnamtamilnadu@gmail.com">
              varnamtamilnadu@gmail.com
            </a>
          </div>
          <div className="contact-details phone-numbers">
            <div className="phone">
              <h3>Phone</h3>
              <a href="tel:+91 95972 35265">+91 95972 35265</a><br />
              <a href="tel:+91 97879 59372">+91 97879 59372</a>
            </div>
          </div>
          <div className="social-icons">
            <a href="https://instagram.com" target="_blank" rel="noopener noreferrer" aria-label="Instagram">
              <FaInstagram />
            </a>
            <a href="https://facebook.com" target="_blank" rel="noopener noreferrer" aria-label="Facebook">
              <FaFacebookF />
            </a>
            <a href="https://twitter.com" target="_blank" rel="noopener noreferrer" aria-label="Twitter">
              <FaTwitter />
            </a>
          </div>
        </div>
        
        <section className="contact-us-right">
          <div className="contact-form-container">
            <h1>Get In Touch With Us</h1>
            <p>
              We're dedicated to providing exceptional customer service and ensuring your shopping experience with Entrepreneur 1 is nothing short of delightful.
            </p>
            <form className="contact-form" onSubmit={handleSubmit}>
              <div className="form-group">
                <div className="input-field">
                  <input
                    type="text"
                    name="name"
                    placeholder="Your Name *"
                    value={formData.name}
                    onChange={handleInputChange}
                  />
                  <FaUser className="input-icon" />
                  {errors.name && <span className="field-error-hint">{errors.name}</span>}
                </div>
                <div className="input-field">
                  <input
                    type="email"
                    name="email"
                    placeholder="Email Address *"
                    value={formData.email}
                    onChange={handleInputChange}
                  />
                  <FaEnvelope className="input-icon" />
                  {errors.email && <span className="field-error-hint">{errors.email}</span>}
                </div>
              </div>
              <div className="form-group">
                <div className="input-field">
                  <input
                    type="tel"
                    name="phone"
                    placeholder="10-digit Phone *"
                    value={formData.phone}
                    onChange={handleInputChange}
                  />
                  <FaPhone className="input-icon" />
                  {errors.phone && <span className="field-error-hint">{errors.phone}</span>}
                </div>
                <div className="input-field">
                  <input
                    type="text"
                    name="subject"
                    placeholder="Subject *"
                    value={formData.subject}
                    onChange={handleInputChange}
                  />
                  <FaComment className="input-icon" />
                  {errors.subject && <span className="field-error-hint">{errors.subject}</span>}
                </div>
              </div>
              <div className="input-field textarea-field">
                <textarea
                  name="message"
                  placeholder="Message *"
                  value={formData.message}
                  onChange={handleInputChange}
                ></textarea>
                <FaPen className="input-icon" />
                {errors.message && <span className="field-error-hint">{errors.message}</span>}
              </div>
              <button type="submit" className="submit-btn">Send Message</button>
            </form>
          </div>
        </section>
      </section>
      
      {/* OpenStreetMap Section */}
<section className="map-container">
  <iframe
    title="OpenStreetMap"
    src="https://www.openstreetmap.org/export/embed.html?bbox=79.6080,13.1871,79.6085,13.1876&layer=mapnik"
    width="100%"
    height="450"
    style={{ border: 0 }}
    allowFullScreen=""
    loading="lazy"
  ></iframe>
</section>

    </>
  );
};

export default ContactUs;