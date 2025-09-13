const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const http = require('http');
const { Server } = require('socket.io');
const Redis = require('ioredis');
const jwt= require('jsonwebtoken')

const redis = new Redis(); 
redis.on('connect', () => console.log('✅ Connected to Redis'));
redis.on('error', (err) => console.error('❌ Redis error:', err));

const app = express();
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cors());






const EmailRoute = require('./routes/auth');
const AddRoute = require('./routes/contacts');
app.use('/api', EmailRoute);
app.use('/api', AddRoute);


const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: '*' }
});


mongoose.connect('mongodb://127.0.0.1:27017/VAULT', {})
  .then(() => console.log('✅ Connected to MongoDB locally'))
  .catch(err => console.error('❌ MongoDB connection error:', err));





app.post('/messages', async (req, res) => {
  const { user1, user2 } = req.body;
  if (!user1 || !user2) return res.status(400).json({ msg: 'Missing users' });

  try {
    const chatKey = `chat:${user1}:${user2}`;
    const messages = await redis.lrange(chatKey, 0, -1);
    const parsed = messages.map(msg => JSON.parse(msg));
    res.json(parsed);
  } catch (err) {
    console.error('❌ Failed to fetch messages:', err);
    res.status(500).json({ msg: 'Server error' });
  }
});

// ✅ NEW: Save user's public key to Redis (called by frontend after login/load key)
app.post('/api/savePublicKey', async (req, res) => {
  const { email, publicKey } = req.body;
  if (!email || !publicKey) return res.status(400).json({ msg: 'Missing data' });

  try {
    await redis.set(`pubkey:${email}`, publicKey);
    // console.log(`✅ Saved public key for ${email}`);
    res.json({ type: true });
  } catch (err) {
    console.error('❌ Failed to save public key:', err);
    res.status(500).json({ type: false, msg: 'Server error' });
  }
});

// ✅ Fetch user's public key by email (for other users to fetch)
app.get('/api/publicKey/:email', async (req, res) => {
  try {
    const pubkey = await redis.get(`pubkey:${req.params.email}`);
    if (!pubkey) return res.status(404).json({ msg: 'Public key not found' });
    res.json({ publicKey: pubkey });
  } catch (err) {
    console.error('❌ Failed to get public key:', err);
    res.status(500).json({ msg: 'Server error' });
  }
});


app.post('/api/deleteChat', async (req,res)=>{
  const{ email} = req.body;
  if(!email)
    {
      
      return res.json({
        type:false,
        msg:'Couldnot get email'
      })
    }
    
 
    const receiverEmail= email;
    const authHeader = req.headers['authorization']
    if(!authHeader)
    {
        return res.json({
      type:false,
      msg:'No headers'
    })
    }
    const token = authHeader.split(' ')[1];
     if(!token)
    {
        return res.json({
      type:false,
      msg:'No headers'
    })
    }

    
    const  decodedToken = jwt.verify(token, process.env.JWT_SECRET || 'yeToSecretKeyHai');
     if(!decodedToken)
    {
        return res.json({
      type:false,
      msg:'No headers'
    })
    }
    const senderEmail = decodedToken.email;
    if(!senderEmail)
    {
      return res.json({
      type:false,
      msg:'No headers'
    })
    }
   const key = `chat:${senderEmail}:${receiverEmail}`;
   try{
     await redis.del(key)
      return res.json({
      type:true,
      msg:'Chat deleted'
    })
   }
   catch(err)
   {
    return res.json({
      type:false,
      msg:'server error'
    })
   }
})



// ✅ Socket.io: handle connections
io.on('connection', (socket) => {
  // console.log('✅ New client connected:', socket.id);

  // When user joins (after verifying token etc.)
  socket.on('join', (userId) => {
    socket.join(userId);
    socket.userEmail = userId; // store for reference
    // console.log(`📥 User joined room: ${userId}`);
  });

  // ✅ Handle public key exchange
  socket.on('public_key', async (data) => {
    // data: { to, publicKey }
    // console.log(`🔑 Received public_key from ${socket.userEmail} to ${data.to}`);

    // Save sender's public key in Redis
    await redis.set(`pubkey:${socket.userEmail}`, data.publicKey);

    // Forward to receiver (if online)
    io.to(data.to).emit('public_key', {
      from: socket.userEmail,
      publicKey: data.publicKey
    });
  });

  // ✅ Handle encrypted message sending
  socket.on('send_message', async (data) => {
    try {
      // data: { sender, receiver, ciphertext, nonce }
      const newMsg = {
        sender: data.sender,
        receiver: data.receiver,
        ciphertext: data.ciphertext,
        nonce: data.nonce,
        createdAt: Date.now()
      };
      console.log(data.ciphertext);
      
      // console.log(`💬 Encrypted message from ${data.sender} to ${data.receiver}`);

      // Save message for both sender & receiver so history works
      const chatKey = `chat:${data.sender}:${data.receiver}`;
      const reverseChatKey = `chat:${data.receiver}:${data.sender}`;

      await redis.rpush(chatKey, JSON.stringify(newMsg));
      await redis.rpush(reverseChatKey, JSON.stringify(newMsg));
      


      // Emit to receiver (if online)
      io.to(data.receiver).emit('receive_message', newMsg);
    } catch (err) {
      console.error('Failed to save/send message:', err);
    }
  });











  socket.on('disconnect', () => {
    console.log('🔌 User disconnected:', socket.id);
  });
});

// ✅ Start server
server.listen(3000, '0.0.0.0', () => {
  console.log('🚀 Server running on port 3000');
});
