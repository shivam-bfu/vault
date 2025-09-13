const express = require('express');
const route = express.Router();
const jwt = require('jsonwebtoken');
const userModel = require('../models/userModel');
const { sendMail } = require('../utils/nodeMailer');
const otpGenerator = require('../utils/otpGenerator');
const Redis = require('ioredis');
const client = new Redis();

function isValidEmail(email) {
  return email && email.includes('@') && email.includes('.') && !email.includes(' ') && email.length >= 6;
}

async function sendOtpEmail(email) {
  const otp = otpGenerator();
  await client.set(email, otp, 'EX', 300);

  const subject = 'OTP verification From Vault.co';
  const message = `Your verification Code is ${otp}, It will expire in 5 Minutes`;
  return sendMail(email, subject, message);
}











route.post('/signUp', async (req, res) => {
  const { name, email } = req.body;

  if (!name || !isValidEmail(email)) {
    return res.status(400).json({ type: false, msg: 'Invalid name or email' });
  }

  try {
    const check = await userModel.findOne({ email });
    if (check) {
      return res.json({ type: false, msg: 'Email already exists' });
    }

    await sendOtpEmail(email);
    return res.json({ type: true, msg: 'OTP sent' });
  } catch (err) {
    console.error('Error in signUp:', err);
    return res.status(500).json({ type: false, msg: 'Server error' });
  }
});




route.post('/sendEmail', async (req, res) => {
  const { email } = req.body;

  if (!isValidEmail(email)) {
    return res.status(400).json({ type: false, msg: 'Invalid email' });
  }

  try {
    const user = await userModel.findOne({ email });

    if (user) {
      try {
        await sendOtpEmail(email);
        return res.json({ type: true, msg: 'OTP sent' });
      } catch (err) {
        console.error(err);
        return res.status(500).json({ type: false, msg: 'Failed to send OTP' });
      }
    } else {
      return res.status(404).json({ type: false, msg: 'User not found. Please sign up first.' });
    }

  } catch (err) {
    console.error('DB error:', err);
    return res.status(500).json({ type: false, msg: 'Server error' });
  }
});







route.post('/otpVerify', async (req, res) => {
  const { name, email, otp } = req.body;
  

  if (!otp || !isValidEmail(email)) {
    return res.status(400).json({ type: false, msg: 'Invalid email or OTP' });
  }

  try {
    const savedOtp = await client.get(email);
    if (!savedOtp) {
      return res.status(400).json({ type: false, msg: 'OTP expired or not found' });
    }
    if (savedOtp !== otp) {
      return res.status(400).json({ type: false, msg: 'Invalid OTP' });
    }
    const token = jwt.sign({ email }, process.env.JWT_SECRET || 'yeToSecretKeyHai');

    await client.del(email);

  //if name present → signup flow: create user & return token
    if (name) {
      try {
        await userModel.create({ name, email });
      } catch (err) {
        console.error(err);
        return res.status(500).json({ type: false, msg: 'Failed to create user' });
      }
      return res.json({ type: true, msg: 'OTP verified & user created', token });
    }

    //if no name → login flow: just confirm verification
    else {
      const user = await userModel.findOne({ email })
      if (user) {
        return res.json({ type: true, msg: 'OTP verified successfully', token });

      }
      else {
        return res.json({ type: false, msg: 'User Not Found Please SignUp' });

      }



    }

  } catch (err) {
    console.error(err);
    return res.status(500).json({ type: false, msg: 'Server error' });
  }
});













route.get('/verifyToken', async  (req,res)=>{
  
  const authHeader = req.headers['authorization'];
  if(!authHeader)
    { 
      return res.json({
        type:false,
        msg:'No Token'
      })
    }
    
    
    
    const token = authHeader.split(' ')[1];
    try{
      
      
      const decoded = jwt.verify(token, process.env.JWT_SECRET || 'yeToSecretKeyHai');
      
      const user = await userModel.findOne({ email: decoded.email})
      if (user) {
      return res.json({ type : true , userData: user});
    } else {
      return res.status(401).json({ type: false, msg: 'User not found' });
    }

  }
catch (e) {
    return res.status(401).json({ type: false, msg: 'Invalid or expired token' });
  }


})

module.exports = route;
