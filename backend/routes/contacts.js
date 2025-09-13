const express = require('express')
const route = express.Router()
const userModel = require('../models/userModel');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const ObjectId = mongoose.Types.ObjectId;

function ReturnEmail(authHeader) {

    if (!authHeader) {
        return res.status(401).json({ type: false, msg: 'Authorization header missing' });
    }

    const token = authHeader.split(' ')[1];
    if (!token) {
        return res.status(401).json({ type: false, msg: 'Token missing' });
    }

    let decodedToken;
    try {
        decodedToken = jwt.verify(token, process.env.JWT_SECRET || 'yeToSecretKeyHai');
    } catch (err) {
        return res.status(401).json({ type: false, msg: 'Invalid or expired token' });
    }


    return decodedToken.email
}




route.post('/sendRequest', async (req, res) => {
    const { email } = req.body;
    console.log(email)

    if (!email) {
        return res.status(400).json({ type: false, msg: 'Recipient email is required' });
    }

    let senderEmail;
    try {
        senderEmail = ReturnEmail(req.headers['authorization']);
    } catch (err) {
        return res.status(err.status || 401).json({ type: false, msg: err.msg || 'Unauthorized' });
    }

    if (email === senderEmail) {
        return res.json({ type: false, msg: 'You cannot send a request to yourself' });
    }

    try {
        const user = await userModel.findOne({ email });
        const sender = await userModel.findOne({ email: senderEmail });

        if (!user) {
            return res.json({ type: false, msg: `${email} does not exist` });
        }

        const isAlreadyContact = user.contacts.some(contact => contact.email === senderEmail);
        if (isAlreadyContact) {
            return res.json({ type: false, msg: 'User is already in your contacts' });
        }


        const updatedUser = await userModel.findOneAndUpdate(
            { email, 'requests.email': { $ne: senderEmail } },
            {
                $push: {
                    requests: { email: senderEmail, name: sender.name, sentTime: new Date() }
                }
            },
            { new: true }
        );

        if (!updatedUser) {
            return res.json({ type: false, msg: 'Request already sent' });
        }

        return res.status(200).json({ type: true, msg: 'Request sent successfully' });
    } catch (err) {
        console.error(err);
        return res.status(500).json({ type: false, msg: 'Something went wrong' });
    }
});





route.post('/acceptRequest', async (req, res) => {
    const { id } = req.body;
    console.log("id", id);
    
    
    let receiverEmail;
    try {
        receiverEmail = ReturnEmail(req.headers['authorization']);
    } catch (err) {
        return res.status(err.status || 401).json({ type: false, msg: err.msg || 'Unauthorized' });
    }
    
    
    try {
        const user = await userModel.findOne({ email: receiverEmail })
        if (!user) {
            return res.json(
                {
                    type: false,
                    msg: 'Unauthrized',
                    
                }
            )
        }
        
        const request = user.requests.id(id)
        
        if (!request) {
            return res.json({
                type: false,
                msg: 'dont Know'
            })
        }

        const senderEmail = request.email
        const senderName = request.name

        const senderUser = await userModel.findOne({ email: senderEmail })
        if (!senderUser) {
            return res.json({
                type: false,
                msg: 'for some reason user Does Not Exists'
            })
        }


        await userModel.updateOne({ email: senderEmail }, {
            $push: {
                contacts: {
                    email: receiverEmail,
                    name: user.name,
                    conectedAt: new Date()
                }
            }
        }
        )
        const user12 = await userModel.updateOne({ email: receiverEmail }, {

            $pull: { requests: { _id: id } },

            $push: {
                contacts: {
                    email: senderEmail,
                    name: senderName,
                    conectedAt: new Date()
                }
            }
        }
        )
        console.log(user12);
        

        return res.json({ type: true, msg: 'Request accepted and contacts updated' });
    }
    catch (errr) {
        console.log(errr);
        return res.status(500).json({ type: false, msg: 'Something went wrong' })

    }





})




route.post('/delete', async(req,res)=>{
    const {email} = req.body;
    if(!email)
    {
        return res.json({
            type:false,
            msg:'Email Didnot get '
        })
    }
    const userEmail = ReturnEmail(req.headers['authorization'])

     if(!userEmail)
    {
        return res.json({
            type:false,
            msg:'userEmail Didnot get '
        })
    }

    try{


        const meUser = await userModel.findOneAndUpdate({email:userEmail},
            {
                $pull : {contacts: {email:email}}
            }
        )

    }
    catch(err)

    {
         return res.json({
            type:false,
            msg:'Something Went Wrong '
        })
    }


    try{

        const themUser= await userModel.findOneAndUpdate({email},{
             $pull : {contacts: {email:userEmail}}
        })
    }
    catch(err)
    {
        return res.json({
            type:false,
            msg:'Something Went Wrong '
        })

    }
    return res.json({
        type:true,
        msg:"Contact Deleted Succesfull"
    })






})












module.exports = route;
