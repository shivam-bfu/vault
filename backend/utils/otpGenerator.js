const crypto =  require('crypto')

const otpGenerator = (length = 4)=>{
    let otp= ''
    const data ='0123456789'

    for( i =0 ;  i < length; i++)
    {
        const random = crypto.randomInt(0, data.length)
        otp +=data[random]
    }

    return otp;

}

module.exports = otpGenerator;