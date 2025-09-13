const mongoose = require('mongoose')




const User = new mongoose.Schema({
    name:{
        type: String,
        required:true,
    },
    email:{
        type: String,
        required:true,
    lowercase: true
    },
    createdAt: {
    type: Date,
    default: Date.now
  },

  contacts:[
    {    

        name:String, 
        email:{
             type: String,
        required:true,
    lowercase: true

        },
        conectedAt:{
                type:Date,
                
        }
    }
  ],

    
  requests:[
    {

        name:String,
        email:{
             type: String,
        required:true,
      
    lowercase: true

        },
        sentTime:{
                type:Date,
                default:Date.now,
        }
    }
  ]






})

const UserModel =  mongoose.model('UserModel',User)

module.exports = UserModel;
