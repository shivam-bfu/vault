const nodemailer = require('nodemailer');

const transporter = nodemailer.createTransport({
  service: 'gmail', 
  auth: {
    user: 'shivamnewton165@gmail.com',
    pass: 'kodtxyyzjwnzzeve' 
  }
});

sendMail = (to, sub, msg) => {
 return  transporter.sendMail(
    {
      from: 'shivamnewton165@gmail.com', 
      to,
      subject: sub,
      html: msg
    },
    
  );
};

module.exports = {sendMail}